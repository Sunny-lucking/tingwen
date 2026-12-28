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
  timeText: string;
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
    return {
      a,
      voiceName: v.name,
      voiceTone: v.tone,
      pct,
      timeText: pct > 0.001 ? `${fmtClock(curSec)} / ${fmtClock(totalSec)}` : `约 ${fmtDurText(totalSec)}`,
    };
  }),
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

/** 书本目录序号：01、02… */
function chapterNo(i: number): string {
  return String(i + 1).padStart(2, '0');
}

/** 书本页脚：共几篇 · 大约能听多久 */
const bookMeta = computed(() => {
  if (!reader.recent.length) return '还是空白的一本';
  const total = reader.recent.reduce((sum, a) => sum + estSeconds(a.charCount, a.rate || 1), 0);
  const dur = total >= 3600 ? `${Math.floor(total / 3600)} 小时 ${Math.round((total % 3600) / 60)} 分` : fmtDurText(total);
  return `${reader.recent.length} 篇 · 约 ${dur}`;
});
</script>

<template>
  <main class="home">
    <div class="home-in">
      <!-- 第 1 页：文章列表，做成一本摊开的朗读本（目录页）；点开任意一篇翻到第 2 页朗读页 -->
      <article class="book">
        <span class="book-spine" aria-hidden="true"></span>

        <header class="hero fade-up">
          <div class="bk-kicker">听文 · 第 1 页 · 目录</div>
          <h1>我的朗读本</h1>
          <p>把文章粘进来，让耳朵替你读；点开一篇，翻到第 2 页就是朗读页</p>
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

          <div v-if="list.length" class="rec-list">
            <div
              v-for="(it, i) in list"
              :key="it.a.id"
              class="rec"
              role="button"
              tabindex="0"
              @click="openRecent(it.a)"
              @keydown.enter="openRecent(it.a)"
            >
              <span class="rec-no num">{{ chapterNo(i) }}</span>
              <span class="rec-main">
                <span class="rec-t">
                  <svg v-if="it.a.saved" class="rec-mark" aria-hidden="true"><use href="#i-bookmark-fill" /></svg>
                  <span class="rec-t-text">{{ it.a.title }}</span>
                  <span class="rec-leader" aria-hidden="true"></span>
                  <span class="rec-dur num">{{ it.timeText }}</span>
                </span>
                <span class="rec-m">
                  <i class="rec-voice" :class="'v-' + it.voiceTone">{{ it.voiceName }}</i>
                </span>
                <span class="rec-bar"><i :style="{ width: Math.round(it.pct * 100) + '%' }"></i></span>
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
              <button class="rec-play" type="button" :aria-label="`收听《${it.a.title}》`" @click.stop="openRecent(it.a)">
                <svg class="ic"><use href="#i-play" /></svg>
              </button>
            </div>
          </div>

          <div v-else class="rec-empty">
            <template v-if="tab === 'saved'">
              <p>还没有保存的文章</p>
              <span>在朗读设置或播放页点「保存文章」，保存后会公开到下方「大家都在听」，想听的时候随时回来找它</span>
            </template>
            <template v-else>
              <p>这一页还是空白的</p>
              <span>把上面那段文字粘进来，片刻之后就能听到第一个声音</span>
            </template>
          </div>
        </section>

        <!-- 公开文章（v1.12）：所有人保存的文章都在这里，所有人（含未登录）可见可听 -->
        <section id="public" class="recent pub book-chapter">
          <div class="rec-head">
            <b>大家都在听</b>
            <span class="pub-sub">所有人的书页 · 所有人可见</span>
          </div>

          <div v-if="reader.publicList.length" class="rec-list">
            <div
              v-for="(p, i) in reader.publicList"
              :key="p.id"
              class="rec pub-rec"
              role="button"
              tabindex="0"
              @click="openPublic(p)"
              @keydown.enter="openPublic(p)"
            >
              <span class="rec-no num">{{ chapterNo(i) }}</span>
              <span class="rec-main">
                <span class="rec-t">
                  <span class="rec-t-text">{{ p.title }}</span>
                  <span class="rec-leader" aria-hidden="true"></span>
                  <span class="rec-dur num">{{ fmtCount(p.charCount) }} 字</span>
                </span>
                <span class="rec-m">
                  <span class="pub-author">{{ p.authorName || '读者' }}</span>
                  <i class="rec-voice" :class="'v-' + voiceById(p.voiceId).tone">{{ voiceById(p.voiceId).name }}</i>
                  <span class="num">约 {{ fmtDurText(estSeconds(p.charCount, p.rate)) }}</span>
                  <span class="pub-ago">{{ agoText(p.publishedAt) }}</span>
                </span>
              </span>
              <button class="rec-play" type="button" :aria-label="`收听《${p.title}》`" @click.stop="openPublic(p)">
                <svg class="ic"><use href="#i-play" /></svg>
              </button>
            </div>
          </div>

          <div v-else class="rec-empty">
            <p>还没有人公开文章</p>
            <span>在朗读设置或播放页点「保存文章」，它就会出现在这里，所有人都能听</span>
          </div>
        </section>

        <footer class="book-foot">
          <span class="bk-kicker">— {{ bookMeta }} —</span>
          <span class="book-foot-hint">点开任意一篇，翻到第 2 页朗读</span>
        </footer>
      </article>
    </div>

    <PasteSheet v-if="pasteOpen" @close="pasteOpen = false" @confirm="handleText" />
  </main>
