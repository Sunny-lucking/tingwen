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
];

export const VOICE_MAP = new Map(VOICES.map((v) => [v.id, v]));

export function voiceById(id: string | null | undefined): Voice {
  return (id && VOICE_MAP.get(id)) || VOICES[0];
}

/** 试听统一用的示例句 */
export function previewText(v: Voice): string {
  return `你好呀，我是${v.name}，接下来由我读给你听。`;
}

export const VOICE_TABS = [
  { key: 'all', label: '全部' },
  { key: 'female', label: '女声' },
  { key: 'male', label: '男声' },
  { key: 'sleep', label: '助眠' },
  { key: 'cast', label: '播报' },
] as const;

export type VoiceTabKey = (typeof VOICE_TABS)[number]['key'];

export function filterVoices(tab: VoiceTabKey): Voice[] {
  if (tab === 'all') return VOICES;
  if (tab === 'female') return VOICES.filter((v) => v.gender === 'female');
  if (tab === 'male') return VOICES.filter((v) => v.gender === 'male');
  if (tab === 'sleep') return VOICES.filter((v) => v.categories.includes('助眠'));
  return VOICES.filter((v) => v.categories.includes('播报'));
}
