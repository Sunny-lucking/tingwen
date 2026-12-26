<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { AppHeader, LoginSheet, useAuthStore } from '@peigexing/auth-kit/vue';
import ToastStack from '@/components/ToastStack.vue';
import TwIconSprite from '@/components/TwIconSprite.vue';
import ReaderDialog from '@/components/ReaderDialog.vue';
import { useReaderStore } from '@/stores/reader';

const route = useRoute();
const auth = useAuthStore();
const reader = useReaderStore();
const bare = computed(() => !!route.meta.bare);

// 共享头部（@peigexing/auth-kit/vue 的 AppHeader，与「小账本」同款）：
// 品牌 logo 用听文的声波图标插槽替换，右侧保留「最近 N 篇」+ 任意门 + 登录/头像
const brand = { name: '听文', sub: '把文章读给你听', ariaLabel: '听文首页' };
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
    <template #logo>
      <span class="tw-logo" aria-hidden="true"><svg class="tw-logo-ic"><use href="#i-wave" /></svg></span>
    </template>
    <template #actions>
      <a href="#recent" class="tw-count" :title="count ? `最近 ${count} 篇` : '还没有朗读记录'" @click="goRecent">
        <svg class="tw-count-ic"><use href="#i-headphone" /></svg>最近 {{ count }} 篇
      </a>
    </template>
  </AppHeader>

  <router-view v-slot="{ Component, route: r }">
    <transition name="page" mode="out-in">
      <component :is="Component" :key="r.name" />
    </transition>
  </router-view>

  <LoginSheet />
  <ReaderDialog />
  <ToastStack />
</template>

<style scoped>
/* 共享头部插槽：听文声波 logo + 「最近 N 篇」入口 */
.tw-logo {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: linear-gradient(150deg, #ff5a75, var(--brand) 48%, var(--brand-dark));
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
  box-shadow: 0 4px 12px rgba(255, 43, 78, 0.26);
}

.tw-logo-ic {
  width: 18px;
  height: 18px;
  display: block;
}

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

@media (max-width: 420px) {
  .tw-logo {
    width: 28px;
    height: 28px;
  }

  .tw-logo-ic {
    width: 17px;
    height: 17px;
  }
}

@media (max-width: 390px) {
  .tw-count {
    display: none;
  }
}
</style>