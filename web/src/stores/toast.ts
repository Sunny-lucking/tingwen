import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastKind = 'success' | 'info' | 'error';

export interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
  leaving: boolean;
}

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);
  let seq = 0;

  function dismiss(id: number) {
    const it = items.value.find((t) => t.id === id);
    if (!it || it.leaving) return;
    it.leaving = true;
    window.setTimeout(() => {
      items.value = items.value.filter((t) => t.id !== id);
    }, 240);
  }

  function push(text: string, kind: ToastKind = 'info', ms = 3200) {
    const id = (seq += 1);
    items.value.push({ id, text, kind, leaving: false });
    if (items.value.length > 3) items.value.splice(0, items.value.length - 3);
    window.setTimeout(() => dismiss(id), ms);
  }

  return { items, push, dismiss };
});

/** 组件外也能直接调用的轻量提示（pinia 未就绪时静默忽略） */
export function toast(text: string, kind: ToastKind = 'info') {
  try {
    useToastStore().push(text, kind);
  } catch {
    /* pinia 尚未安装 */
  }
}
