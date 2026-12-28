import { createHash } from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { CONFIG } from '../config.js';

/**
 * 语音合成 + 本地磁盘缓存
 * - Edge 音色（默认，免 Key）：见下方 synthesizeEdge 注释
 * - 真人音色（v1.7，provider='siliconflow'）：调用硅基流动 CosyVoice2 的 OpenAI 兼容接口 `/v1/audio/speech`，
 *   配 SILICONFLOW_API_KEY 才启用；失败 / 超时 / 句子过长时自动回退该音色的 Edge 档位（synthesize() 里兜底）
 *
 * Edge 经验（实测）：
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
  const base =
    voice.provider === 'siliconflow'
      ? `sf|${CONFIG.tts.siliconflow.model}|${voice.id}|${voice.sfVoice}|s${voice.speed || 1}|${text}`
      : `${FMT_TAG}|${voice.id}|${voice.engine}|${voice.rate}|${voice.pitch}|${voice.volume || ''}|${text}`;
  return createHash('sha1').update(base).digest('hex');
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

/** 把合成好的 mp3 落盘到缓存文件（先写 .part 再原子改名） */
async function writeCache(file, buf) {
  await fsp.mkdir(CONFIG.tts.cacheDir, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.part`;
  await fsp.writeFile(tmp, buf);
  await fsp.rename(tmp, file);
}

/** 硅基流动 CosyVoice2 一句话合成（返回 mp3 Buffer）；非 2xx / 非 mp3 都抛错，由上层回退 Edge */
async function synthesizeSiliconFlow(voice, text) {
  const { key, base, model, timeoutMs } = CONFIG.tts.siliconflow;
  if (!key) throw new Error('siliconflow key missing');
  const res = await fetch(`${base}/v1/audio/speech`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      model,
      input: text,
      voice: `${model}:${voice.sfVoice}`,
      response_format: 'mp3',
      speed: voice.speed || 1,
      gain: 0,
      stream: false,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
    throw new Error(`siliconflow http ${res.status} ${detail}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (!looksLikeMp3(buf)) throw new Error(`siliconflow bad audio (${buf.length} bytes)`);
  return buf;
}

/** 硅基流动接口单句上限约 200 字，留出余量；超过就直接走 Edge 回退 */
const SILICONFLOW_MAX_LEN = 190;

// 熔断：连续 3 次真人合成失败（Key 失效 / 欠费 / 接口挂了）后 60 秒内直接走 Edge，避免每句都白等两次超时
const SF_BREAKER_THRESHOLD = 3;
const SF_BREAKER_MS = 60000;
let sfFailStreak = 0;
let sfDownUntil = 0;

/** 真人音色的合成：先试硅基流动（最多 2 次），仍失败就抛错交给 synthesize() 回退 Edge（不写缓存，下次还会再试真人） */
async function synthesizeReal(voice, text) {
  const key = cacheKey(voice, text);
  const file = fileOf(key);
  if (await readCached(file)) return { key, file, cached: true, via: 'siliconflow' };
  if (inflight.has(key)) return inflight.get(key);

  const job = (async () => {
    await acquire();
    try {
      if (await readCached(file)) return { key, file, cached: true, via: 'siliconflow' };
      if (text.length > SILICONFLOW_MAX_LEN) throw new Error(`text too long for siliconflow (${text.length})`);
      if (Date.now() < sfDownUntil) throw new Error('siliconflow circuit open (recent failures)');
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const buf = await synthesizeSiliconFlow(voice, text);
          sfFailStreak = 0;
          await writeCache(file, buf);
          return { key, file, cached: false, via: 'siliconflow' };
        } catch (err) {
          lastErr = err;
          if (attempt === 0) await sleep(400);
        }
      }
      sfFailStreak += 1;
      if (sfFailStreak >= SF_BREAKER_THRESHOLD) {
        sfDownUntil = Date.now() + SF_BREAKER_MS;
        sfFailStreak = 0;
        console.warn('[tts] 真人音色连续失败，熔断 60 秒，期间直接走 Edge');
      }
      throw lastErr || new Error('siliconflow failed');
    } finally {
      release();
      inflight.delete(key);
    }
  })();

  inflight.set(key, job);
  return job;
}

/**
 * 合成一句话，返回缓存文件路径；失败抛出异常
 * - Edge 音色：直接走 synthesizeEdge
 * - 真人音色（provider='siliconflow'）：synthesizeReal，失败则回退同档位 Edge 音色并记录日志
 * @param {object} voice 音色项（Edge：engine / rate / pitch；真人：provider / sfVoice / fallback）
 * @param {string} text 文本（≤ CONFIG.tts.maxTextLen）
 */
export async function synthesize(voice, text) {
  if (voice.provider !== 'siliconflow') return synthesizeEdge(voice, text);
  try {
    return await synthesizeReal(voice, text);
  } catch (err) {
    console.warn('[tts] 真人音色失败，回退 Edge：', voice.id, err?.message || err);
    const fb = {
      id: `${voice.id}-edge`,
      engine: voice.fallback.engine,
      rate: voice.fallback.rate,
      pitch: voice.fallback.pitch,
      volume: voice.fallback.volume || '',
    };
    return synthesizeEdge(fb, text);
  }
}

async function synthesizeEdge(voice, text) {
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
          await writeCache(file, buf);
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
