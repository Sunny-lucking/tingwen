<script setup lang="ts">
import { computed, ref } from 'vue';
import { useReaderStore } from '@/stores/reader';
import { availableTabs, availableVoices, filterVoices, voiceById, type VoiceTabKey } from '@/lib/voices';

const emit = defineEmits<{ (e: 'close'): void }>();

const reader = useReaderStore();
const total = computed(() => availableVoices.value.length);
const tab = ref<VoiceTabKey>('all');
/** 面板里「选中」的候选音色，点底部按钮才真正应用 */
const chosen = ref(reader.voiceId);

const list = computed(() => filterVoices(tab.value));
const chosenVoice = computed(() => voiceById(chosen.value));

function badgeClass(badge: string): string {
  if (badge === '热门') return 'hot';
  if (badge === '助眠') return 'zm';
  if (badge === '真人') return 'real';
  return 'new';
}

function close() {
  reader.stopPreview();
  emit('close');
}

function confirm() {
  reader.stopPreview();
  reader.setVoice(chosen.value);
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div class="sheet-mask" @click.self="close">
      <div class="sheet voice-sheet" role="dialog" aria-modal="true" aria-label="选择音色">
        <span class="handle"></span>
        <div class="sh-head">
          <div>
            <h3>选择音色</h3>
            <p>{{ total }} 种声音，总有一种对味</p>
          </div>
          <button class="iconbtn" type="button" aria-label="关闭" @click="close">
            <svg class="ic"><use href="#i-x" /></svg>
          </button>
        </div>
        <div class="sh-tabs">
          <button
            v-for="t in availableTabs"
            :key="t.key"
            type="button"
            :class="{ on: tab === t.key }"
            @click="tab = t.key"
          >
            {{ t.label }}
          </button>
        </div>
        <div class="vlist">
          <div
            v-for="v in list"
            :key="v.id"
            class="vrow"
            :class="{ on: v.id === chosen }"
            role="button"
            tabindex="0"
            @click="chosen = v.id"
            @keydown.enter="chosen = v.id"
          >
            <span class="vav" :class="'v-' + v.tone">{{ v.char }}</span>
            <div class="vr-main">
              <div class="vr-name">
                {{ v.name }}
                <span v-if="v.badge" class="vr-badge" :class="badgeClass(v.badge)">{{ v.badge }}</span>
              </div>
              <div class="vr-desc">{{ v.tags.join(' · ') }}｜{{ v.desc }}</div>
            </div>
            <button
              type="button"
              class="vr-try"
              :class="{ playing: reader.previewVoiceId === v.id }"
              :aria-label="`试听${v.name}`"
              @click.stop="reader.previewVoice(v.id)"
            >
              <template v-if="reader.previewVoiceId === v.id">
                <span class="eq"><i></i><i></i><i></i></span>试听中
              </template>
              <template v-else>
                <svg class="ic"><use href="#i-play" /></svg>试听
              </template>
            </button>
            <span v-if="v.id === chosen" class="vr-check"><svg class="ic"><use href="#i-check" /></svg></span>
          </div>
        </div>
        <div class="sh-foot">
          <div class="sh-cur">当前选择<b>{{ chosenVoice.name }}</b></div>
          <button class="btn-pri sh-ok" type="button" @click="confirm">就用这个音色</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.voice-sheet {
  height: min(768px, 92vh);
  padding-bottom: 0;
}
.sh-tabs {
  display: flex;
  gap: 7px;
  padding: 2px 2px 12px;
  flex: none;
  overflow-x: auto;
  scrollbar-width: none;
}
.sh-tabs::-webkit-scrollbar {
  display: none;
}
.sh-tabs button {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--bg-3);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
  flex: none;
  transition: background 0.15s ease, color 0.15s ease;
}
.sh-tabs button.on {
  background: var(--ink);
  color: #fff;
}
.vlist {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 10px;
  /* 列表底部渐隐，滚动截断处过渡自然 */
  -webkit-mask-image: linear-gradient(180deg, #000 0, #000 90%, rgba(0, 0, 0, 0) 100%);
  mask-image: linear-gradient(180deg, #000 0, #000 90%, rgba(0, 0, 0, 0) 100%);
}
.vrow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border-radius: 18px;
  border: 1.5px solid var(--line);
  background: #fff;
  cursor: pointer;
  flex: none;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.vrow.on {
  border-color: var(--brand);
  background: linear-gradient(180deg, #fff7f8, #fff);
  box-shadow: 0 8px 20px rgba(255, 43, 78, 0.1);
}
.vr-main {
  flex: 1;
  min-width: 0;
}
.vr-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
}
.vr-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
}
.vr-badge.hot {
  color: #fff;
  background: linear-gradient(135deg, #ff6b3d, #ff2b4e);
}
.vr-badge.zm {
  color: #0f9d6b;
  background: #e3f6ee;
}
.vr-badge.new {
  color: #2f6be0;
  background: #e8f0ff;
}
.vr-badge.real {
  color: #fff;
  background: linear-gradient(135deg, #7b5cff, #3d7bff);
}
.vr-desc {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-top: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.vr-try {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 58px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--bg-3);
  color: var(--ink-2);
  font-size: 11.5px;
  font-weight: 700;
  flex: none;
  transition: background 0.15s ease, color 0.15s ease;
}
.vr-try .ic {
  width: 12px;
  height: 12px;
}
.vr-try:hover {
  background: #ececf1;
}
.vr-try.playing {
  background: var(--brand-soft);
  color: var(--brand-dark);
}
.vrow.on .vr-try:not(.playing) {
  background: var(--brand);
  color: #fff;
  box-shadow: 0 4px 10px rgba(255, 43, 78, 0.28);
}
.vr-check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
}
.vr-check .ic {
  width: 12px;
  height: 12px;
}
.sh-foot {
  flex: none;
  padding: 12px 0 calc(22px + env(safe-area-inset-bottom, 0px));
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fff;
  border-top: 1px solid var(--line);
}
.sh-cur {
  font-size: 11.5px;
  color: var(--ink-3);
  line-height: 1.35;
  flex: none;
  padding-left: 2px;
}
.sh-cur b {
  display: block;
  font-size: 14px;
  color: var(--ink);
  font-weight: 700;
}
.sh-ok {
  flex: 1;
  height: 48px;
  font-size: 15.5px;
}
</style>

