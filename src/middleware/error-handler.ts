import type { Context } from 'hono';
import type { Env } from '../types/env';

type Variables = { userId: string };

/**
 * 全局错误处理
 */
export function errorHandler(err: Error, c: Context<{ Bindings: Env; Variables: Variables }>) {
  console.error(`[Error] ${err.message}`, err.stack);

  // 已知业务错误
  if (err.message === '未登录，请先登录' || err.message === 'Invalid token') {
    return c.json({ success: false, error: err.message }, 401);
  }

  if (err.message === '今日免费额度已用完') {
    return c.json({ success: false, error: err.message }, 429);
  }

  // 未知错误
  return c.json(
    {
      success: false,
      error: '服务器内部错误，请稍后重试',
    },
    500
  );
}
