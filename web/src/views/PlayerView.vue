<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { HeaderActions } from '@peigexing/auth-kit/vue';
import { useReaderStore } from '@/stores/reader';
import { useToastStore } from '@/stores/toast';
import { fmtClock, fmtCount, fmtDurText, rateLabel } from '@/lib/text';
import VoiceSheet from '@/components/VoiceSheet.vue';
import TimerSheet from '@/components/TimerSheet.vue';
import SpeedSheet from '@/components/SpeedSheet.vue';

const router = useRouter();
const reader = useReaderStore();
const toast = useToastStore();

const a = computed(() => reader.current);
const voice = computed(() => reader.voice);
const totalSec = computed(() => reader.totalSec);

/** 段落 → 句子（带全文序号 i，用来判断已读 / 当前 / 未读） */
const paras = computed(() => {
  const out: { sents: { i: number; t: string }[] }[] = [];
  reader.sentences.forEach((s, i) => {
    if (!out[s.p]) out[s.p] = { sents: [] };
    out[s.p].sents.push({ i, t: s.t });
  });
  return out.filter(Boolean);
});
const curPara = computed(() => reader.sentences[reader.currentIndex]?.p ?? 0);
const recentIndex = computed(() => {
  const i = reader.recent.findIndex((x) => x.id === a.value?.id);
  return i < 0 ? 1 : i + 1;
});
const rateText = computed(() => rateLabel(reader.rate));
const timerChipText = computed(() => {
  if (reader.timerMode === 'minutes') return `定时关闭 · 剩 ${fmtClock(reader.timerRemainingMs / 1000)}`;
  if (reader.timerMode === 'end') return '定时关闭 · 播完停';
  return '定时关闭';
});
const showPause = computed(() => reader.playing && !reader.buffering);

// 朗读页页面本身不滚动（.player 锁 100dvh + overflow hidden，内容自适应一屏）；这里仍给 html/body 加类兜底不画页面滚动条
const textCard = ref<HTMLElement | null>(null);

/** 把当前句滚到正文盒可见范围的中部（正文盒内容超出时盒内滚动，页面不动） */
function centerCurrent(behavior: ScrollBehavior) {
  const box = textCard.value;
  if (!box) return;
  const el = box.querySelector('.now') as HTMLElement | null;
  if (!el) return;
  const target = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, el.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2));
  try {
    box.scrollTo({ top: target, behavior });
  } catch {
    box.scrollTop = target;
  }
}

onMounted(() => {
  document.documentElement.classList.add('no-page-scrollbar');
  document.body.classList.add('no-page-scrollbar');
  // 进来时（含从首页「继续收听」中段续播）先把当前句居中，不用等第一次切句
  void nextTick(() => centerCurrent('auto'));
});
onBeforeUnmount(() => {
  document.documentElement.classList.remove('no-page-scrollbar');
  document.body.classList.remove('no-page-scrollbar');
});

// 切句时把当前句滚到正文卡片可见范围的中部
watch(
  () => reader.currentIndex,
  async () => {
    await nextTick();
    centerCurrent('smooth');
  },
);

function onToggle() {
  reader.toggle();
}

function onSeekInput(e: Event) {
  const input = e.target as HTMLInputElement;
  reader.seekRatio(Number(input.value) / 1000);
}

function openVoice() {
  reader.voiceSheetOpen = true;
}

function openTimer() {
  reader.timerSheetOpen = true;
}

function onToggleSaved() {
  const on = reader.toggleSavedCurrent();
  toast.push(on ? '已保存，并公开到首页「大家都在听」' : '已取消保存，已从首页撤下', on ? 'success' : 'info');
}

function goRecent() {
  void router.push('/');
}
</script>

