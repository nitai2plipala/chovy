/**
 * 第三方 AI 供应商配置解析
 *
 * 从环境变量中读取 PROVIDER_* 配置，解析为结构化数据。
 *
 * 环境变量格式：
 *   PROVIDER_{ID}_API_KEY=sk-xxx
 *   PROVIDER_{ID}_BASE_URL=https://api.example.com/v1
 *   PROVIDER_{ID}_NAME=显示名称
 *   PROVIDER_{ID}_MODELS=["model1","model2"]
 */

export interface ProviderConfig {
  /** 供应商唯一标识（小写，如 deepseek / azure） */
  id: string;
  /** 显示名称 */
  name: string;
  /** API 密钥 */
  apiKey: string;
  /** API 基础地址 */
  baseUrl: string;
  /** 可用模型列表 */
  models: string[];
}

/**
 * 从环境变量中解析所有已配置的第三方 AI 供应商
 *
 * 自动扫描 `PROVIDER_{ID}_API_KEY` 格式的变量，
 * 并匹配对应的 `_NAME`、`_BASE_URL`、`_MODELS`。
 */
export function parseProviders(env: Record<string, unknown>): ProviderConfig[] {
  const providers: ProviderConfig[] = [];
  const seen = new Set<string>();

  for (const [key, value] of Object.entries(env)) {
    // 匹配 PROVIDER_{ID}_API_KEY
    const match = key.match(/^PROVIDER_(\w+)_API_KEY$/);
    if (!match || typeof value !== 'string' || !value) continue;

    const rawId = match[1];
    const id = rawId.toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);

    const prefix = `PROVIDER_${rawId}_`;
    const nameVal = env[`${prefix}NAME`];
    const baseUrlVal = env[`${prefix}BASE_URL`];
    const modelsRaw = env[`${prefix}MODELS`];

    // 解析 MODELS（JSON 字符串数组）
    let models: string[] = [];
    if (typeof modelsRaw === 'string') {
      try {
        const parsed = JSON.parse(modelsRaw);
        if (Array.isArray(parsed)) {
          models = parsed.filter((m): m is string => typeof m === 'string');
        }
      } catch {
        // JSON 解析失败，忽略
      }
    }

    providers.push({
      id,
      name: typeof nameVal === 'string' && nameVal ? nameVal : rawId,
      apiKey: value,
      baseUrl: typeof baseUrlVal === 'string' ? baseUrlVal : '',
      models,
    });
  }

  return providers;
}

/**
 * 通过 ID 获取指定供应商（已解析）
 * @returns 未找到时返回 undefined
 */
export function getProvider(
  env: Record<string, unknown>,
  id: string
): ProviderConfig | undefined {
  return parseProviders(env).find((p) => p.id === id.toLowerCase());
}

/**
 * 获取所有供应商的名称和模型列表（轻量，不含 API Key）
 * 用于前端展示
 */
export function getProviderModelInfo(
  env: Record<string, unknown>
): Array<{ id: string; name: string; models: string[] }> {
  return parseProviders(env).map(({ id, name, models }) => ({
    id,
    name,
    models,
  }));
}
