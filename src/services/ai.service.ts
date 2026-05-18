import type { Env } from '../types/env';
import { getTextModel, getImageModel, getSTTModel, getTTSModel } from '../config/models';

/**
 * Workers AI 调用封装（Ai 绑定方式）
 * 使用 models.ts 映射，支持模型切换
 */
export class AiService {
  constructor(private ai: Ai) {}

  /**
   * LLM 对话 — 支持模型切换
   * 用于 prompt 优化、文本润色等
   */
  async chat(
    messages: { role: string; content: string }[],
    options?: { model?: string; maxTokens?: number }
  ) {
    const modelName = getTextModel(options?.model);
    const response = await this.ai.run(modelName, {
      messages,
      max_tokens: options?.maxTokens ?? 512,
    });
    return response;
  }

  /**
   * 图像生成 — 支持模型切换
   */
  async generateImage(
    prompt: string,
    options?: { model?: string; numSteps?: number }
  ) {
    const modelName = getImageModel(options?.model);
    const response = await this.ai.run(modelName, {
      prompt,
      num_steps: options?.numSteps ?? (modelName.includes('schnell') ? 4 : 20),
    });
    return response as { image: string }; // base64
  }

  /**
   * 语音转文字 — 支持模型切换
   * P1 扩展功能
   */
  async transcribe(audio: ArrayBuffer, options?: { model?: string }) {
    const modelName = getSTTModel(options?.model);
    const response = await this.ai.run(modelName, {
      audio: Array.from(new Uint8Array(audio)),
    });
    return response as { text: string };
  }

  /**
   * 文字转语音 — 支持模型切换
   */
  async synthesize(
    text: string,
    options?: { model?: string; language?: string; speed?: number }
  ) {
    const modelName = getTTSModel(options?.model);
    const response = await this.ai.run(modelName, {
      text,
      language: options?.language ?? 'zh',
      speed: options?.speed ?? 1.0,
    });
    return response as { audio: string }; // base64
  }

  /**
   * Prompt 优化：将用户中文描述转为英文增强 prompt
   */
  async optimizePrompt(userPrompt: string, style: string, model?: string) {
    const systemPrompt = `You are an expert prompt engineer for image generation.
Convert the user's description into an optimized English prompt for Flux image generation.
Style: ${style}
Rules:
- Translate Chinese to English if needed
- Add detailed visual descriptions (lighting, composition, mood, colors)
- Keep the core intent of the user's description
- Output ONLY the optimized prompt, nothing else`;

    const response = await this.chat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { model }
    );

    return (response as { response: string }).response.trim();
  }
}