<template>
  <main v-if="a" class="player">
    <!-- 桌面端顶栏 -->
    <header class="pl-top">
      <!-- 左上角培歌行标识（参考「黄金矿工」）：听字标 + 培歌行 + 听文 · 朗读台 -->
      <div class="brand">
        <span class="logo pl-mark" aria-hidden="true">听</span>
        <span class="word">培歌行</span>
        <span class="tag">听文 · 朗读台</span>
      </div>
      <div class="pl-top-r">
        <button class="pl-link" type="button" @click="goRecent">
          <svg class="ic"><use href="#i-headphone" /></svg>最近收听
        </button>
        <RouterLink to="/" class="btn-pri sm"><svg class="ic"><use href="#i-paste" /></svg>粘贴新文章</RouterLink>
        <HeaderActions me-to="/me" me-external />
      </div>
    </header>

    <!-- 移动端导航 -->
    <div class="p-nav">
      <button class="iconbtn" type="button" aria-label="收起播放页" @click="router.push('/')">
        <svg class="ic"><use href="#i-chev-d" /></svg>
      </button>
      <span class="p-nav-mid">正在朗读</span>
      <button
        v-if="reader.timerMode === 'minutes'"
        class="p-timer-on num"
        type="button"
        aria-label="定时关闭倒计时，点击修改"
        @click="openTimer"
      >
        <svg class="ic"><use href="#i-clock" /></svg>{{ fmtClock(reader.timerRemainingMs / 1000) }}
      </button>
      <button
        v-else
        class="iconbtn"
        :class="{ on: reader.timerMode === 'end' }"
        type="button"
        aria-label="定时关闭"
        @click="openTimer"
      >
        <svg class="ic"><use href="#i-clock" /></svg>
      </button>
    </div>

    <div class="pl-grid">
      <!-- 左栏（桌面）：大标题 + 正文；移动端 display:contents 把正文插进单列顺序里 -->
      <section class="pl-main">
        <div class="pl-head">
          <div class="pl-crumb">最近收听 / 第 {{ recentIndex }} 篇</div>
          <h1>{{ a.title }}</h1>
          <div class="pl-head-meta">
            <span>{{ a.source }}</span><i>|</i>
            <span>{{ fmtCount(a.charCount) }} 字</span><i>|</i>
            <span>预计 {{ fmtDurText(totalSec) }}</span><i>|</i>
            <span>{{ voice.name }}</span>
          </div>
        </div>

        <div ref="textCard" class="pl-text" aria-label="文章正文">
          <p v-for="(para, pi) in paras" :key="pi" :class="{ done: pi < curPara, dim: pi > curPara }">
            <template v-for="sn in para.sents" :key="sn.i">
              <span v-if="sn.i === reader.currentIndex" class="now">{{ sn.t }}</span>
              <span v-else-if="sn.i < reader.currentIndex" class="done">{{ sn.t }}</span>
              <span v-else>{{ sn.t }}</span>
            </template>
          </p>
        </div>
      </section>

      <!-- 右栏 / 移动端主舞台 -->
      <aside class="pl-side">
        <div class="orb" :class="{ paused: !reader.playing && !reader.buffering, busy: reader.buffering }" aria-hidden="true">
          <span class="ring"></span><span class="ring r2"></span>
          <div class="disc"><i></i><i></i><i></i><i></i><i></i></div>
        </div>

        <div class="p-voice">
          <span class="p-vname">{{ voice.name }}</span>
          <span class="p-vdot">·</span>
          <span class="p-vtags">{{ voice.tags[0] }}{{ voice.tags[1] ? ' ' + voice.tags[1] : '' }}</span>
          <button class="p-swap" type="button" @click="openVoice">
            <svg class="ic"><use href="#i-swap" /></svg>换
          </button>
        </div>

        <div class="pl-title">{{ a.title }}</div>
        <div class="pl-meta">{{ a.source }} · 共 {{ a.paragraphs.length }} 段 · 约 {{ fmtDurText(totalSec) }}</div>

        <div class="p-prog">
          <input
            class="p-range"
            type="range"
            min="0"
            max="1000"
            step="1"
            :value="Math.round(reader.progressRatio * 1000)"
            :style="{ '--pct': (reader.progressRatio * 100).toFixed(1) + '%' }"
            aria-label="播放进度"
            @input="onSeekInput"
          />
          <div class="p-time num">
            <span>{{ fmtClock(reader.elapsedSec) }}</span>
            <span>-{{ fmtClock(Math.max(0, totalSec - reader.elapsedSec)) }}</span>
          </div>
        </div>

        <div class="p-ctrl">
          <button class="p-c" type="button" aria-label="上一段" @click="reader.prevPara()">
            <svg class="ic"><use href="#i-prev" /></svg>
          </button>
          <button class="p-c small" type="button" aria-label="后退 15 秒" @click="reader.seekBy(-15)">
            <svg class="ic"><use href="#i-rew15" /></svg>
          </button>
          <button
            class="p-play"
            :class="{ 'is-play': !showPause }"
            type="button"
            :aria-label="showPause ? '暂停' : '播放'"
            @click="onToggle"
          >
            <span v-if="reader.buffering" class="spinner" aria-hidden="true"></span>
            <svg v-else class="ic"><use :href="showPause ? '#i-pause' : '#i-play'" /></svg>
          </button>
          <button class="p-c small" type="button" aria-label="前进 15 秒" @click="reader.seekBy(15)">
            <svg class="ic"><use href="#i-fwd15" /></svg>
          </button>
          <button class="p-c" type="button" aria-label="下一段" @click="reader.nextPara()">
            <svg class="ic"><use href="#i-next" /></svg>
          </button>
        </div>

        <div class="p-chips">
          <button class="pchip" type="button" @click="reader.speedSheetOpen = true">
            <svg class="ic"><use href="#i-volume" /></svg>语速 {{ rateText }}
          </button>
          <button class="pchip" :class="{ on: reader.timerActive }" type="button" @click="openTimer">
            <svg class="ic"><use href="#i-clock" /></svg>{{ timerChipText }}
          </button>
          <button class="pchip" :class="{ on: a.saved }" type="button" :aria-pressed="a.saved" @click="onToggleSaved">
            <svg class="ic"><use :href="a.saved ? '#i-bookmark-fill' : '#i-bookmark'" /></svg>{{ a.saved ? '已保存' : '保存文章' }}
          </button>
        </div>

        <p class="p-tip">锁屏或切到后台后会继续朗读，可在锁屏界面暂停、切换段落</p>

        <p v-if="reader.errorPaused && !reader.playing" class="p-hint">
          音频没加载出来或被浏览器拦截了，点一下中间的播放键继续
        </p>
      </aside>
    </div>

    <VoiceSheet v-if="reader.voiceSheetOpen" @close="reader.voiceSheetOpen = false" />
    <TimerSheet v-if="reader.timerSheetOpen" mode="live" @close="reader.timerSheetOpen = false" />
    <SpeedSheet v-if="reader.speedSheetOpen" @close="reader.speedSheetOpen = false" />
  </main>
