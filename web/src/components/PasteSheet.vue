<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';

const emit = defineEmits<{ (e: 'close'): void; (e: 'confirm', text: string): void }>();

const text = ref('');
const hint = ref('');
const box = ref<HTMLTextAreaElement | null>(null);

onMounted(async () => {
  await nextTick();
  box.value?.focus();
});

function submit() {
  const t = text.value.trim();
  if (t.length < 30) {
    hint.value = `内容太短了，再多粘一点（至少 30 字，现在 ${t.length} 字）`;
    return;
  }
  emit('confirm', t);
}
</script>

<template>
  <Teleport to="body">
    <div class="sheet-mask" @click.self="emit('close')">
      <div class="sheet paste-sheet" role="dialog" aria-modal="true" aria-label="粘贴文章">
        <span class="handle"></span>
        <div class="sh-head">
          <div>
            <h3>粘贴文章</h3>
            <p>把复制好的文字粘进来（长按输入框 → 粘贴，或 Ctrl+V）</p>
          </div>
          <button class="iconbtn" type="button" aria-label="关闭" @click="emit('close')">
            <svg class="ic"><use href="#i-x" /></svg>
          </button>
        </div>
        <textarea
          ref="box"
          v-model="text"
          class="paste-area"
          rows="8"
          placeholder="在这里粘贴文章内容，标题和正文可以一起粘……"
          @input="hint = ''"
        ></textarea>
        <p v-if="hint" class="paste-err">{{ hint }}</p>
        <div class="paste-foot">
          <button class="btn-ghost" type="button" @click="emit('close')">取消</button>
          <button class="btn-pri" type="button" @click="submit">
            <svg class="ic"><use href="#i-chev-r" /></svg>下一步
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.paste-sheet {
  padding-bottom: calc(22px + env(safe-area-inset-bottom, 0px));
}
.paste-area {
  width: 100%;
  min-height: 188px;
  max-height: 40vh;
  resize: vertical;
  border: 1.5px solid var(--line-2);
  border-radius: 16px;
  background: var(--bg-2);
  padding: 13px 14px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--ink);
  outline: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.paste-area:focus {
  border-color: var(--brand);
  background: #fff;
  box-shadow: 0 0 0 4px var(--brand-soft);
}
.paste-area::placeholder {
  color: var(--muted);
}
.paste-err {
  margin: 8px 2px 0;
  font-size: 12.5px;
  color: var(--brand-dark);
  font-weight: 600;
}
.paste-foot {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}
.paste-foot .btn-ghost {
  height: 46px;
  padding: 0 22px;
}
.paste-foot .btn-pri {
  flex: 1;
}
.paste-foot .btn-pri .ic {
  width: 16px;
  height: 16px;
}
</style>
