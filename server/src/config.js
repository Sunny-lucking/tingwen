import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 仓库根目录（server/src/../..） */
export const ROOT = path.resolve(__dirname, '../..');

// 统一读取仓库根目录的 .env / .env.local（和前端共用同一份）
for (const file of ['.env', '.env.local']) {
  dotenv.config({ path: path.join(ROOT, file), override: false, quiet: true });
}

export const CONFIG = {
  // 线上 8793 被 /opt/jz 占用，听文线上用 8794（本地开发在 .env 里显式写 PORT=8793）
  port: Number(process.env.PORT || 8794),
  /** 线上同域子路径：https://<主站域名>/tw/ */
  basePath: '/tw',
  apiPrefix: '/tw/api',
  // MySQL：与主站同一个库（peigexing），本项目只建 tw_* 表；连不上时降级为匿名模式（仅关闭登录同步）
  mysql: {
    host: (process.env.MYSQL_HOST || '127.0.0.1').trim(),
    port: Number(process.env.MYSQL_PORT || 3306),
    user: (process.env.MYSQL_USER || 'root').trim(),
    password: process.env.MYSQL_PASSWORD || '',
    database: (process.env.MYSQL_DATABASE || 'peigexing').trim(),
    connectionLimit: Number(process.env.MYSQL_POOL_LIMIT || 10),
  },
  // 统一登录中心（主站）的票据校验接口
  auth: {
    verifyUrl: (process.env.AUTH_VERIFY_URL || 'http://127.0.0.1:8787/api/auth/verify').trim(),
    internalSecret: (process.env.AUTH_INTERNAL_SECRET || '').trim(),
  },
  // 语音合成与本地磁盘缓存
  // - 默认：Microsoft Edge Read Aloud（免 Key）
  // - 真人音色（v1.7）：硅基流动 CosyVoice2 大模型 TTS（OpenAI 兼容 /v1/audio/speech），配了 SILICONFLOW_API_KEY 才启用；
  //   失败 / 超时自动回退到同名档位的 Edge 音色，朗读不中断
  tts: {
    cacheDir: path.join(ROOT, 'server', 'tts-cache'),
    maxTextLen: 200,
    concurrency: Math.max(1, Number(process.env.TTS_CONCURRENCY || 1)),
    timeoutMs: 20000,
    siliconflow: {
      key: (process.env.SILICONFLOW_API_KEY || '').trim(),
      base: (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn').trim().replace(/\/+$/, ''),
      model: (process.env.TTS_REAL_MODEL || 'FunAudioLLM/CosyVoice2-0.5B').trim(),
      timeoutMs: Math.max(5000, Number(process.env.TTS_REAL_TIMEOUT_MS || 25000)),
    },
  },
};

