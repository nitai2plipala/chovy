/**
 * API 请求封装
 */
const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.baseUrl = API_BASE;
  }

  getToken() {
    return localStorage.getItem('chovy_token');
  }

  setToken(token) {
    localStorage.setItem('chovy_token', token);
  }

  clearToken() {
    localStorage.removeItem('chovy_token');
  }

  isLoggedIn() {
    return !!this.getToken();
  }

  async request(path, options = {}) {
    const url = `${this.baseUrl}${path}`;
    const headers = { 'Content-Type': 'application/json', ...options.headers };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, { ...options, headers });

    // 非 JSON 响应（如文件下载）
    const contentType = response.headers.get('content-type');
    if (contentType && !contentType.includes('application/json')) {
      if (!response.ok) throw new Error(`请求失败: ${response.status}`);
      return response;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `请求失败: ${response.status}`);
    }

    return data;
  }

  get(path) { return this.request(path); }

  post(path, body) {
    return this.request(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  delete(path) {
    return this.request(path, { method: 'DELETE' });
  }
}

const api = new ApiClient();
