/**
 * 创意体路由 - AI Agent 功能
 * 支持模型切换，基于 cloudflare-workers-ai-models.md
 */
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import type { Env } from '../types/env';
import { getTextModel, callWorkersAIJSON } from '../config/models';
import { getProviderModelInfo } from '../config/providers';

type Variables = { userId: string }

export const agentRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

// 所有创意体路由需要认证
agentRoutes.use('*', authMiddleware);

// ============================================
// POST /api/agent/chat - AI 对话
// ============================================
agentRoutes.post('/chat', async (c) => {
  try {
    const userId = c.get('userId');
    const body = await c.req.json();
    
    const {
      message,
      history = [], // 历史对话
      model = 'gemma4-26b', // 默认模型（前端别名）
    } = body;

    // 参数验证
    if (!message || typeof message !== 'string') {
      return c.json({ success: false, error: '缺少 message 参数' }, 400);
    }

    if (message.trim().length === 0) {
      return c.json({ success: false, error: 'message 不能为空' }, 400);
    }

    // 构建对话历史
    const messages = [
      {
        role: 'system',
        content: `你是 Chovy 潮喂的 AI 创意助手，帮助用户完成多模态创作任务。

你的能力包括：
1. 理解用户需求，优化创作 prompt
2. 自动拆解复杂任务为多个步骤
3. 调度图像生成、音频合成等工具
4. 提供创意建议和优化方案

当前用户 ID: ${userId}
请以简洁、友好、专业的方式回复用户。`,
      },
      // 添加历史对话
      ...history.map((h: any) => ({
        role: h.role || 'user',
        content: h.content || h,
      })),
      // 添加当前消息
      {
        role: 'user',
        content: message.trim(),
      },
    ];

    // 获取模型
    const modelName = getTextModel(model);

    // 调用 Workers AI 进行对话
    const result = await callWorkersAIJSON(c.env, modelName, {
      messages: messages,
      max_tokens: 1024,
      temperature: 0.7,
      top_p: 0.9,
    });

    // 提取 AI 回复
    const resultData = result as any;
    const aiResponse = resultData.result?.response || 
                     resultData.result?.choices?.[0]?.message?.content ||
                     '抱歉，我暂时无法回复。';

    // 分析是否需要调用工具
    const toolCalls: any[] = [];
    
    // 简单的关键词匹配，判断是否需要调用工具
    const lowerMessage = message.toLowerCase();
    
    if (lowerMessage.includes('生成图像') || 
        lowerMessage.includes('画') || 
        lowerMessage.includes('图片')) {
      toolCalls.push({
        tool: 'image_generate',
        params: {
          prompt: message,
          style: 'realistic',
        },
      });
    }
    
    if (lowerMessage.includes('转语音') || 
        lowerMessage.includes('朗读') || 
        lowerMessage.includes('配音')) {
      toolCalls.push({
        tool: 'tts_generate',
        params: {
          text: message,
        },
      });
    }

    // 返回结果
    return c.json({
      success: true,
      data: {
        message: aiResponse,
        model: modelName,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        usage: {
          inputTokens: (result as any).result?.usage?.input_tokens || 0,
          outputTokens: (result as any).result?.usage?.output_tokens || 0,
        },
      },
    });

  } catch (error) {
    console.error('Agent chat error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '对话失败',
    }, 500);
  }
});

