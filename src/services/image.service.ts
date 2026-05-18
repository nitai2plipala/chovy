/**
 * 图像生成模型处理器
 *
 * 每个模型独立的调用函数，处理自身独有的：
 * - 输入参数结构（字段名、默认值、额外参数）
 * - API 调用方式
 * - 响应解析
 *
 * 新增模型只需在此文件添加 handler + 注册即可。
 */
import type { Env } from '../types/env';

// ============================================
// 统一返回值
// ============================================
export interface ImageGenResult {
  /** base64 编码的图片数据（不含 data: URL 前缀） */
  base64: string;
  /** 模型全名 */
  modelName: string;
}

// ============================================
// 尺寸映射（aspect ratio → 像素宽高）
// ============================================
const SIZE_MAP: Record<string, { width: number; height: number }> = {
  '1:1':   { width: 1024, height: 1024 },
  '16:9':  { width: 1344, height: 768 },
  '9:16':  { width: 768, height: 1344 },
  '4:3':   { width: 1024, height: 768 },
};

// ============================================
// 各模型处理器
// ============================================

/**
 * 发送 JSON 请求到 Workers AI 并提取 base64 图片
 * 仅给 JSON 格式的模型 handler 内部使用
 */
async function callJSON(
  env: Env, model: string, body: unknown
): Promise<ImageGenResult> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/ai/run/${model}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const err = await response.json();
    throw new Error(`Workers AI API error: ${JSON.stringify(err)}`);
  }
  const json = await response.json() as any;
  const base64 = json.result?.image;
  if (!base64 || typeof base64 !== 'string') throw new Error('图像生成返回数据异常');
  return { base64, modelName: model };
}

/**
 * Flux 1 Schnell
 *
 * 输入参数（JSON）：
 *   prompt  string  必需  1~2048 字符  图像描述
 *   steps   integer 默认 4  最大 8      扩散步数
 */
async function flux1Schnell(
  env: Env, model: string, prompt: string
): Promise<ImageGenResult> {
  return callJSON(env, model, { prompt, steps: 4 });
}

/**
 * FLUX.2 [klein]
 * 超快蒸馏图像模型，统一图像生成与编辑。
 * 支持文生图（仅 prompt）和图生图（prompt + 参考图片）。
 *
 * 输入参数（multipart/form-data，不可用 JSON）：
 *   prompt string 必需  1~2048 字符  图像描述
 *   width  integer 可选              图像宽度（像素），支持自定义
 *   height integer 可选              图像高度（像素），支持自定义
 *   image  File    可选              参考图片，传入后执行图生图
 *
 * 调用方式：构造 FormData → 直接以 multipart 提交给 REST API
 */
async function flux2Klein(
  env: Env, model: string, prompt: string,
  options?: { size?: string }
): Promise<ImageGenResult> {
  const formData = new FormData();
  formData.append('prompt', prompt);

  // width/height 默认 1024，支持通过 size 选项自定义
  const dims = options?.size ? (SIZE_MAP[options.size] || SIZE_MAP['1:1']) : SIZE_MAP['1:1'];
  formData.append('width', String(dims.width));
  formData.append('height', String(dims.height));

  const url = `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/ai/run/${model}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.API_TOKEN}` },
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`Workers AI API error: ${JSON.stringify(err)}`);
  }

  const json = await response.json() as any;
  const base64 = json.result?.image;
  if (!base64 || typeof base64 !== 'string') throw new Error('图像生成返回数据异常');
  return { base64, modelName: model };
}

/**
 * FLUX.2 [dev]
 * 与 FLUX.2 [klein] 同属一个系列，输入格式一致。
 *
 * 输入参数（multipart/form-data）：
 *   prompt string 必需  1~2048 字符  图像描述
 *   width  integer 可选              图像宽度（像素）
 *   height integer 可选              图像高度（像素）
 *   image  File    可选              参考图片，传入后执行图生图
 */
