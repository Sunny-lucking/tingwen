import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { useAuthStore } from '@peigexing/auth-kit/vue';
import { api } from '@/api/client';
import { toast } from './toast';
import { previewText, voiceById } from '@/lib/voices';
import { SEC_PER_CHAR, clamp, genId, parseArticle, sentencesOfParagraphs } from '@/lib/text';
import type { Article, Draft, PublicArticle, Sentence, TimerPreset } from '@/types';

// v1.14：慢速档补 0.8 / 0.85 / 0.9（都 < 1，走服务端原生慢读）；1.0x 及以上仍由前端 playbackRate 变速
export const RATE_OPTIONS = [0.75, 0.8, 0.85, 0.9, 1, 1.25, 1.5, 2] as const;

const LS_ARTICLES = 'tw.articles.v1';
const LS_SETTINGS = 'tw.settings.v1';
const LS_DRAFT = 'tw.draft.v1';
const LS_CURRENT = 'tw.current.v1';
const MAX_ARTICLES = 30;

function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function saveJson(key: string, val: unknown) {
  try {
    if (val === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* 存储被禁用 / 已满时忽略 */
  }
}

function isRate(r: unknown): r is number {
  return (RATE_OPTIONS as readonly number[]).includes(Number(r));
}

function isArticle(a: unknown): a is Article {
  const x = a as Article;
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.paragraphs) && x.paragraphs.length > 0;
}

export type TimerMode = 'off' | 'minutes' | 'end';
export type DialogMode = 'none' | 'timer' | 'finished';

/**
 * 听文 · 阅读器 Store
 * - 文章库（本地优先，登录后与 tw_articles 双向同步）
 * - 播放引擎：逐句取音频 → 队列预取后两句 → 逐句高亮 → 断点续听
 * - 定时关闭：5/15/30/60 分钟、自定义 1–180、播完本篇；到点暂停并弹断点卡片
 */
