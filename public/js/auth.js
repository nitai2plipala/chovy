/**
 * 认证相关逻辑
 */

// 更新导航栏状态
function updateNav() {
  const token = localStorage.getItem('chovy_token');
  const authLink = document.getElementById('nav-auth');
  const userSpan = document.getElementById('nav-user');

  if (token && authLink) {
    authLink.textContent = '退出';
    authLink.href = '#';
    authLink.onclick = (e) => {
      e.preventDefault();
      localStorage.removeItem('chovy_token');
      localStorage.removeItem('chovy_user');
      window.location.href = '/';
    };
  }

  const user = JSON.parse(localStorage.getItem('chovy_user') || 'null');
  if (user && userSpan) {
    userSpan.textContent = user.nickname || user.email;
    userSpan.classList.remove('hidden');
  }
}

// 登录表单
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('error-msg');
    errorMsg.classList.add('hidden');

    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.success) {
        api.setToken(res.data.token);
        localStorage.setItem('chovy_user', JSON.stringify(res.data.user));
        window.location.href = '/';
      }
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.classList.remove('hidden');
    }
  });
}

// 注册表单
const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('error-msg');
    errorMsg.classList.add('hidden');

    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const nickname = document.getElementById('register-nickname').value;

    try {
      const res = await api.post('/auth/register', { email, password, nickname: nickname || undefined });
      if (res.success) {
        api.setToken(res.data.token);
        localStorage.setItem('chovy_user', JSON.stringify(res.data.user));
        window.location.href = '/';
      }
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.classList.remove('hidden');
    }
  });
}

// 页面加载时更新导航
updateNav();
