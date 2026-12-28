<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { RATE_OPTIONS, useReaderStore } from '@/stores/reader';
import { useToastStore } from '@/stores/toast';
import { availableVoices, voiceById } from '@/lib/voices';
import { estSeconds, fmtCount, fmtDurText, rateLabel } from '@/lib/text';
import VoiceSheet from '@/components/VoiceSheet.vue';
import TimerSheet from '@/components/TimerSheet.vue';
import type { TimerPreset } from '@/types';

const router = useRouter();
const reader = useReaderStore();
const toast = useToastStore();
const fullOpen = ref(false);
const voiceCount = computed(() => availableVoices.value.length);

const draft = computed(() => reader.draft);
const voice = computed(() => voiceById(reader.voiceId));
const estText = computed(() => fmtDurText(estSeconds(draft.value?.charCount || 0, reader.rate)));
const title = computed({
  get: () => reader.draft?.title || '',
  set: (v: string) => reader.setDraftTitle(v),
});
const previewParas = computed(() => (reader.draft?.paragraphs || []).slice(0, 2));
const preset = computed<TimerPreset>(() => reader.draft?.timerPreset ?? 'off');
/** 当前草稿是否已经「保存文章」进文章库 */
const saved = computed(() => {
  const id = reader.draft?.savedId;
  return !!id && reader.articles.some((x) => x.id === id && x.saved);
});

const timerChips: { key: TimerPreset; label: string; clock?: boolean }[] = [
  { key: 'off', label: '不开启', clock: true },
  { key: 15, label: '15 分钟' },
  { key: 30, label: '30 分钟' },
  { key: 'end', label: '播完停' },
];
const customLabel = computed(() => {
  const p = preset.value;
  if (typeof p === 'number' && p !== 15 && p !== 30) return `${p} 分钟`;
  return '自定义';
});

function badgeClass(badge: string): string {
  if (badge === '热门') return 'hot';
  if (badge === '助眠') return 'zm';
  return 'new';
}

function back() {
  reader.stopPreview();
  void router.push('/');
}

function discard() {
  reader.stopPreview();
  reader.discardDraft();
  toast.push('已丢弃这篇', 'info');
  void router.replace('/');
}

function onPickTimer(p: TimerPreset) {
  reader.setDraftTimer(p);
}

function toggleSave() {
  if (!reader.draft) return;
  if (saved.value) {
    reader.unsaveDraft();
    toast.push('已取消保存，已从首页撤下', 'info');
    return;
  }
  const a = reader.saveDraft();
    if (a) toast.push('已保存，并公开到首页「大家都在听」', 'success');
}

function previewVoice() {
  reader.previewVoice(reader.voiceId);
}

function start() {
  if (!reader.draft) return;
  reader.stopPreview();
  const id = reader.startReading();
  if (!id) {
    toast.push('文章内容为空，请重新粘贴', 'error');
    void router.replace('/');
    return;
  }
  void router.push('/player');
  void reader.play();
}
</script>

