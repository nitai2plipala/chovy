import { Hono } from 'hono';
import type { Env } from '../types/env';
import { createJWT, hashPassword, verifyPassword } from '../utils/auth';

type Variables = { userId: string };

export const authRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// ============================================
// POST /api/auth/register - 注册
// ============================================
authRoutes.post('/register', async (c) => {
  try {
    const { email, password, nickname } = await c.req.json();

    // 参数验证
    if (!email || !password) {
      return c.json({ success: false, error: '缺少邮箱或密码' }, 400);
    }
    if (typeof email !== 'string' || !email.includes('@')) {
      return c.json({ success: false, error: '邮箱格式不正确' }, 400);
    }
    if (typeof password !== 'string' || password.length < 6) {
      return c.json({ success: false, error: '密码至少 6 位' }, 400);
    }

    // 检查邮箱是否已注册
    const existing = await c.env.DB.prepare(
      'SELECT id FROM users WHERE email = ?'
    ).bind(email).first();
    if (existing) {
      return c.json({ success: false, error: '该邮箱已注册' }, 409);
    }

    // 创建用户
    const userId = crypto.randomUUID();
    const { hash, salt } = await hashPassword(password);
    const now = new Date().toISOString();

    await c.env.DB.prepare(`
      INSERT INTO users (id, email, password, nickname, plan, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'free', ?, ?)
    `).bind(userId, email, `${salt}:${hash}`, nickname || null, now, now).run();

    // 签发 JWT
    const token = await createJWT(c.env.JWT_SECRET, { sub: userId, email });

    return c.json({
      success: true,
      data: {
        token,
        user: { id: userId, email, nickname: nickname || null, plan: 'free' },
      },
    });

  } catch (error) {
    console.error('Register error:', error);
    return c.json({ success: false, error: '注册失败，请稍后重试' }, 500);
  }
});

// ============================================
// POST /api/auth/login - 登录
// ============================================
authRoutes.post('/login', async (c) => {
  try {
    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json({ success: false, error: '缺少邮箱或密码' }, 400);
    }

    // 查找用户
    const user = await c.env.DB.prepare(
      'SELECT id, email, password, nickname, plan FROM users WHERE email = ?'
    ).bind(email).first<{
      id: string; email: string; password: string;
      nickname: string | null; plan: string;
    }>();

    if (!user) {
      return c.json({ success: false, error: '邮箱或密码错误' }, 401);
    }

    // 验证密码
    const storedPassword = (user as any).password;
    const colonIdx = storedPassword.indexOf(':');
    if (colonIdx === -1) {
      return c.json({ success: false, error: '账号异常，请联系管理员' }, 500);
    }
    const salt = storedPassword.slice(0, colonIdx);
    const hash = storedPassword.slice(colonIdx + 1);

    const valid = await verifyPassword(password, hash, salt);
    if (!valid) {
      return c.json({ success: false, error: '邮箱或密码错误' }, 401);
    }

    // 签发 JWT（7 天有效期）
    const token = await createJWT(c.env.JWT_SECRET, { sub: user.id, email: user.email });

    return c.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          nickname: user.nickname,
          plan: user.plan,
        },
      },
    });

  } catch (error) {
    console.error('Login error:', error);
    return c.json({ success: false, error: '登录失败，请稍后重试' }, 500);
  }
});
