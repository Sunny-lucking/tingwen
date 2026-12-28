import { Router } from 'express';
import fsp from 'node:fs/promises';
import { CONFIG } from '../config.js';
import { asyncRoute, HttpError } from '../lib/async-route.js';
import { findVoice, publicVoices, realTtsEnabled, withSlowRate } from '../lib/voices.js';
import { synthesize } from '../lib/tts.js';

export const ttsApi = Router();

/** 音色列表（公开信息）：voices = 当前可用音色；real = 是否已启用真人音色组（配置了硅基流动 Key） */
ttsApi.get('/voices', (_req, res) => {
  res.json({ voices: publicVoices(), real: realTtsEnabled() });
});

/**
 * 合成一句话：GET /tw/api/tts?voice=yujie&text=<urlencoded>[&rate=0.75]
 * - rate：仅慢速档（0.5 ≤ rate < 1，前端 0.75x 档会传）：把「用户慢速 × 音色基速」合并后交给 TTS 原生慢读
 *   （比前端 playbackRate=0.75 的拉伸更自然、不发闷）；不传或 ≥1 时按音色原速合成，快速档仍由前端 playbackRate 处理
 * 成功返回 audio/mpeg（浏览器按 URL 永久缓存）
 */
ttsApi.get(
  '/tts',
  asyncRoute(async (req, res) => {
    const voiceId = String(req.query.voice || '').trim();
    const text = String(req.query.text || '').replace(/\s+/g, ' ').trim();
    const baseVoice = findVoice(voiceId);
    if (!baseVoice) throw new HttpError(400, '未知音色', 'BAD_VOICE');
    if (!text) throw new HttpError(400, '文本为空', 'EMPTY_TEXT');
    if (text.length > CONFIG.tts.maxTextLen) {
      throw new HttpError(413, '这句话太长了', 'TEXT_TOO_LONG');
    }

    const rawRate = Number(req.query.rate);
    const slow = Number.isFinite(rawRate) && rawRate >= 0.5 && rawRate < 1 ? Math.round(rawRate * 100) / 100 : 0;
    const voice = slow ? withSlowRate(baseVoice, slow) : baseVoice;

    let out;
    try {
      out = await synthesize(voice, text);
    } catch (err) {
      console.error('[tts]', voiceId, err?.message || err);
      throw new HttpError(502, '语音合成失败，请稍后重试', 'TTS_FAILED');
    }

    const st = await fsp.stat(out.file);
    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(st.size),
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.sendFile(out.file);
  }),
);