export const useReaderStore = defineStore('reader', () => {
  // ============================== 持久化状态 ==============================
  const articles = ref<Article[]>([]);
  const settings = ref<{ voiceId: string; rate: number }>({ voiceId: 'yujie', rate: 1 });
  const draft = ref<Draft | null>(null);
  const currentId = ref<string | null>(null);

  // ============================== 播放器状态 ==============================
  const voiceId = ref(settings.value.voiceId);
  const rate = ref(settings.value.rate);
  const currentIndex = ref(0);
  const playing = ref(false);
  const buffering = ref(false);
  const loaded = ref(false);
  const elapsedSec = ref(0);
  /** 自动播放被拦截 / 合成失败重试耗尽：需要用户点一下播放键 */
  const errorPaused = ref(false);

  // 试听
  const previewVoiceId = ref<string | null>(null);

  // 定时关闭
  const timerMode = ref<TimerMode>('off');
  const timerMinutes = ref(0);
  const timerDeadline = ref(0);
  const timerRemainingMs = ref(0);
  const dialogMode = ref<DialogMode>('none');

  // 弹层
  const voiceSheetOpen = ref(false);
  const timerSheetOpen = ref(false);
  const speedSheetOpen = ref(false);

  // ============================== 计算属性 ==============================
  const current = computed<Article | null>(() => articles.value.find((a) => a.id === currentId.value) || null);
  const sentences = computed<Sentence[]>(() => (current.value ? sentencesOfParagraphs(current.value.paragraphs) : []));
  const paragraphs = computed<string[]>(() => current.value?.paragraphs || []);
  const totalChars = computed(() => current.value?.charCount || 0);
  const totalSec = computed(() => Math.max(1, (totalChars.value * SEC_PER_CHAR) / rate.value));
  const progressRatio = computed(() => clamp(elapsedSec.value / totalSec.value, 0, 1));
  const voice = computed(() => voiceById(voiceId.value));
  const timerActive = computed(() => timerMode.value !== 'off');
  const recent = computed<Article[]>(() => [...articles.value].sort((a, b) => b.updatedAt - a.updatedAt));

  // ============================== 首页「大家都在听」（v1.12：保存即公开） ==============================
  const publicList = ref<PublicArticle[]>([]);
  const publicLoading = ref(false);
  const publicLoaded = ref(false);

  // ============================== 引擎内部变量（非响应式） ==============================
  /**
   * 锁屏 / 切后台继续播放的关键：
   * 整篇朗读从头到尾只复用同一个 <audio>（player）——每句读完只是在 ended 回调里同步换 src 接着播，
   * 不在后台新建 Audio、不先 pause 再播，再配合 Media Session（锁屏控制条 + 播放状态 + 进度）。
   */
  let player: HTMLAudioElement | null = null;
  /** 已经 fetch 好的下一句：index → blob URL（ended 时同步换 src，后台切句不用等网络） */
  const prefetched = new Map<number, string>();
  /** 正在拉取的预取任务：index → AbortController */
  const prefetchJobs = new Map<number, AbortController>();
  /** player 当前装的是第几句 */
  let audioIndex = -1;
  /** player 元素上绑定的回调属于哪一轮装载（ensurePlayer 只绑一次监听，用 token 让旧回调作废） */
  let handlerToken = 0;
  let pendingSeekFrac = 0;
  let retryCount = 0;
  let wantPlay = false;
  let playToken = 0;
  let tickTimer: number | null = null;
  let previewAudio: HTMLAudioElement | null = null;
  let syncTimer: number | null = null;
  /** 文章 id → 句子表缓存（段落不变就不用重算） */
  const sentenceCache = new Map<string, { key: string; list: Sentence[] }>();

  function sentencesFor(a: Article): Sentence[] {
    const key = `${a.paragraphs.length}:${a.charCount}`;
    const hit = sentenceCache.get(a.id);
    if (hit && hit.key === key) return hit.list;
    const list = sentencesOfParagraphs(a.paragraphs);
    sentenceCache.set(a.id, { key, list });
    return list;
  }

  function ttsUrl(index: number, vId: string): string {
    const s = sentences.value[index];
    return api.ttsUrl(vId, s ? s.t : '', ttsRateParam());
  }

  /** 慢速档（0.75x）交给服务端原生慢读（音色基速 × 用户慢速 合成 prosody rate），不用 playbackRate 0.75 做时间拉伸（会发闷、有顿感） */
  function nativeSlow(): boolean {
    return rate.value < 1;
  }

  /** 传给服务端的慢速参数：只有 1x 以下的档位才带（1x 及以上地址不变，沿用原来的缓存） */
  function ttsRateParam(): number | undefined {
    return nativeSlow() ? rate.value : undefined;
  }

  /** 音频元素应使用的 playbackRate：慢速档服务端已经放慢，元素按 1 倍播；其余档位仍由元素变速 */
  function effectivePlaybackRate(): number {
    return nativeSlow() ? 1 : rate.value;
  }

  // ============================== 本地持久化 ==============================
  function saveArticles() {
    saveJson(LS_ARTICLES, articles.value);
  }

  function saveSettings() {
    saveJson(LS_SETTINGS, settings.value);
  }

  function persistDraft() {
    saveJson(LS_DRAFT, draft.value);
  }

  function saveCurrent() {
    saveJson(LS_CURRENT, currentId.value);
  }

  // ============================== 登录后同步（静默） ==============================
  function loggedIn(): boolean {
    try {
      return !!useAuthStore().user;
    } catch {
      return false;
    }
  }

  async function pushArticle(a: Article) {
    if (!loggedIn()) return;
    try {
      await api.putArticle(a);
      // 保存 / 取消保存 / 改标题都会影响公开列表：首页已经加载过就顺手刷新
      if (publicLoaded.value) void loadPublicArticles();
    } catch {
      /* 同步失败不影响本地 */
    }
  }

  /** 拉取首页「大家都在听」列表（公开文章摘要；失败静默，保留上一次结果） */
  async function loadPublicArticles() {
    if (publicLoading.value) return;
    publicLoading.value = true;
    try {
      const { articles } = await api.listPublicArticles();
      if (Array.isArray(articles)) {
        publicList.value = articles.filter((p) => p && typeof p.id === 'string' && typeof p.title === 'string');
        publicLoaded.value = true;
      }
    } catch {
      /* 静默失败 */
    } finally {
      publicLoading.value = false;
    }
  }

  /**
   * 点开一篇公开文章：取详情 → 在本机文章库建一份副本（id 加 pub_ 前缀，不覆盖自己的文章）并从断点播放
   * 副本 publicCopy=true：收藏它时不会再公开一次（PUT 带 isPublic:false），避免首页出现重复条目
   */
  async function openPublicArticle(id: string): Promise<Article | null> {
    let full: Article | null = null;
    try {
      const r = await api.getPublicArticle(id);
      full = r && isArticle(r.article) ? r.article : null;
    } catch {
      full = null;
    }
    if (!full) {
      void loadPublicArticles();
      return null;
    }
    const localId = `pub_${full.id}`;
    let a = articles.value.find((x) => x.id === localId);
    if (!a) {
      a = {
        id: localId,
        title: full.title,
        source: full.source || '大家分享',
        paragraphs: full.paragraphs,
        charCount: full.charCount || full.paragraphs.join('').length,
        voiceId: voiceById(full.voiceId).id,
        rate: isRate(full.rate) ? full.rate : 1,
        progress: 0,
        saved: false,
        isPublic: false,
        publicCopy: true,
        authorName: full.authorName || '',
        publishedAt: full.publishedAt || 0,
        createdAt: full.createdAt || Date.now(),
        updatedAt: full.updatedAt || Date.now(),
      };
    } else {
      // 之前打开过：同步最新的标题 / 正文 / 作者
      a.title = full.title;
      a.paragraphs = full.paragraphs;
      a.charCount = full.charCount || a.charCount;
      a.authorName = full.authorName || a.authorName;
      a.updatedAt = full.updatedAt || a.updatedAt;
    }
    upsertArticle(a);
    const opened = openFromList(a.id);
    return opened;
  }

  function scheduleSyncProgress() {
    if (!loggedIn()) return;
    if (syncTimer != null) window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => {
      syncTimer = null;
      const a = current.value;
      if (!a || !loggedIn()) return;
      void api
        .patchProgress(a.id, { progressSentence: a.progress, voiceId: a.voiceId, rate: a.rate, saved: a.saved, updatedAt: a.updatedAt })
        .catch(() => undefined);
    }, 1200);
  }

  /** 登录后拉取云端文章并与本地合并（同一 id 取 updatedAt 更新的一份），本地较新的再推回云端 */
  async function pullFromServer() {
    if (!loggedIn()) return;
    try {
      const { articles: remote } = await api.listArticles();
      const merged = [...articles.value];
      for (const r of remote) {
        if (!isArticle(r)) continue;
        const i = merged.findIndex((x) => x.id === r.id);
        if (i === -1) merged.push(r);
        else if ((r.updatedAt || 0) > (merged[i].updatedAt || 0)) merged[i] = { ...merged[i], ...r };
      }
      merged.sort((x, y) => y.updatedAt - x.updatedAt);
      articles.value = merged.slice(0, MAX_ARTICLES);
      saveArticles();
      for (const a of articles.value) {
        const r = remote.find((x) => x.id === a.id);
        if (!r || (a.updatedAt || 0) > (r.updatedAt || 0)) void pushArticle(a);
      }
    } catch {
      /* 静默失败：匿名模式照常可用 */
    }
  }

  // ============================== 文章库操作 ==============================
  function upsertArticle(a: Article) {
    const i = articles.value.findIndex((x) => x.id === a.id);
    if (i === -1) articles.value.unshift(a);
    else articles.value[i] = a;
    articles.value.sort((x, y) => y.updatedAt - x.updatedAt);
    if (articles.value.length > MAX_ARTICLES) articles.value = articles.value.slice(0, MAX_ARTICLES);
    saveArticles();
  }

  /** 首页粘贴后创建草稿；内容太短返回 false */
  function createDraft(raw: string): boolean {
    const parsed = parseArticle(raw);
    if (!parsed || parsed.charCount < 30) return false;
    draft.value = { raw: raw.trim(), ...parsed, source: '粘贴内容', timerPreset: 'off', savedId: null };
    persistDraft();
    return true;
  }

  function setDraftTitle(title: string) {
    if (!draft.value) return;
    draft.value.title = title;
    persistDraft();
    // 已经点过「保存文章」的草稿：标题改动同步到已保存的那篇文章
    const sid = draft.value.savedId;
    if (sid) {
      const a = articles.value.find((x) => x.id === sid);
      if (a) {
        a.title = title.trim() || '未命名文章';
        a.updatedAt = Date.now();
        saveArticles();
        void pushArticle(a);
      }
    }
  }

  function setDraftTimer(preset: TimerPreset) {
    if (!draft.value) return;
    draft.value.timerPreset = preset;
    persistDraft();
  }

  function discardDraft() {
    draft.value = null;
    saveJson(LS_DRAFT, null);
  }

  // ============================== 保存文章（收藏） ==============================
  /**
   * 把当前草稿保存进文章库（不进入播放页）；重复点只会更新同一篇
   * 保存后的文章会出现在首页「已保存」，随时点开即可朗读
   */
  /** 当前登录用户昵称（公开文章的本地展示用；服务端写入时以验票用户名为准） */
  function myName(): string {
    try {
      return String(useAuthStore().user?.name || '').trim().slice(0, 60) || '读者';
    } catch {
      return '读者';
    }
  }

  /**
   * v1.12 保存即公开：把文章标记为 saved + isPublic（未公开过则写入 publishedAt）；别人公开文章的副本（publicCopy）不二次公开
   */
  function markSaved(a: Article, on: boolean) {
    a.saved = on;
    if (on) {
      if (!a.publicCopy) {
        a.isPublic = true;
        if (!a.publishedAt) a.publishedAt = Date.now();
        a.authorName = myName();
      }
    } else {
      a.isPublic = false;
    }
  }

  function saveDraft(): Article | null {
    const d = draft.value;
    if (!d) return null;
    const now = Date.now();
    const existing = d.savedId ? articles.value.find((x) => x.id === d.savedId) : null;
    const a: Article = existing
      ? {
          ...existing,
          title: d.title.trim() || '未命名文章',
          source: d.source || '粘贴内容',
          paragraphs: d.paragraphs,
          charCount: d.charCount,
          voiceId: voiceId.value,
          rate: rate.value,
          updatedAt: now,
        }
      : {
          id: genId(),
          title: d.title.trim() || '未命名文章',
          source: d.source || '粘贴内容',
          paragraphs: d.paragraphs,
          charCount: d.charCount,
          voiceId: voiceId.value,
          rate: rate.value,
          progress: 0,
          saved: false,
          createdAt: now,
          updatedAt: now,
        };
    markSaved(a, true);
    upsertArticle(a);
    d.savedId = a.id;
    persistDraft();
    void pushArticle(a);
    return a;
  }

  /** 取消草稿的保存：还没朗读过的直接移出文章库，听过则只取消收藏 */
  function unsaveDraft() {
    const d = draft.value;
    if (!d?.savedId) return;
    const a = articles.value.find((x) => x.id === d.savedId);
    if (a) removeArticle(a.id);
    d.savedId = null;
    persistDraft();
  }

  /** 播放页里切换当前文章的「已保存」状态（保存即公开到首页「大家都在听」），返回切换后的状态 */
  function toggleSavedCurrent(): boolean {
    const a = current.value;
    if (!a) return false;
    markSaved(a, !a.saved);
    a.updatedAt = Date.now();
    saveArticles();
    void pushArticle(a);
    return a.saved;
  }

  /** 首页「已保存」里移除一篇：听过的取消收藏（同时从首页公开列表撤下）并保留收听记录，没听过的直接删掉 */
  function removeSaved(id: string): 'unsaved' | 'removed' | null {
    const a = articles.value.find((x) => x.id === id);
    if (!a) return null;
    if ((a.progress || 0) > 0) {
      markSaved(a, false);
      a.updatedAt = Date.now();
      saveArticles();
      void pushArticle(a);
      return 'unsaved';
    }
    removeArticle(id);
    return 'removed';
  }

  function removeArticle(id: string) {
    const i = articles.value.findIndex((x) => x.id === id);
    if (i === -1) return;
    articles.value.splice(i, 1);
    saveArticles();
    if (currentId.value === id) {
      currentId.value = null;
      saveCurrent();
    }
    if (loggedIn()) {
      void api
        .deleteArticle(id)
        .catch(() => undefined)
        .then(() => {
          if (publicLoaded.value) void loadPublicArticles();
        });
    }
  }

  // ============================== 播放引擎 ==============================
  /** 取消并回收某一句的预取（blob URL / 在途请求） */
  function revokePrefetched(index: number) {
    const url = prefetched.get(index);
    if (url) {
      prefetched.delete(index);
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }
    const job = prefetchJobs.get(index);
    if (job) {
      prefetchJobs.delete(index);
      try {
        job.abort();
      } catch {
        /* ignore */
      }
    }
  }

  /** 停止并清空所有预取（换文章 / 换音色时）；player 仍保留（同一个元素贯穿整篇） */
  function clearPool() {
    for (const idx of new Set([...prefetched.keys(), ...prefetchJobs.keys()])) revokePrefetched(idx);
    if (player) {
      try {
        player.pause();
        player.removeAttribute('src');
        player.load();
      } catch {
        /* ignore */
      }
    }
    audioIndex = -1;
    handlerToken = -1;
  }

  /** 丢掉离当前位置太远的预取，省内存 */
  function prunePool() {
    for (const idx of [...prefetched.keys()]) {
      if (idx < currentIndex.value - 1 || idx > currentIndex.value + 4) revokePrefetched(idx);
    }
    for (const idx of [...prefetchJobs.keys()]) {
      if (idx < currentIndex.value - 1 || idx > currentIndex.value + 4) revokePrefetched(idx);
    }
  }

  /** 懒创建唯一的播放元素，并只绑一次事件监听（回调里用 handlerToken 判断是否属于当前一轮装载） */
  function ensurePlayer(): HTMLAudioElement {
    if (player) return player;
    const el = new Audio();
    el.preload = 'auto';
    el.addEventListener('loadedmetadata', () => {
      if (handlerToken !== playToken) return;
      loaded.value = true;
      applyPendingSeek();
      updatePositionState();
    });
    el.addEventListener('canplay', () => {
      if (handlerToken !== playToken) return;
      if (wantPlay) buffering.value = false;
    });
    el.addEventListener('playing', () => {
      if (handlerToken !== playToken) return;
      playing.value = true;
      buffering.value = false;
      retryCount = 0;
      startTicker();
      setMediaState('playing');
      shellStopping = false;
      shellCall('play');
    });
    el.addEventListener('waiting', () => {
      if (handlerToken !== playToken) return;
      if (wantPlay) buffering.value = true;
    });
    el.addEventListener('pause', () => {
      if (handlerToken !== playToken) return;
      if (!el.ended) {
        playing.value = false;
        setMediaState('paused');
        if (!shellStopping) shellCall('pause');
      }
    });
    el.addEventListener('ended', () => {
      if (handlerToken !== playToken) return;
      onSentenceEnded();
    });
    el.addEventListener('error', () => {
      if (handlerToken !== playToken) return;
      onAudioError();
    });
    // 播放中 timeupdate 约每秒 4 次：既刷新进度/定时，也在后台定时器被节流时兜底
    el.addEventListener('timeupdate', () => {
      if (handlerToken !== playToken) return;
      tick();
    });
    player = el;
    return el;
  }

  /**
   * 预取后两句：用 fetch 拉成 blob，切句时同步换 src。
   * 锁屏 / 后台切句不等网络、不依赖后台定时器，衔接更稳。
   */
  function prefetch(index: number) {
    if (index < 0 || index >= sentences.value.length) return;
    if (prefetched.has(index) || prefetchJobs.has(index)) return;
    const vId = voiceId.value;
    const ac = new AbortController();
    prefetchJobs.set(index, ac);
    fetch(ttsUrl(index, vId), { signal: ac.signal, credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error(`tts ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (prefetchJobs.get(index) !== ac) return; // 已被取消 / 换了音色
        prefetchJobs.delete(index);
        if (blob.size < 400) throw new Error('tts empty');
        prefetched.set(index, URL.createObjectURL(blob));
      })
      .catch(() => {
        if (prefetchJobs.get(index) === ac) prefetchJobs.delete(index);
        /* 预取失败不要紧：真正播这一句时会走直连 URL + 重试 */
      });
  }

  function applyPendingSeek() {
    if (!player || pendingSeekFrac <= 0) return;
    const dur = player.duration;
    if (isFinite(dur) && dur > 0.2) {
      try {
        player.currentTime = Math.min(dur - 0.08, Math.max(0, dur * pendingSeekFrac));
      } catch {
        /* ignore */
      }
      pendingSeekFrac = 0;
    }
  }

  /** 取这一句的音频地址：优先用预取好的 blob，其次直连接口（重试时带 _r 绕开缓存） */
  function srcFor(index: number, retry = 0): string {
    if (retry === 0) {
      const blobUrl = prefetched.get(index);
      if (blobUrl) {
        prefetched.delete(index); // 转交给 player 使用，不能再 revoke
        return blobUrl;
      }
    }
    const s = sentences.value[index];
    const base = api.ttsUrl(voiceId.value, s ? s.t : '', ttsRateParam());
    return retry > 0 ? `${base}&_r=${retry}` : base;
  }

  /**
   * 装载当前句的音频；autoplay = 是否立即播放
   * 全程复用同一个 player 元素：只换 src + 递增 token（旧回调作废），
   * 在 ended 回调里同步调用的路径（onSentenceEnded → loadCurrent(true)）不经过任何 await，后台/锁屏也能接着播
   */
  function loadCurrent(autoplay: boolean) {
    const s = sentences.value[currentIndex.value];
    if (!s) return;
    // 又回到前面的句子（回听 / 跳转 / 重听）：清掉「听完」标记
    const ca = current.value;
    if (ca?.finished && currentIndex.value < sentences.value.length - 1) {
      ca.finished = false;
      saveArticles();
    }
    wantPlay = autoplay;
    const token = (playToken += 1);
    const el = ensurePlayer();
    handlerToken = token;
    audioIndex = currentIndex.value;
    loaded.value = false;
    buffering.value = autoplay;
    errorPaused.value = false;
    el.src = srcFor(currentIndex.value);
    el.playbackRate = effectivePlaybackRate();
    updateMediaSession();
    updatePositionState();
    shellCall('meta');

    if (autoplay) {
      el.play().catch((err: unknown) => {
        if (token !== playToken) return;
        const name = (err as { name?: string })?.name;
        if (name === 'AbortError') return;
        // 多数情况是浏览器拦截了自动播放：等用户点一下播放键
        playing.value = false;
        buffering.value = false;
        errorPaused.value = true;
        wantPlay = false;
        setMediaState('paused');
      });
    } else {
      playing.value = false;
      buffering.value = false;
    }

    prefetch(currentIndex.value + 1);
    prefetch(currentIndex.value + 2);
  }

  function onSentenceEnded() {
    const ss = sentences.value;
    const last = ss.length - 1;
    if (currentIndex.value >= last) {
      playing.value = false;
      buffering.value = false;
      wantPlay = false;
      stopTicker();
      elapsedSec.value = totalSec.value;
      // 书架封面「听完」角标（本地标记，局域网/本地存储即可）
      if (current.value && !current.value.finished) {
        current.value.finished = true;
        saveArticles();
      }
      persistProgress();
      // 读完了就结束本轮：不管哪种定时模式都清掉，避免暂停后定时还在空转
      if (timerMode.value !== 'off') clearTimerState();
      setMediaState('paused');
      shellCall('stop');
      dialogMode.value = 'finished';
      return;
    }
    currentIndex.value += 1;
    pendingSeekFrac = 0;
    prunePool();
    loadCurrent(true);
    persistProgress();
  }

  function onAudioError() {
    const idx = currentIndex.value;
    const resume = wantPlay;
    if (retryCount < 2 && resume) {
      retryCount += 1;
      // 媒体元素出错后整个换掉，避免坏元素卡住后面的句子
      if (player) {
        try {
          player.removeAttribute('src');
          player.load();
        } catch {
          /* ignore */
        }
        player = null;
      }
      const el = ensurePlayer();
      const token = (playToken += 1);
      handlerToken = token;
      audioIndex = idx;
      loaded.value = false;
      buffering.value = true;
      errorPaused.value = false;
      el.src = srcFor(idx, retryCount);
      el.playbackRate = effectivePlaybackRate();
      el.play().catch(() => {
        if (token !== playToken) return;
        playing.value = false;
        buffering.value = false;
        errorPaused.value = true;
        wantPlay = false;
      });
      prefetch(idx + 1);
      prefetch(idx + 2);
      return;
    }
    retryCount = 0;
    wantPlay = false;
    playing.value = false;
    buffering.value = false;
    errorPaused.value = true;
    setMediaState('paused');
    shellCall('pause');
    toast('语音合成开小差了，点播放键再试一次', 'error');
  }

  // ---------- 时间轴（按字数估算，平滑且与音频进度同步） ----------
  function tick() {
    const a = player;
    const ss = sentences.value;
    const s = ss[currentIndex.value];
    if (a && s) {
      const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
      const frac = dur ? clamp(a.currentTime / dur, 0, 1) : 0;
      const est = ((s.start + s.t.length * frac) * SEC_PER_CHAR) / rate.value;
      elapsedSec.value = clamp(est, 0, totalSec.value);
      updatePositionState();
    }
    if (timerMode.value === 'minutes') {
      const left = timerDeadline.value - Date.now();
      timerRemainingMs.value = Math.max(0, left);
      if (left <= 0) fireTimer();
    }
  }

  function startTicker() {
    if (tickTimer == null) tickTimer = window.setInterval(tick, 200);
    tick();
  }

  function stopTicker() {
    if (tickTimer != null) {
      window.clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  // ---------- 播放控制 ----------
  async function play() {
    if (!current.value) return;
    dialogMode.value = 'none';
    errorPaused.value = false;
    const a = player;
    if (!a || audioIndex !== currentIndex.value) {
      loadCurrent(true);
      return;
    }
    wantPlay = true;
    buffering.value = !loaded.value;
    try {
      await a.play();
      startTicker();
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name === 'AbortError') return;
      playing.value = false;
      buffering.value = false;
      errorPaused.value = true;
      wantPlay = false;
      setMediaState('paused');
    }
  }

  function pause() {
    wantPlay = false;
    if (player) player.pause();
    playing.value = false;
    stopTicker();
    tick();
    setMediaState('paused');
    if (!shellStopping) shellCall('pause');
    persistProgress();
  }

  function toggle() {
    if (playing.value || buffering.value) pause();
    else void play();
  }

  function goIndex(index: number, autoplay: boolean, frac = 0) {
    const ss = sentences.value;
    if (!ss.length) return;
    const i = clamp(index, 0, ss.length - 1);
    currentIndex.value = i;
    pendingSeekFrac = clamp(frac, 0, 0.99);
    retryCount = 0;
    elapsedSec.value = ((ss[i].start + ss[i].t.length * pendingSeekFrac) * SEC_PER_CHAR) / rate.value;
    stopPreview();
    prunePool();
    loadCurrent(autoplay);
    persistProgress();
  }

  function next() {
    const ss = sentences.value;
    if (!ss.length) return;
    if (currentIndex.value >= ss.length - 1) {
      // 已经是最后一句：点下一句 = 读完了
      onSentenceEnded();
      return;
    }
    goIndex(currentIndex.value + 1, wantPlay);
  }

  function prev() {
    if (!sentences.value.length) return;
    if (currentIndex.value <= 0) {
      goIndex(0, wantPlay, 0);
      return;
    }
    goIndex(currentIndex.value - 1, wantPlay);
  }

  function firstIndexOfPara(p: number): number {
    return sentences.value.findIndex((s) => s.p === p);
  }

  function nextPara() {
    const ss = sentences.value;
    const cur = ss[currentIndex.value];
    if (!cur) return;
    const target = ss.findIndex((s) => s.p > cur.p);
    goIndex(target === -1 ? ss.length - 1 : target, wantPlay);
  }

  function prevPara() {
    const ss = sentences.value;
    const cur = ss[currentIndex.value];
    if (!cur) return;
    const firstOfCur = firstIndexOfPara(cur.p);
    if (currentIndex.value > firstOfCur) {
      goIndex(firstOfCur, wantPlay);
      return;
    }
    goIndex(cur.p === 0 ? 0 : firstIndexOfPara(cur.p - 1), wantPlay);
  }

  /** 跳到全文时间轴上的某一秒（按字数估算定位到句内比例） */
  function seekToSec(sec: number) {
    const ss = sentences.value;
    if (!ss.length) return;
    const target = clamp(sec, 0, Math.max(0, totalSec.value - 0.05));
    const charPos = (target * rate.value) / SEC_PER_CHAR;
    let idx = ss.findIndex((s) => charPos < s.start + s.t.length);
    if (idx === -1) idx = ss.length - 1;
    const s = ss[idx];
    const frac = clamp((charPos - s.start) / Math.max(1, s.t.length), 0, 0.99);
    stopPreview();
    goIndex(idx, wantPlay, frac);
    elapsedSec.value = target;
  }

  function seekBy(deltaSec: number) {
    seekToSec(elapsedSec.value + deltaSec);
  }

  function seekRatio(r: number) {
    seekToSec(clamp(r, 0, 1) * totalSec.value);
  }

  function setRate(r: number) {
    if (!isRate(r) || rate.value === r) return;
    const wasSlow = nativeSlow();
    rate.value = r;
    settings.value.rate = r;
    saveSettings();
    const a = current.value;
    if (a) {
      a.rate = r;
      a.updatedAt = Date.now();
      saveArticles();
      scheduleSyncProgress();
    }
    if (wasSlow !== nativeSlow()) {
      // 进入/离开「服务端原生慢读」（0.75x ⇄ 其它档）：当前句要换音频源，保留句内位置（预估比例）
      const el = player;
      const frac = el && isFinite(el.duration) && el.duration > 0 ? clamp(el.currentTime / el.duration, 0, 0.99) : 0;
      clearPool();
      if (sentences.value.length) {
        pendingSeekFrac = frac;
        loadCurrent(wantPlay);
      }
      return;
    }
    if (player) player.playbackRate = effectivePlaybackRate();
    if (player) tick();
  }

  /** 换音色：保留当前句与播放意图，从当前句起用新音色继续 */
  function setVoice(id: string) {
    if (voiceById(id).id !== id) return;
    stopPreview();
    if (voiceId.value === id) return;
    voiceId.value = id;
    settings.value.voiceId = id;
    saveSettings();
    clearPool();
    const a = current.value;
    if (a) {
      a.voiceId = id;
      a.updatedAt = Date.now();
      saveArticles();
      scheduleSyncProgress();
    }
    if (sentences.value.length) loadCurrent(wantPlay);
  }

  // ---------- 试听 ----------
  function stopPreview() {
    if (previewAudio) {
      previewAudio.onended = null;
      previewAudio.onerror = null;
      try {
        previewAudio.pause();
      } catch {
        /* ignore */
      }
      previewAudio = null;
    }
    previewVoiceId.value = null;
  }

  function previewVoice(id: string) {
    const v = voiceById(id);
    if (previewVoiceId.value === id) {
      stopPreview();
      return;
    }
    stopPreview();
    if (playing.value) pause();
    const a = new Audio(api.ttsUrl(v.id, previewText(v)));
    a.preload = 'auto';
    previewAudio = a;
    previewVoiceId.value = id;
    const clear = () => {
      if (previewAudio === a) {
        previewAudio = null;
        previewVoiceId.value = null;
      }
    };
    a.onended = clear;
    a.onerror = () => {
      clear();
      toast('试听失败了，再点一次试试', 'error');
    };
    a.play().catch((err: unknown) => {
      if ((err as { name?: string })?.name === 'AbortError') return;
      clear();
      toast('试听失败了，再点一次试试', 'error');
    });
  }

  // ---------- 定时关闭 ----------
  function clearTimerState() {
    timerMode.value = 'off';
    timerMinutes.value = 0;
    timerDeadline.value = 0;
    timerRemainingMs.value = 0;
  }

  type SetTimerOpt = { mode: 'off' } | { mode: 'minutes'; minutes: number } | { mode: 'end' };

  function setTimer(opt: SetTimerOpt) {
    if (opt.mode === 'minutes') {
      const m = clamp(Math.round(opt.minutes), 1, 180);
      timerMode.value = 'minutes';
      timerMinutes.value = m;
      timerDeadline.value = Date.now() + m * 60000;
      timerRemainingMs.value = m * 60000;
      startTicker();
      toast(`已开启定时关闭，将在 ${String(m).padStart(2, '0')}:00 后自动暂停`, 'success');
    } else if (opt.mode === 'end') {
      clearTimerState();
      timerMode.value = 'end';
      toast('已开启定时关闭，本篇读完后自动停下', 'success');
    } else {
      const had = timerMode.value !== 'off';
      clearTimerState();
      if (had) toast('已取消定时关闭', 'info');
    }
  }

  function fireTimer() {
    clearTimerState();
    if (playing.value || buffering.value) {
      pause();
      dialogMode.value = 'timer';
    } else {
      toast('定时已到，已停止计时', 'info');
    }
  }

  function continueWithTimer(minutes = 15) {
    dialogMode.value = 'none';
    setTimer({ mode: 'minutes', minutes });
    void play();
  }

  function dismissDialog() {
    dialogMode.value = 'none';
  }

  function replay() {
    dialogMode.value = 'none';
    const ss = sentences.value;
    if (!ss.length) return;
    goIndex(0, true, 0);
  }

  // ---------- 断点 ----------
  function persistProgress() {
    const a = current.value;
    if (!a) return;
    const idx = currentIndex.value;
    if (a.progress !== idx) {
      a.progress = idx;
      a.updatedAt = Date.now();
      saveArticles();
    }
    saveCurrent();
    scheduleSyncProgress();
  }

  // ---------- 培歌行 App（Android 套壳）后台播放桥（v1.8） ----------
  // 壳（peigexing-shell 1.4+）注入 window.PeigexingShell：
  //   mediaPlay(title, sub) 开始朗读 → 壳启动前台服务（媒体通知 + MediaSession + WakeLock），切后台 / 锁屏继续播
  //   mediaPause(title, sub) 暂停（通知变暂停态，可从通知 / 锁屏继续）
  //   mediaMeta(title, sub)  只更新通知标题 / 副标题（换音色、换文章）
  //   mediaStop()            结束朗读 → 关闭通知并结束后台服务
  // 通知栏 / 锁屏 / 耳机按键 → 壳调用 window.__pgShellMediaCommand(cmd)（toggle / play / pause / next / prev / stop）
  interface ShellBridge {
    mediaPlay?: (title: string, sub: string) => void;
    mediaPause?: (title: string, sub: string) => void;
    mediaMeta?: (title: string, sub: string) => void;
    mediaStop?: () => void;
  }

  /** 壳指令 stop 触发的暂停：不要再回传 mediaPause，避免把刚关掉的原生通知又点亮 */
  let shellStopping = false;

  /**
   * 锁屏 / 通知栏 / 壳媒体卡片（刘海屏下拉的播放卡片）/ 浏览器 Media Session 的两行文案（v1.13）：
   * 第一行 = 当前正在朗读的句子（超过 60 字截断加 …），切句即刷新；第二行 = 「音色 · 文章标题」
   * 这样在系统媒体控制里能直接看到正在读的文案（之前只有文章标题 + 音色）
   */
  function mediaLines(): { line1: string; line2: string } {
    const a = current.value;
    const s = sentences.value[currentIndex.value];
    const raw = String(s?.t || a?.title || '听文').trim() || '听文';
    const line1 = raw.length > 60 ? `${raw.slice(0, 58)}…` : raw;
    const vName = voiceById(voiceId.value).name;
    const line2 = a?.title ? `${vName} · ${a.title}` : `${vName} · 听文`;
    return { line1, line2 };
  }

  function shellBridge(): ShellBridge | null {
    if (typeof window === 'undefined') return null;
    const bridge = (window as unknown as { PeigexingShell?: ShellBridge }).PeigexingShell;
    return bridge && typeof bridge.mediaPlay === 'function' ? bridge : null;
  }

  function shellCall(kind: 'play' | 'pause' | 'meta' | 'stop') {
    const b = shellBridge();
    if (!b) return;
    try {
      if (kind === 'stop') {
        b.mediaStop?.();
        return;
      }
      const { line1, line2 } = mediaLines();
      if (kind === 'play') b.mediaPlay?.(line1, line2);
      else if (kind === 'pause') b.mediaPause?.(line1, line2);
      else b.mediaMeta?.(line1, line2);
    } catch {
      /* 壳侧异常不影响网页播放 */
    }
  }

  /** 壳的通知栏 / 锁屏 / 耳机按键指令 → 播放器动作（只注册一次） */
  function bindShellCommands() {
    if (typeof window === 'undefined') return;
    (window as unknown as { __pgShellMediaCommand?: (cmd: string) => void }).__pgShellMediaCommand = (cmd: string) => {
      switch (cmd) {
        case 'toggle':
          toggle();
          break;
        case 'play':
          void play();
          break;
        case 'pause':
          pause();
          break;
        case 'next':
          nextPara();
          break;
        case 'prev':
          prevPara();
          break;
        case 'stop':
          shellStopping = true;
          pause();
          shellCall('stop');
          break;
        default:
          break;
      }
    };
  }

  // ---------- 媒体会话（锁屏 / 通知栏 / 耳机控制条）：锁屏后继续播 + 可控制 ----------
  function safeSetAction(ms: MediaSession, action: MediaSessionAction, handler: MediaSessionActionHandler | null) {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      /* 某些动作浏览器不支持 */
    }
  }

  /** 同步锁屏 / 通知栏上的播放状态 */
  function setMediaState(state: 'playing' | 'paused' | 'none') {
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) navigator.mediaSession.playbackState = state;
    } catch {
      /* ignore */
    }
  }

  /** 同步锁屏进度条（拖动锁屏进度条也会走 seekto 回调） */
  function updatePositionState() {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession;
      if (typeof ms.setPositionState !== 'function') return;
      const dur = totalSec.value;
      if (!(dur > 0)) return;
      ms.setPositionState({ duration: dur, position: clamp(elapsedSec.value, 0, dur), playbackRate: effectivePlaybackRate() });
    } catch {
      /* 个别浏览器在进度为 0 或 rate 异常时会抛错，忽略 */
    }
  }

  let mediaBound = false;
  /** 锁屏 / 耳机按键 → 映射到播放器动作（只绑一次） */
  function bindMediaHandlers() {
    if (mediaBound || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    mediaBound = true;
    const ms = navigator.mediaSession;
    safeSetAction(ms, 'play', () => void play());
    safeSetAction(ms, 'pause', () => pause());
    safeSetAction(ms, 'stop', () => pause());
    safeSetAction(ms, 'nexttrack', () => nextPara());
    safeSetAction(ms, 'previoustrack', () => prevPara());
    safeSetAction(ms, 'seekbackward', (d) => seekBy(-((d as MediaSessionActionDetails)?.seekOffset || 15)));
    safeSetAction(ms, 'seekforward', (d) => seekBy((d as MediaSessionActionDetails)?.seekOffset || 15));
    safeSetAction(ms, 'seekto', (d) => {
      const t = (d as MediaSessionActionDetails)?.seekTime;
      if (typeof t === 'number') seekToSec(t);
    });
  }

  function updateMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      const a = current.value;
      if (typeof MediaMetadata !== 'undefined') {
        const art: MediaImage[] = [];
        try {
          art.push({
            src: new URL(`${import.meta.env.BASE_URL}icons/icon-192.png`, window.location.href).href,
            sizes: '192x192',
            type: 'image/png',
          });
        } catch {
          /* ignore */
        }
        const { line1, line2 } = mediaLines();
        ms.metadata = new MediaMetadata({
          title: line1,
          artist: line2,
          album: a?.source || '听文',
          artwork: art,
        });
      }
      bindMediaHandlers();
    } catch {
      /* ignore */
    }
  }

  // ============================== 打开 / 开始朗读 ==============================
  function resetPlayerFor(a: Article) {
    stopPreview();
    stopTicker();
    clearPool();
    wantPlay = false;
    pendingSeekFrac = 0;
    retryCount = 0;
    playToken += 1;
    playing.value = false;
    buffering.value = false;
    loaded.value = false;
    errorPaused.value = false;
    dialogMode.value = 'none';

    voiceId.value = voiceById(a.voiceId).id;
    rate.value = isRate(a.rate) ? a.rate : 1;
    const ss = sentences.value;
    currentIndex.value = clamp(a.progress || 0, 0, Math.max(0, ss.length - 1));
    elapsedSec.value = ss[currentIndex.value] ? (ss[currentIndex.value].start * SEC_PER_CHAR) / rate.value : 0;
    if (ss.length) loadCurrent(false);
  }

  /** 「开始朗读」：把草稿存为文章并装载进播放器，返回文章 id；草稿已「保存文章」过则复用同一篇 */
  function startReading(): string | null {
    const d = draft.value;
    if (!d) return null;
    const now = Date.now();
    const existing = d.savedId ? articles.value.find((x) => x.id === d.savedId) : null;
    const a: Article = existing
      ? {
          ...existing,
          title: d.title.trim() || '未命名文章',
          source: d.source || '粘贴内容',
          paragraphs: d.paragraphs,
          charCount: d.charCount,
          voiceId: voiceId.value,
          rate: rate.value,
          updatedAt: now,
        }
      : {
          id: genId(),
          title: d.title.trim() || '未命名文章',
          source: d.source || '粘贴内容',
          paragraphs: d.paragraphs,
          charCount: d.charCount,
          voiceId: voiceId.value,
          rate: rate.value,
          progress: 0,
          saved: false,
          createdAt: now,
          updatedAt: now,
        };
    upsertArticle(a);
    currentId.value = a.id;
    saveCurrent();
    resetPlayerFor(a);

    // 应用朗读设置页预选的定时
    if (d.timerPreset === 'end') setTimer({ mode: 'end' });
    else if (d.timerPreset === 'off') clearTimerState();
    else setTimer({ mode: 'minutes', minutes: Number(d.timerPreset) });

    discardDraft();
    saveCurrent();
    scheduleSyncProgress();
    return a.id;
  }

  /** 打开已有文章（不自动播放）：恢复上次的音色、语速、断点 */
  function openArticle(id: string): Article | null {
    const a = articles.value.find((x) => x.id === id);
    if (!a) return null;
    currentId.value = a.id;
    saveCurrent();
    resetPlayerFor(a);
    return a;
  }

  /** 从首页「最近收听」继续：打开并立即从断点播放 */
  function openFromList(id: string): Article | null {
    const a = openArticle(id);
    if (!a) return null;
    void play();
    return a;
  }

  // ============================== 启动时恢复 ==============================
  function bootstrap() {
    const stored = loadJson<Article[]>(LS_ARTICLES);
    if (Array.isArray(stored)) articles.value = stored.filter(isArticle).slice(0, MAX_ARTICLES);
    // 兼容旧数据：补齐字段
    for (const a of articles.value) {
      if (typeof a.charCount !== 'number') a.charCount = a.paragraphs.join('').length;
      if (!isRate(a.rate)) a.rate = 1;
      if (typeof a.progress !== 'number') a.progress = 0;
      if (typeof a.saved !== 'boolean') a.saved = false;
      if (!voiceById(a.voiceId)) a.voiceId = 'yujie';
      a.voiceId = voiceById(a.voiceId).id;
    }
    const s = loadJson<{ voiceId?: string; rate?: number }>(LS_SETTINGS);
    if (s) {
      settings.value = {
        voiceId: voiceById(s.voiceId).id,
        rate: isRate(s.rate) ? s.rate : 1,
      };
      voiceId.value = settings.value.voiceId;
      rate.value = settings.value.rate;
    }
    const d = loadJson<Draft>(LS_DRAFT);
    if (d && Array.isArray(d.paragraphs) && d.paragraphs.length && Array.isArray(d.sentences) && d.sentences.length) {
      draft.value = d;
    }
    const cid = loadJson<string>(LS_CURRENT);
    if (typeof cid === 'string') {
      const a = articles.value.find((x) => x.id === cid);
      if (a) {
        currentId.value = a.id;
        resetPlayerFor(a);
      }
    }
  }

  bootstrap();
  bindShellCommands();

  return {
    // state
    articles, settings, draft, currentId,
    voiceId, rate, currentIndex, playing, buffering, loaded, elapsedSec, errorPaused,
    previewVoiceId,
    timerMode, timerMinutes, timerDeadline, timerRemainingMs, dialogMode,
    voiceSheetOpen, timerSheetOpen, speedSheetOpen,
    // computed
    current, sentences, paragraphs, totalChars, totalSec, progressRatio, voice, timerActive, recent,
    publicList, publicLoading, publicLoaded,
    // actions
    sentencesFor, pullFromServer, loadPublicArticles, openPublicArticle,
    createDraft, setDraftTitle, setDraftTimer, discardDraft, saveDraft, unsaveDraft, toggleSavedCurrent, removeSaved,
    startReading, openArticle, openFromList,
    play, pause, toggle, next, prev, nextPara, prevPara, seekToSec, seekBy, seekRatio,
    setRate, setVoice, previewVoice, stopPreview,
    setTimer, continueWithTimer, dismissDialog, replay,
  };
});
