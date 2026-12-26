import { verifySharedUser } from '@peigexing/auth-kit/server';
import { CONFIG } from '../config.js';

/**
 * 解析主站会话 Cookie（p_session），向主站校验票据
 * - 成功：req.user = SharedUser
 * - 未登录 / 票据失效 / 超时：req.user = null（允许游客访问）
 */
export async function attachUser(req, _res, next) {
  try {
    req.user = await verifySharedUser(req, {
      verifyUrl: CONFIG.auth.verifyUrl,
      internalSecret: CONFIG.auth.internalSecret || undefined,
    });
  } catch {
    req.user = null;
  }
  next();
}

export function requireLogin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: '请先登录', code: 'UNAUTHORIZED' });
  }
  next();
}
