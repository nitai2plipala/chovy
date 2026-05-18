/**
 * 音频工坊路由 - 完整实现
 * 支持模型切换，基于 cloudflare-workers-ai-models.md
 */
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import type { Env } from '../types/env';
import { getTTSModel, getSTTModel, callWorkersAI } from '../config/models';

type Variables = { userId: string }

export const audioRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// 所有音频路由需要认证
audioRoutes.use('*', authMiddleware);

// ============================================
// POST /api/audio/tts - 文字转语音
// ============================================
audioRoutes.post('/tts', async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const {
      text,
      voice = 'default',
      speed = 1.0,
      model = 'melotts', // 默认模型
    } = body;

    // 参数验证
    if (!text || typeof text !== 'string') {
      return c.json({ success: false, error: '缺少 text 参数' }, 400);
    }

    if (text.trim().length === 0) {
      return c.json({ success: false, error: 'text 不能为空' }, 400);
    }

    if (text.length > 5000) {
      return c.json({ success: false, error: 'text 不能超过 5000 字符' }, 400);
    }

    // 获取模型
    const modelName = getTTSModel(model);

    // 调用 Workers AI 生成语音
    const audioResponse = await callWorkersAI(c.env, modelName, {
      text: text.trim(),
      voice: voice,
      speed: speed,
    });

    // 获取生成的音频（二进制数据）
    const audioBuffer = await audioResponse.arrayBuffer();

    // 生成唯一 ID
    const audioId = crypto.randomUUID();
    const r2Key = `audio/${userId}/${audioId}.mp3`;

    // 上传到 R2
    await c.env.BUCKET.put(r2Key, audioBuffer, {
      httpMetadata: {
        contentType: 'audio/mpeg',
      },
    });

    // 保存到 D1 数据库
    await c.env.DB.prepare(`
      INSERT INTO audios (id, user_id, type, text, voice, speed, r2_key, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      audioId,
      userId,
      'tts',
      text,
      voice,
      speed,
      r2Key,
      'completed'
    ).run();

    // 更新今日用量（TTS）
    const today = new Date().toISOString().split('T')[0];
    await c.env.DB.prepare(`
      INSERT INTO daily_usage (id, user_id, date, neurons, images, tts_min, stt_min)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET tts_min = tts_min + 1
    `).bind(crypto.randomUUID(), userId, today, 0, 0, 1, 0).run();

    // 返回结果
    const audioUrl = `/api/audio/${audioId}/download`;
    
    return c.json({
      success: true,
      data: {
        id: audioId,
        url: audioUrl,
        text: text,
        voice: voice,
        speed: speed,
        model: modelName,
        createdAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('TTS error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '语音合成失败',
    }, 500);
  }
});

// ============================================
// POST /api/audio/stt - 语音转文字
// ============================================
audioRoutes.post('/stt', async (c) => {
  try {
    const userId = c.get('userId');
    
    // 获取上传的音频文件
    const formData = await c.req.formData();
    const audioFile = formData.get('audio') as File | null;

    if (!audioFile) {
      return c.json({ success: false, error: '缺少 audio 文件' }, 400);
    }

    // 验证文件类型
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    if (!allowedTypes.includes(audioFile.type)) {
      return c.json({ success: false, error: '不支持的音频格式' }, 400);
    }

    // 验证文件大小（限制 25MB）
    if (audioFile.size > 25 * 1024 * 1024) {
      return c.json({ success: false, error: '音频文件不能超过 25MB' }, 400);
    }

    // 获取模型（支持从前端切换）
    const { searchParams } = new URL(c.req.url);
    const modelName = getSTTModel(searchParams.get('model') || undefined);

    // 构建 FormData 用于 Workers AI API
    const workersFormData = new FormData();
    workersFormData.append('audio', audioFile);

    // 调用 Workers AI 进行语音识别
    const response = await callWorkersAI(c.env, modelName, workersFormData);
    const resultData = await response.json() as any;

    // 更新今日用量（STT）
    const today = new Date().toISOString().split('T')[0];
    await c.env.DB.prepare(`
      INSERT INTO daily_usage (id, user_id, date, neurons, images, tts_min, stt_min)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, date) DO UPDATE SET stt_min = stt_min + 1
    `).bind(crypto.randomUUID(), userId, today, 0, 0, 0, 1).run();

    // 返回识别结果
    return c.json({
      success: true,
      data: {
        text: resultData.result?.text || '',
        model: modelName,
        duration: resultData.result?.duration || null,
        createdAt: new Date().toISOString(),
      },
    });

  } catch (error) {
    console.error('STT error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '语音识别失败',
    }, 500);
  }
});

// ============================================
// GET /api/audio/list - 我的音频列表
// ============================================
audioRoutes.get('/list', async (c) => {
  try {
    const userId = c.get('userId');
    const { searchParams } = new URL(c.req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const type = searchParams.get('type'); // 可选：tts, stt
    const offset = (page - 1) * limit;

    // 构建查询
    let query = 'SELECT * FROM audios WHERE user_id = ?';
    let params: any[] = [userId];

    if (type && (type === 'tts' || type === 'stt')) {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    // 查询总数
    let countQuery = 'SELECT COUNT(*) as total FROM audios WHERE user_id = ?';
    let countParams: any[] = [userId];
    
    if (type && (type === 'tts' || type === 'stt')) {
      countQuery += ' AND type = ?';
      countParams.push(type);
    }

    const countResult = await c.env.DB.prepare(countQuery).bind(...countParams).first<{ total: number }>();
    const total = countResult?.total || 0;

    // 查询列表
    const audios = await c.env.DB.prepare(query).bind(...params).all();

    // 构建返回数据
    const data = audios.results?.map((audio: any) => ({
      id: audio.id,
      url: `/api/audio/${audio.id}/download`,
      type: audio.type,
      text: audio.text,
      voice: audio.voice,
      speed: audio.speed,
      status: audio.status,
      createdAt: audio.created_at,
    })) || [];

    return c.json({
      success: true,
      data: {
        audios: data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error) {
    console.error('Audio list error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '查询失败',
    }, 500);
  }
});

// ============================================
// GET /api/audio/:id/download - 下载音频
// ============================================
audioRoutes.get('/:id/download', async (c) => {
  try {
    const audioId = c.req.param('id');
    const userId = c.get('userId');

    // 从数据库查询音频
    const audio = await c.env.DB.prepare(
      'SELECT * FROM audios WHERE id = ? AND user_id = ?'
    ).bind(audioId, userId).first();

    if (!audio) {
      return c.json({ success: false, error: '音频不存在' }, 404);
    }

    // 从 R2 获取音频
    const r2Object = await c.env.BUCKET.get((audio as any).r2_key);
    
    if (!r2Object) {
      return c.json({ success: false, error: '音频文件不存在' }, 404);
    }

    // 返回音频
    const headers = new Headers();
    headers.set('Content-Type', 'audio/mpeg');
    headers.set('Cache-Control', 'public, max-age=31536000');
    
    return new Response(r2Object.body, {
      headers,
    });

  } catch (error) {
    console.error('Audio download error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '下载失败',
    }, 500);
  }
});

// ============================================
// POST /api/audio/polish - 口播稿润色（P1 扩展）
// ============================================
audioRoutes.post('/polish', async (c) => {
  try {
    const body = await c.req.json();
    const { text, model = 'gemma4-26b' } = body;

    if (!text || typeof text !== 'string') {
      return c.json({ success: false, error: '缺少 text 参数' }, 400);
    }

    // TODO: 实现口播稿润色逻辑
    // 1. 调用 LLM 模型优化文本
    // 2. 返回润色后的文本

    return c.json({
      success: false,
      error: 'Coming in P1',
    }, 501);

  } catch (error) {
    console.error('Polish error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '润色失败',
    }, 500);
  }
});
