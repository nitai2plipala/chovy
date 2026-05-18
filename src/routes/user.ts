/**
 * 用户路由 - 完整实现
 * 素材管理，用于 library.html
 */
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import type { Env } from '../types/env';

type Variables = { userId: string }

export const userRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// 所有用户路由需要认证
userRoutes.use('*', authMiddleware);

// ============================================
// GET /api/user/assets - 全部素材
// ============================================
userRoutes.get('/assets', async (c) => {
  try {
    const userId = c.get('userId');
    const { searchParams } = new URL(c.req.url);
    const type = searchParams.get('type'); // 可选：image, audio
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    // 构建查询：先查图像，再查音频，然后合并
    let images: any[] = [];
    let audios: any[] = [];

    if (!type || type === 'image') {
      const imageResults = await c.env.DB.prepare(
        `SELECT id, prompt, style, size, status, created_at
         FROM images
         WHERE user_id = ? AND status = 'completed'
         ORDER BY created_at DESC`
      ).bind(userId).all();
      
      images = (imageResults.results || []).map((img: any) => ({
        id: img.id,
        type: 'image',
        url: `/api/image/${img.id}/download`,
        prompt: img.prompt,
        style: img.style,
        size: img.size,
        status: img.status,
        createdAt: img.created_at,
      }));
    }

    if (!type || type === 'audio') {
      const audioResults = await c.env.DB.prepare(
        `SELECT id, type, text, voice, speed, status, created_at
         FROM audios
         WHERE user_id = ? AND status = 'completed'
         ORDER BY created_at DESC`
      ).bind(userId).all();
      
      audios = (audioResults.results || []).map((audio: any) => ({
        id: audio.id,
        type: 'audio',
        url: `/api/audio/${audio.id}/download`,
        text: audio.text,
        voice: audio.voice,
        speed: audio.speed,
        status: audio.status,
        createdAt: audio.created_at,
      }));
    }

    // 合并并排序
    let assets = [...images, ...audios];
    assets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // 分页
    const total = assets.length;
    const paginatedAssets = assets.slice(offset, offset + limit);

    return c.json({
      success: true,
      data: {
        assets: paginatedAssets,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error) {
    console.error('Get assets error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '查询失败',
    }, 500);
  }
});

// ============================================
// DELETE /api/user/assets/:id - 删除素材
// ============================================
userRoutes.delete('/assets/:id', async (c) => {
  try {
    const assetId = c.req.param('id');
    const userId = c.get('userId');

    // 尝试从图像表删除
    const image = await c.env.DB.prepare(
      'SELECT * FROM images WHERE id = ? AND user_id = ?'
    ).bind(assetId, userId).first();

    if (image) {
      // 从 R2 删除文件
      if ((image as any).r2_key) {
        await c.env.BUCKET.delete((image as any).r2_key);
      }
      
      // 从数据库删除
      await c.env.DB.prepare(
        'DELETE FROM images WHERE id = ? AND user_id = ?'
      ).bind(assetId, userId).run();

      return c.json({ success: true, data: { message: '图像已删除' } });
    }

    // 尝试从音频表删除
    const audio = await c.env.DB.prepare(
      'SELECT * FROM audios WHERE id = ? AND user_id = ?'
    ).bind(assetId, userId).first();

    if (audio) {
      // 从 R2 删除文件
      if ((audio as any).r2_key) {
        await c.env.BUCKET.delete((audio as any).r2_key);
      }
      
      // 从数据库删除
      await c.env.DB.prepare(
        'DELETE FROM audios WHERE id = ? AND user_id = ?'
      ).bind(assetId, userId).run();

      return c.json({ success: true, data: { message: '音频已删除' } });
    }

    // 未找到
    return c.json({ success: false, error: '素材不存在' }, 404);

  } catch (error) {
    console.error('Delete asset error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '删除失败',
    }, 500);
  }
});

// ============================================
// GET /api/user/me - 当前用户信息
// ============================================
userRoutes.get('/me', async (c) => {
  try {
    const userId = c.get('userId');

    const user = await c.env.DB.prepare(
      'SELECT id, email, nickname, avatar_url, plan, created_at FROM users WHERE id = ?'
    ).bind(userId).first();

    if (!user) {
      // 临时：如果用户不存在，创建一个测试用户
      const testEmail = 'test@example.com';
      const now = new Date().toISOString();
      
      await c.env.DB.prepare(`
        INSERT OR IGNORE INTO users (id, email, nickname, plan, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(userId, testEmail, '测试用户', 'free', now, now).run();

      return c.json({
        success: true,
        data: {
          id: userId,
          email: testEmail,
          nickname: '测试用户',
          plan: 'free',
          createdAt: now,
        },
      });
    }

    return c.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatarUrl: user.avatar_url,
        plan: user.plan,
        createdAt: user.created_at,
      },
    });

  } catch (error) {
    console.error('Get user error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '查询失败',
    }, 500);
  }
});

// ============================================
// GET /api/user/usage - 今日用量
// ============================================
userRoutes.get('/usage', async (c) => {
  try {
    const userId = c.get('userId');
    const today = new Date().toISOString().split('T')[0];

    // 查询今日用量
    const usage = await c.env.DB.prepare(
      'SELECT * FROM daily_usage WHERE user_id = ? AND date = ?'
    ).bind(userId, today).first();

    if (!usage) {
      return c.json({
        success: true,
        data: {
          date: today,
          neurons: 0,
          images: 0,
          ttsMin: 0,
          sttMin: 0,
          assets: 0,
        },
      });
    }

    return c.json({
      success: true,
      data: {
        date: usage.date,
        neurons: usage.neurons || 0,
        images: usage.images || 0,
        ttsMin: usage.tts_min || 0,
        sttMin: usage.stt_min || 0,
        assets: usage.assets || 0,
      },
    });

  } catch (error) {
    console.error('Get usage error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '查询失败',
    }, 500);
  }
});
