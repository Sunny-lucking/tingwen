/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PORT?: string;
  readonly VITE_BASE?: string;
  readonly VITE_AUTH_TARGET?: string;
  readonly VITE_API_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

/** 媒体会话（锁屏 / 耳机控制条），部分浏览器未内置类型 */
interface MediaSessionMetadata {
  title?: string;
  artist?: string;
  album?: string;
}
