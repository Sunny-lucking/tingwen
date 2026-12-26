<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useReaderStore } from '@/stores/reader';
import { useToastStore } from '@/stores/toast';
import { SAMPLE_ARTICLE } from '@/lib/samples';
import { voiceById } from '@/lib/voices';
import { estSeconds, fmtClock, fmtDurText } from '@/lib/text';
import PasteSheet from '@/components/PasteSheet.vue';
import type { Article } from '@/types';

const router = useRouter();
const reader = useReaderStore();
const toast = useToastStore();

const pasteOpen = ref(false);
const pasteHint = ref('');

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

function openRecent(a: Article) {
  const opened = reader.openFromList(a.id);
  if (!opened) {
    toast.push('这篇文章打不开了，换一篇试试', 'error');
    return;
  }
  void router.push('/player');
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
        <span><svg class="ic"><use href="#i-volume" /></svg>12 种音色</span>
        <span><svg class="ic"><use href="#i-clock" /></svg>定时关闭</span>
        <span><svg class="ic"><use href="#i-spark" /></svg>断点续听</span>
      </div>

      <section id="recent" class="recent">
        <div class="rec-head">
          <b>最近收听</b>
          <span v-if="recent.length" class="muted tiny">共 {{ recent.length }} 篇</span>
        </div>

        <div v-if="recent.length" class="rec-list">
          <button v-for="(it, i) in recent" :key="it.a.id" type="button" class="rec" @click="openRecent(it.a)">
            <span class="rec-cover" :class="'c' + (i % 4)"><svg class="ic"><use href="#i-doc" /></svg></span>
            <span class="rec-main">
              <span class="rec-t">{{ it.a.title }}</span>
              <span class="rec-m">
                <i class="rec-voice" :class="'v-' + it.voiceTone">{{ it.voiceName }}</i>
                <span class="num">{{ it.timeText }}</span>
              </span>
              <span class="rec-bar"><i :style="{ width: Math.round(it.pct * 100) + '%' }"></i></span>
            </span>
            <span class="rec-play" aria-hidden="true"><svg class="ic"><use href="#i-play" /></svg></span>
          </button>
        </div>

        <div v-else class="rec-empty">
          <p>还没有听过文章</p>
          <span>把上面那段文字粘进来，片刻之后就能听到第一个声音</span>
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
  align-items: baseline;
  justify-content: space-between;
  margin-top: 22px;
  padding: 0 2px 8px;
}
.rec-head b {
  font-size: 15px;
  font-weight: 700;
}
.tiny {
  font-size: 12px;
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
  display: block;
  font-size: 14px;
  font-weight: 600;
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
