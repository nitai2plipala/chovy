import type { Env } from '../types/env';
import { AiService } from './ai.service';

/**
 * 音频处理服务
 */
export class AudioService {
  private aiService: AiService;

  constructor(private db: D1Database, private bucket: R2Bucket, ai: Ai) {
    this.aiService = new AiService(ai);
  }

  // TODO: 实现 TTS
  async textToSpeech(userId: string, text: string, voice: string, speed: number) {
    throw new Error('Not implemented');
  }

  // TODO: 实现音频列表
  async list(userId: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现音频下载
  async download(userId: string, audioId: string) {
    throw new Error('Not implemented');
  }
}
