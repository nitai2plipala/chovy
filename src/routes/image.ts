/**
 * 图像创作路由 - 完整实现
 * 支持模型切换，基于 cloudflare-workers-ai-models.md
 *
 * 流程：
 * 1. POST /generate → 生成图像，返回 base64 data URL 给前端预览
 * 2. 用户确认质量后 → POST /save → 保存到 R2 + D1 数据库
 */
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import type { Env } from '../types/env';
import { getImageModel, callWorkersAIJSON, getTextModel, DEFAULT_TEXT_MODEL } from '../config/models';
import { generateImage } from '../services/image.service';

type Variables = { userId: string }

export const imageRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// 所有图像路由需要认证
imageRoutes.use('*', authMiddleware);

// ============================================
// POST /api/image/generate - 生成图像（仅预览，不保存）
// ============================================
imageRoutes.post('/generate', async (c) => {
  try {
    const body = await c.req.json();

    const {
      prompt,
      style = 'realistic',
      size = '1:1',
      model = 'flux1-schnell',
      width,
      height,
    } = body;

    // 参数验证
    if (!prompt || typeof prompt !== 'string') {
      return c.json({ success: false, error: '缺少 prompt 参数' }, 400);
    }
    if (prompt.trim().length === 0) {
      return c.json({ success: false, error: 'prompt 不能为空' }, 400);
    }
    // 自定义宽高验证
    if ((width !== undefined || height !== undefined) && (!Number.isFinite(width) || !Number.isFinite(height) || width! < 256 || height! < 256 || width! > 2048 || height! > 2048)) {
      return c.json({ success: false, error: '自定义尺寸范围：256~2048 像素' }, 400);
    }

    // 构建优化后的 prompt（根据风格）
    let optimizedPrompt = prompt.trim();
    switch (style) {
      case 'anime':
        optimizedPrompt = `anime style, ${prompt}, high quality, detailed`;
        break;
      case 'oil-painting':
        optimizedPrompt = `oil painting style, ${prompt}, artistic, brushstrokes`;
        break;
      case 'sketch':
        optimizedPrompt = `pencil sketch, ${prompt}, detailed drawing, monochrome`;
        break;
      case 'cyberpunk':
        optimizedPrompt = `cyberpunk style, ${prompt}, neon lights, futuristic, high contrast`;
        break;
      case 'chinese':
        optimizedPrompt = `traditional Chinese style, ${prompt}, ink painting, elegant`;
        break;
      case 'realistic':
      default:
        optimizedPrompt = `photorealistic, ${prompt}, high quality, 8k, detailed`;
        break;
    }

    // 获取模型
    const modelName = getImageModel(model);

    // console.log(`[Image Gen] model=${modelName} style=${style} rawPrompt=${optimizedPrompt}`);

    // ---- 提示词英文翻译 + 优化（Gemma 4 26B） ----
    // 非英语提示词容易导致图像模型产生奇怪结果，统一转为英文
    let finalPrompt = optimizedPrompt;
    // 检测是否为纯英文（仅含 ASCII 可见字符及标点），是则跳过翻译
    const isEnglish = /^[\x20-\x7E\s,.!?:;'"\-–—()\[\]{}]+$/.test(optimizedPrompt);
    if (!isEnglish) {
      try {
        const textModel = getTextModel(DEFAULT_TEXT_MODEL);
        const transResult = await callWorkersAIJSON(c.env, textModel, {
          messages: [
            {
              role: 'system',
              content: `You are a prompt translator and optimizer for AI image generation.

Rules:
1. Translate the prompt to English if it's not already in English.
2. Optimize grammar, clarity and prompt structure — but do NOT add new visual elements, concepts or details beyond what the user provided.
3. Preserve the original intent, subject, action, and style exactly.
4. Keep any style keywords (e.g. "anime style", "photorealistic", "oil painting style") as-is.
5. Output ONLY the translated and optimized English prompt — no explanations, no quotes, no extra text.`,
            },
            { role: 'user', content: optimizedPrompt },
          ],
          max_tokens: 512,
          temperature: 0.3,
        });
        const transData = (transResult as any).result;
        const translated = (
          transData?.response ||
          transData?.choices?.[0]?.message?.content ||
          ''
        ).trim();
        if (translated) {
          finalPrompt = translated;
          // console.log(`[Image Gen] translatedPrompt=${finalPrompt}`);
        } else {
          console.log('[Image Gen] translation returned empty, using original');
        }
      } catch (e) {
        // 翻译失败时回退到原始 prompt，不影响生图
        console.warn('[Image Gen] prompt translation failed, using original:', e);
      }
    } else {
      console.log('[Image Gen] prompt is already in English, skipping translation');
    }

    console.log(`[Image Gen] calling model=${modelName} alias=${model} finalPrompt=${finalPrompt}`);

    // 调用对应模型的 handler 生成图像
    const result = await generateImage(c.env, model, modelName, finalPrompt, { size, width, height });
    const base64Image = result.base64;

    // 前端可直接用 data URL 显示，不保存到 R2
    const imageDataUrl = `data:image/png;base64,${base64Image}`;

    return c.json({
      success: true,
      data: {
        imageData: imageDataUrl,
        prompt,
        optimized: finalPrompt,
        style,
        size,
        model: modelName,
        createdAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('Image generation error:', error);

    const message = error instanceof Error ? error.message : '';

    // 额度不足
    if (message.includes('Neurons') || message.includes('10000') || message.includes('upgrade')) {
      return c.json({
        success: false,
        error: '今日免费额度已用完，请明天再试或升级 Workers Paid 计划',
        code: 'QUOTA_EXCEEDED',
      }, 429);
    }

    // 参数错误
    if (message.includes('AiError')) {
      return c.json({
        success: false,
        error: '图像生成服务暂时不可用，请稍后重试',
        code: 'AI_SERVICE_ERROR',
      }, 502);
    }

    return c.json({
      success: false,
      error: '图像生成失败，请稍后重试',
      code: 'UNKNOWN',
    }, 500);
  }
});

// ============================================
// POST /api/image/save - 保存图像到素材库（R2 + D1）
// ============================================
imageRoutes.post('/save', async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();

    const {
      imageData,  // data:image/png;base64,xxx 格式
      prompt,
      optimized,
      style = 'realistic',
      size = '1:1',
    } = body;

    if (!imageData || typeof imageData !== 'string') {
      return c.json({ success: false, error: '缺少 imageData 参数' }, 400);
    }

    // 解析 data URL，提取 base64 数据
    const commaIdx = imageData.indexOf(',');
    const base64Str = commaIdx !== -1 ? imageData.slice(commaIdx + 1) : imageData;

    // base64 → 二进制
    const binaryString = atob(base64Str);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // 生成 ID 并保存到 R2
    const imageId = crypto.randomUUID();
    const r2Key = `images/${userId}/${imageId}.png`;

    await c.env.BUCKET.put(r2Key, bytes.buffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    // 保存到 D1
    await c.env.DB.prepare(`
      INSERT INTO images (id, user_id, prompt, optimized, style, size, r2_key, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      imageId, userId,
      prompt || '', optimized || '', style, size, r2Key, 'completed'
    ).run();

    // 更新今日用量
    const today = new Date().toISOString().split('T')[0];
    await c.env.DB.prepare(`
      INSERT INTO daily_usage (id, user_id, date, neurons, images, tts_min, stt_min)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET images = images + 1
    `).bind(crypto.randomUUID(), userId, today, 0, 1, 0, 0).run();

    const imageUrl = `/api/image/${imageId}/download`;

    return c.json({
      success: true,
      data: {
        id: imageId,
        url: imageUrl,
        prompt,
        style,
        size,
        createdAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('Image save error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '保存失败',
    }, 500);
  }
});

// ============================================
// GET /api/image/:id/download - 下载已保存的图像
// ============================================
imageRoutes.get('/:id/download', async (c) => {
  try {
    const imageId = c.req.param('id');
    const userId = c.get('userId');

    const image = await c.env.DB.prepare(
      'SELECT * FROM images WHERE id = ? AND user_id = ?'
    ).bind(imageId, userId).first();

    if (!image) {
      return c.json({ success: false, error: '图像不存在' }, 404);
    }

    const r2Object = await c.env.BUCKET.get((image as any).r2_key);

    if (!r2Object) {
      return c.json({ success: false, error: '图像文件不存在' }, 404);
    }

    const headers = new Headers();
    headers.set('Content-Type', 'image/png');
    headers.set('Cache-Control', 'public, max-age=31536000');

    return new Response(r2Object.body, { headers });

  } catch (error) {
    console.error('Image download error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '下载失败',
    }, 500);
  }
});

// ============================================
// GET /api/image/list - 我的图像列表
// ============================================
imageRoutes.get('/list', async (c) => {
  try {
    const userId = c.get('userId');
    const { searchParams } = new URL(c.req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    // 查询总数
    const countResult = await c.env.DB.prepare(
      'SELECT COUNT(*) as total FROM images WHERE user_id = ?'
    ).bind(userId).first<{ total: number }>();

    const total = countResult?.total || 0;

    // 查询列表
    const images = await c.env.DB.prepare(
      `SELECT id, prompt, style, size, status, created_at
       FROM images
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    ).bind(userId, limit, offset).all();

    // 构建返回数据
    const data = images.results?.map((img: any) => ({
      id: img.id,
      url: `/api/image/${img.id}/download`,
      prompt: img.prompt,
      style: img.style,
      size: img.size,
      status: img.status,
      createdAt: img.created_at,
    })) || [];

    return c.json({
      success: true,
      data: {
        images: data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error) {
    console.error('Image list error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '查询失败',
    }, 500);
  }
});
