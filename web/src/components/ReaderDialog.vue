<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useReaderStore } from '@/stores/reader';
import { fmtClock, fmtCount, fmtDurText } from '@/lib/text';

const router = useRouter();
const reader = useReaderStore();

const a = computed(() => reader.current);
const voice = computed(() => reader.voice);
const remainSec = computed(() => Math.max(0, reader.totalSec - reader.elapsedSec));
const remainSentences = computed(() => Math.max(0, reader.sentences.length - 1 - reader.currentIndex));

function goHome() {
  reader.dismissDialog();
  void router.push('/');
}
</script>

<template>
  <Teleport to="body">
    <div v-if="reader.dialogMode !== 'none' && a" class="tmd-mask">
      <div class="dialog" role="dialog" aria-modal="true">
        <!-- 定时到点 -->
        <template v-if="reader.dialogMode === 'timer'">
          <div class="dg-ic"><svg class="ic"><use href="#i-moon" /></svg></div>
          <h3>定时已到，已为你暂停</h3>
          <p>
            《{{ a.title }}》读到 <b class="num">{{ fmtClock(reader.elapsedSec) }}</b><br />
            下次点开，从这里接着听
          </p>
          <div class="dg-mini">
            <span class="vav sm" :class="'v-' + voice.tone">{{ voice.char }}</span>
            <div>
              <b>{{ voice.name }} · 剩余约 {{ fmtDurText(remainSec) }}</b>
              <span>还有 {{ remainSentences }} 句没读完 · 断点已保存</span>
            </div>
          </div>
          <button class="btn-pri block cta" type="button" @click="reader.continueWithTimer(15)">
            <svg class="ic"><use href="#i-play" /></svg>继续播放 15 分钟
          </button>
          <button class="dg-ghost" type="button" @click="reader.dismissDialog()">今晚就到这</button>
        </template>

        <!-- 自然读完 / 播完本篇 -->
        <template v-else>
          <div class="dg-ic ok"><svg class="ic"><use href="#i-check" /></svg></div>
          <h3>本篇已读完</h3>
          <p>
            《{{ a.title }}》共 {{ fmtCount(a.charCount) }} 字<br />
            用「{{ voice.name }}」陪你读完了
          </p>
          <div class="dg-mini">
            <span class="vav sm" :class="'v-' + voice.tone">{{ voice.char }}</span>
            <div>
              <b>{{ voice.name }} · 用时约 {{ fmtDurText(reader.totalSec) }}</b>
              <span>想再听一遍，或者换一篇继续</span>
            </div>
          </div>
          <button class="btn-pri block cta" type="button" @click="reader.replay()">
            <svg class="ic"><use href="#i-history" /></svg>再听一遍
          </button>
          <button class="dg-ghost" type="button" @click="goHome">返回首页</button>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tmd-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(12, 12, 18, 0.58);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: mask-in 0.22s ease both;
}
@keyframes mask-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.dialog {
  width: min(100%, 336px);
  background: #fff;
  border-radius: 28px;
  padding: 24px 20px 14px;
  text-align: center;
  box-shadow: 0 30px 70px rgba(10, 10, 20, 0.38);
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: dg 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
}
@keyframes dg {
  from { opacity: 0; transform: translateY(10px) scale(0.92); }
  to { opacity: 1; transform: none; }
}
.dg-ic {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
  display: grid;
  place-items: center;
  margin-bottom: 12px;
}
.dg-ic .ic {
  width: 28px;
  height: 28px;
}
.dg-ic.ok {
  background: #e6f6ee;
  color: #109a62;
}
.dialog h3 {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.dialog > p {
  font-size: 13px;
  color: var(--ink-3);
  line-height: 1.75;
  margin-top: 6px;
}
.dialog > p b {
  color: var(--ink);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.dg-mini {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  margin-top: 14px;
  padding: 9px 12px;
  border-radius: 16px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  text-align: left;
}
.dg-mini b {
  display: block;
  font-size: 13px;
  font-weight: 700;
}
.dg-mini span {
  display: block;
  font-size: 11.5px;
  color: var(--ink-3);
  margin-top: 1px;
}
.cta {
  margin-top: 14px;
  height: 48px;
  font-size: 15px;
}
.cta .ic {
  width: 17px;
  height: 17px;
}
.dg-ghost {
  height: 40px;
  margin-top: 2px;
  padding: 0 18px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink-3);
  border-radius: 999px;
  transition: color 0.15s ease, background 0.15s ease;
}
.dg-ghost:hover {
  color: var(--ink-2);
  background: var(--bg-3);
}
</style>
