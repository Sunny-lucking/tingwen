import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { configureAuthKit, useAuthStore } from '@peigexing/auth-kit/vue';
import App from './App.vue';
import router from './router';
import { toast } from './stores/toast';
import { loadVoiceCapabilities } from './lib/voices';
import './styles/global.css';
import '@peigexing/auth-kit/vue/style.css';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

// 仅开发环境：把 store 挂到 window 方便调试 / 自动化测试（生产构建会被剔除）
if (import.meta.env.DEV) {
  void import('./stores/reader').then(({ useReaderStore }) => {
    (window as unknown as { __tingwen?: unknown }).__tingwen = { reader: useReaderStore(pinia) };
  });
}

// 共享登录包：接口同源（''），提示统一走顶部 toast
configureAuthKit({
  baseUrl: '',
  toast: (text, kind) => toast(text, kind === 'success' ? 'success' : 'info'),
});

// 挂载前并行做两件事：同步登录态（读取主站 Cookie p_session）+ 拉音色能力（真人音色组是否启用），避免首屏列表跳变
const auth = useAuthStore(pinia);
Promise.all([auth.refresh().catch(() => undefined), loadVoiceCapabilities()]).finally(() => {
  app.use(router);
  app.mount('#app');
});
