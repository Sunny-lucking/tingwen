import { createHash } from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { CONFIG } from '../config.js';

/**
 * 语音合成（Edge Read Aloud，免 Key）+ 本地磁盘缓存
 *
 * 经验（实测）：
 * - 上游对「频繁新建 WebSocket」很敏感，短时间多次握手常被直接 ECONNRESET；
 *   所以按底层语音（6 个中文神经语音）各保留一条长连接反复合成，断了由库自动重连 / 我们重建实例。
 * - 同一句并发请求合并为一个任务；全局并发默认 1（TTS_CONCURRENCY），排队合成。
 * - 偶发断流（no turn.end / ECONNRESET）退避重试，最多 5 次。
 * - 缓存键 = 音色 id / 底层语音 / 语速 / 音高 / 文本 的 sha1，同一句话同一种音色只合成一次。
 */

// v1.5 起用 96kbps（原 48kbps）：声音更清亮、少一点编码造成的“发闷/机械”；缓存键带 FMT_TAG 让旧缓存自然失效
const FORMAT = OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3;
const FMT_TAG = 'mp3-96k';

const inflight = new Map();
let active = 0;
const waiters = [];

/** engine 语音名 → 复用的 MsEdgeTTS 实例 */
const instances = new Map();

function acquire() {
  if (active < CONFIG.tts.concurrency) {
    active += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => waiters.push(resolve));
}

function release() {
  const next = waiters.shift();
  if (next) next();
  else active -= 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** SSML 模板不会帮我们转义文本，这里自己转义 & < >，避免文本里的符号把请求弄坏 */
function escapeXml(text) {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function cacheKey(voice, text) {
  return createHash('sha1')
    .update(`${FMT_TAG}|${voice.id}|${voice.engine}|${voice.rate}|${voice.pitch}|${voice.volume || ''}|${text}`)
    .digest('hex');
}

function fileOf(key) {
  return path.join(CONFIG.tts.cacheDir, `${key}.mp3`);
}

async function readCached(file) {
  try {
    const st = await fsp.stat(file);
    if (st.size > 400) return st;
  } catch {
    /* 未命中 */
  }
  return null;
}

function looksLikeMp3(buf) {
  if (buf.length < 400) return false;
  // ID3 头或 MPEG 帧同步字
  return buf.subarray(0, 3).toString('latin1') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
}

function dropInstance(engine, inst) {
  if (instances.get(engine) === inst) instances.delete(engine);
  try {
    inst.close();
  } catch {
    /* ignore */
  }
}

async function getInstance(engine) {
  let inst = instances.get(engine);
  if (!inst) {
    inst = new MsEdgeTTS({
      connectionTimeoutMs: 8000,
      synthesisTimeoutMs: CONFIG.tts.timeoutMs,
    });
    instances.set(engine, inst);
  }
  // 同一语音重复调用时，库会直接复用已打开的连接；连接已断则由库在发送时自动重连
  await inst.setMetadata(engine, FORMAT);
  return inst;
}

async function synthesizeOnce(voice, text) {
  const inst = await getInstance(voice.engine);
  try {
    const prosody = { rate: voice.rate, pitch: voice.pitch };
    if (voice.volume) prosody.volume = voice.volume;
    const { audioStream } = inst.toStream(escapeXml(text), prosody);
    const chunks = [];
    let streamErr = null;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('tts upstream timeout')), CONFIG.tts.timeoutMs + 5000);
      const finish = () => {
        clearTimeout(timer);
        if (streamErr) reject(streamErr);
        else resolve();
      };
      audioStream.on('data', (c) => chunks.push(c));
      audioStream.on('error', (err) => {
        streamErr = err;
      });
      audioStream.on('end', finish);
      audioStream.on('close', finish);
    });
    const buf = Buffer.concat(chunks);
    if (!looksLikeMp3(buf)) throw new Error(`tts bad audio (${buf.length} bytes)`);
    return buf;
  } catch (err) {
    // 这条连接大概率已经废了：丢掉实例，下次重试会新建连接
    dropInstance(voice.engine, inst);
    throw err;
  }
}

/**
 * 合成一句话，返回缓存文件路径；失败抛出异常
 * @param {object} voice 音色项（含 engine / rate / pitch）
 * @param {string} text 文本（≤ CONFIG.tts.maxTextLen）
 */
export async function synthesize(voice, text) {
  const key = cacheKey(voice, text);
  const file = fileOf(key);

  if (await readCached(file)) return { key, file, cached: true };
  if (inflight.has(key)) return inflight.get(key);

  const job = (async () => {
    await acquire();
    try {
      if (await readCached(file)) return { key, file, cached: true };
      let lastErr = null;
      // 上游偶发断流（no turn.end / ECONNRESET）会重试；退避逐步拉长，最多 5 次尝试
      const backoff = [250, 700, 1400, 2400];
      for (let attempt = 0; attempt <= backoff.length; attempt += 1) {
        try {
          const buf = await synthesizeOnce(voice, text);
          await fsp.mkdir(CONFIG.tts.cacheDir, { recursive: true });
          const tmp = `${file}.${process.pid}.${Date.now()}.part`;
          await fsp.writeFile(tmp, buf);
          await fsp.rename(tmp, file);
          return { key, file, cached: false };
        } catch (err) {
          lastErr = err;
          if (attempt < backoff.length) await sleep(backoff[attempt]);
        }
      }
      throw lastErr || new Error('tts failed');
    } finally {
      release();
      inflight.delete(key);
    }
  })();

  inflight.set(key, job);
  return job;
}

/** 缓存统计（健康检查用） */
export async function cacheStats() {
  try {
    const files = await fsp.readdir(CONFIG.tts.cacheDir);
    const mp3 = files.filter((f) => f.endsWith('.mp3'));
    return { files: mp3.length };
  } catch {
    return { files: 0 };
  }
}
