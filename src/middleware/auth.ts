import { createMiddleware } from 'hono/factory';
import type { Env } from '../types/env';
import { verifyJWT } from '../utils/auth';

type Variables = {
  userId: string;
};

/**
 * 认证中间件 — 允许未登录用户访问
 * - 有合法 JWT：使用 token 中的 userId
 * - 无 token 或 token无效：使用匿名用户 ID
 * TODO: 部署时若需强制登录，取消下方 return 注释并删除 fallback
 */
export const authMiddleware = createMiddleware<{ Bindings: Env; Variables: Variables }>(async (c, next) => {
  const authHeader = c.req.header('Authorization');

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const payload = await verifyJWT(c.env.JWT_SECRET, token);
    if (payload) {
      c.set('userId', payload.sub as string);
      await next();
      return;
    }
  }

  // 未登录或 token 无效时，使用固定匿名 ID
  // 确保匿名用户在 users 表中存在，避免外键约束失败
  // 如需强制登录，取消下行注释并删除以下匿名逻辑
  // return c.json({ success: false, error: '未登录，请先登录' }, 401);
  const ANONYMOUS_ID = 'anonymous';
  const now = new Date().toISOString();
  await c.env.DB.prepare(`
    INSERT OR IGNORE INTO users (id, email, password, nickname, plan, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'free', ?, ?)
  `).bind(ANONYMOUS_ID, 'anonymous@chovy.local', 'anonymous-no-auth', '匿名用户', now, now).run();
  c.set('userId', ANONYMOUS_ID);
  await next();
});
