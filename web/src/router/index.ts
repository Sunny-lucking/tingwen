import { createRouter, createWebHistory } from 'vue-router';
import { useReaderStore } from '@/stores/reader';

const router = createRouter({
  // 线上部署在子路径 /tw/（构建时 VITE_BASE=/tw/），本地开发为 /
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior() {
    return { top: 0 };
  },
  routes: [
    { path: '/', name: 'home', component: () => import('@/views/HomeView.vue') },
    { path: '/setup', name: 'setup', component: () => import('@/views/SetupView.vue') },
    { path: '/player', name: 'player', component: () => import('@/views/PlayerView.vue'), meta: { bare: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

// 没有草稿不能进朗读设置；没有装载文章不能进播放页
router.beforeEach((to) => {
  const reader = useReaderStore();
  if (to.name === 'setup' && !reader.draft) return { name: 'home' };
  if (to.name === 'player' && !reader.current) return { name: 'home' };
  return true;
});

export default router;
