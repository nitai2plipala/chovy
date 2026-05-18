/**
 * 认证工具函数
 * - JWT 创建与验证（HMAC-SHA256）
 * - 密码哈希与验证（SHA-256 + salt）
 */

// ============================================
// Base64 URL 编码/解码
// ============================================
function base64url(data: string | Uint8Array): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  return btoa(String.fromCharCode(...bytes))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64urlDecode(str: string): string {
  // 还原 base64url → base64
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  return atob(base64);
}

// ============================================
// HMAC-SHA256 签名
// ============================================
async function hmacSHA256(secret: string, data: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', key, encoder.encode(data));
}

// ============================================
// JWT 创建
// ============================================
export async function createJWT(
  secret: string,
  payload: Record<string, unknown>,
  expiresInSec = 7 * 24 * 3600 // 默认 7 天
): Promise<string> {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);

  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSec,
  };

  const headerB64 = base64url(JSON.stringify(header));
  const payloadB64 = base64url(JSON.stringify(fullPayload));
  const signature = await hmacSHA256(secret, `${headerB64}.${payloadB64}`);
  const signatureB64 = base64url(new Uint8Array(signature));

  return `${headerB64}.${payloadB64}.${signatureB64}`;
}

// ============================================
// JWT 验证
// ============================================
export async function verifyJWT(
  secret: string,
  token: string
): Promise<Record<string, unknown> | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;

    // 验证签名
    const expectedSig = await hmacSHA256(secret, `${headerB64}.${payloadB64}`);
    const expectedB64 = base64url(new Uint8Array(expectedSig));
    if (signatureB64 !== expectedB64) return null;

    // 解码 payload
    const payload = JSON.parse(base64urlDecode(payloadB64));

    // 检查过期
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;

    return payload;
  } catch {
    return null;
  }
}

// ============================================
// 密码哈希（SHA-256 + salt）
// ============================================
export async function hashPassword(
  password: string,
  salt?: string
): Promise<{ hash: string; salt: string }> {
  const actualSalt = salt || crypto.randomUUID();
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(password + actualSalt)
  );
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { hash: hashHex, salt: actualSalt };
}

/**
 * 验证密码
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
  salt: string
): Promise<boolean> {
  const { hash } = await hashPassword(password, salt);
  return hash === storedHash;
}