<template>
  <main v-if="draft" class="setup">
    <div class="setup-in">
      <div class="nav">
        <button class="iconbtn" type="button" aria-label="返回首页" @click="back">
          <svg class="ic"><use href="#i-chev-l" /></svg>
        </button>
        <span class="nav-t">朗读设置</span>
        <button class="iconbtn" type="button" aria-label="丢弃这篇" @click="discard">
          <svg class="ic"><use href="#i-trash" /></svg>
        </button>
      </div>

      <input v-model="title" class="title-input" maxlength="60" placeholder="给文章起个标题" aria-label="文章标题" />
      <div class="meta-row">
        <span><svg class="ic"><use href="#i-doc" /></svg>{{ fmtCount(draft.charCount) }} 字</span>
        <span>·</span>
        <span><svg class="ic"><use href="#i-clock" /></svg>约 {{ estText }}</span>
        <span class="meta-src">来源 · {{ draft.source }}</span>
      </div>

      <div class="prev-card">
        <p v-for="(p, i) in previewParas" :key="i">{{ p }}</p>
        <button class="more" type="button" @click="fullOpen = true">查看全文</button>
      </div>

      <div class="lab">
        <b>选择音色</b>
        <button class="lab-link" type="button" @click="reader.voiceSheetOpen = true">
          全部 {{ voiceCount }} 种<svg class="ic"><use href="#i-chev-r" /></svg>
        </button>
      </div>
      <div
        class="voice-card"
        role="button"
        tabindex="0"
        aria-label="更换音色"
        @click="reader.voiceSheetOpen = true"
        @keydown.enter="reader.voiceSheetOpen = true"
      >
        <span class="vav" :class="'v-' + voice.tone">{{ voice.char }}</span>
        <div class="vc-main">
          <div class="vc-name">
            {{ voice.name }}
            <span v-if="voice.badge" class="vc-badge" :class="badgeClass(voice.badge)">{{ voice.badge }}</span>
          </div>
          <div class="vc-tags"><i v-for="t in voice.tags" :key="t">{{ t }}</i></div>
          <div class="vc-desc">{{ voice.desc }}</div>
        </div>
        <button
          class="try-btn"
          :class="{ playing: reader.previewVoiceId === voice.id }"
          type="button"
          :aria-label="`试听${voice.name}`"
          @click.stop="previewVoice"
        >
          <template v-if="reader.previewVoiceId === voice.id">
            <span class="eq"><i></i><i></i><i></i></span>试听中
          </template>
          <template v-else>
            <svg class="ic"><use href="#i-play" /></svg>试听
          </template>
        </button>
      </div>

      <div class="lab">
        <b>语速</b>
        <span class="lab-hint">0.75x – 2.0x，随时可调</span>
      </div>
      <div class="seg">
        <button
          v-for="r in RATE_OPTIONS"
          :key="r"
          type="button"
          :class="{ on: reader.rate === r }"
          @click="reader.setRate(r)"
        >
          {{ rateLabel(r) }}
        </button>
      </div>

      <div class="lab">
        <b>定时关闭</b>
        <button class="lab-link" type="button" @click="reader.timerSheetOpen = true">
          {{ customLabel }}<svg class="ic"><use href="#i-chev-r" /></svg>
        </button>
      </div>
      <div class="tchip-row">
        <button
          v-for="c in timerChips"
          :key="String(c.key)"
          type="button"
          class="tchip"
          :class="{ on: preset === c.key }"
          @click="reader.setDraftTimer(c.key)"
        >
          <svg v-if="c.clock" class="ic"><use href="#i-clock" /></svg>{{ c.label }}
        </button>
      </div>

      <div class="foot">
        <button class="save-btn" :class="{ on: saved }" type="button" :aria-pressed="saved" @click="toggleSave">
          <svg class="ic"><use :href="saved ? '#i-bookmark-fill' : '#i-bookmark'" /></svg>{{ saved ? '已保存' : '保存文章' }}
        </button>
        <button class="btn-pri lg" type="button" @click="start">
          <svg class="ic"><use href="#i-play" /></svg>开始朗读
        </button>
      </div>
    </div>

    <VoiceSheet v-if="reader.voiceSheetOpen" @close="reader.voiceSheetOpen = false" />
    <TimerSheet v-if="reader.timerSheetOpen" mode="preset" @close="reader.timerSheetOpen = false" @pick="onPickTimer" />

    <!-- 全文 -->
    <Teleport to="body">
      <div v-if="fullOpen" class="full-mask" @click.self="fullOpen = false">
        <div class="full-sheet" role="dialog" aria-modal="true" aria-label="文章全文">
          <span class="handle"></span>
          <div class="full-head">
            <b>{{ draft.title || '未命名文章' }}</b>
            <button class="iconbtn" type="button" aria-label="关闭" @click="fullOpen = false">
              <svg class="ic"><use href="#i-x" /></svg>
            </button>
          </div>
          <div class="full-body">
            <p v-for="(p, i) in draft.paragraphs" :key="i">{{ p }}</p>
          </div>
        </div>
      </div>
    </Teleport>
  </main>
</template>

