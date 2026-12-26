<script setup lang="ts">
import { useToastStore } from '@/stores/toast';

const t = useToastStore();
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <div v-for="it in t.items" :key="it.id" class="toast" :class="[it.kind, { 'toast-out': it.leaving }]">
      <span class="tk">
        <svg class="ic"><use :href="it.kind === 'error' ? '#i-x' : it.kind === 'info' ? '#i-clock' : '#i-check'" /></svg>
      </span>
      <span>{{ it.text }}</span>
    </div>
  </div>
</template>
