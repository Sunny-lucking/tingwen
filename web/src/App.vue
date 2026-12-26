<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { LoginSheet, useAuthStore } from '@peigexing/auth-kit/vue';
import AppHeader from '@/components/AppHeader.vue';
import ToastStack from '@/components/ToastStack.vue';
import TwIconSprite from '@/components/TwIconSprite.vue';
import ReaderDialog from '@/components/ReaderDialog.vue';
import { useReaderStore } from '@/stores/reader';

const route = useRoute();
const auth = useAuthStore();
const reader = useReaderStore();
const bare = computed(() => !!route.meta.bare);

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
  <AppHeader v-if="!bare" />

  <router-view v-slot="{ Component, route: r }">
    <transition name="page" mode="out-in">
      <component :is="Component" :key="r.name" />
    </transition>
  </router-view>

  <LoginSheet />
  <ReaderDialog />
  <ToastStack />
</template>
