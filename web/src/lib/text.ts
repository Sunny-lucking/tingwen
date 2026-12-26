import type { ParsedArticle, Sentence } from '@/types';

/** 时长估算：按 260 字/分钟（≈ 0.23 秒/字），再按语速折算；只用于展示与时间轴，真实语速以音频为准 */
export const SEC_PER_CHAR = 0.23;
export const MIN_CHARS = 30;
export const MAX_CHARS = 60000;

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** 估算总秒数 */
export function estSeconds(chars: number, rate = 1): number {
  return Math.max(1, Math.round((chars * SEC_PER_CHAR) / Math.max(0.5, rate)));
}

/** 秒 → mm:ss */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** 语速标签：0.75x / 1.0x / 1.25x / 1.5x / 2.0x */
export function rateLabel(r: number): string {
  return `${Number.isInteger(r) ? r.toFixed(1) : String(r)}x`;
}

/** 秒 → “4 分 30 秒” / “35 秒” */
export function fmtDurText(sec: number): string {
  const s = Math.max(1, Math.round(sec));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} 分 ${r} 秒` : `${m} 分钟`;
}

export function fmtCount(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const STOP = new Set(['。', '！', '？', '!', '?', '…', '；', ';']);
const CLOSE = new Set(['”', '’', '」', '』', '）', ')', '》', '"', "'", '…']);

/** 把超长句在逗号/顿号处拆成 ≤ max 的小句（保证每句都不超过 TTS 接口 200 字上限） */
function splitLongSentence(s: string, max = 80): string[] {
  if (s.length <= max * 1.25) return [s];
  const parts: string[] = [];
  let buf = '';
  for (let i = 0; i < s.length; i += 1) {
    buf += s[i];
    if (buf.length >= max && '，,、：:'.includes(s[i])) {
      parts.push(buf);
      buf = '';
    }
  }
  if (buf) parts.push(buf);
  // 兜底：没有任何标点的超长串按 150 字硬切
  const out: string[] = [];
  for (const p of parts) {
    if (p.length <= 180) {
      out.push(p);
    } else {
      for (let i = 0; i < p.length; i += 150) out.push(p.slice(i, i + 150));
    }
  }
  return out;
}

/** 一个段落 → 若干句子 */
export function splitSentences(paragraph: string): string[] {
  const text = paragraph.trim();
  if (!text) return [];
  const raw: string[] = [];
  let buf = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    buf += ch;
    if (STOP.has(ch)) {
      while (i + 1 < text.length && (STOP.has(text[i + 1]) || CLOSE.has(text[i + 1]))) {
        buf += text[i + 1];
        i += 1;
      }
      raw.push(buf);
      buf = '';
    }
  }
  if (buf.trim()) raw.push(buf);
  const out: string[] = [];
  for (const s of raw) {
    for (const piece of splitLongSentence(s.trim())) {
      const t = piece.trim();
      if (t) out.push(t);
    }
  }
  return out;
}

/** 清洗粘贴文本：统一换行、去不可见字符、压空格、去空行 */
export function cleanRawText(raw: string): string[] {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t\u3000]+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * 解析粘贴的文章：
 * - 第一行短且不像句子 → 当标题，其余为正文
 * - 段落按行；只有一段且很长时，按每 4 句拆成自然段，方便「上一段 / 下一段」
 */
export function parseArticle(raw: string): ParsedArticle | null {
  const lines = cleanRawText(raw);
  if (!lines.length) return null;

  let title = '';
  let bodyLines = lines;
  const first = lines[0];
  const looksLikeTitle =
    lines.length > 1 && first.length <= 26 && !/[。！？!?，,；;：:]$/.test(first) && !/[。！？!?]/.test(first);
  if (looksLikeTitle) {
    title = first.replace(/^[#\s]+/, '').slice(0, 60);
    bodyLines = lines.slice(1);
  }

  let paragraphs = bodyLines;
  let sentenceGroups: string[][] = paragraphs.map(splitSentences);

  // 一段到底的长文本：按 4 句分段
  const flat = sentenceGroups.flat();
  if (paragraphs.length <= 1 && flat.length > 4) {
    const groups: string[][] = [];
    for (let i = 0; i < flat.length; i += 4) groups.push(flat.slice(i, i + 4));
    sentenceGroups = groups;
    paragraphs = groups.map((g) => g.join(''));
  } else {
    // 过滤掉没有句子的段落
    const keepP: string[] = [];
    const keepG: string[][] = [];
    sentenceGroups.forEach((g, i) => {
      if (g.length) {
        keepP.push(paragraphs[i]);
        keepG.push(g);
      }
    });
    paragraphs = keepP;
    sentenceGroups = keepG;
  }

  const sentences: Sentence[] = [];
  let start = 0;
  sentenceGroups.forEach((group, p) => {
    group.forEach((t) => {
      sentences.push({ p, t, start });
      start += t.length;
    });
  });

  if (!sentences.length) return null;

  if (!title) {
    const head = sentences[0].t.replace(/\s+/g, '');
    title = head.length > 18 ? `${head.slice(0, 18)}…` : head;
  }

  const charCount = sentences.reduce((n, s) => n + s.t.replace(/\s+/g, '').length, 0);
  return { title, paragraphs, sentences, charCount };
}

/** 给已有的文章（段落数组）快速还原句子表 */
export function sentencesOfParagraphs(paragraphs: string[]): Sentence[] {
  const sentences: Sentence[] = [];
  let start = 0;
  paragraphs.forEach((para, p) => {
    splitSentences(para).forEach((t) => {
      sentences.push({ p, t, start });
      start += t.length;
    });
  });
  return sentences;
}

/** 随机 id（6–64 位字母数字下划线连字符） */
export function genId(): string {
  return `tw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
