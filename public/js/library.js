/**
 * 素材库页逻辑
 * 适配 macOS Inspired Soft UI 设计风格
 */

let currentFilter = 'all';

// 筛选按钮事件
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    // 更新按钮状态
    document.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.remove('active');
    });
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    loadAssets();
  });
});

// 加载素材
async function loadAssets() {
  if (!api.isLoggedIn()) {
    window.location.href = '/login.html';
    return;
  }

  const grid = document.getElementById('assets-grid');

  try {
    const res = await api.get('/user/assets');
    if (res.success && res.data) {
      let assets = res.data.assets || [];
      if (currentFilter !== 'all') {
        assets = assets.filter(a => a.type === currentFilter);
      }
      renderAssets(assets);
    }
  } catch (err) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-20">
        <div class="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" x2="12" y1="8" y2="12"/>
            <line x1="12" x2="12" y1="16" y2="16"/>
          </svg>
        </div>
        <p class="text-brand-600">加载失败，请稍后重试</p>
      </div>`;
  }
}

// 渲染素材列表
function renderAssets(assets) {
  const grid = document.getElementById('assets-grid');

  if (!assets || assets.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-20 animate-fade-up">
        <div class="w-24 h-24 rounded-3xl bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-brand-200/50">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#818CF8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="9" cy="9" r="2"/>
            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
          </svg>
        </div>
        <h3 class="font-display font-semibold text-brand-900 mb-2">还没有素材</h3>
        <p class="text-sm text-brand-600/70 mb-6">去创作吧，你的作品将出现在这里</p>
        <a href="/studio.html" class="btn-primary no-underline inline-flex items-center gap-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
          开始创作
        </a>
      </div>`;
    return;
  }

  function esc(s) { return s ? String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }

  grid.innerHTML = assets.map((asset, index) => {
    if (asset.type === 'image') {
      return `
        <div class="asset-card animate-fade-up" style="animation-delay: ${index * 0.05}s">
          <div class="relative group">
            <img src="${esc(asset.url)}" alt="${esc(asset.prompt || '图像')}" class="asset-image" loading="lazy">
            <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
              <div class="w-full">
                <p class="text-sm text-white/90 truncate mb-2">${esc(asset.prompt || '未命名')}</p>
                <div class="flex gap-2">
                  <a href="${esc(asset.url)}" download class="text-xs bg-white/20 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg hover:bg-white/30 transition-colors">下载</a>
                  <button onclick="deleteAsset('${esc(asset.id)}')" class="text-xs bg-red-500/80 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg hover:bg-red-600 transition-colors">删除</button>
                </div>
              </div>
            </div>
          </div>
          <div class="p-4">
            <p class="text-xs text-brand-400 truncate">${esc(asset.prompt || '未命名')}</p>
          </div>
        </div>`;
    } else {
      return `
        <div class="asset-card asset-audio animate-fade-up" style="animation-delay: ${index * 0.05}s">
          <div class="audio-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" x2="12" y1="19" y2="22"/>
            </svg>
          </div>
          <p class="text-sm text-brand-700 truncate mb-3">${esc(asset.text || '音频')}</p>
          <audio src="${esc(asset.url)}" controls class="w-full" style="height:36px;"></audio>
          <button onclick="deleteAsset('${esc(asset.id)}')" class="mt-3 text-xs text-red-400 hover:text-red-500 transition-colors">删除</button>
        </div>`;
    }
  }).join('');
}

// 删除素材
async function deleteAsset(id) {
  if (!confirm('确定删除此素材？')) return;

  try {
    await api.delete(`/user/assets/${id}`);
    loadAssets();
  } catch (err) {
    alert(err.message || '删除失败');
  }
}

// 退出登录
function logout() {
  localStorage.removeItem('chovy_token');
  localStorage.removeItem('chovy_user');
  window.location.href = '/login.html';
}

// 页面加载
document.addEventListener('DOMContentLoaded', () => {
  // 检查登录状态
  if (!api.isLoggedIn()) {
    window.location.href = '/login.html';
    return;
  }

  // 更新导航栏
  const navLogin = document.getElementById('nav-login');
  const navRegister = document.getElementById('nav-register');
  const navUser = document.getElementById('nav-user');
  const navUsername = document.getElementById('nav-username');

  if (api.isLoggedIn()) {
    const user = JSON.parse(localStorage.getItem('chovy_user') || '{}');
    if (navLogin) navLogin.classList.add('hidden');
    if (navRegister) navRegister.classList.add('hidden');
    if (navUser) {
      navUser.classList.remove('hidden');
      navUser.classList.add('flex');
    }
    if (navUsername && user.nickname) {
      navUsername.textContent = user.nickname;
    }
  }

  // 加载素材
  loadAssets();
});
