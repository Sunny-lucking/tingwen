import { CONFIG } from '../config.js';

/**
 * 听文 · 音色表（服务端权威版本）
 *
 * 19 种音色 = 8 个中文神经语音（晓晓 / 晓伊 / 云希 / 云健 / 云扬 / 云夏 / 台湾晓臻 / 晓萱）
 * + 各自的语速、音高、音量档位，拼出「御姐 / 萝莉 / 大叔 / 晓萱…」这些有辨识度的人设。
 * 前端 web/src/lib/voices.ts 存一份同 id 的展示用副本（名称、标签、描述、配色）。
 * 说明：Edge 免费接口拒绝情感风格参数（express-as），要更接近真人需接大模型 TTS（需 API Key，暂未接）。
 */
export const VOICES = [
  {
    id: 'yujie', name: '御姐音', char: '御', tone: 'yujie', gender: 'female',
    tags: ['知性', '沉稳', '微撩'], desc: '像深夜电台主播，娓娓道来', badge: '热门', categories: [],
    engine: 'zh-CN-XiaoxiaoNeural', rate: '-8%', pitch: '-18Hz',
  },
  {
    id: 'loli', name: '萝莉音', char: '萝', tone: 'loli', gender: 'female',
    tags: ['甜软', '元气', '奶萌'], desc: '软糯小奶音，元气满满', badge: '热门', categories: [],
    engine: 'zh-CN-XiaoyiNeural', rate: '+6%', pitch: '+36Hz',
  },
  {
    id: 'shaonv', name: '少女音', char: '少', tone: 'shaonv', gender: 'female',
    tags: ['清亮', '自然', '邻家'], desc: '像同桌在念课文', badge: null, categories: [],
    engine: 'zh-CN-XiaoyiNeural', rate: '-2%', pitch: '+6Hz',
  },
  {
    id: 'wenrou', name: '温柔女声', char: '柔', tone: 'wenrou', gender: 'female',
    tags: ['轻柔', '治愈', '低语'], desc: '哄睡专用，越听越困', badge: '助眠', categories: ['助眠'],
    engine: 'zh-CN-XiaoxiaoNeural', rate: '-16%', pitch: '+2Hz',
  },
  {
    id: 'zhixing', name: '知性女声', char: '知', tone: 'zhixing', gender: 'female',
    tags: ['从容', '大气', '有见地'], desc: '像在听一档人文播客', badge: null, categories: ['播报'],
    engine: 'zh-CN-XiaoxiaoNeural', rate: '+0%', pitch: '-6Hz',
  },
  {
    id: 'tianxin', name: '甜心女声', char: '甜', tone: 'tianxin', gender: 'female',
    tags: ['甜糯', '轻快', '撒娇感'], desc: '像在跟好朋友发语音', badge: null, categories: [],
    engine: 'zh-CN-XiaoyiNeural', rate: '+2%', pitch: '+18Hz',
  },
  {
    id: 'qingnian', name: '青年男声', char: '青', tone: 'qingnian', gender: 'male',
    tags: ['干净', '阳光', '少年感'], desc: '像学长在耳边讲题', badge: null, categories: [],
    engine: 'zh-CN-YunxiNeural', rate: '+0%', pitch: '+0Hz',
  },
  {
    id: 'dashu', name: '大叔音', char: '叔', tone: 'dashu', gender: 'male',
    tags: ['低沉', '磁性', '故事感'], desc: '烟嗓讲故事的质感', badge: null, categories: [],
    engine: 'zh-CN-YunjianNeural', rate: '-8%', pitch: '-16Hz',
  },
  {
    id: 'cixing', name: '磁性男声', char: '磁', tone: 'cixing', gender: 'male',
    tags: ['醇厚', '稳', '深夜陪伴'], desc: '像午夜电台男主播', badge: '助眠', categories: ['助眠'],
    engine: 'zh-CN-YunxiNeural', rate: '-8%', pitch: '-18Hz',
  },
  {
    id: 'shaonian', name: '少年男声', char: '年', tone: 'shaonian', gender: 'male',
    tags: ['清亮', '朝气', '弟弟感'], desc: '少年音，干净利落', badge: null, categories: [],
    engine: 'zh-CN-YunxiaNeural', rate: '+2%', pitch: '+6Hz',
  },
  {
    id: 'bobao', name: '新闻播报', char: '播', tone: 'bobao', gender: 'male',
    tags: ['标准', '清晰', '字正腔圆'], desc: '新闻联播同款腔调', badge: null, categories: ['播报'],
    engine: 'zh-CN-YunyangNeural', rate: '+4%', pitch: '+0Hz',
  },
  {
    id: 'pingshu', name: '评书旁白', char: '书', tone: 'pingshu', gender: 'male',
    tags: ['江湖气', '抑扬顿挫', '有画面'], desc: '一开口就是老江湖', badge: '特色', categories: ['播报'],
    engine: 'zh-CN-YunjianNeural', rate: '+4%', pitch: '-4Hz',
  },

  // ===================== 情感音色（v1.3 新增，category = 情感） =====================
  // Edge 免费接口不支持 mstts:express-as / 行内语气标记（实测会被上游直接断开），
  // 所以「有感情」靠三件事做出来：换更合适的基础声线（如台湾腔晓臻）+ 更大胆的语速/音高/音量档位。
  {
    id: 'taiwan', name: '台式软语', char: '台', tone: 'taiwan', gender: 'female',
    tags: ['软糯', '文艺', '慵懒'], desc: '温柔慵懒的台式文艺腔，读散文像在耳边念诗', badge: '新', categories: ['情感'],
    engine: 'zh-TW-HsiaoChenNeural', rate: '-2%', pitch: '+6Hz',
  },
  {
    id: 'yuanqi', name: '元气少女', char: '元', tone: 'yuanqi', gender: 'female',
    tags: ['活泼', '明朗', '有朝气'], desc: '一开口就是晴天，适合轻松随笔', badge: null, categories: ['情感'],
    engine: 'zh-CN-XiaoyiNeural', rate: '+8%', pitch: '+14Hz', volume: '+10%',
  },
  {
    id: 'yexi', name: '夜听治愈', char: '夜', tone: 'yexi', gender: 'female',
    tags: ['低语', '陪伴', '治愈'], desc: '深夜电台，慢慢说给你听', badge: '新', categories: ['情感', '助眠'],
    engine: 'zh-CN-XiaoxiaoNeural', rate: '-20%', pitch: '-2Hz', volume: '-12%',
  },
  {
    id: 'shenqing', name: '深情女声', char: '深', tone: 'shenqing', gender: 'female',
    tags: ['深情', '慢节奏', '有故事'], desc: '像在耳边念一封旧信', badge: null, categories: ['情感'],
    engine: 'zh-CN-XiaoxiaoNeural', rate: '-14%', pitch: '-8Hz', volume: '-6%',
  },
  {
    id: 'shennan', name: '深情男声', char: '情', tone: 'shennan', gender: 'male',
    tags: ['低沉', '温柔', '电台感'], desc: '像在电话那头轻声讲故事', badge: null, categories: ['情感'],
    engine: 'zh-CN-YunxiNeural', rate: '-12%', pitch: '-12Hz', volume: '-8%',
  },
  {
    id: 'jiqing', name: '激情讲述', char: '燃', tone: 'jiqing', gender: 'male',
    tags: ['激昂', '铿锵', '有起伏'], desc: '讲到动情处，让人起鸡皮疙瘩', badge: '新', categories: ['情感'],
    engine: 'zh-CN-YunjianNeural', rate: '+6%', pitch: '+10Hz', volume: '+14%',
  },
  // 晓萱：不在 Edge 朗读菜单里、但接口实测可用；盲听评测对比晓晓认为更温润有叙事感（v1.5）
  {
    id: 'xiaoxuan', name: '晓萱', char: '萱', tone: 'xiaoxuan', gender: 'female',
    tags: ['温润', '亲和', '叙事感'], desc: '像在耳边轻声讲一个温暖的故事', badge: '新', categories: ['情感'],
    engine: 'zh-CN-XiaoxuanNeural', rate: '-2%', pitch: '+0Hz',
  },
];

