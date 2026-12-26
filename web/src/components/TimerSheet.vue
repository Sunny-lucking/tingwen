<script setup lang="ts">
import { computed, ref } from 'vue';
import { useReaderStore } from '@/stores/reader';
import { fmtClock } from '@/lib/text';
import type { TimerPreset } from '@/types';

const props = defineProps<{ mode: 'live' | 'preset' }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'pick', preset: TimerPreset): void }>();

const reader = useReaderStore();

const PRESETS = [
  { key: 5, hint: '小憩一会' },
  { key: 15, hint: '午休刚好' },
  { key: 30, hint: '一段通勤' },
  { key: 60, hint: '完整一集' },
] as const;
const PRESET_KEYS: number[] = PRESETS.map((p) => p.key);

/** 当前选中的档位：'off' | 'end' | 分钟数 */
function initial(): TimerPreset {
  if (props.mode === 'preset') return reader.draft?.timerPreset ?? 'off';
  if (reader.timerMode === 'minutes') return reader.timerMinutes;
  if (reader.timerMode === 'end') return 'end';
  return 'off';
}

const chosen = ref<TimerPreset>(initial());
const customSeed = (() => {
  const c = chosen.value;
  return typeof c === 'number' && !PRESET_KEYS.includes(c) ? c : 25;
})();
const custom = ref(customSeed);

const chosenMinutes = computed(() => (typeof chosen.value === 'number' ? chosen.value : 0));
const isCustom = computed(() => chosenMinutes.value > 0 && !PRESET_KEYS.includes(chosenMinutes.value));

function pickPreset(m: number) {
  chosen.value = m;
}

function pickSpecial(v: 'end' | 'off') {
  chosen.value = v;
}

function stepCustom(delta: number) {
  custom.value = Math.min(180, Math.max(1, custom.value + delta * 5));
  chosen.value = custom.value;
}

function useCustom() {
  if (!isCustom.value) chosen.value = custom.value;
}

const summary = computed(() => {
  if (chosen.value === 'off') return '不开启定时，读多久都不会自动停';
  if (chosen.value === 'end') return '选「播完本篇」后，读完最后一句自动暂停并保存断点';
  return `选「${chosenMinutes.value} 分钟」后开始倒计时，到点自动暂停并保存断点`;
});

const confirmLabel = computed(() => {
  if (chosen.value === 'off') return props.mode === 'live' && reader.timerActive ? '关闭定时' : '不开启定时';
  if (chosen.value === 'end') return '播完本篇自动停';
  return `开始计时 · ${fmtClock(chosenMinutes.value * 60)}`;
});

