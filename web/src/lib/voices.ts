import { computed, ref } from 'vue';
import type { Voice } from '@/types';

/**
 * 音色表（展示用副本，与 server/src/lib/voices.js 的 id / 名称 / 标签一一对应；
 * 底层用哪个语音、怎么调语速音高只在服务端配置）
 */
export const VOICES: Voice[] = [
  { id: 'yujie', name: '御姐音', char: '御', tone: 'yujie', gender: 'female', tags: ['知性', '沉稳', '微撩'], desc: '像深夜电台主播，娓娓道来', badge: '热门', categories: [] },
  { id: 'loli', name: '萝莉音', char: '萝', tone: 'loli', gender: 'female', tags: ['甜软', '元气', '奶萌'], desc: '软糯小奶音，元气满满', badge: '热门', categories: [] },
  { id: 'shaonv', name: '少女音', char: '少', tone: 'shaonv', gender: 'female', tags: ['清亮', '自然', '邻家'], desc: '像同桌在念课文', badge: null, categories: [] },
  { id: 'wenrou', name: '温柔女声', char: '柔', tone: 'wenrou', gender: 'female', tags: ['轻柔', '治愈', '低语'], desc: '哄睡专用，越听越困', badge: '助眠', categories: ['助眠'] },
  { id: 'zhixing', name: '知性女声', char: '知', tone: 'zhixing', gender: 'female', tags: ['从容', '大气', '有见地'], desc: '像在听一档人文播客', badge: null, categories: ['播报'] },
  { id: 'tianxin', name: '甜心女声', char: '甜', tone: 'tianxin', gender: 'female', tags: ['甜糯', '轻快', '撒娇感'], desc: '像在跟好朋友发语音', badge: null, categories: [] },
  { id: 'qingnian', name: '青年男声', char: '青', tone: 'qingnian', gender: 'male', tags: ['干净', '阳光', '少年感'], desc: '像学长在耳边讲题', badge: null, categories: [] },
  { id: 'dashu', name: '大叔音', char: '叔', tone: 'dashu', gender: 'male', tags: ['低沉', '磁性', '故事感'], desc: '烟嗓讲故事的质感', badge: null, categories: [] },
  { id: 'cixing', name: '磁性男声', char: '磁', tone: 'cixing', gender: 'male', tags: ['醇厚', '稳', '深夜陪伴'], desc: '像午夜电台男主播', badge: '助眠', categories: ['助眠'] },
  { id: 'shaonian', name: '少年男声', char: '年', tone: 'shaonian', gender: 'male', tags: ['清亮', '朝气', '弟弟感'], desc: '少年音，干净利落', badge: null, categories: [] },
  { id: 'bobao', name: '新闻播报', char: '播', tone: 'bobao', gender: 'male', tags: ['标准', '清晰', '字正腔圆'], desc: '新闻联播同款腔调', badge: null, categories: ['播报'] },
  { id: 'pingshu', name: '评书旁白', char: '书', tone: 'pingshu', gender: 'male', tags: ['江湖气', '抑扬顿挫', '有画面'], desc: '一开口就是老江湖', badge: '特色', categories: ['播报'] },

  // ===== 情感音色（v1.3）：换更合适的基础声线 + 更大胆的语速 / 音高 / 音量档位，说话更有情绪 =====
  { id: 'taiwan', name: '台式软语', char: '台', tone: 'taiwan', gender: 'female', tags: ['软糯', '文艺', '慵懒'], desc: '温柔慵懒的台式文艺腔，读散文像在耳边念诗', badge: '新', categories: ['情感'] },
  { id: 'yuanqi', name: '元气少女', char: '元', tone: 'yuanqi', gender: 'female', tags: ['活泼', '明朗', '有朝气'], desc: '一开口就是晴天，适合轻松随笔', badge: null, categories: ['情感'] },
  { id: 'yexi', name: '夜听治愈', char: '夜', tone: 'yexi', gender: 'female', tags: ['低语', '陪伴', '治愈'], desc: '深夜电台，慢慢说给你听', badge: '新', categories: ['情感', '助眠'] },
  { id: 'shenqing', name: '深情女声', char: '深', tone: 'shenqing', gender: 'female', tags: ['深情', '慢节奏', '有故事'], desc: '像在耳边念一封旧信', badge: null, categories: ['情感'] },
  { id: 'shennan', name: '深情男声', char: '情', tone: 'shennan', gender: 'male', tags: ['低沉', '温柔', '电台感'], desc: '像在电话那头轻声讲故事', badge: null, categories: ['情感'] },
  { id: 'jiqing', name: '激情讲述', char: '燃', tone: 'jiqing', gender: 'male', tags: ['激昂', '铿锵', '有起伏'], desc: '讲到动情处，让人起鸡皮疙瘩', badge: '新', categories: ['情感'] },
  { id: 'xiaoxuan', name: '晓萱', char: '萱', tone: 'xiaoxuan', gender: 'female', tags: ['温润', '亲和', '叙事感'], desc: '像在耳边轻声讲一个温暖的故事', badge: '新', categories: ['情感'] },
];

