<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useReaderStore } from '@/stores/reader';
import { useToastStore } from '@/stores/toast';
import { SAMPLE_ARTICLE } from '@/lib/samples';
import { availableVoices, voiceById } from '@/lib/voices';
import { estSeconds, fmtClock, fmtCount, fmtDurText } from '@/lib/text';
import PasteSheet from '@/components/PasteSheet.vue';
import type { Article } from '@/types';

const router = useRouter();
const reader = useReaderStore();
const toast = useToastStore();

const pasteOpen = ref(false);
const pasteHint = ref('');
const voiceCount = computed(() => availableVoices.value.length);
/** 文章列表筛选：全部 / 已保存 */
const tab = ref<'all' | 'saved'>('all');

interface RecentItem {
  a: Article;
  voiceName: string;
  voiceTone: string;
  pct: number;
  finished: boolean;
  timeText: string;
  cover: CoverInfo;
}

// ============================== 书架：给每篇文章生成一张「书封」 ==============================
interface CoverInfo {
  cls: string;
  style: Record<string, string>;
  /** 竖排版式用：书名取前 7 个字 */
  shortTitle: string;
  /** 封面上显示的书名（竖排版用短书名，其余用完整标题 CSS 截断） */
  title: string;
  glyph: string;
}

/** 8 套书封配色（渐变底 + 墨色），按文章 id 哈希稳定取一套；同一篇每次打开封面一样 */
const COVER_THEMES = [
  { bg: 'linear-gradient(155deg, #ff8d7a 0%, #ff2b4e 100%)', ink: '#fff' },
  { bg: 'linear-gradient(155deg, #41506b 0%, #1b2230 100%)', ink: '#f3e9d2' },
  { bg: 'linear-gradient(155deg, #8fc1a9 0%, #2f6b55 100%)', ink: '#fffbe9' },
  { bg: 'linear-gradient(155deg, #f3c77d 0%, #c9772f 100%)', ink: '#fffaf0' },
  { bg: 'linear-gradient(155deg, #c9adea 0%, #6a4b9e 100%)', ink: '#fff' },
  { bg: 'linear-gradient(155deg, #a2d2ec 0%, #3d7ea6 100%)', ink: '#fff' },
  { bg: 'linear-gradient(155deg, #f5dcd6 0%, #c08e81 100%)', ink: '#432a22' },
  { bg: 'linear-gradient(155deg, #5d646e 0%, #24272d 100%)', ink: '#f2ead6' },
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function coverInfo(title: string, seed: string): CoverInfo {
  const h = hashStr(`${seed}|${title}`);
  const theme = COVER_THEMES[h % COVER_THEMES.length];
  const layout = (h >> 4) % 3; // 0 横排大字 1 竖排线装风 2 居中细字 + 水印
  const clean = title.replace(/\s+/g, '') || '未命名';
  const shortTitle = clean.length > 7 ? `${clean.slice(0, 6)}…` : clean;
  // 封面上的书名：长标题截到 12 字以内（完整标题在封面下方展示）
  const coverTitle = clean.length > 12 ? `${clean.slice(0, 11)}…` : clean;
  return {
    cls: `cv-${layout}`,
    style: { '--cv-bg': theme.bg, '--cv-ink': theme.ink },
    shortTitle,
    title: layout === 1 ? shortTitle : coverTitle,
    glyph: clean.slice(0, 1),
  };
}

const recent = computed<RecentItem[]>(() =>
  reader.recent.map((a) => {
    const v = voiceById(a.voiceId);
    const ss = reader.sentencesFor(a);
    const total = Math.max(1, ss.length);
    const idx = Math.min(Math.max(0, a.progress || 0), total - 1);
    const s = ss[idx];
    const chars = Math.max(1, a.charCount || 1);
    const pct = s ? Math.min(1, s.start / chars) : 0;
    const totalSec = estSeconds(a.charCount, a.rate);
    const curSec = Math.round(pct * totalSec);
    const finished = !!a.finished || pct >= 0.995;
    return {
      a,
      voiceName: v.name,
      voiceTone: v.tone,
      pct,
      finished,
      timeText: finished ? `已听完 · ${fmtClock(totalSec)}` : pct > 0.001 ? `${fmtClock(curSec)} / ${fmtClock(totalSec)}` : `约 ${fmtDurText(totalSec)}`,
      cover: coverInfo(a.title, a.id),
    };
  }),
);

/** 公开书架（大家都在听）的展示项：书封 + 音色 + 时长 */
const pubView = computed(() =>
  reader.publicList.map((p) => ({
    p,
    voice: voiceById(p.voiceId),
    cover: coverInfo(p.title, p.id),
    durText: `约 ${fmtDurText(estSeconds(p.charCount, p.rate))}`,
  })),
);

function handleText(text: string) {
  pasteHint.value = '';
  const ok = reader.createDraft(text);
  if (!ok) {
    pasteHint.value = '内容太短了，再多粘一点（至少 30 字）';
    return;
  }
  pasteOpen.value = false;
  void router.push('/setup');
}

async function pasteFromClipboard() {
  pasteHint.value = '';
  try {
    if (!navigator.clipboard?.readText) throw new Error('unsupported');
    const text = await navigator.clipboard.readText();
    if (!text || !text.trim()) {
      pasteHint.value = '剪贴板里没有文字，点「手动粘贴」把文字粘进来吧';
      return;
    }
    handleText(text);
  } catch {
    // 浏览器不允许读剪贴板（非 HTTPS / 未授权）：直接打开手动粘贴面板
    pasteHint.value = '没能读取剪贴板，已为你打开手动粘贴';
    pasteOpen.value = true;
  }
}

function useSample() {
  handleText(SAMPLE_ARTICLE);
}

const savedCount = computed(() => reader.articles.filter((a) => a.saved).length);
const list = computed(() => (tab.value === 'saved' ? recent.value.filter((it) => it.a.saved) : recent.value));

function openRecent(a: Article) {
  const opened = reader.openFromList(a.id);
  if (!opened) {
    toast.push('这篇文章打不开了，换一篇试试', 'error');
    return;
  }
  void router.push('/player');
}

/** 已保存列表里点「移除」：听过的取消保存（收听记录还在「全部」），没听过的直接移出文章库 */
function removeSaved(it: RecentItem, e: Event) {
  e.stopPropagation();
  const r = reader.removeSaved(it.a.id);
  if (r === 'unsaved') toast.push('已取消保存，已从首页撤下，收听记录还在「全部」里', 'info');
  else if (r === 'removed') toast.push('已移出文章库', 'info');
}

// 「大家都在听」：进首页就拉一次公开列表（所有人可见，含未登录）
onMounted(() => {
  void reader.loadPublicArticles();
});

/** 打开一篇公开文章：取正文 → 建本地副本 → 直接开始朗读 */
async function openPublic(p: { id: string; title: string }) {
  const a = await reader.openPublicArticle(p.id);
  if (!a) {
    toast.push('这篇文章已下架或不存在', 'error');
    return;
  }
  void router.push('/player');
}

/** 公开卡片上的「多久前」 */
function agoText(ts: number): string {
  const diff = Date.now() - (ts || 0);
  if (!ts || diff < 0) return '刚刚';
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} 天前` : `${Math.floor(d / 30)} 个月前`;
}

/** 书本页脚：共几篇 · 大约能听多久 */
const bookMeta = computed(() => {
  if (!reader.recent.length) return '书架还空着';
  const total = reader.recent.reduce((sum, a) => sum + estSeconds(a.charCount, a.rate || 1), 0);
  const dur = total >= 3600 ? `${Math.floor(total / 3600)} 小时 ${Math.round((total % 3600) / 60)} 分` : fmtDurText(total);
  return `${reader.recent.length} 本 · 约 ${dur}`;
});
</script>

<template>
  <main class="home">
    <div class="home-in">
      <article class="book">
        <span class="book-spine" aria-hidden="true"></span>

        <header class="hero fade-up">
          <div class="bk-kicker">听文 · 第 1 页 · 书架</div>
          <h1>我的朗读本</h1>
          <p>把文章收进书架，点开一本封面，翻到第 2 页就是朗读页</p>
        </header>

        <div class="feats fade-up">
          <span><svg class="ic"><use href="#i-volume" /></svg>{{ voiceCount }} 种音色</span>
          <span><svg class="ic"><use href="#i-clock" /></svg>定时关闭</span>
          <span><svg class="ic"><use href="#i-spark" /></svg>断点续听</span>
        </div>

        <section class="paste fade-up">
          <div class="paste-ic"><svg class="ic"><use href="#i-paste" /></svg></div>
          <div class="paste-t">夹一页新文章进来</div>
          <div class="paste-s">自动去掉广告、排版和乱码，只留正文</div>
          <button class="btn-pri paste-btn" type="button" @click="pasteFromClipboard">
            <svg class="ic"><use href="#i-paste" /></svg>从剪贴板粘贴
          </button>
          <div class="paste-or">
            <span>或</span>
            <button class="link-btn" type="button" @click="pasteOpen = true">手动粘贴</button>
            <i>·</i>
            <button class="link-btn" type="button" @click="useSample">
              试试示例文章<svg class="ic"><use href="#i-chev-r" /></svg>
            </button>
          </div>
          <p v-if="pasteHint" class="paste-hint">{{ pasteHint }}</p>
        </section>

        <!-- 我的书架：像书架 App 一样 3 列书封网格，封面下是书名 -->
        <section id="recent" class="recent book-chapter">
          <div class="rec-head">
            <b>我的文章</b>
            <div class="rec-tabs" role="tablist" aria-label="文章筛选">
              <button type="button" role="tab" :aria-selected="tab === 'all'" :class="{ on: tab === 'all' }" @click="tab = 'all'">
                全部<i>{{ recent.length }}</i>
              </button>
              <button type="button" role="tab" :aria-selected="tab === 'saved'" :class="{ on: tab === 'saved' }" @click="tab = 'saved'">
                已保存<i>{{ savedCount }}</i>
              </button>
            </div>
          </div>

          <div v-if="list.length" class="shelf">
            <div
              v-for="it in list"
              :key="it.a.id"
              class="rec shelf-item"
              role="button"
              tabindex="0"
              :aria-label="`翻开《${it.a.title}》`"
              @click="openRecent(it.a)"
              @keydown.enter="openRecent(it.a)"
            >
              <div class="cover" :class="it.cover.cls" :style="it.cover.style" aria-hidden="true">
                <span class="cv-spine"></span>
                <span class="cv-glyph">{{ it.cover.glyph }}</span>
                <span class="cv-title">{{ it.cover.title }}</span>
                <span class="cv-imprint">听文 · 朗读本</span>
                <span v-if="it.finished" class="cv-badge">听完</span>
                <svg v-if="it.a.saved" class="cv-mark" aria-hidden="true"><use href="#i-bookmark-fill" /></svg>
                <span v-if="it.pct > 0.001 && !it.finished" class="cv-prog"><i :style="{ width: Math.round(it.pct * 100) + '%' }"></i></span>
              </div>
              <span class="rec-t">
                <span class="rec-t-text">{{ it.a.title }}</span>
              </span>
              <span class="rec-m">
                <i class="rec-voice" :class="'v-' + it.voiceTone">{{ it.voiceName }}</i>
                <span class="num rec-dur">{{ it.timeText }}</span>
              </span>
              <button
                v-if="tab === 'saved'"
                class="rec-remove"
                type="button"
                :aria-label="`移除已保存的《${it.a.title}》`"
                @click="removeSaved(it, $event)"
              >
                移除
              </button>
            </div>
          </div>

          <div v-else class="rec-empty">
            <template v-if="tab === 'saved'">
              <p>书架这一格还空着</p>
              <span>在朗读设置或播放页点「保存文章」，保存后会公开到下方「大家都在听」，想听的时候随时回来找它</span>
            </template>
            <template v-else>
              <p>书架还是空的</p>
              <span>把上面那段文字粘进来，片刻之后就能听到第一个声音</span>
            </template>
          </div>
        </section>

        <!-- 公开书架（v1.12）：所有人保存的文章都在这里，所有人（含未登录）可见可听 -->
        <section id="public" class="recent pub book-chapter">
          <div class="rec-head">
            <b>大家都在听</b>
            <span class="pub-sub">所有人的书架 · 所有人可见</span>
          </div>

          <div v-if="pubView.length" class="shelf">
            <div
              v-for="v in pubView"
              :key="v.p.id"
              class="rec shelf-item pub-rec"
              role="button"
              tabindex="0"
              :aria-label="`翻开《${v.p.title}》`"
              @click="openPublic(v.p)"
              @keydown.enter="openPublic(v.p)"
            >
              <div class="cover" :class="v.cover.cls" :style="v.cover.style" aria-hidden="true">
                <span class="cv-spine"></span>
                <span class="cv-glyph">{{ v.cover.glyph }}</span>
                <span class="cv-title">{{ v.cover.title }}</span>
                <span class="cv-imprint">{{ v.p.authorName || '读者' }} · 分享</span>
              </div>
              <span class="rec-t">
                <span class="rec-t-text">{{ v.p.title }}</span>
              </span>
              <span class="rec-m">
                <span class="pub-author">{{ v.p.authorName || '读者' }}</span>
                <i class="rec-voice" :class="'v-' + v.voice.tone">{{ v.voice.name }}</i>
              </span>
              <span class="pub-sub2 num">{{ fmtCount(v.p.charCount) }} 字 · {{ v.durText }} · {{ agoText(v.p.publishedAt) }}</span>
            </div>
          </div>

          <div v-else class="rec-empty">
            <p>别人的书架还空着</p>
            <span>在朗读设置或播放页点「保存文章」，它就会出现在这里，所有人都能听</span>
          </div>
        </section>

        <footer class="book-foot">
          <span class="bk-kicker">— {{ bookMeta }} —</span>
          <span class="book-foot-hint">点开任意一本封面，翻到第 2 页朗读</span>
        </footer>
      </article>
    </div>

    <PasteSheet v-if="pasteOpen" @close="pasteOpen = false" @confirm="handleText" />
  </main>
</template>

<style scoped>
/* 首页 = 第 1 页「朗读本」书架：纸页底 + 书脊；文章按书架 App 那样 3 列书封网格排列，封面下是书名 */
.home {
  --paper: #fffdf8;
  --paper-desk: #f6f1e6;
  --paper-line: #eadfcb;
  --paper-ink: #33291d;
  --paper-ink-2: #6f614c;
  --paper-ink-3: #9a8a70;
  --serif: 'Songti SC', 'Noto Serif SC', 'Source Han Serif SC', 'STSong', 'SimSun', serif;
  padding: 12px 0 48px;
  background: var(--paper-desk);
}
.home-in {
  max-width: 560px;
  margin: 0 auto;
  padding: 0 16px;
}

/* ---------- 摊开的书页 ---------- */
.book {
  position: relative;
  background: var(--paper);
  border: 1px solid var(--paper-line);
  border-radius: 18px 22px 22px 18px;
  padding: 22px 16px 16px 28px;
  box-shadow: 0 1px 0 #efe6d6, 0 2px 0 #f3ecde, 0 16px 34px rgba(96, 74, 42, 0.14);
}
.book::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 22px;
  border-radius: 18px 0 0 18px;
  background: linear-gradient(90deg, rgba(120, 90, 50, 0.13), rgba(120, 90, 50, 0));
  pointer-events: none;
}
.book-spine {
  position: absolute;
  left: 11px;
  top: 14px;
  bottom: 14px;
  width: 0;
  border-left: 1.5px dashed #d9cbb2;
  opacity: 0.9;
  pointer-events: none;
}

.hero {
  padding-top: 2px;
}
.bk-kicker {
  font-size: 10.5px;
  letter-spacing: 0.18em;
  color: var(--paper-ink-3);
  font-weight: 600;
}
.hero h1 {
  margin-top: 6px;
  font-family: var(--serif);
  font-size: 27px;
  line-height: 1.3;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: var(--paper-ink);
}
.hero p {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--paper-ink-3);
}

/* 卖点小印签 */
.feats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.feats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  background: #f4ecdd;
  font-size: 11px;
  color: var(--paper-ink-2);
  font-weight: 500;
}
.feats .ic {
  width: 12px;
  height: 12px;
  color: var(--brand);
}

/* 夹页：把新文章夹进本子 */
.paste {
  margin-top: 14px;
  padding: 12px 12px 11px;
  border-radius: 14px;
  border: 1.5px dashed #f0b6bd;
  background: #fff8f5;
  display: grid;
  grid-template-columns: 38px 1fr;
  column-gap: 10px;
  row-gap: 1px;
  align-items: center;
  text-align: left;
}
.paste-ic {
  grid-row: 1 / span 2;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: var(--brand-soft);
  color: var(--brand);
  display: grid;
  place-items: center;
}
.paste-ic .ic {
  width: 18px;
  height: 18px;
}
.paste-t {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--paper-ink);
}
.paste-s {
  font-size: 11px;
  color: var(--paper-ink-3);
}
.paste-btn {
  grid-column: 1 / -1;
  margin-top: 9px;
  height: 40px;
  border-radius: 12px;
  font-size: 13.5px;
}
.paste-or {
  grid-column: 1 / -1;
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--paper-ink-3);
}
.paste-or .link-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--brand-dark);
  font-weight: 600;
  font-size: 12.5px;
}
.paste-or .link-btn .ic {
  width: 12px;
  height: 12px;
}
.paste-or i {
  font-style: normal;
  color: #d5c7ae;
}
.paste-hint {
  grid-column: 1 / -1;
  margin: 7px 2px 0;
  font-size: 11.5px;
  color: #c0392b;
  text-align: center;
}

/* ---------- 书架章节头 ---------- */
.book-chapter {
  margin-top: 16px;
}
.rec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 2px 8px;
  border-bottom: 1px solid var(--paper-line);
}
.rec-head b {
  font-family: var(--serif);
  font-size: 16px;
  font-weight: 700;
  color: var(--paper-ink);
  letter-spacing: 0.04em;
  flex: none;
}
.rec-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: #f1e8d8;
}
.rec-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--paper-ink-3);
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}
.rec-tabs button i {
  font-style: normal;
  font-size: 11px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}
.rec-tabs button.on {
  background: var(--paper);
  color: var(--paper-ink);
  box-shadow: 0 1px 4px rgba(90, 70, 40, 0.18);
}
.rec-tabs button.on i {
  color: var(--brand-dark);
  opacity: 1;
}

/* ---------- 书架：3 列书封网格 ---------- */
.shelf {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 18px;
  padding-top: 14px;
}
.shelf-item {
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  text-align: left;
  cursor: pointer;
}

/* 书封：3:4.1 竖版封面，左侧压一道书脊暗边 */
.cover {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4.1;
  border-radius: 9px;
  overflow: hidden;
  background: var(--cv-bg, #ddd);
  color: var(--cv-ink, #fff);
  box-shadow: 0 5px 12px rgba(70, 50, 25, 0.2), 0 1px 2px rgba(70, 50, 25, 0.14);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 11px 9px 7px 12px;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.shelf-item:hover .cover,
.shelf-item:active .cover {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(70, 50, 25, 0.24);
}
.cv-spine {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.26), rgba(0, 0, 0, 0));
  pointer-events: none;
}
.cv-glyph {
  position: absolute;
  right: -8px;
  bottom: -16px;
  font-family: var(--serif);
  font-size: 88px;
  line-height: 1;
  font-weight: 800;
  opacity: 0.14;
  pointer-events: none;
}
.cv-title {
  position: relative;
  z-index: 1;
  font-family: var(--serif);
  font-weight: 800;
  font-size: 13.5px;
  line-height: 1.36;
  letter-spacing: 0.02em;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
  margin-top: 4px;
  padding-right: 2px;
  word-break: break-all;
}
.cv-imprint {
  position: relative;
  z-index: 1;
  font-size: 8.5px;
  letter-spacing: 0.12em;
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-top: 6px;
}
/* 版式 1：竖排书名（线装书感） */
.cover.cv-1 {
  align-items: flex-end;
  padding-right: 9px;
  padding-bottom: 8px;
}
.cover.cv-1 .cv-title {
  writing-mode: vertical-rl;
  text-orientation: upright;
  display: block;
  -webkit-line-clamp: unset;
  font-size: 15px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  max-height: 100%;
  margin-top: 0;
  padding-right: 0;
  word-break: normal;
}
.cover.cv-1 .cv-imprint {
  align-self: flex-start;
  margin-top: auto;
  padding-top: 0;
  max-width: 60px;
}
.cover.cv-1 .cv-glyph {
  left: 2px;
  right: auto;
  bottom: -8px;
  font-size: 64px;
}
/* 版式 2：顶部细字 + 居中书名 + 大水印 */
.cover.cv-2 {
  justify-content: flex-start;
  padding-top: 16px;
}
.cover.cv-2 .cv-title {
  -webkit-line-clamp: 3;
  font-size: 13px;
  text-align: left;
}
.cv-badge {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
  padding: 2px 7px;
  border-radius: 0 9px 0 8px;
  background: #f0a020;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: 0 1px 3px rgba(120, 70, 0, 0.25);
}
.cv-mark {
  position: absolute;
  top: 5px;
  left: 8px;
  z-index: 2;
  width: 13px;
  height: 13px;
  color: #fff;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.3));
}
.cv-prog {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: rgba(255, 255, 255, 0.28);
}
.cv-prog i {
  display: block;
  height: 100%;
  background: #fff;
}

/* 封面下方：书名（最多两行）+ 音色 + 时长 */
.rec-t {
  display: block;
  margin-top: 7px;
  min-width: 0;
}
.rec-t-text {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--paper-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.15s ease;
}
.shelf-item:hover .rec-t-text {
  color: var(--brand-dark);
}
.rec-m {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  min-width: 0;
  font-size: 10.5px;
  color: var(--paper-ink-3);
  font-variant-numeric: tabular-nums;
}
.rec-voice {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 9.5px;
  font-weight: 600;
  font-style: normal;
  flex: none;
}
.rec-dur {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rec-remove {
  align-self: flex-start;
  margin-top: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: #f3ebdc;
  color: var(--paper-ink-2);
  font-size: 10.5px;
  font-weight: 600;
}
.rec-remove:hover {
  background: var(--brand-soft);
  color: var(--brand-dark);
}

.rec-empty {
  border: 1px dashed #e2d5bd;
  border-radius: 14px;
  padding: 22px 16px;
  margin-top: 12px;
  text-align: center;
  background: rgba(255, 255, 255, 0.55);
}
.rec-empty p {
  font-family: var(--serif);
  font-size: 14.5px;
  font-weight: 600;
  color: var(--paper-ink-2);
}
.rec-empty span {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--paper-ink-3);
  line-height: 1.7;
}

/* 「大家都在听」书架 */
.pub-sub {
  font-size: 11px;
  color: var(--paper-ink-3);
  text-align: right;
  line-height: 1.4;
}
.pub-author {
  font-weight: 600;
  color: var(--paper-ink-2);
  max-width: 64px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: none;
}
.pub-sub2 {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: #b3a58d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 书页脚注 */
.book-foot {
  margin-top: 20px;
  padding-top: 12px;
  border-top: 1px solid var(--paper-line);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.book-foot-hint {
  font-size: 11px;
  color: #a3927a;
  letter-spacing: 0.02em;
}

@media (min-width: 900px) {
  .home {
    padding-top: 18px;
  }
  .home-in {
    max-width: 640px;
  }
  .hero h1 {
    font-size: 31px;
  }
  .shelf {
    column-gap: 18px;
    row-gap: 22px;
  }
  .cover .cv-title {
    font-size: 14.5px;
  }
  .cover.cv-1 .cv-title {
    font-size: 16px;
  }
}
</style>
