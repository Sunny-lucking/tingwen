import type { Article, PublicArticle } from '@/types';

/** 业务接口统一前缀 /tw/api（Vite 代理到 8793；线上 Nginx 转给听文服务） */
const API_BASE = '/tw/api';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method || 'GET',
    credentials: 'include',
    headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `请求失败（${res.status}）`,
      res.status,
      typeof data.code === 'string' ? data.code : undefined,
    );
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean; db: boolean }>('/health'),

  /** 一句话的语音地址（同源 GET，浏览器会按 URL 长期缓存）；rate 只在慢速档（<1，如 0.75）传，让服务端原生慢读 */
  ttsUrl: (voice: string, text: string, rate?: number) =>
    `${API_BASE}/tts?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(text)}${rate && rate < 1 ? `&rate=${rate}` : ''}`,

  // ---- 登录后同步（静默失败，不影响本地使用） ----
  listArticles: () => request<{ articles: Article[] }>('/articles'),
  putArticle: (a: Article) =>
    request<{ ok: boolean }>(`/articles/${encodeURIComponent(a.id)}`, { method: 'PUT', body: a }),
  patchProgress: (id: string, body: { progressSentence: number; voiceId: string; rate: number; saved?: boolean; updatedAt: number }) =>
    request<{ ok: boolean }>(`/articles/${encodeURIComponent(id)}/progress`, { method: 'PATCH', body }),
  deleteArticle: (id: string) => request<{ ok: boolean }>(`/articles/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // ---- 首页「大家都在听」：所有人（含游客）可见的公开文章 ----
  listPublicArticles: () => request<{ articles: PublicArticle[] }>('/articles/public'),
  getPublicArticle: (id: string) => request<{ article: Article }>(`/articles/public/${encodeURIComponent(id)}`),
};