/**
 * 真人音色（v1.7）：接入硅基流动 CosyVoice2 大模型 TTS 后才显示——
 * 服务端 GET /tw/api/voices 返回 real: true（已配置 SILICONFLOW_API_KEY）时整组启用，
 * 否则与之前完全一样（19 个 Edge 音色）。id / 名称 / 标签与 server/src/lib/voices.js 的 REAL_VOICES 一一对应。
 */
export const REAL_VOICES: Voice[] = [
  { id: 'sf_claire', name: '真人·温柔女声', char: '真', tone: 'real', gender: 'female', tags: ['真人感', '温柔', '陪伴感'], desc: '大模型真人声线：温柔亲切，像在耳边讲一个故事', badge: '真人', categories: ['真人'] },
  { id: 'sf_anna', name: '真人·知性女声', char: '真', tone: 'real', gender: 'female', tags: ['真人感', '沉稳', '知性'], desc: '大模型真人声线：沉稳大气，像听一档人文播客', badge: '真人', categories: ['真人'] },
  { id: 'sf_diana', name: '真人·元气少女', char: '真', tone: 'real', gender: 'female', tags: ['真人感', '活泼', '明亮'], desc: '大模型真人声线：轻快明亮，像跟朋友语音聊天', badge: '真人', categories: ['真人'] },
  { id: 'sf_bella', name: '真人·热情女声', char: '真', tone: 'real', gender: 'female', tags: ['真人感', '热情', '有起伏'], desc: '大模型真人声线：有感染力，适合故事和观点文', badge: '真人', categories: ['真人'] },
  { id: 'sf_alex', name: '真人·沉稳男声', char: '真', tone: 'real', gender: 'male', tags: ['真人感', '沉稳', '商务'], desc: '大模型真人声线：沉稳可靠，适合新闻和长文', badge: '真人', categories: ['真人'] },
  { id: 'sf_benjamin', name: '真人·低音男声', char: '真', tone: 'real', gender: 'male', tags: ['真人感', '低音', '磁性'], desc: '大模型真人声线：低沉有厚度，深夜听很舒服', badge: '真人', categories: ['真人'] },
  { id: 'sf_charles', name: '真人·磁性男声', char: '真', tone: 'real', gender: 'male', tags: ['真人感', '磁性', '电台感'], desc: '大模型真人声线：醇厚电台腔，娓娓道来', badge: '真人', categories: ['真人'] },
  { id: 'sf_david', name: '真人·阳光男声', char: '真', tone: 'real', gender: 'male', tags: ['真人感', '阳光', '青年感'], desc: '大模型真人声线：干净爽朗，像学长在讲故事', badge: '真人', categories: ['真人'] },
];

const LS_REAL = 'tw_real_tts';
function cachedRealEnabled(): boolean {
  try {
    return localStorage.getItem(LS_REAL) === '1';
  } catch {
    return false;
  }
}

/** 服务端是否启用了真人音色组（先用上次缓存的值渲染，再向 /voices 校准） */
export const realTtsEnabled = ref(cachedRealEnabled());

/** 当前离线可用的全部音色：启用了真人音色则排在最前面 */
export const availableVoices = computed<Voice[]>(() => (realTtsEnabled.value ? [...REAL_VOICES, ...VOICES] : VOICES));

/** 启动时（挂载前）拉一次服务端能力；失败就沿用本地缓存 */
export async function loadVoiceCapabilities(): Promise<void> {
  try {
    const res = await fetch('/tw/api/voices', { credentials: 'include' });
    if (!res.ok) return;
    const data = (await res.json()) as { real?: boolean };
    const on = Boolean(data.real);
    realTtsEnabled.value = on;
    try {
      localStorage.setItem(LS_REAL, on ? '1' : '0');
    } catch {
      /* ignore */
    }
  } catch {
    /* 网络失败：沿用缓存 */
  }
}

export function voiceById(id: string | null | undefined): Voice {
  return (id && availableVoices.value.find((v) => v.id === id)) || VOICES[0];
}

/** 试听统一用的示例句 */
export function previewText(v: Voice): string {
  return `你好呀，我是${v.name}，接下来由我读给你听。`;
}

export const VOICE_TABS = [
  { key: 'all', label: '全部' },
  { key: 'real', label: '真人' },
  { key: 'emotion', label: '情感' },
  { key: 'female', label: '女声' },
  { key: 'male', label: '男声' },
  { key: 'sleep', label: '助眠' },
  { key: 'cast', label: '播报' },
] as const;

export type VoiceTabKey = (typeof VOICE_TABS)[number]['key'];

/** 实际显示的页签：「真人」只在服务端启用了真人音色时出现 */
export const availableTabs = computed(() => VOICE_TABS.filter((t) => t.key !== 'real' || realTtsEnabled.value));

export function filterVoices(tab: VoiceTabKey): Voice[] {
  if (tab === 'all') return availableVoices.value;
  if (tab === 'real') return realTtsEnabled.value ? REAL_VOICES : [];
  if (tab === 'emotion') return VOICES.filter((v) => v.categories.includes('情感'));
  if (tab === 'female') return availableVoices.value.filter((v) => v.gender === 'female');
  if (tab === 'male') return availableVoices.value.filter((v) => v.gender === 'male');
  if (tab === 'sleep') return VOICES.filter((v) => v.categories.includes('助眠'));
  return VOICES.filter((v) => v.categories.includes('播报'));
}
