import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { authRoutes } from './routes/auth';
import { agentRoutes } from './routes/agent'; // 新增：创意体路由
import { imageRoutes } from './routes/image';
import { audioRoutes } from './routes/audio';
import { userRoutes } from './routes/user';
import { errorHandler } from './middleware/error-handler';
import type { Env } from './types/env';

type Variables = {
  userId: string;
};

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// 全局中间件
app.use('*', logger());
app.use('*', cors());

// API 路由
app.route('/api/auth', authRoutes);
app.route('/api/agent', agentRoutes); // 新增：创意体
app.route('/api/image', imageRoutes);
app.route('/api/audio', audioRoutes);
app.route('/api/user', userRoutes);

// 健康检查
app.get('/api/health', (c) => {
  return c.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } });
});

// 静态资源由 wrangler [assets] 自动处理，不需要 Hono serveStatic

// 全局错误处理
app.onError(errorHandler);

export default app;