</template>

<style scoped>
/* 朗读页永远一屏：高度锁死视口（100dvh），页面本身不滚动，内容按剩余空间自适应（正文盒 flex 伸缩） */
.player {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #fff;
  /* 声波球随视口高度缩放（20vh，96–164px），矮屏不挤占正文 */
  --orb-size: clamp(96px, 20vh, 164px);
}

/* ---------- 桌面端顶栏（移动端隐藏） ---------- */
.pl-top {
  display: none;
}
.pl-mark {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0;
}
.pl-top-r {
  display: flex;
  align-items: center;
  gap: 14px;
}
.pl-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink-2);
}
.pl-link .ic {
  width: 16px;
  height: 16px;
}
.btn-pri.sm {
  height: 40px;
  padding: 0 16px;
  font-size: 14px;
  box-shadow: 0 6px 14px rgba(255, 43, 78, 0.26);
}
.btn-pri.sm .ic {
  width: 16px;
  height: 16px;
}

/* ---------- 移动端导航 ---------- */
.p-nav {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
}
.p-nav-mid {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink-2);
  letter-spacing: 0.06em;
}
.p-timer-on {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--brand-soft);
  border: 1px solid var(--brand);
  color: var(--brand-dark);
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.p-timer-on .ic {
  width: 14px;
  height: 14px;
}
.iconbtn.on {
  background: var(--brand-soft);
  color: var(--brand-dark);
}
.iconbtn.on .ic {
  width: 16px;
  height: 16px;
}

/* ---------- 移动端：单列，用 order 排布 ---------- */
.pl-grid {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
}
.pl-main {
  display: contents;
}
.pl-head {
  display: none;
}
.pl-side {
  display: contents;
}
.pl-side > *,
.pl-main > * {
  flex: none;
}

/* 声波球尺寸跟着 --orb-size 走（圆盘 83%，声波条按比例），矮屏自动变小 */
.player .orb {
  width: var(--orb-size);
  height: var(--orb-size);
}
.player .orb .disc {
  width: 83%;
  height: 83%;
}
.player .orb .disc i {
  height: calc(var(--orb-size) * 0.268);
}
.player .orb .disc i:nth-child(2) {
  height: calc(var(--orb-size) * 0.39);
}
.player .orb .disc i:nth-child(3) {
  height: calc(var(--orb-size) * 0.476);
}
.player .orb .disc i:nth-child(4) {
  height: calc(var(--orb-size) * 0.341);
}
.player .orb .disc i:nth-child(5) {
  height: calc(var(--orb-size) * 0.232);
}

