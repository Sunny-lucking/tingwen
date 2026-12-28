<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { AppHeader, LoginSheet, useAuthStore, type HeaderBrand } from '@peigexing/auth-kit/vue';
import ToastStack from '@/components/ToastStack.vue';
import TwIconSprite from '@/components/TwIconSprite.vue';
import ReaderDialog from '@/components/ReaderDialog.vue';
import { useReaderStore } from '@/stores/reader';

const route = useRoute();
const auth = useAuthStore();
const reader = useReaderStore();
const bare = computed(() => !!route.meta.bare);

// 翻页转场（v1.15）：首页（第 1 页 · 目录）→ 朗读页（第 2 页）像翻书一样向右翻过去，返回时反向翻回
const ROUTE_DEPTH: Record<string, number> = { home: 0, setup: 1, player: 2 };
const turnName = ref<'page' | 'turn-next' | 'turn-prev'>('page');
watch(
  () => route.name,
  (to, from) => {
    const a = ROUTE_DEPTH[String(from ?? '')] ?? 0;
    const b = ROUTE_DEPTH[String(to ?? '')] ?? 0;
    if (to === 'player' && b > a) turnName.value = 'turn-next';
    else if (from === 'player' && to === 'home') turnName.value = 'turn-prev';
    else turnName.value = 'page';
  },
);

// 共享头部（@peigexing/auth-kit/vue 的 AppHeader，与「小账本」同款，左上角培歌行标识参考「黄金矿工」）：
// 左品牌（听 + 培歌行 / 听文 · READ ALOUD，点击回主站）+ 右「最近 N 篇」+ 任意门 + 登录 / 头像
const brand: HeaderBrand = {
  mark: '听',
  name: '培歌行',
  sub: '听文 · READ ALOUD',
  to: 'https://123.249.108.2',
  ariaLabel: '培歌行首页',
};
const count = computed(() => reader.articles.length);
function goRecent(e: MouseEvent) {
  const el = document.getElementById('recent');
  if (el) {
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// 登录后把云端文章拉下来合并（本地较新的再推回云端）
watch(
  () => auth.user?.id,
  (id) => {
    if (id) void reader.pullFromServer();
  },
);
</script>

<template>
  <TwIconSprite />
  <AppHeader v-if="!bare" :brand="brand" me-to="/me" me-external>
    <template #actions>
      <a href="#recent" class="tw-count" :title="count ? `最近 ${count} 篇` : '还没有朗读记录'" @click="goRecent">
        <svg class="tw-count-ic"><use href="#i-headphone" /></svg>最近 {{ count }} 篇
      </a>
    </template>
  </AppHeader>

  <router-view v-slot="{ Component, route: r }">
    <transition :name="turnName" mode="out-in">
      <component :is="Component" :key="r.name" />
    </transition>
  </router-view>

  <LoginSheet />
  <ReaderDialog />
  <ToastStack />
</template>

<style scoped>
/* 共享头部 actions 插槽：「最近 N 篇」入口（左上角品牌字标用 AppHeader 默认的「听」翻面方块，见 brand.mark） */
.tw-count {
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
  transition: background 0.15s ease, transform 0.12s ease;
}

.tw-count:hover {
  background: var(--brand-soft-2, #ffe3e8);
}

.tw-count:active {
  transform: scale(0.95);
}

.tw-count-ic {
  width: 14px;
  height: 14px;
  display: block;
}

@media (max-width: 390px) {
  .tw-count {
    display: none;
  }
}
</style>