/**
 * 真人音色（v1.7）：接入硅基流动 CosyVoice2 大模型 TTS（OpenAI 兼容 /v1/audio/speech）
 * - 只有配置了 SILICONFLOW_API_KEY 才生效（realTtsEnabled()），未配置时整组对前端隐藏，音色列表仍是 19 个
 * - sfVoice：硅基流动系统预置音色名，请求时拼成 `${model}:${sfVoice}`（alex/benjamin/charles/david 男声，anna/bella/claire/diana 女声）
 * - fallback：接口失败 / 超时 / 句子过长时回退的 Edge 语音档位，保证朗读不中断
 * - 前端 web/src/lib/voices.ts 存一份同 id 的 REAL_VOICES 展示副本
 */
export const REAL_VOICES = [
  {
    id: 'sf_claire', name: '真人·温柔女声', char: '真', tone: 'real', gender: 'female',
    tags: ['真人感', '温柔', '陪伴感'], desc: '大模型真人声线：温柔亲切，像在耳边讲一个故事', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'claire',
    fallback: { engine: 'zh-CN-XiaoxiaoNeural', rate: '-4%', pitch: '+0Hz' },
  },
  {
    id: 'sf_anna', name: '真人·知性女声', char: '真', tone: 'real', gender: 'female',
    tags: ['真人感', '沉稳', '知性'], desc: '大模型真人声线：沉稳大气，像听一档人文播客', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'anna',
    fallback: { engine: 'zh-CN-XiaoxiaoNeural', rate: '-2%', pitch: '-2Hz' },
  },
  {
    id: 'sf_diana', name: '真人·元气少女', char: '真', tone: 'real', gender: 'female',
    tags: ['真人感', '活泼', '明亮'], desc: '大模型真人声线：轻快明亮，像跟朋友语音聊天', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'diana',
    fallback: { engine: 'zh-CN-XiaoyiNeural', rate: '+0%', pitch: '+6Hz' },
  },
  {
    id: 'sf_bella', name: '真人·热情女声', char: '真', tone: 'real', gender: 'female',
    tags: ['真人感', '热情', '有起伏'], desc: '大模型真人声线：有感染力，适合故事和观点文', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'bella',
    fallback: { engine: 'zh-CN-XiaoyiNeural', rate: '+6%', pitch: '+10Hz' },
  },
  {
    id: 'sf_alex', name: '真人·沉稳男声', char: '真', tone: 'real', gender: 'male',
    tags: ['真人感', '沉稳', '商务'], desc: '大模型真人声线：沉稳可靠，适合新闻和长文', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'alex',
    fallback: { engine: 'zh-CN-YunxiNeural', rate: '-2%', pitch: '-4Hz' },
  },
  {
    id: 'sf_benjamin', name: '真人·低音男声', char: '真', tone: 'real', gender: 'male',
    tags: ['真人感', '低音', '磁性'], desc: '大模型真人声线：低沉有厚度，深夜听很舒服', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'benjamin',
    fallback: { engine: 'zh-CN-YunyangNeural', rate: '-6%', pitch: '-10Hz', volume: '-4%' },
  },
  {
    id: 'sf_charles', name: '真人·磁性男声', char: '真', tone: 'real', gender: 'male',
    tags: ['真人感', '磁性', '电台感'], desc: '大模型真人声线：醇厚电台腔，娓娓道来', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'charles',
    fallback: { engine: 'zh-CN-YunjianNeural', rate: '-4%', pitch: '-8Hz' },
  },
  {
    id: 'sf_david', name: '真人·阳光男声', char: '真', tone: 'real', gender: 'male',
    tags: ['真人感', '阳光', '青年感'], desc: '大模型真人声线：干净爽朗，像学长在讲故事', badge: '真人', categories: ['真人'],
    provider: 'siliconflow', sfVoice: 'david',
    fallback: { engine: 'zh-CN-YunxiNeural', rate: '+4%', pitch: '+2Hz' },
  },
];