// ============================================
// POST /api/agent/optimize-prompt - 优化图像 prompt
// ============================================
agentRoutes.post('/optimize-prompt', async (c) => {
  try {
    const body = await c.req.json();
    const { prompt, style = 'realistic' } = body;

    if (!prompt || typeof prompt !== 'string') {
      return c.json({ success: false, error: '缺少 prompt 参数' }, 400);
    }

    // 使用 LLM 优化 prompt
    const modelName = getTextModel('gemma4-26b');
    
    const result = await callWorkersAIJSON(c.env, modelName, {
      messages: [
        {
          role: 'system',
          content: `你是一个专业的 AI 绘画 prompt 优化助手。
用户会提供简单的描述，你需要：
1. 扩展描述，增加细节
2. 添加艺术风格关键词
3. 优化为适合 AI 绘画的 prompt
4. 返回优化后的 prompt（英文）

风格要求：${style}

只返回优化后的 prompt，不要有任何其他文字。`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      max_tokens: 256,
      temperature: 0.5,
    });

    const optimizedPrompt = (result as any).result?.response || prompt;

    return c.json({
      success: true,
      data: {
        original: prompt,
        optimized: optimizedPrompt,
        style: style,
      },
    });

  } catch (error) {
    console.error('Optimize prompt error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '优化失败',
    }, 500);
  }
});

// ============================================
// POST /api/agent/analyze-audio - 分析音频需求
// ============================================
agentRoutes.post('/analyze-audio', async (c) => {
  try {
    const body = await c.req.json();
    const { text, voice = 'default' } = body;

    if (!text || typeof text !== 'string') {
      return c.json({ success: false, error: '缺少 text 参数' }, 400);
    }

    // 使用 LLM 分析文本，推荐语音参数
    const modelName = getTextModel('gemma4-26b');
    
    const result = await callWorkersAIJSON(c.env, modelName, {
      messages: [
        {
          role: 'system',
          content: `你是一个语音合成参数推荐助手。
分析用户输入的文本，推荐合适的：
1. 语音风格（voice）
2. 语速（speed）
3. 情感基调

可选 voice: default, female, male, child, elderly
可选 speed: 0.5 (慢) ~ 2.0 (快)，1.0 是正常

返回 JSON 格式：
{
  "voice": "推荐的 voice",
  "speed": 推荐的 speed,
  "tone": "情感基调描述"
}`,
        },
        {
          role: 'user',
          content: text,
        },
      ],
      max_tokens: 256,
      temperature: 0.3,
      response_format: { type: 'json_object' },
    });

    const analysis = (result as any).result?.response || '{}';
    
    let parsed;
    try {
      parsed = JSON.parse(analysis);
    } catch {
      parsed = { voice: 'default', speed: 1.0, tone: 'neutral' };
    }

    return c.json({
      success: true,
      data: {
        text: text,
        recommendation: {
          voice: parsed.voice || voice,
          speed: parsed.speed || 1.0,
          tone: parsed.tone || 'neutral',
        },
      },
    });

  } catch (error) {
    console.error('Analyze audio error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '分析失败',
    }, 500);
  }
});

// ============================================
// GET /api/agent/models - 获取可用模型列表
// ============================================
agentRoutes.get('/models', async (c) => {
  try {
    const { MODEL_INFO, TEXT_MODELS, IMAGE_MODELS, STT_MODELS, TTS_MODELS } = await import('../config/models');
    
    return c.json({
      success: true,
      data: {
        text: Object.entries(TEXT_MODELS).map(([key, value]) => ({
          id: key,
          name: MODEL_INFO[key as keyof typeof MODEL_INFO]?.name || key,
          model: value,
          description: MODEL_INFO[key as keyof typeof MODEL_INFO]?.description || '',
        })),
        image: Object.entries(IMAGE_MODELS).map(([key, value]) => ({
          id: key,
          name: MODEL_INFO[key as keyof typeof MODEL_INFO]?.name || key,
          model: value,
          description: MODEL_INFO[key as keyof typeof MODEL_INFO]?.description || '',
        })),
        stt: Object.entries(STT_MODELS).map(([key, value]) => ({
          id: key,
          name: MODEL_INFO[key as keyof typeof MODEL_INFO]?.name || key,
          model: value,
          description: MODEL_INFO[key as keyof typeof MODEL_INFO]?.description || '',
        })),
        tts: Object.entries(TTS_MODELS).map(([key, value]) => ({
          id: key,
          name: MODEL_INFO[key as keyof typeof MODEL_INFO]?.name || key,
          model: value,
          description: MODEL_INFO[key as keyof typeof MODEL_INFO]?.description || '',
        })),
        providers: getProviderModelInfo(c.env as unknown as Record<string, unknown>),
      },
    });

  } catch (error) {
    console.error('Get models error:', error);
    return c.json({
      success: false,
      error: error instanceof Error ? error.message : '获取模型列表失败',
    }, 500);
  }
});
