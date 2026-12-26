import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  // 环境变量统一放仓库根目录的 .env（VITE_* 供前端读取）
  const env = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '');
  const authTarget = env.VITE_AUTH_TARGET || 'http://127.0.0.1:8787';
  const apiTarget = env.VITE_API_TARGET || 'http://127.0.0.1:8793';

  return {
    envDir: '..',
    // 线上部署在 https://<主站域名>/tw/（VITE_BASE=/tw/）；本地开发默认 /
    base: env.VITE_BASE || '/',
    plugins: [vue()],
    resolve: {
      // 共享登录包通过 file: 引入，强制复用同一份 vue/pinia 实例
      dedupe: ['vue', 'pinia'],
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: Number(env.VITE_PORT || 5176),
      strictPort: false,
      host: '0.0.0.0',
      proxy: {
        // 统一登录接口在主站（本地 8787；线上 Nginx 把 /api/auth 转给主站）
        '/api/auth': { target: authTarget, changeOrigin: true },
        '/uploads': { target: authTarget, changeOrigin: true },
        // 听文业务接口（语音合成 / 音色 / 文章同步）
        '/tw/api': { target: apiTarget, changeOrigin: true },
      },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 900,
    },
  };
});
