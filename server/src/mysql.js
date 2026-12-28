import mysql from 'mysql2/promise';
import { CONFIG } from './config.js';

let pool = null;
/** 数据库是否可用：连不上时服务照常启动，仅关闭「登录后同步」相关接口 */
export let dbReady = false;

/** 连接池：只连主站已有的 peigexing 库，不新建库 */
export function getPool() {
  if (!pool) {
    const { host, port, user, password, database, connectionLimit } = CONFIG.mysql;
    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit,
      queueLimit: 0,
      charset: 'utf8mb4',
      allowPublicKeyRetrieval: true,
      connectTimeout: 5000,
      dateStrings: true,
    });
  }
  return pool;
}

/** 普通查询，返回结果行 */
export async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}

/** 本项目自己建的表全部加 tw_ 前缀（CREATE TABLE IF NOT EXISTS），不碰主站任何表 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS tw_articles (
    id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(120) NOT NULL DEFAULT '',
    source VARCHAR(60) NOT NULL DEFAULT '',
    paragraphs JSON NOT NULL,
    char_count INT NOT NULL DEFAULT 0,
    voice_id VARCHAR(32) NOT NULL DEFAULT 'yujie',
    rate DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    progress_sentence INT NOT NULL DEFAULT 0,
    saved TINYINT(1) NOT NULL DEFAULT 0,
    is_public TINYINT(1) NOT NULL DEFAULT 0,
    author_name VARCHAR(60) NOT NULL DEFAULT '',
    published_at BIGINT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL DEFAULT 0,
    updated_at BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id, user_id),
    INDEX idx_tw_articles_user (user_id, updated_at),
    INDEX idx_tw_articles_public (is_public, saved, published_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

/** 可重复执行的加列（老库升级用；CREATE TABLE IF NOT EXISTS 不会给已存在的表补列） */
async function ensureColumn(table, column, ddl) {
  const [cols] = await getPool().query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
  if (!cols.length) await getPool().query(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}

/** 启动时确保 tw_* 表存在（可重复执行） */
export async function ensureSchema() {
  for (const sql of SCHEMA) {
    await getPool().query(sql);
  }
  // v1.2「保存文章」：是否收藏（老库补列）
  await ensureColumn('tw_articles', 'saved', 'saved TINYINT(1) NOT NULL DEFAULT 0 AFTER progress_sentence');
  // v1.12「保存的文章公开到首页」：公开标记 / 作者名 / 公开时间（老库补列）
  await ensureColumn('tw_articles', 'is_public', 'is_public TINYINT(1) NOT NULL DEFAULT 0 AFTER saved');
  await ensureColumn('tw_articles', 'author_name', "author_name VARCHAR(60) NOT NULL DEFAULT '' AFTER is_public");
  await ensureColumn('tw_articles', 'published_at', 'published_at BIGINT NOT NULL DEFAULT 0 AFTER author_name');
  // 历史已保存的文章一次性补公开（只补 published_at=0 的存量；之后取消保存不会清 published_at，所以重启不会把已撤下的又公开出来）
  await getPool().query('UPDATE tw_articles SET is_public = 1, published_at = updated_at WHERE saved = 1 AND published_at = 0');
  await getPool().query('SELECT 1');
  dbReady = true;
}