.orb {
  order: 1;
  margin: 6px auto 0;
}
.p-voice {
  order: 2;
  margin: 12px auto 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 5px 0 14px;
  border-radius: 999px;
  background: var(--bg-3);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
}
.p-vname {
  color: var(--brand-dark);
  font-weight: 700;
}
.p-vdot {
  color: var(--muted);
}
.p-swap {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  background: #fff;
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 600;
  box-shadow: var(--sh1);
}
.p-swap .ic {
  width: 12px;
  height: 12px;
}

.pl-title {
  order: 3;
  margin: 12px 22px 0;
  text-align: center;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1.4;
}
.pl-meta {
  order: 4;
  margin: 4px 22px 0;
  text-align: center;
  font-size: 11.5px;
  color: var(--ink-3);
}

.pl-text {
  order: 5;
  position: relative;
  margin: 12px 18px 0;
  padding: 13px 15px;
  border-radius: 18px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  /* 自适应：占满中间剩余高度（矮屏自动变矮，高屏自动变高），内容超出时盒内滚动到当前句 */
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
  overflow-y: auto;
  font-size: 14.5px;
  line-height: 1.95;
  color: var(--ink-2);
  scroll-behavior: smooth;
  /* 正文盒仍可滚动（跟读自动滚到当前句 / 手指滑动），但不显示滚动条 */
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.pl-text::-webkit-scrollbar {
  width: 0;
  height: 0;
  display: none;
}
.pl-text p {
  margin: 0;
}
.pl-text p + p {
  margin-top: 5px;
}
.pl-text p.done {
  color: var(--muted);
}
.pl-text p.dim {
  color: var(--ink-3);
}
.pl-text .done {
  color: var(--muted);
}
.pl-text .now {
  color: var(--brand-dark);
  font-weight: 700;
  background: var(--brand-soft-2);
  padding: 2px 3px;
  margin: 0 -3px;
  border-radius: 5px;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}

.p-prog {
  order: 6;
  margin: 14px 22px 0;
}
.p-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 22px;
  background: transparent;
  margin: 0;
  display: block;
  cursor: pointer;
  --pct: 0%;
}
.p-range::-webkit-slider-runnable-track {
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #ff7a90 0%, var(--brand) var(--pct), #ececf1 var(--pct));
}
.p-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid var(--brand);
  box-shadow: 0 2px 6px rgba(255, 43, 78, 0.35);
}
.p-range::-moz-range-track {
  height: 4px;
  border-radius: 2px;
  background: #ececf1;
}
.p-range::-moz-range-progress {
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #ff7a90, var(--brand));
}
.p-range::-moz-range-thumb {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid var(--brand);
  box-shadow: 0 2px 6px rgba(255, 43, 78, 0.35);
}
.p-time {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.p-ctrl {
  order: 7;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 17px;
  margin-top: 8px;
}
.p-c {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--ink-2);
  background: var(--bg-3);
  transition: background 0.15s ease, transform 0.12s ease;
}
.p-c:hover {
  background: #ececf1;
}
.p-c:active {
  transform: scale(0.94);
}
.p-c .ic {
  width: 19px;
  height: 19px;
}
.p-c.small {
  width: 48px;
  height: 48px;
  background: #fff;
  border: 1px solid var(--line);
  box-shadow: var(--sh1);
}
.p-c.small .ic {
  width: 24px;
  height: 24px;
}
.p-play {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: linear-gradient(155deg, #ff5a75, var(--brand) 55%, var(--brand-dark));
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 12px 26px rgba(255, 43, 78, 0.36);
  flex: none;
  transition: transform 0.12s ease, box-shadow 0.15s ease;
}
.p-play:hover {
  box-shadow: 0 14px 30px rgba(255, 43, 78, 0.44);
}
.p-play:active {
  transform: scale(0.95);
}
.p-play .ic {
  width: 28px;
  height: 28px;
}
.p-play.is-play .ic {
  margin-left: 3px;
}
.spinner {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.38);
  border-top-color: #fff;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.p-chips {
  order: 8;
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
  padding: 0 16px;
  flex-wrap: wrap;
}
.pchip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--line-2);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.pchip:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}
.pchip .ic {
  width: 14px;
  height: 14px;
}
.pchip.on {
  background: var(--brand-soft);
  border-color: var(--brand);
  color: var(--brand-dark);
}
.p-tip {
  order: 9;
  margin: 8px 24px 0;
  text-align: center;
  font-size: 11.5px;
  color: var(--muted);
}
.p-hint {
  order: 10;
  margin: 10px 24px 0;
  text-align: center;
  font-size: 12px;
  color: var(--ink-3);
}

