import { Router } from 'express';
import { asyncRoute, HttpError } from '../lib/async-route.js';
import { requireLogin } from '../lib/auth.js';
import { dbReady, query } from '../mysql.js';

export const articlesApi = Router();

const VOICE_IDS = new Set(['yujie', 'loli', 'shaonv', 'wenrou', 'zhixing', 'tianxin', 'qingnian', 'dashu', 'cixing', 'shaonian', 'bobao', 'pingshu']);
const RATES = [0.75, 1, 1.25, 1.5, 2];

function ensureDb(_req, _res, next) {
  if (!dbReady) return next(new HttpError(503, '同步服务暂不可用（数据库未连接）', 'DB_UNAVAILABLE'));
  next();
}

function parseParagraphs(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
  return [];
}

function rowToArticle(row) {
  return {
    id: row.id,
    title: row.title,
    source: row.source,
    paragraphs: parseParagraphs(row.paragraphs),
    charCount: Number(row.char_count) || 0,
    voiceId: row.voice_id,
    rate: Number(row.rate) || 1,
    progressSentence: Number(row.progress_sentence) || 0,
    saved: !!Number(row.saved),
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
  };
}

/** 校验并规范化前端提交的文章 */
function normalizeBody(id, body = {}) {
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) throw new HttpError(400, '文章 id 不合法', 'BAD_ID');
  const title = String(body.title || '').trim().slice(0, 120) || '未命名文章';
  const source = String(body.source || '').trim().slice(0, 60);
  const paragraphs = (Array.isArray(body.paragraphs) ? body.paragraphs : [])
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .slice(0, 300)
    .map((p) => p.slice(0, 5000));
  if (!paragraphs.length) throw new HttpError(400, '正文不能为空', 'EMPTY_BODY');
  const totalChars = paragraphs.join('').length;
  if (totalChars > 60000) throw new HttpError(413, '文章太长了，最多 6 万字', 'TOO_LONG');
  const voiceId = VOICE_IDS.has(body.voiceId) ? body.voiceId : 'yujie';
  const rate = RATES.includes(Number(body.rate)) ? Number(body.rate) : 1;
  const progressSentence = Math.max(0, Math.min(5000, Number(body.progressSentence) || 0));
  const saved = body.saved ? 1 : 0;
  const now = Date.now();
  const createdAt = Number(body.createdAt) > 0 ? Number(body.createdAt) : now;
  const updatedAt = Number(body.updatedAt) > 0 ? Number(body.updatedAt) : now;
  return { id, title, source, paragraphs, charCount: totalChars, voiceId, rate, progressSentence, saved, createdAt, updatedAt };
}

/** 拉取当前登录用户的全部文章（最多 50 篇） */
articlesApi.get(
  '/articles',
  ensureDb,
  requireLogin,
  asyncRoute(async (req, res) => {
    const rows = await query('SELECT * FROM tw_articles WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50', [req.user.id]);
    res.json({ articles: rows.map(rowToArticle) });
  }),
);

/** 新建 / 更新一篇文章（本地 id 作为主键，幂等） */
articlesApi.put(
  '/articles/:id',
  ensureDb,
  requireLogin,
  asyncRoute(async (req, res) => {
    const a = normalizeBody(req.params.id, req.body);
    await query(
      `INSERT INTO tw_articles (id, user_id, title, source, paragraphs, char_count, voice_id, rate, progress_sentence, saved, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title), source = VALUES(source), paragraphs = VALUES(paragraphs), char_count = VALUES(char_count),
         voice_id = VALUES(voice_id), rate = VALUES(rate), progress_sentence = VALUES(progress_sentence), saved = VALUES(saved),
         updated_at = GREATEST(updated_at, VALUES(updated_at))`,
      [a.id, req.user.id, a.title, a.source, JSON.stringify(a.paragraphs), a.charCount, a.voiceId, a.rate, a.progressSentence, a.saved, a.createdAt, a.updatedAt],
    );
    res.json({ ok: true, article: a });
  }),
);

/** 只更新断点与偏好（播放中频繁调用，负载很小） */
articlesApi.patch(
  '/articles/:id/progress',
  ensureDb,
  requireLogin,
  asyncRoute(async (req, res) => {
    const id = String(req.params.id || '');
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(id)) throw new HttpError(400, '文章 id 不合法', 'BAD_ID');
    const progressSentence = Math.max(0, Math.min(5000, Number(req.body?.progressSentence) || 0));
    const voiceId = VOICE_IDS.has(req.body?.voiceId) ? req.body.voiceId : null;
    const rate = RATES.includes(Number(req.body?.rate)) ? Number(req.body.rate) : null;
    const saved = typeof req.body?.saved === 'boolean' ? (req.body.saved ? 1 : 0) : null;
    const updatedAt = Number(req.body?.updatedAt) > 0 ? Number(req.body.updatedAt) : Date.now();
    await query(
      `UPDATE tw_articles SET progress_sentence = ?, voice_id = COALESCE(?, voice_id), rate = COALESCE(?, rate), saved = COALESCE(?, saved), updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [progressSentence, voiceId, rate, saved, updatedAt, id, req.user.id],
    );
    res.json({ ok: true });
  }),
);

/** 删除文章 */
articlesApi.delete(
  '/articles/:id',
  ensureDb,
  requireLogin,
  asyncRoute(async (req, res) => {
    const id = String(req.params.id || '');
    await query('DELETE FROM tw_articles WHERE id = ? AND user_id = ?', [id, req.user.id]);
    res.json({ ok: true });
  }),
);
