/**
 * Cloudflare Workers AI 模型配置
 * 基于 cloudflare-workers-ai-models.md
 * 支持模型切换，方便扩展
 *
 * 配置从环境变量读取（ACCOUNT_ID, API_TOKEN）
 * 在 wrangler.toml 或 .env 中配置
 */
import type { Env } from '../types/env';

// ============================================
// 模型配置（可切换）
// ============================================

// LLM 文本模型（用于创意体）
// 键名 = 前端别名，值 = Cloudflare 全限定模型名
export const TEXT_MODELS = {
  'gemma4-26b': '@cf/google/gemma-4-26b-a4b-it',
  'glm4.7-flash': '@cf/zai-org/glm-4.7-flash',
} as const;

export const DEFAULT_TEXT_MODEL = 'gemma4-26b';

// 图像生成模型
export const IMAGE_MODELS = {
  'flux1-schnell': '@cf/black-forest-labs/flux-1-schnell',
  'flux2-klein': '@cf/black-forest-labs/flux-2-klein-4b',
  'flux2-dev': '@cf/black-forest-labs/flux-2-dev',
  'phoenix-1.0': '@cf/leonardo/phoenix-1.0',
  'lucid-origin': '@cf/leonardo/lucid-origin',
  'sdxl-lightning': '@cf/bytedance/stable-diffusion-xl-lightning',
} as const;

export const DEFAULT_IMAGE_MODEL = 'flux1-schnell';

// 语音转文字模型（STT）
export const STT_MODELS = {
  'whisper': '@cf/openai/whisper',
  'whisper-largev3': '@cf/openai/whisper-large-v3-turbo',
} as const;

export const DEFAULT_STT_MODEL = 'whisper-largev3';

// 文字转语音模型（TTS）
export const TTS_MODELS = {
  'melotts': '@cf/myshell-ai/melotts',
  'smart-turnv2': '@cf/pipecat-ai/smart-turn-v2',
  'aura-1': '@cf/deepgram/aura-1',
  'aura2-en': '@cf/deepgram/aura-2-en',
} as const;

export const DEFAULT_TTS_MODEL = 'melotts';

// ============================================
// 模型信息（用于前端展示）
// ============================================
export const MODEL_INFO = {
  // 文本模型
  'gemma4-26b': {
    name: 'Gemma 4 26B',
    description: 'Google 开源模型，性价比高',
    neuronsPerCall: 18.2,
    maxCallsPerDay: 549,
  },
  'glm4.7-flash': {
    name: 'GLM 4.7 Flash',
    description: '智谱 AI，输入量大时优选',
    neuronsPerCall: 21.0,
    maxCallsPerDay: 476,
  },

  // 图像模型
  'flux1-schnell': {
    name: 'FLUX.1 Schnell',
    description: '免费额度首选，性价比最高',
    neuronsPerImage: 4.80,
    maxImagesPerDay: 2083,
  },
  'flux2-klein': {
    name: 'FLUX.2 Klein 4B',
    description: '高质量图像生成',
    neuronsPerImage: 26.05,
    maxImagesPerDay: 384,
  },
  'flux2-dev': {
    name: 'FLUX.2 Dev',
    description: '高质量图像生成',
    neuronsPerImage: 26.05,
    maxImagesPerDay: 384,
  },
  'phoenix-1.0': {
    name: 'Phoenix 1.0',
    description: 'Leonardo 高质量图像生成',
    neuronsPerImage: 30.0,
    maxImagesPerDay: 333,
  },
  'lucid-origin': {
    name: 'Lucid Origin',
    description: 'Leonardo 艺术风格图像生成',
    neuronsPerImage: 30.0,
    maxImagesPerDay: 333,
  },
  'sdxl-lightning': {
    name: 'SDXL Lightning',
    description: 'ByteDance 快速图像生成',
    neuronsPerImage: 6.0,
    maxImagesPerDay: 1666,
  },

  // STT 模型
  'whisper': {
    name: 'Whisper',
    description: 'OpenAI 语音识别',
    neuronsPerMinute: 41.14,
    maxMinutesPerDay: 243,
  },
  'whisper-largev3': {
    name: 'Whisper Large v3',
    description: '高精度语音识别',
    neuronsPerMinute: 46.63,
    maxMinutesPerDay: 214,
  },

  // TTS 模型
  'melotts': {
    name: 'MeloTTS',
    description: '高质量中文语音合成',
    neuronsPerMinute: 18.63,
    maxMinutesPerDay: 537,
  },
  'smart-turnv2': {
    name: 'Smart Turn v2',
    description: '实时语音对话',
    neuronsPerMinute: 0.51,
    maxMinutesPerDay: 19600,
  },
  'aura-1': {
    name: 'Aura 1',
    description: 'Deepgram 高质量英文语音合成',
    neuronsPerMinute: 10.0,
    maxMinutesPerDay: 1000,
  },
  'aura2-en': {
    name: 'Aura 2 EN',
    description: 'Deepgram 新一代英文语音合成',
    neuronsPerMinute: 10.0,
    maxMinutesPerDay: 1000,
  },
};

// ============================================
// 获取模型函数（支持切换）
// ============================================

export function getTextModel(modelKey: string = DEFAULT_TEXT_MODEL): string {
  return TEXT_MODELS[modelKey as keyof typeof TEXT_MODELS] || TEXT_MODELS[DEFAULT_TEXT_MODEL];
}

export function getImageModel(modelKey: string = DEFAULT_IMAGE_MODEL): string {
  return IMAGE_MODELS[modelKey as keyof typeof IMAGE_MODELS] || IMAGE_MODELS[DEFAULT_IMAGE_MODEL];
}

export function getSTTModel(modelKey: string = DEFAULT_STT_MODEL): string {
  return STT_MODELS[modelKey as keyof typeof STT_MODELS] || STT_MODELS[DEFAULT_STT_MODEL];
}

export function getTTSModel(modelKey: string = DEFAULT_TTS_MODEL): string {
  return TTS_MODELS[modelKey as keyof typeof TTS_MODELS] || TTS_MODELS[DEFAULT_TTS_MODEL];
}

// ============================================
// Workers AI API 调用封装（文本/音频模型专用）
// 图像模型请使用 services/image.service.ts 中的对应 handler
// ============================================

/**
 * 调用 Workers AI API (REST API)
 * @param env - 环境变量 (ACCOUNT_ID, API_TOKEN)
 * @param model - 模型名称 (如 '@cf/google/gemma-4-26b-a4b-it')
 * @param body - 请求体（支持 JSON 对象或 FormData）
 */
export async function callWorkersAI(env: Env, model: string, body: any) {
  const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/ai/run`;
  const url = `${baseUrl}/${model}`;

  const isFormData = body instanceof FormData;

  const headers: HeadersInit = {
    'Authorization': `Bearer ${env.API_TOKEN}`,
  };

  // FormData 不需要手动设置 Content-Type（浏览器会自动设置 boundary）
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: isFormData ? body : JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Workers AI API error: ${JSON.stringify(error)}`);
  }

  return response;
}

/**
 * 调用 Workers AI API 并返回 JSON
 */
export async function callWorkersAIJSON(env: Env, model: string, body: any) {
  const response = await callWorkersAI(env, model, body);
  return response.json();
}