async function flux2Dev(
  env: Env, model: string, prompt: string,
  options?: { size?: string }
): Promise<ImageGenResult> {
  const formData = new FormData();
  formData.append('prompt', prompt);

  const dims = options?.size ? (SIZE_MAP[options.size] || SIZE_MAP['1:1']) : SIZE_MAP['1:1'];
  formData.append('width', String(dims.width));
  formData.append('height', String(dims.height));

  const url = `https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/ai/run/${model}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.API_TOKEN}` },
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(`Workers AI API error: ${JSON.stringify(err)}`);
  }

  const json = await response.json() as any;
  const base64 = json.result?.image;
  if (!base64 || typeof base64 !== 'string') throw new Error('图像生成返回数据异常');
  return { base64, modelName: model };
}

/**
 * Phoenix 1.0 — Leonardo 高质量图像生成
 *
 * 输入参数（JSON）：
 *   prompt          string   必需  最少 1 字符           图像描述
 *   guidance        number   默认 2  范围 2~10         prompt 对齐强度
 *   num_steps       integer  默认 25  范围 1~50        扩散步数
 *   width           integer  默认 1024  范围 0~2048    图像宽度（像素）
 *   height          integer  默认 1024  范围 0~2048    图像高度（像素）
 *   seed            integer  可选  最小值 0             随机种子
 *   negative_prompt string   可选  最少 1 字符           排除内容描述
 */
async function phoenix(
  env: Env, model: string, prompt: string,
  options?: { steps?: number; size?: string }
): Promise<ImageGenResult> {
  const body: Record<string, unknown> = {
    prompt,
    guidance: 2,
    num_steps: options?.steps ?? 25,
  };

  if (options?.size) {
    const dims = SIZE_MAP[options.size] || SIZE_MAP['1:1'];
    body.width = dims.width;
    body.height = dims.height;
  }

  return callJSON(env, model, body);
}

/**
 * Lucid Origin — Leonardo 艺术风格图像生成
 *
 * 输入参数（JSON）：
 *   prompt    string   必需  最少 1 字符           图像描述
 *   guidance  number   默认 4.5  范围 0~10         prompt 对齐强度
 *   num_steps integer  可选  范围 1~40           扩散步数（和 steps 同效）
 *   steps     integer  可选  范围 1~40           扩散步数
 *   width     integer  默认 1120  范围 0~2500     图像宽度（像素）
 *   height    integer  默认 1120  范围 0~2500     图像高度（像素）
 *   seed      integer  可选  最小值 0             随机种子，用于复现
 */
async function lucidOrigin(
  env: Env, model: string, prompt: string,
  options?: { steps?: number; size?: string }
): Promise<ImageGenResult> {
  const body: Record<string, unknown> = {
    prompt,
    guidance: 4.5,
    num_steps: options?.steps ?? 20,
  };

  // size 传了才自定义宽高，不传则用模型默认值 1120×1120
  if (options?.size) {
    const dims = SIZE_MAP[options.size] || SIZE_MAP['1:1'];
    body.width = dims.width;
    body.height = dims.height;
  }

  return callJSON(env, model, body);
}

// ============================================
// 处理器注册表
// ============================================
type ImageHandler = (
  env: Env,
  modelFullName: string,
  prompt: string,
  options?: { steps?: number; size?: string }
) => Promise<ImageGenResult>;

const HANDLERS: Record<string, ImageHandler> = {
  'flux1-schnell': flux1Schnell,
  'flux2-klein':   flux2Klein,
  'flux2-dev':     flux2Dev,
  'phoenix-1.0':   phoenix,
  'lucid-origin':  lucidOrigin,
};

// ============================================
// 对外接口
// ============================================

/**
 * 根据模型别名获取对应的 handler
 */
export function getImageHandler(alias: string): ImageHandler | undefined {
  return HANDLERS[alias];
}

/**
 * 生成图像 — 自动选择对应模型的 handler 并调用
 */
export async function generateImage(
  env: Env,
  alias: string,
  modelFullName: string,
  prompt: string,
  options?: { steps?: number; size?: string }
): Promise<ImageGenResult> {
  const handler = getImageHandler(alias);
  if (!handler) {
    throw new Error(`不支持的图像模型: ${alias}`);
  }
  return handler(env, modelFullName, prompt, options);
}
