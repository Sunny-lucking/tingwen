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
  { key: 'emotion', label: '情感' },
  { key: 'female', label: '女声' },
  { key: 'male', label: '男声' },
  { key: 'sleep', label: '助眠' },
  { key: 'cast', label: '播报' },
] as const;

export type VoiceTabKey = (typeof VOICE_TABS)[number]['key'];

export function filterVoices(tab: VoiceTabKey): Voice[] {
  if (tab === 'all') return VOICES;
  if (tab === 'emotion') return VOICES.filter((v) => v.categories.includes('情感'));
  if (tab === 'female') return VOICES.filter((v) => v.gender === 'female');
  if (tab === 'male') return VOICES.filter((v) => v.gender === 'male');
  if (tab === 'sleep') return VOICES.filter((v) => v.categories.includes('助眠'));
  return VOICES.filter((v) => v.categories.includes('播报'));
}
