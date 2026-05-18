// API 请求/响应类型定义

// ============ 通用 ============
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ============ 认证 ============
export interface RegisterRequest {
  email: string;
  password: string;
  nickname?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    nickname: string | null;
    plan: string;
  };
}

// ============ 图像 ============
export interface ImageGenerateRequest {
  prompt: string;
  style?: ImageStyle;
  size?: ImageSize;
}

export type ImageStyle =
  | 'realistic'
  | 'illustration'
  | 'watercolor'
  | 'cyberpunk'
  | 'minimalist'
  | 'chinese';

export type ImageSize = '1:1' | '16:9' | '9:16' | '4:3';

export interface ImageItem {
  id: string;
  prompt: string;
  optimized: string | null;
  style: string;
  size: string;
  url: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  createdAt: string;
}

// ============ 音频 ============
export interface TtsRequest {
  text: string;
  voice?: string;
  speed?: number;
}

export interface AudioItem {
  id: string;
  type: 'tts' | 'stt';
  text: string | null;
  voice: string;
  speed: number;
  url: string | null;
  status: 'pending' | 'processing' | 'done' | 'failed';
  createdAt: string;
}

// ============ 用户 ============
export interface UserInfo {
  id: string;
  email: string;
  nickname: string | null;
  avatarUrl: string | null;
  plan: string;
  createdAt: string;
}

export interface UsageInfo {
  date: string;
  neurons: number;
  neuronsLimit: number;
  images: number;
  ttsMin: number;
  sttMin: number;
}

export interface AssetItem {
  id: string;
  type: 'image' | 'audio';
  url: string;
  prompt?: string;
  text?: string;
  createdAt: string;
}
