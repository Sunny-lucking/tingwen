<template>
  <!-- SVG 图标库：全局用 <svg class="ic"><use href="#i-xxx" /></svg> 引用 -->
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <defs>
      <symbol id="i-wave" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4.5 10v4" /><path d="M9 6.5v11" /><path d="M13.5 9v6" /><path d="M18 4.5v15" /></g></symbol>
      <symbol id="i-paste" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4.5" width="14" height="16.5" rx="3" /><rect x="8.6" y="2.6" width="6.8" height="3.8" rx="1.4" fill="currentColor" stroke="none" /><path d="M9 11.6h6M9 15.2h4" /></g></symbol>
      <symbol id="i-play" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.4v13.2a1 1 0 0 0 1.53.85l10.3-6.6a1 1 0 0 0 0-1.7L9.53 4.55A1 1 0 0 0 8 5.4z" /></symbol>
      <symbol id="i-pause" viewBox="0 0 24 24"><g fill="currentColor"><rect x="6.2" y="4.8" width="4.3" height="14.4" rx="1.4" /><rect x="13.5" y="4.8" width="4.3" height="14.4" rx="1.4" /></g></symbol>
      <symbol id="i-prev" viewBox="0 0 24 24"><path fill="currentColor" d="M18.6 6.1v11.8a.8.8 0 0 1-1.25.66L9 12.66a.8.8 0 0 1 0-1.32l8.35-5.9a.8.8 0 0 1 1.25.66z" /><rect x="5" y="5.6" width="2.6" height="12.8" rx="1.3" fill="currentColor" /></symbol>
      <symbol id="i-next" viewBox="0 0 24 24"><path fill="currentColor" d="M5.4 6.1v11.8a.8.8 0 0 0 1.25.66L15 12.66a.8.8 0 0 0 0-1.32L6.65 5.44a.8.8 0 0 0-1.25.66z" /><rect x="16.4" y="5.6" width="2.6" height="12.8" rx="1.3" fill="currentColor" /></symbol>
      <symbol id="i-rew15" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 12a7.9 7.9 0 1 0 2.6-5.85" /><path d="M4.1 4.6v4.4h4.4" /></g><text x="12.2" y="15.2" text-anchor="middle" font-size="7" font-weight="800" fill="currentColor">15</text></symbol>
      <symbol id="i-fwd15" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M19.8 12a7.9 7.9 0 1 1-2.6-5.85" /><path d="M19.9 4.6v4.4h-4.4" /></g><text x="11.8" y="15.2" text-anchor="middle" font-size="7" font-weight="800" fill="currentColor">15</text></symbol>
      <symbol id="i-clock" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.4" /><path d="M12 7.4V12l3.1 2" /></g></symbol>
      <symbol id="i-chev-r" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9.5 5.5 16 12l-6.5 6.5" /></symbol>
      <symbol id="i-chev-l" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M14.5 5.5 8 12l6.5 6.5" /></symbol>
      <symbol id="i-chev-d" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5.5 9.5 12 16l6.5-6.5" /></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M4.8 12.8 9.7 17.6 19.4 6.8" /></symbol>
      <symbol id="i-x" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18" /></symbol>
      <symbol id="i-plus" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 5.5v13M5.5 12h13" /></symbol>
      <symbol id="i-minus" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5.5 12h13" /></symbol>
      <symbol id="i-moon" viewBox="0 0 24 24"><path fill="currentColor" d="M19.8 14.4A8.2 8.2 0 0 1 9.6 4.2a8.2 8.2 0 1 0 10.2 10.2z" /></symbol>
      <symbol id="i-swap" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 8h13l-3.2-3.2" /><path d="M19.5 16h-13l3.2 3.2" /></g></symbol>
      <symbol id="i-spark" viewBox="0 0 24 24"><g fill="currentColor"><path d="M11 3.6l1.75 4.65L17.4 10l-4.65 1.75L11 16.4l-1.75-4.65L4.6 10l4.65-1.75z" /><circle cx="18" cy="17" r="1.7" /></g></symbol>
      <symbol id="i-headphone" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3" /><rect x="3.4" y="13.4" width="4.2" height="6.4" rx="2.1" /><rect x="16.4" y="13.4" width="4.2" height="6.4" rx="2.1" /></g></symbol>
      <symbol id="i-doc" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="3" /><path d="M8.6 8.4h6.8M8.6 12h6.8M8.6 15.6h4.2" /></g></symbol>
      <symbol id="i-history" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5" /><path d="M4.1 4.6V9h4.4" /><path d="M12 8.2v4l2.8 1.8" /></g></symbol>
      <symbol id="i-volume" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.6v4.8h3.2L12 18.4V5.6L7.2 9.6z" /><path d="M15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8" /></g></symbol>
      <symbol id="i-trash" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M9.6 7V4.8h4.8V7M7 7l.8 12.2h8.4L17 7" /></g></symbol>
      <symbol id="i-bookmark" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M6.5 4.5h11v15.2l-5.5-4.1-5.5 4.1V4.5Z" /></symbol>
      <symbol id="i-bookmark-fill" viewBox="0 0 24 24"><path fill="currentColor" d="M6.5 4.5h11v15.2l-5.5-4.1-5.5 4.1V4.5Z" /></symbol>
    </defs>
  </svg>
</template>
