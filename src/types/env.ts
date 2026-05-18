// Cloudflare Workers 环境绑定类型
export type Env = {
  // Workers AI (REST API)
  ACCOUNT_ID: string;
  API_TOKEN: string;

  // D1 数据库
  DB: D1Database;

  // R2 存储
  BUCKET: R2Bucket;

  // 环境变量
  JWT_SECRET: string;

  // Queues (P1 扩展)
  // IMAGE_QUEUE: Queue<ImageTask>;
  // AUDIO_QUEUE: Queue<AudioTask>;
};