<style scoped>
.setup {
  padding-bottom: 44px;
}
.setup-in {
  max-width: 560px;
  margin: 0 auto;
  padding: 0 18px;
}
.nav {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.nav-t {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.01em;
}
.title-input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1.4;
  padding: 2px 0;
  border-bottom: 1.5px dashed transparent;
  transition: border-color 0.15s ease;
  color: var(--ink);
  border-radius: 0;
}
.title-input:focus {
  border-bottom-color: var(--brand-soft-2);
}
.title-input::placeholder {
  color: var(--muted);
}
.meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--ink-3);
  flex-wrap: wrap;
}
.meta-row span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.meta-row .ic {
  width: 13px;
  height: 13px;
}
.meta-src {
  margin-left: auto;
  background: var(--bg-3);
  padding: 1px 8px;
  border-radius: 6px;
  font-size: 11px;
}
.prev-card {
  position: relative;
  margin-top: 12px;
  padding: 13px 14px 16px;
  border-radius: 16px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  font-size: 13px;
  line-height: 1.85;
  color: var(--ink-2);
  height: 144px;
  overflow: hidden;
}
.prev-card p {
  margin: 0;
}
.prev-card p + p {
  margin-top: 5px;
}
.prev-card p:first-child {
  color: var(--ink);
  font-weight: 600;
}
.prev-card::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 56px;
  background: linear-gradient(180deg, rgba(250, 250, 251, 0), #fafafb 82%);
  pointer-events: none;
}
.more {
  position: absolute;
  right: 10px;
  bottom: 8px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--line-2);
  font-size: 11px;
  font-weight: 600;
  color: var(--ink-2);
}
.more:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}
.lab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 15px 2px 8px;
}
.lab b {
  font-size: 14.5px;
  font-weight: 700;
}
.lab-hint {
  font-size: 12px;
  color: var(--ink-3);
}
.lab-link {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  font-size: 12px;
  font-weight: 600;
  color: var(--brand-dark);
}
.lab-link .ic {
  width: 13px;
  height: 13px;
}
.voice-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 12px;
  border-radius: 18px;
  background: #fff;
  border: 1.5px solid var(--brand-soft-2);
  box-shadow: 0 8px 20px rgba(255, 43, 78, 0.08);
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.voice-card:hover {
  border-color: #ffc2cc;
  box-shadow: 0 10px 24px rgba(255, 43, 78, 0.12);
}
.vc-main {
  flex: 1;
  min-width: 0;
}
.vc-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15.5px;
  font-weight: 700;
}
.vc-badge {
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  padding: 1px 6px;
  border-radius: 6px 6px 6px 2px;
}
.vc-badge.hot {
  background: linear-gradient(135deg, #ff6b3d, #ff2b4e);
}
.vc-badge.zm {
  background: #0f9d6b;
}
.vc-badge.new {
  background: #2f6be0;
}
.vc-tags {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}
.vc-tags i {
  font-style: normal;
  font-size: 10.5px;
  color: var(--ink-3);
  background: var(--bg-3);
  padding: 1px 7px;
  border-radius: 6px;
}
.vc-desc {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.try-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px 0 10px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-dark);
  font-size: 12.5px;
  font-weight: 700;
  flex: none;
  transition: background 0.15s ease, color 0.15s ease;
}
.try-btn .ic {
  width: 13px;
  height: 13px;
}
.try-btn.playing {
  background: var(--brand);
  color: #fff;
}
.foot {
  margin-top: 22px;
  padding-bottom: 10px;
  display: flex;
  gap: 10px;
}
.foot .btn-pri {
  flex: 1;
  height: 52px;
  padding: 0 18px;
  font-size: 16px;
}
.foot .btn-pri .ic {
  width: 19px;
  height: 19px;
}
.save-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 52px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1.5px solid var(--line-2);
  background: #fff;
  color: var(--ink-2);
  font-size: 14.5px;
  font-weight: 700;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease, transform 0.12s ease;
}
.save-btn .ic {
  width: 17px;
  height: 17px;
}
.save-btn:hover {
  border-color: var(--brand);
  color: var(--brand-dark);
}
.save-btn:active {
  transform: scale(0.975);
}
.save-btn.on {
  background: var(--brand-soft);
  border-color: var(--brand);
  color: var(--brand-dark);
}

/* 全文弹层 */
.full-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(16, 16, 22, 0.46);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  animation: mask-in 0.22s ease both;
}
@keyframes mask-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.full-sheet {
  width: 100%;
  max-width: 560px;
  max-height: 82vh;
  background: #fff;
  border-radius: 28px 28px 0 0;
  display: flex;
  flex-direction: column;
  padding: 8px 18px calc(26px + env(safe-area-inset-bottom, 0px));
  animation: sheet-up 0.3s cubic-bezier(0.22, 0.9, 0.3, 1) both;
}
@keyframes sheet-up {
  from { transform: translateY(40px); opacity: 0.6; }
  to { transform: none; opacity: 1; }
}
.full-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 2px 8px;
}
.full-head b {
  font-size: 16px;
  font-weight: 700;
}
.full-body {
  margin-top: 2px;
  overflow-y: auto;
  font-size: 14.5px;
  line-height: 1.95;
  color: var(--ink-2);
  padding: 0 2px 6px;
}
.full-body p + p {
  margin-top: 10px;
}

@media (min-width: 900px) {
  .setup {
    padding-top: 10px;
  }
}
</style>