function confirm() {
  if (props.mode === 'preset') {
    emit('pick', chosen.value);
  } else {
    const c = chosen.value;
    if (c === 'off') reader.setTimer({ mode: 'off' });
    else if (c === 'end') reader.setTimer({ mode: 'end' });
    else reader.setTimer({ mode: 'minutes', minutes: c });
  }
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div class="sheet-mask" @click.self="emit('close')">
      <div class="sheet timer-sheet" role="dialog" aria-modal="true" aria-label="定时关闭">
        <span class="handle"></span>
        <div class="sh-head">
          <div>
            <h3>定时关闭</h3>
            <p>到点自动暂停，进度为你保留</p>
          </div>
          <button class="iconbtn" type="button" aria-label="关闭" @click="emit('close')">
            <svg class="ic"><use href="#i-x" /></svg>
          </button>
        </div>

        <div class="tgrid">
          <button
            v-for="p in PRESETS"
            :key="p.key"
            type="button"
            class="topt"
            :class="{ on: chosen === p.key }"
            @click="pickPreset(p.key)"
          >
            <span v-if="chosen === p.key" class="tck"><svg class="ic"><use href="#i-check" /></svg></span>
            <b>{{ p.key }}<small>分钟</small></b>
            <em>{{ p.hint }}</em>
          </button>
          <button type="button" class="topt text" :class="{ on: chosen === 'end' }" @click="pickSpecial('end')">
            <span v-if="chosen === 'end'" class="tck"><svg class="ic"><use href="#i-check" /></svg></span>
            <b>播完本篇</b>
            <em>读完自动停</em>
          </button>
          <button type="button" class="topt text" :class="{ on: chosen === 'off' }" @click="pickSpecial('off')">
            <span v-if="chosen === 'off'" class="tck"><svg class="ic"><use href="#i-check" /></svg></span>
            <b>不开启</b>
            <em>取消现有定时</em>
          </button>
        </div>

        <div class="tcust" :class="{ on: isCustom }" @click="useCustom">
          <div class="tcust-l">
            <b>自定义</b>
            <span>1 – 180 分钟，步进 5 分钟</span>
          </div>
          <div class="stepper">
            <button type="button" aria-label="减少 5 分钟" @click="stepCustom(-1)"><svg class="ic"><use href="#i-minus" /></svg></button>
            <b class="num">{{ custom }}</b>
            <span>分钟</span>
            <button type="button" aria-label="增加 5 分钟" @click="stepCustom(1)"><svg class="ic"><use href="#i-plus" /></svg></button>
          </div>
        </div>

        <div class="tsum">
          <svg class="ic"><use href="#i-clock" /></svg>
          <span>{{ summary }}</span>
        </div>
        <button class="btn-pri block cta" type="button" @click="confirm">
          <svg class="ic"><use href="#i-clock" /></svg>{{ confirmLabel }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.timer-sheet {
  padding-bottom: calc(26px + env(safe-area-inset-bottom, 0px));
}
.tgrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
  margin-top: 4px;
}
.topt {
  position: relative;
  height: 94px;
  border-radius: 18px;
  background: var(--bg-2);
  border: 1.5px solid var(--line);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.topt b {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
.topt b small {
  font-size: 12px;
  font-weight: 600;
  margin-left: 2px;
  letter-spacing: 0;
}
.topt em {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
  margin-top: 4px;
}
.topt.on {
  background: linear-gradient(180deg, #fff6f8, #fff1f3);
  border-color: var(--brand);
  box-shadow: 0 8px 20px rgba(255, 43, 78, 0.12);
}
.topt.on b {
  color: var(--brand-dark);
}
.topt.on em {
  color: var(--brand-dark);
  opacity: 0.72;
}
.tck {
  position: absolute;
  right: 8px;
  top: 8px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
}
.tck .ic {
  width: 11px;
  height: 11px;
}
.topt.text b {
  font-size: 16px;
}
.topt.text em {
  margin-top: 6px;
}
.tcust {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding: 9px 10px 9px 16px;
  border-radius: 18px;
  background: var(--bg-2);
  border: 1.5px solid var(--line);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.tcust.on {
  border-color: var(--brand);
  background: linear-gradient(180deg, #fff8f9, #fff);
}
.tcust-l b {
  display: block;
  font-size: 14.5px;
  font-weight: 700;
}
.tcust.on .tcust-l b {
  color: var(--brand-dark);
}
.tcust-l span {
  font-size: 11px;
  color: var(--ink-3);
}
.stepper {
  display: flex;
  align-items: center;
  gap: 2px;
  background: #fff;
  border: 1px solid var(--line-2);
  border-radius: 999px;
  padding: 3px;
}
.stepper button {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--bg-3);
  color: var(--ink-2);
  display: grid;
  place-items: center;
  transition: background 0.15s ease;
}
.stepper button:hover {
  background: var(--brand-soft);
  color: var(--brand-dark);
}
.stepper button .ic {
  width: 16px;
  height: 16px;
}
.stepper b {
  min-width: 32px;
  text-align: center;
  font-size: 16px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.stepper span {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-right: 5px;
}
.tsum {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 12px 2px;
  font-size: 12px;
  color: var(--ink-3);
}
.tsum .ic {
  width: 14px;
  height: 14px;
  color: var(--brand);
  flex: none;
}
.cta {
  height: 50px;
  font-size: 15.5px;
}
</style>
