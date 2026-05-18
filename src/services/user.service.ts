import type { Env } from '../types/env';

/**
 * 用户服务
 */
export class UserService {
  constructor(private db: D1Database) {}

  // TODO: 实现获取用户信息
  async getUser(userId: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现获取素材列表
  async listAssets(userId: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现删除素材
  async deleteAsset(userId: string, assetId: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现用量查询
  async getUsage(userId: string) {
    throw new Error('Not implemented');
  }
}
