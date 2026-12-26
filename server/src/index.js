import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { CONFIG, ROOT } from './config.js';
import { ensureSchema, dbReady, query } from './mysql.js';
import { attachUser } from './lib/auth.js';
import { HttpError, asyncRoute } from './lib/async-route.js';
import { cacheStats } from './lib/tts.js';
import { ttsApi } from './routes/tts.js';
import { articlesApi } from './routes/articles.js';

// 启动时确保 tw_* 表存在；数据库不可用时降级（仍可匿名朗读，只是关闭登录同步）
await ensureSchema().catch((err) => {
  console.error('[db] 初始化失败，进入匿名模式（仅关闭登录同步）:', err.message);
});

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// 健康检查（不经过登录校验）
app.get(
  `${CONFIG.apiPrefix}/health`,
  asyncRoute(async (_req, res) => {
    let db = false;
    if (dbReady) {
      try {
        await query('SELECT 1');
        db = true;
      } catch {
        db = false;
      }
    }
    res.json({
      ok: true,
      time: new Date().toISOString(),
      db,
      ttsCache: await cacheStats(),
      authVerifyUrl: CONFIG.auth.verifyUrl,
    });
  }),
);

// 统一登录：解析主站 Cookie p_session（未登录按游客处理）
app.use(CONFIG.apiPrefix, attachUser);

// 业务接口统一前缀 /tw/api
app.use(CONFIG.apiPrefix, ttsApi, articlesApi);

// 同域子路径 /tw/ 托管前端构建产物（线上构建 VITE_BASE=/tw/，Nginx 只需把 /tw/ 转给本服务）
const distDir = path.join(ROOT, 'web', 'dist');
if (fs.existsSync(distDir)) {
  app.use(CONFIG.basePath, express.static(distDir, { index: false, maxAge: '7d' }));
  app.get(/^\/tw(\/.*)?$/, (req, res, next) => {
    if (req.path.startsWith('/tw/api')) return next();
    // 入口 HTML 不缓存：每次发版都能拿到新的带 hash 资源
    res.set('Cache-Control', 'no-cache, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use(`${CONFIG.apiPrefix}`, (_req, res) => res.status(404).json({ error: '接口不存在', code: 'NOT_FOUND' }));

// 统一错误处理
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求体不是合法的 JSON', code: 'BAD_JSON' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: '内容太大了', code: 'TOO_LARGE' });
  }
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500 && !(err instanceof HttpError)) console.error('[error]', err);
  res.status(status).json({ error: err?.message || '服务器内部错误', code: err?.code });
});

app.listen(CONFIG.port, () => {
  console.log(`听文 API 已启动: http://localhost:${CONFIG.port}${CONFIG.apiPrefix}`);
  console.log(`  MySQL=${CONFIG.mysql.database}(${dbReady ? '已连接' : '未连接·匿名模式'}) | 票据=${CONFIG.auth.verifyUrl} | 静态目录=${fs.existsSync(distDir) ? 'web/dist' : '未构建'}`);
});
