<script setup lang="ts">
import { useReaderStore, RATE_OPTIONS } from '@/stores/reader';
import { rateLabel } from '@/lib/text';

const emit = defineEmits<{ (e: 'close'): void }>();
const reader = useReaderStore();
</script>

<template>
  <Teleport to="body">
    <div class="sheet-mask" @click.self="emit('close')">
      <div class="sheet speed-sheet" role="dialog" aria-modal="true" aria-label="语速">
        <span class="handle"></span>
        <div class="sh-head">
          <div>
            <h3>语速</h3>
            <p>0.75x – 2.0x，随时可调，不会重置进度</p>
          </div>
          <button class="iconbtn" type="button" aria-label="关闭" @click="emit('close')">
            <svg class="ic"><use href="#i-x" /></svg>
          </button>
        </div>
        <div class="seg big-seg">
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
        <p class="speed-tip">
          当前 <b>{{ rateLabel(reader.rate) }}</b>：每分钟约 {{ Math.round((260 * reader.rate) / 1) }} 字，预计读完这篇需要
          {{ Math.round((reader.totalChars * 0.23) / reader.rate / 60 * 10) / 10 }} 分钟
        </p>
        <button class="btn-pri block" type="button" @click="emit('close')">完成</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.speed-sheet {
  padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
}
.big-seg {
  height: 48px;
  margin-top: 4px;
}
.big-seg button {
  font-size: 14.5px;
}
.speed-tip {
  margin: 12px 4px 16px;
  font-size: 12.5px;
  color: var(--ink-3);
  line-height: 1.7;
}
.speed-tip b {
  color: var(--brand-dark);
  font-weight: 700;
}
.speed-sheet .btn-pri {
  height: 48px;
  font-size: 15.5px;
}
</style>