/** 是否已配置硅基流动 Key（真人音色组是否启用） */
export function realTtsEnabled() {
  return Boolean(CONFIG.tts.siliconflow.key);
}

/**
 * 慢速档（用户把语速调到 1x 以下，如 0.75x）：不靠前端 playbackRate 时间拉伸（0.75 倍会发闷、有顿感），
 * 而是把「用户慢速 × 音色基速」合并后交给 TTS 原生慢读，返回音色副本（不改原表，缓存键会带上合并后的 rate）
 * - Edge：合并 prosody rate，如 御姐音 +0% × 0.75 → -25%；夜听治愈 -20% × 0.75 → -40%；低于 -50% 按 -50%（实测再低会被 Edge 静默钳制）
 * - 真人音色（siliconflow）：写入 speed 字段，合成时作为 speed 传给上游
 */
export function withSlowRate(voice, slow) {
  if (voice.provider === 'siliconflow') return { ...voice, speed: slow };
  const base = parseFloat(String(voice.rate || '+0%')) / 100;
  const pct = Math.max(-50, Math.min(0, Math.round(((1 + base) * slow - 1) * 100)));
  return { ...voice, rate: `${pct >= 0 ? '+' : ''}${pct}%` };
}

/** 当前可用的全部音色：启用了真人音色则排在最前面 */
export function allVoices() {
  return realTtsEnabled() ? [...REAL_VOICES, ...VOICES] : VOICES;
}

/** 按 id 查当前可用的音色（未启用的真人音色查不到） */
export function findVoice(id) {
  return allVoices().find((v) => v.id === id) || null;
}

/** 试听统一使用的示例句（与前端预览文案保持一致） */
export function previewText(voice) {
  return `你好呀，我是${voice.name}，接下来由我读给你听。`;
}

/** 返回给前端的音色信息（不暴露底层引擎、调参与上游提供方） */
export function publicVoices() {
  return allVoices().map(({ engine, rate, pitch, volume, provider, sfVoice, fallback, ...rest }) => rest);
}