</template>

<style scoped>
/* 首页 = 第 1 页「朗读本」目录：米色纸页 + 书脊 + 衬线标题 + 虚线引导的目录行 */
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

/* ---------- 目录章节 ---------- */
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

/* 目录行：序号 + 衬线标题 + 虚线引导 + 时长（像书页目录） */
.rec-list {
  display: flex;
  flex-direction: column;
}
.rec {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 4px 10px;
  border: none;
  border-bottom: 1px dashed #e7dcc8;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}
.rec:last-child {
  border-bottom: none;
}
.rec:hover {
  background: rgba(255, 240, 235, 0.55);
}
.rec:active {
  background: rgba(255, 230, 225, 0.65);
}
.rec-no {
  flex: none;
  width: 28px;
  font-size: 13.5px;
  font-weight: 700;
  color: #b5a184;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}
.rec-main {
  flex: 1;
  min-width: 0;
  display: block;
}
.rec-t {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
}
.rec-mark {
  width: 12px;
  height: 12px;
  color: var(--brand);
  flex: none;
  transform: translateY(1px);
}
.rec-t-text {
  min-width: 0;
  max-width: 82%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: var(--serif);
  font-weight: 700;
  color: var(--paper-ink);
  transition: color 0.15s ease;
}
.rec:hover .rec-t-text {
  color: var(--brand-dark);
}
.rec-leader {
  flex: 1 1 10px;
  min-width: 10px;
  height: 0;
  align-self: center;
  border-bottom: 1.6px dotted #cbb999;
}
.rec-dur {
  flex: none;
  font-size: 11px;
  color: var(--paper-ink-3);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.rec-m {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 3px;
  font-size: 11px;
  color: var(--paper-ink-3);
  min-width: 0;
  font-variant-numeric: tabular-nums;
}
.rec-voice {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 600;
  font-style: normal;
  flex: none;
}
.rec-bar {
  display: block;
  height: 3px;
  border-radius: 2px;
  background: #efe5d3;
  margin-top: 6px;
  overflow: hidden;
}
.rec-bar i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #ff8d7a, var(--brand));
  transition: width 0.4s ease;
}
.rec-remove {
  flex: none;
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  background: #f3ebdc;
  color: var(--paper-ink-2);
  font-size: 11px;
  font-weight: 600;
  transition: background 0.15s ease, color 0.15s ease;
}
.rec-remove:hover {
  background: var(--brand-soft);
  color: var(--brand-dark);
}
.rec-play {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
  display: grid;
  place-items: center;
  transition: background 0.15s ease, color 0.15s ease;
}
.rec:hover .rec-play {
  background: var(--brand);
  color: #fff;
}
.rec-play .ic {
  width: 13px;
  height: 13px;
  margin-left: 1px;
}
.rec-empty {
  border: 1px dashed #e2d5bd;
  border-radius: 14px;
  padding: 22px 16px;
  margin-top: 10px;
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

/* 「大家都在听」章节 */
.pub-sub {
  font-size: 11px;
  color: var(--paper-ink-3);
  text-align: right;
  line-height: 1.4;
}
.pub-author {
  font-weight: 600;
  color: var(--paper-ink-2);
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: none;
}
.pub-ago {
  margin-left: auto;
  flex: none;
  color: #b3a58d;
}
.pub .rec-m {
  gap: 5px;
  white-space: nowrap;
}
.pub .rec-m .num {
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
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
}
</style>
