<script setup lang="ts">
import { computed } from 'vue';
import { AuthButton } from '@peigexing/auth-kit/vue';
import { useReaderStore } from '@/stores/reader';

const reader = useReaderStore();
const count = computed(() => reader.articles.length);

function goRecent(e: MouseEvent) {
  const el = document.getElementById('recent');
  if (el) {
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
</script>

<template>
  <header class="hd">
    <div class="container hd-in">
      <RouterLink to="/" class="brand" aria-label="听文首页">
        <span class="logo"><svg class="ic"><use href="#i-wave" /></svg></span>
        <span class="word">听文</span>
      </RouterLink>
      <div class="hd-r">
        <a href="#recent" class="hd-count" :title="count ? '最近收听' : '还没有收听记录'" @click="goRecent">
          <svg class="ic"><use href="#i-headphone" /></svg>已听 {{ count }} 篇
        </a>
        <AuthButton />
      </div>
    </div>
  </header>
</template>

<style scoped>
.hd {
  position: sticky;
  top: 0;
  z-index: 60;
  height: var(--header-h);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: saturate(180%) blur(14px);
  border-bottom: 1px solid var(--line);
}
.hd-in {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.hd-r {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.hd-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-dark);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.hd-count .ic {
  width: 14px;
  height: 14px;
}
@media (max-width: 400px) {
  .hd-count {
    display: none;
  }
}
</style>
