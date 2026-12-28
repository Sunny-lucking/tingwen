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
</script>

<template>
  <main class="home">
    <div class="home-in">
      <section class="hero fade-up">
        <h1>把文章粘进来，<br />让耳朵<span class="hl">替你读</span>。</h1>
        <p>公众号、网页、备忘录里的文字，复制就能听</p>
      </section>

      <section class="paste fade-up">
        <div class="paste-ic"><svg class="ic"><use href="#i-paste" /></svg></div>
        <div class="paste-t">在这里粘贴文章内容</div>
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

      <div class="feats fade-up">
        <span><svg class="ic"><use href="#i-volume" /></svg>{{ voiceCount }} 种音色</span>
        <span><svg class="ic"><use href="#i-clock" /></svg>定时关闭</span>
        <span><svg class="ic"><use href="#i-spark" /></svg>断点续听</span>
      </div>

      <section id="recent" class="recent">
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
            <span class="rec-cover" :class="'c' + (i % 4)"><svg class="ic"><use href="#i-doc" /></svg></span>
            <span class="rec-main">
              <span class="rec-t">
                <svg v-if="it.a.saved" class="rec-mark" aria-hidden="true"><use href="#i-bookmark-fill" /></svg>
                <span class="rec-t-text">{{ it.a.title }}</span>
              </span>
              <span class="rec-m">
                <i class="rec-voice" :class="'v-' + it.voiceTone">{{ it.voiceName }}</i>
                <span class="num">{{ it.timeText }}</span>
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
            <p>还没有听过文章</p>
            <span>把上面那段文字粘进来，片刻之后就能听到第一个声音</span>
          </template>
        </div>
      </section>

      <!-- 首页公开文章（v1.12）：所有人保存的文章都在这里，所有人（含未登录）可见可听 -->
      <section id="public" class="recent pub">
        <div class="rec-head">
          <b>大家都在听</b>
          <span class="pub-sub">保存的文章会出现在这里，所有人可见</span>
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
            <span class="rec-cover" :class="'pub-c' + (i % 4)"><svg class="ic"><use href="#i-doc" /></svg></span>
            <span class="rec-main">
              <span class="rec-t">
                <span class="rec-t-text">{{ p.title }}</span>
              </span>
              <span class="rec-m">
                <span class="pub-author">{{ p.authorName || '读者' }}</span>
                <i class="rec-voice" :class="'v-' + voiceById(p.voiceId).tone">{{ voiceById(p.voiceId).name }}</i>
                <span class="num">{{ fmtCount(p.charCount) }} 字 · 约 {{ fmtDurText(estSeconds(p.charCount, p.rate)) }}</span>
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
    </div>

    <PasteSheet v-if="pasteOpen" @close="pasteOpen = false" @confirm="handleText" />
  </main>
</template>

<style scoped>
.home {
  padding: 4px 0 48px;
}
.home-in {
  max-width: 560px;
  margin: 0 auto;
  padding: 0 18px;
}
.hero {
  padding-top: 12px;
}
.hero h1 {
  font-size: 25px;
  line-height: 1.45;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.hero .hl {
  color: var(--brand);
  background: linear-gradient(transparent 70%, var(--brand-soft-2) 0);
  border-radius: 2px;
}
.hero p {
  margin-top: 5px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.paste {
  margin-top: 16px;
  border-radius: 24px;
  padding: 20px 18px 15px;
  text-align: center;
  background: linear-gradient(180deg, #fff6f8, #fff);
  border: 1.5px dashed #ffb3c0;
  position: relative;
  overflow: hidden;
}
.paste::before {
  content: '';
  position: absolute;
  right: -34px;
  top: -34px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: var(--brand-soft);
  opacity: 0.8;
}
.paste::after {
  content: '';
  position: absolute;
  left: -26px;
  bottom: -30px;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: var(--brand-soft);
  opacity: 0.55;
}
.paste > * {
  position: relative;
  z-index: 1;
}
.paste-ic {
  width: 50px;
  height: 50px;
  margin: 0 auto 8px;
  border-radius: 17px;
  background: #fff;
  color: var(--brand);
  display: grid;
  place-items: center;
  box-shadow: 0 8px 18px rgba(255, 43, 78, 0.16), inset 0 0 0 1px var(--brand-soft-2);
}
.paste-ic .ic {
  width: 25px;
  height: 25px;
}
.paste-t {
  font-size: 16.5px;
  font-weight: 700;
}
.paste-s {
  font-size: 12px;
  color: var(--ink-3);
  margin-top: 2px;
}
.paste-btn {
  margin-top: 13px;
  height: 48px;
  width: 100%;
  font-size: 15.5px;
}
.paste-or {
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--ink-3);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex-wrap: wrap;
}
.paste-or i {
  font-style: normal;
  color: var(--line-2);
}
.link-btn {
  color: var(--brand-dark);
  font-weight: 600;
  font-size: 12.5px;
  display: inline-flex;
  align-items: center;
  gap: 1px;
}
.link-btn:hover {
  text-decoration: underline;
}
.link-btn .ic {
  width: 13px;
  height: 13px;
}
.paste-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--brand-dark);
  font-weight: 600;
}