/* 矮屏自适应：收紧纵向间距；很矮时隐藏底部提示、再缩小声波球与按钮 */
@media (max-height: 740px) {
  .p-voice { margin-top: 8px; }
  .pl-title { margin-top: 8px; }
  .p-prog { margin-top: 8px; }
  .p-ctrl { margin-top: 4px; }
  .p-chips { margin-top: 6px; }
  .p-tip { margin-top: 4px; font-size: 11px; }
}
@media (max-height: 620px) {
  .player { --orb-size: clamp(72px, 17vh, 120px); }
  .p-tip { display: none; }
  .pl-title { font-size: 17px; }
  .p-play { width: 58px; height: 58px; }
  .p-play .ic { width: 24px; height: 24px; }
  .p-c { width: 38px; height: 38px; }
  .p-c.small { width: 42px; height: 42px; }
}

/* ---------- 桌面端：左正文 + 右播放卡片 ---------- */
@media (min-width: 1000px) {
  .player {
    --orb-size: 164px;
  }
  .p-nav {
    display: none;
  }
  .pl-top {
    position: sticky;
    top: 0;
    z-index: 30;
    height: 66px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 28px;
    border-bottom: 1px solid var(--line);
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: saturate(180%) blur(14px);
  }
  .pl-grid {
    /* 桌面同样锁一屏：占满顶栏以下的剩余高度，左栏正文自己伸缩/盒内滚动，页面本身不滚 */
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 372px;
    gap: 44px;
    max-width: 1180px;
    margin: 0 auto;
    padding: 34px 28px 24px;
    align-items: stretch;
  }
  .pl-main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .pl-head {
    display: block;
    flex: none;
  }
  .pl-crumb {
    font-size: 12.5px;
    color: var(--ink-3);
    letter-spacing: 0.02em;
  }
  .pl-head h1 {
    margin-top: 10px;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.01em;
    line-height: 1.3;
  }
  .pl-head-meta {
    margin-top: 8px;
    font-size: 13px;
    color: var(--ink-3);
    display: flex;
    gap: 7px;
    align-items: center;
    flex-wrap: wrap;
  }
  .pl-head-meta i {
    font-style: normal;
    color: var(--line-2);
  }
  .pl-text {
    margin: 20px 0 0;
    padding: 0;
    border: none;
    background: transparent;
    height: auto;
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    font-size: 16px;
    line-height: 2.05;
  }
  .pl-text p + p {
    margin-top: 16px;
  }
  .pl-side {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: start;
    max-height: 100%;
    overflow-y: auto;
    scrollbar-width: none;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 26px;
    padding: 22px 22px 20px;
    box-shadow: var(--sh2);
  }
  .pl-side::-webkit-scrollbar {
    width: 0;
    height: 0;
    display: none;
  }
  .pl-side .orb {
    margin: 0;
  }
  .p-voice {
    margin-top: 8px;
  }
  .pl-title {
    margin-top: 12px;
    font-size: 18px;
  }
  .pl-meta {
    margin-top: 3px;
  }
  .p-prog {
    width: 100%;
    margin: 14px 0 0;
  }
  .p-ctrl {
    gap: 14px;
    margin-top: 10px;
  }
  .p-c {
    width: 40px;
    height: 40px;
  }
  .p-c.small {
    width: 44px;
    height: 44px;
  }
  .p-play {
    width: 60px;
    height: 60px;
  }
  .p-play .ic {
    width: 25px;
    height: 25px;
  }
  .p-chips {
    margin-top: 12px;
    padding: 0;
  }
  .p-tip {
    margin: 8px 0 0;
  }
  .p-hint {
    margin: 10px 0 0;
  }
}
</style>
