import { createMiddleware } from 'hono/factory';
import type { Env } from '../types/env';

type Variables = {
  userId: string;
};

/**
 * 用量限制中间件
 * 检查用户今日 Neurons 消耗是否超限
 */
export const rateLimitMiddleware = createMiddleware<{ Bindings: Env; Variables: Variables }>(async (c, next) => {
  const userId = c.get('userId');
  if (!userId) {
    return c.json({ success: false, error: '未认证' }, 401);
  }

  // TODO: 实现真正的用量检查
  // const today = new Date().toISOString().slice(0, 10);
  // const usage = await c.env.DB.prepare(
  //   'SELECT neurons FROM daily_usage WHERE user_id = ? AND date = ?'
  // ).bind(userId, today).first();
  //
  // const FREE_LIMIT = 10000;
  // if (usage && usage.neurons >= FREE_LIMIT) {
  //   return c.json({ success: false, error: '今日免费额度已用完' }, 429);
  // }

  await next();
});
