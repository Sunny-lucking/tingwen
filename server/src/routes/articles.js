import { Router } from 'express';
import { asyncRoute, HttpError } from '../lib/async-route.js';
import { requireLogin } from '../lib/auth.js';
import { findVoice } from '../lib/voices.js';
import { dbReady, query } from '../mysql.js';

export const articlesApi = Router();

// 与前端 web/src/stores/reader.ts 的 RATE_OPTIONS 保持一致（v1.14 增加 0.8 / 0.85 / 0.9）
const RATES = [0.75, 0.8, 0.85, 0.9, 1, 1.25, 1.5, 2];

/** 音色 id 是否合法：以 lib/voices.js 当前可用音色表为准（含情感音色、晓萱；启用真人音色时也含 sf_*） */
function isKnownVoice(id) {
  return typeof id === 'string' && !!findVoice(id);
}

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
    // v1.12：保存即公开到首页「大家都在听」
    isPublic: !!Number(row.is_public),
    authorName: row.author_name || '',
    publishedAt: Number(row.published_at) || 0,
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
  const voiceId = isKnownVoice(body.voiceId) ? body.voiceId : 'yujie';
  const rate = RATES.includes(Number(body.rate)) ? Number(body.rate) : 1;
  const progressSentence = Math.max(0, Math.min(5000, Number(body.progressSentence) || 0));
  const saved = body.saved ? 1 : 0;
  // v1.12：保存即公开到首页（body.isPublic 显式传 false 时不公开，比如别人公开文章的本地副本/收藏副本）
  const isPublic = saved && body.isPublic !== false ? 1 : 0;
  const now = Date.now();
  const createdAt = Number(body.createdAt) > 0 ? Number(body.createdAt) : now;
  const updatedAt = Number(body.updatedAt) > 0 ? Number(body.updatedAt) : now;
  return { id, title, source, paragraphs, charCount: totalChars, voiceId, rate, progressSentence, saved, isPublic, createdAt, updatedAt, now };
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

/**
 * 首页「大家都在听」：所有已保存且公开的文章（公开信息，不需要登录、不含正文与用户 id）
 * 注意：必须放在 /articles/:id 相关路由之前语义上无冲突（GET /articles/public 与 PUT/PATCH/DELETE 不同方法）
 */
articlesApi.get(
  '/articles/public',
  ensureDb,
  asyncRoute(async (_req, res) => {
    const rows = await query(
      `SELECT id, title, source, char_count, voice_id, rate, author_name, published_at, created_at, updated_at
       FROM tw_articles WHERE is_public = 1 AND saved = 1 ORDER BY published_at DESC, updated_at DESC LIMIT 60`,
    );
    // 列表只给摘要：不带正文（点开时再取详情）和播放进度
    res.json({
      articles: rows.map((r) => {
        const a = rowToArticle({ ...r, saved: 1, is_public: 1 });
        delete a.paragraphs;
        delete a.progressSentence;
        return a;
      }),
    });
  }),
);

/** 公开文章详情（含正文，用于点开朗读；已取消公开 / 删除的返回 404） */
articlesApi.get(
  '/articles/public/:id',
  ensureDb,
  asyncRoute(async (req, res) => {
    const id = String(req.params.id || '');
    const rows = await query(
      `SELECT id, title, source, paragraphs, char_count, voice_id, rate, author_name, published_at, created_at, updated_at
       FROM tw_articles WHERE id = ? AND is_public = 1 AND saved = 1 LIMIT 1`,
      [id],
    );
    if (!rows.length) throw new HttpError(404, '这篇文章已下架或不存在', 'NOT_FOUND');
    res.json({ article: rowToArticle({ ...rows[0], saved: 1, is_public: 1 }) });
  }),
);

/** 新建 / 更新一篇文章（本地 id 作为主键，幂等）；saved=1 时默认公开到首页（is_public=1 + 作者名 + 公开时间） */
articlesApi.put(
  '/articles/:id',
  ensureDb,
  requireLogin,
  asyncRoute(async (req, res) => {
    const a = normalizeBody(req.params.id, req.body);
    const authorName = String(req.user.name || '').trim().slice(0, 60) || '读者';
    await query(
      `INSERT INTO tw_articles (id, user_id, title, source, paragraphs, char_count, voice_id, rate, progress_sentence, saved, is_public, author_name, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title), source = VALUES(source), paragraphs = VALUES(paragraphs), char_count = VALUES(char_count),
         voice_id = VALUES(voice_id), rate = VALUES(rate), progress_sentence = VALUES(progress_sentence), saved = VALUES(saved),
         author_name = IF(VALUES(is_public) = 1, VALUES(author_name), author_name),
         published_at = IF(VALUES(is_public) = 1 AND (is_public = 0 OR published_at = 0), VALUES(published_at), published_at),
         is_public = VALUES(is_public),
         updated_at = GREATEST(updated_at, VALUES(updated_at))`,
      [
        a.id,
        req.user.id,
        a.title,
        a.source,
        JSON.stringify(a.paragraphs),
        a.charCount,
        a.voiceId,
        a.rate,
        a.progressSentence,
        a.saved,
        a.isPublic,
        authorName,
        a.now,
        a.createdAt,
        a.updatedAt,
      ],
    );
    // 注意：ON DUPLICATE KEY UPDATE 按书写顺序求值，published_at 必须写在 is_public 之前（那里读到的 is_public 还是旧值）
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
    const voiceId = isKnownVoice(req.body?.voiceId) ? req.body.voiceId : null;
    const rate = RATES.includes(Number(req.body?.rate)) ? Number(req.body.rate) : null;
    const saved = typeof req.body?.saved === 'boolean' ? (req.body.saved ? 1 : 0) : null;
    const updatedAt = Number(req.body?.updatedAt) > 0 ? Number(req.body.updatedAt) : Date.now();
    // 取消保存（saved=false）时同步撤下公开（is_public=0）；重新保存走 PUT 会重新公开并刷新 published_at
    await query(
      `UPDATE tw_articles SET progress_sentence = ?, voice_id = COALESCE(?, voice_id), rate = COALESCE(?, rate), saved = COALESCE(?, saved),
         is_public = IF(? = 1, 0, is_public), updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [progressSentence, voiceId, rate, saved, saved === 0 ? 1 : 0, updatedAt, id, req.user.id],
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
