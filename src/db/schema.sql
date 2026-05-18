-- 潮喂 (Chovy) 数据库初始化脚本
-- 适用于 Cloudflare D1

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  email      TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  nickname   TEXT,
  avatar_url TEXT,
  plan       TEXT DEFAULT 'free',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 图像记录表
CREATE TABLE IF NOT EXISTS images (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  prompt      TEXT NOT NULL,
  optimized   TEXT,
  style       TEXT DEFAULT 'realistic',
  size        TEXT DEFAULT '1:1',
  r2_key      TEXT NOT NULL,
  status      TEXT DEFAULT 'pending',
  created_at  TEXT DEFAULT (datetime('now'))
);

-- 音频记录表
CREATE TABLE IF NOT EXISTS audios (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id),
  type        TEXT NOT NULL,
  text        TEXT,
  voice       TEXT DEFAULT 'default',
  speed       REAL DEFAULT 1.0,
  r2_key      TEXT,
  status      TEXT DEFAULT 'pending',
  created_at  TEXT DEFAULT (datetime('now'))
);

-- 每日用量表
CREATE TABLE IF NOT EXISTS daily_usage (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id),
  date       TEXT NOT NULL,
  neurons    INTEGER DEFAULT 0,
  images     INTEGER DEFAULT 0,
  tts_min    REAL DEFAULT 0,
  stt_min    REAL DEFAULT 0,
  UNIQUE(user_id, date)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_images_user ON images(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audios_user ON audios(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_usage ON daily_usage(user_id, date);
