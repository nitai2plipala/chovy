import type { Env } from '../types/env';

/**
 * 认证服务
 */
export class AuthService {
  constructor(private db: D1Database, private jwtSecret: string) {}

  // TODO: 实现注册
  async register(email: string, password: string, nickname?: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现登录
  async login(email: string, password: string) {
    throw new Error('Not implemented');
  }

  // TODO: 实现验证 JWT
  async verifyToken(token: string) {
    throw new Error('Not implemented');
  }
}
