/** 前端类型定义 */

export interface Voice {
  id: string;
  name: string;
  char: string;
  tone: string;
  gender: 'female' | 'male';
  tags: string[];
  desc: string;
  badge: string | null;
  categories: string[];
}

/** 句子：p = 段落序号，t = 文本，start = 在全文里的起始字符偏移（用于时间轴估算） */
export interface Sentence {
  p: number;
  t: string;
  start: number;
}

export interface Article {
  id: string;
  title: string;
  source: string;
  paragraphs: string[];
  charCount: number;
  voiceId: string;
  rate: number;
  /** 断点：上次读到的句子序号（0 起） */
  progress: number;
  /** 是否已收藏（「保存文章」）：保存在文章库里、首页「已保存」可筛出来 */
  saved: boolean;
  /** v1.12：保存即公开到首页「大家都在听」（所有用户 / 游客可见）；别人公开文章的本地副本为 false */
  isPublic?: boolean;
  /** 公开文章的 author 显示名（服务端取登录用户昵称） */
  authorName?: string;
  /** 公开时间（毫秒，首次公开时写入；取消再重新保存会刷新） */
  publishedAt?: number;
  /** 别人公开文章的本地副本标记：收藏它时不再二次公开（避免首页出现重复条目） */
  publicCopy?: boolean;
  /** 是否已听完（本地标记：读到最后一句话结束；书架封面显示「听完」角标，回听/跳回前面会清掉） */
  finished?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** 首页「大家都在听」公开文章列表项（不含正文，点开时再取详情） */
export interface PublicArticle {
  id: string;
  title: string;
  source: string;
  charCount: number;
  voiceId: string;
  rate: number;
  authorName: string;
  publishedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface ParsedArticle {
  title: string;
  paragraphs: string[];
  sentences: Sentence[];
  charCount: number;
}

/** 定时预设：不开启 / 播完本篇 / 分钟数（5、15、30、60 或自定义 1–180） */
export type TimerPreset = 'off' | 'end' | number;

export interface Draft extends ParsedArticle {
  raw: string;
  source: string;
  timerPreset: TimerPreset;
  /** 在朗读设置页点过「保存文章」后，对应的文章 id（再点「开始朗读」复用这篇，不重复入库） */
  savedId?: string | null;
}