.feats {
  display: flex;
  justify-content: center;
  gap: 7px;
  margin-top: 14px;
  flex-wrap: wrap;
}
.feats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--bg-3);
  font-size: 11.5px;
  color: var(--ink-2);
  font-weight: 500;
}
.feats .ic {
  width: 13px;
  height: 13px;
  color: var(--brand);
}

.rec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 22px;
  padding: 0 2px 8px;
}
.rec-head b {
  font-size: 15px;
  font-weight: 700;
  flex: none;
}
.rec-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: var(--bg-3);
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
  color: var(--ink-3);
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
  background: #fff;
  color: var(--ink);
  box-shadow: 0 2px 6px rgba(20, 20, 30, 0.1);
}
.rec-tabs button.on i {
  color: var(--brand-dark);
  opacity: 1;
}
.rec-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rec {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid var(--line);
  box-shadow: var(--sh1);
  text-align: left;
  width: 100%;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
}
.rec:hover {
  border-color: var(--brand-soft-2);
  box-shadow: var(--sh2);
}
.rec:active {
  transform: scale(0.99);
}
.rec-cover {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex: none;
}
.c0 {
  background: var(--brand-soft);
  color: var(--brand);
}
.c1 {
  background: #fff3e2;
  color: #e08a1e;
}
.c2 {
  background: #e9f6ef;
  color: #109a62;
}
.c3 {
  background: #eaf0ff;
  color: #3a6fd8;
}
.rec-cover .ic {
  width: 22px;
  height: 22px;
}
.rec-main {
  flex: 1;
  min-width: 0;
  display: block;
}
.rec-t {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  font-weight: 600;
  min-width: 0;
}
.rec-mark {
  width: 13px;
  height: 13px;
  color: var(--brand);
  flex: none;
}
.rec-t-text {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rec-m {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--ink-3);
  margin-top: 2px;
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
}
.rec-bar {
  display: block;
  height: 4px;
  border-radius: 2px;
  background: var(--bg-3);
  margin-top: 6px;
  overflow: hidden;
}
.rec-bar i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #ff6b83, var(--brand));
  transition: width 0.4s ease;
}
.rec-remove {
  flex: none;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--bg-3);
  color: var(--ink-3);
  font-size: 11.5px;
  font-weight: 600;
  transition: background 0.15s ease, color 0.15s ease;
}
.rec-remove:hover {
  background: var(--brand-soft);
  color: var(--brand-dark);
}
.rec-play {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
  display: grid;
  place-items: center;
  flex: none;
}
.rec-play .ic {
  width: 15px;
  height: 15px;
  margin-left: 1px;
}
.rec-empty {
  border: 1px dashed var(--line-2);
  border-radius: 18px;
  padding: 26px 18px;
  text-align: center;
}
.rec-empty p {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-2);
}
.rec-empty span {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-3);
}

/* 「大家都在听」公开文章区（v1.12） */
.pub {
  padding-bottom: 8px;
}
.pub-sub {
  font-size: 11.5px;
  color: var(--ink-3);
  text-align: right;
  line-height: 1.4;
}
.pub .rec-head {
  margin-top: 26px;
}
.pub-author {
  font-weight: 600;
  color: var(--ink-2);
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pub-ago {
  margin-left: auto;
  flex: none;
  color: var(--muted);
}
.pub .rec-m {
  gap: 5px;
  min-width: 0;
  white-space: nowrap;
}
.pub .rec-m .num {
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
/* 公开卡片封面：不抢「我的文章」的配色，用淡色描边款 */
.pub-c0 { background: #f3f1ff; color: #6b5bd2; }
.pub-c1 { background: #eef7f2; color: #2e8f69; }
.pub-c2 { background: #fff4ec; color: #d07a2c; }
.pub-c3 { background: #eef3ff; color: #4a72c9; }

@media (min-width: 900px) {
  .home {
    padding-top: 18px;
  }
  .home-in {
    max-width: 620px;
  }
  .hero h1 {
    font-size: 30px;
  }
}
</style>
