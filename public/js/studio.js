/**
 * studio.html 的 JavaScript 代码
 * 支持模型切换，基于 cloudflare-workers-ai-models.md
 */

// 模式切换
function switchMode(mode) {
  const panels = ['agent', 'image', 'tts', 'suite'];
  panels.forEach(p => {
    const panel = document.getElementById('panel-' + p);
    if (panel) panel.classList.toggle('hidden', p !== mode);
  });

  // 更新侧边栏高亮
  document.querySelectorAll('.sidebar-item').forEach((item, i) => {
    if (i < panels.length) {
      item.classList.toggle('active', panels[i] === mode);
    }
  });

  // 更新移动端 tab
  document.querySelectorAll('.lg\\:hidden .tab-btn').forEach((btn, i) => {
    if (i < panels.length) {
      btn.classList.toggle('active', panels[i] === mode);
    }
  });
}

// 音频工坊内部 TTS/STT 切换
function switchAudioTab(tab) {
  const ttsArea = document.getElementById('audio-tts-area');
  const sttArea = document.getElementById('audio-stt-area');
  const tabTts = document.getElementById('tab-audio-tts');
  const tabStt = document.getElementById('tab-audio-stt');
  if (tab === 'tts') {
    ttsArea.classList.remove('hidden');
    sttArea.classList.add('hidden');
    tabTts.classList.add('active');
    tabStt.classList.remove('active');
  } else {
    ttsArea.classList.add('hidden');
    sttArea.classList.remove('hidden');
    tabTts.classList.remove('active');
    tabStt.classList.add('active');
  }
}

// 风格选择
window.selectStyle = function(el) {
  el.parentElement.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
}

// 尺寸选择
window.selectSize = function(el) {
  el.parentElement.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
}

// 音色选择
window.selectVoice = function(el) {
  el.parentElement.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
}

// ============================================
// 创意体对话（支持模型切换）
// ============================================
window.sendAgentMessage = async function() {
  const input = document.getElementById('agent-input');
  const chat = document.getElementById('agent-chat');
  const text = input?.value?.trim();
  if (!text) return;

  const model = document.getElementById('agent-model')?.value || 'gemma4-26b';

  // 用户消息
      chat.innerHTML += `
    <div class="flex gap-3 justify-end">
      <div class="rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%]" style="background:linear-gradient(135deg,#6366F1,#818CF8);color:white;">
        <p class="text-sm leading-relaxed">${escapeHtml(text)}</p>
      </div>
      <div class="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
      </div>
    </div>`;

  input.value = '';

  // Agent 思考中
  chat.innerHTML += `
    <div class="flex gap-3" id="agent-thinking">
      <div class="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
      </div>
      <div class="glass rounded-2xl rounded-tl-md px-4 py-3">
        <div class="flex items-center gap-2">
          <div class="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse"></div>
          <p class="text-sm text-brand-500">正在思考...</p>
        </div>
      </div>
    </div>`;

  chat.scrollTop = chat.scrollHeight;

  try {
    const response = await authFetch('/api/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, model }),
    });

    const result = await response.json();

    const thinking = document.getElementById('agent-thinking');
    if (thinking) thinking.remove();

    const aiMsg = result.success ? result.data.message : '抱歉，出错了';
    chat.innerHTML += `
      <div class="flex gap-3">
        <div class="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center flex-shrink-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
        </div>
        <div class="glass rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
          <p class="text-sm text-brand-800 leading-relaxed">${escapeHtml(aiMsg)}</p>
        </div>
      </div>`;

    chat.scrollTop = chat.scrollHeight;
  } catch (error) {
    const thinking = document.getElementById('agent-thinking');
    if (thinking) thinking.remove();

    chat.innerHTML += `
      <div class="flex gap-3">
        <div class="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
        </div>
        <div class="glass rounded-2xl rounded-tl-md px-4 py-3">
          <p class="text-sm text-red-500">网络错误，请重试</p>
        </div>
      </div>`;

    chat.scrollTop = chat.scrollHeight;
  }
};

// ============================================
// 模型兼容性定义
// ============================================
const IMAGE_MODEL_CAPS = {
  'flux1-schnell': { sizes: ['1:1'],          hint: 'FLUX1 Schnell 仅支持 1:1 尺寸，已自动切换', custom: false },
  'flux2-klein':   { sizes: ['1:1','16:9','9:16','4:3','custom'], hint: '', custom: true },
  'flux2-dev':     { sizes: ['1:1','16:9','9:16','4:3','custom'], hint: '', custom: true },
  'phoenix-1.0':   { sizes: ['1:1','16:9','9:16','4:3','custom'], hint: '', custom: true },
  'lucid-origin':  { sizes: ['1:1','16:9','9:16','4:3','custom'], hint: '', custom: true },
  'sdxl-lightning': { sizes: ['1:1','16:9','9:16','4:3','custom'], hint: '', custom: true },
};

/** 根据当前选中的模型，更新尺寸按钮的可用状态 */
function syncSizeButtons() {
  const model = document.getElementById('image-model')?.value || 'flux1-schnell';
  const caps = IMAGE_MODEL_CAPS[model];
  const hint = document.getElementById('size-hint');
  if (!caps) return;

  const activeBtn = document.querySelector('#panel-image .grid-cols-5 .tab-btn.active');

  // 遍历所有尺寸按钮，检查兼容性
  document.querySelectorAll('#panel-image .grid-cols-5 .tab-btn').forEach(btn => {
    const size = btn.getAttribute('data-size');
    const supported = caps.sizes.includes(size);

    if (supported) {
      btn.disabled = false;
      btn.classList.remove('opacity-40', 'cursor-not-allowed', 'line-through');
    } else {
      btn.disabled = true;
      btn.classList.add('opacity-40', 'cursor-not-allowed', 'line-through');
    }
  });

  // 如果当前选中的尺寸不兼容，自动切回 1:1
  if (activeBtn && activeBtn.disabled) {
    toggleCustomSize(false);
    const defaultBtn = document.querySelector('#panel-image .grid-cols-5 .tab-btn[data-size="1:1"]');
    if (defaultBtn) {
      selectSize(defaultBtn);
      if (hint) {
        hint.textContent = caps.hint;
        hint.classList.remove('hidden');
        setTimeout(() => { hint.classList.add('hidden'); }, 3000);
      }
    }
  } else {
    if (hint) hint.classList.add('hidden');
    // 如果选中的是 custom，显示输入框
    if (activeBtn?.getAttribute('data-size') === 'custom') {
      toggleCustomSize(true);
    } else {
      toggleCustomSize(false);
    }
  }
}

/** 切换自定义尺寸输入框的显示/隐藏 */
function toggleCustomSize(show) {
  const container = document.getElementById('custom-size-inputs');
  if (!container) return;
  container.classList.toggle('hidden', !show);
}

/** 获取当前选中的尺寸（含自定义模式） */
function getCurrentSize() {
  const activeBtn = document.querySelector('#panel-image .grid-cols-5 .tab-btn.active');
  if (!activeBtn) return '1:1';

  const size = activeBtn.getAttribute('data-size');
  if (size === 'custom') {
    const w = parseInt(document.getElementById('custom-width')?.value) || 1024;
    const h = parseInt(document.getElementById('custom-height')?.value) || 1024;
    return { mode: 'custom', width: Math.max(256, Math.min(2048, w)), height: Math.max(256, Math.min(2048, h)) };
  }
  return { mode: 'preset', size };
}

// ============================================
// 当前生成的临时图像数据（用于保存到素材库）
// ============================================
let currentImageData = null;

// ============================================
// 图像生成（支持模型切换）
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  // 模型切换时同步尺寸
  const imageModel = document.getElementById('image-model');
  if (imageModel) {
    imageModel.addEventListener('change', syncSizeButtons);
    // 页面初始化时执行一次
    syncSizeButtons();
  }
  const btnGenImage = document.getElementById('btn-gen-image');
  if (btnGenImage) {
    btnGenImage.addEventListener('click', async () => {
      const prompt = document.getElementById('image-prompt')?.value?.trim();
      if (!prompt) {
        alert('请输入图像描述');
        return;
      }

      const model = document.getElementById('image-model')?.value || 'flux1-schnell';
      const style = document.querySelector('#panel-image .grid-cols-3 .tab-btn.active')?.textContent || '写实';
      const sizeInfo = getCurrentSize();
      const body = {
        prompt,
        model,
        style: mapStyleToEnglish(style),
      };
      if (sizeInfo.mode === 'custom') {
        body.width = sizeInfo.width;
        body.height = sizeInfo.height;
      } else {
        body.size = sizeInfo.size;
      }

      btnGenImage.disabled = true;
      btnGenImage.innerHTML = '<span class="animate-pulse">生成中...</span>';

      try {
        const response = await authFetch('/api/image/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        const result = await response.json();

        if (result.success) {
          const preview = document.getElementById('image-preview');
          const actions = document.getElementById('image-actions');
          const statusText = document.getElementById('image-status');

          // 用 data URL 直接显示图片（尚未保存到 R2）
          if (preview) {
            preview.innerHTML = `<img src="${result.data.imageData}" alt="${escapeHtml(prompt)}" class="max-w-full max-h-[500px] rounded-xl shadow-lg">`;
          }
          if (actions) actions.style.display = 'flex';
          if (statusText) statusText.textContent = '预览（未保存）';

          // 保存当前图像数据，供"保存到素材库"按钮使用
          currentImageData = {
            imageData: result.data.imageData,
            prompt,
            optimized: result.data.optimized,
            style: result.data.style,
            size: sizeInfo.mode === 'custom' ? `${sizeInfo.width}x${sizeInfo.height}` : (body.size || '1:1'),
          };
        } else {
          alert('生成失败：' + result.error);
        }
      } catch (error) {
        alert('生成失败：' + error.message);
      } finally {
        btnGenImage.disabled = false;
        btnGenImage.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
          生成图像`;
      }
    });
  }

  // ============================================
  // 保存图像到素材库
  // ============================================
  const btnSaveImage = document.getElementById('btn-save-image');
  if (btnSaveImage) {
    btnSaveImage.addEventListener('click', async () => {
      if (!currentImageData) {
        alert('请先生成图像');
        return;
      }

      btnSaveImage.disabled = true;
      btnSaveImage.textContent = '保存中...';

      try {
        const response = await authFetch('/api/image/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageData: currentImageData.imageData,
            prompt: currentImageData.prompt,
            optimized: currentImageData.optimized,
            style: currentImageData.style,
            size: currentImageData.size,
          }),
        });

        const result = await response.json();

        if (result.success) {
          const statusText = document.getElementById('image-status');
          const downloadLink = document.getElementById('btn-download-image');
          if (statusText) statusText.textContent = '已保存到素材库';
          if (downloadLink) {
            downloadLink.href = result.data.url;
            downloadLink.style.display = 'inline-flex';
          }
          alert('已保存到素材库');
          currentImageData = null; // 清空缓存，防止重复保存
        } else {
          alert('保存失败：' + result.error);
        }
      } catch (err) {
        alert('保存失败：' + err.message);
      } finally {
        btnSaveImage.disabled = false;
        btnSaveImage.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          保存到素材库`;
      }
    });
  }

  // ============================================
  // 语音合成 TTS（支持模型切换）
  // ============================================
  const btnGenTTS = document.getElementById('btn-gen-tts');
  if (btnGenTTS) {
    btnGenTTS.addEventListener('click', async () => {
      const text = document.getElementById('tts-text')?.value?.trim();
      if (!text) {
        alert('请输入文字内容');
        return;
      }

      const model = document.getElementById('tts-model')?.value || 'melotts';
      const voice = document.querySelector('#audio-tts-area .grid-cols-2 .tab-btn.active')?.textContent || '女声-温柔';
      const speed = document.querySelector('#audio-tts-area input[type="range"]')?.value || 1.0;

      btnGenTTS.disabled = true;
      btnGenTTS.innerHTML = '<span class="animate-pulse">合成中...</span>';

      try {
        const response = await authFetch('/api/audio/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            model,
            voice: mapVoiceToEnglish(voice),
            speed: parseFloat(speed),
          }),
        });

        const result = await response.json();

        if (result.success) {
          const preview = document.querySelector('#panel-tts .preview-area');
          if (preview) {
            preview.innerHTML = `
              <audio controls src="${result.data.url}" class="w-full max-w-sm"></audio>
            `;
          }
        } else {
          alert('合成失败：' + result.error);
        }
      } catch (error) {
        alert('合成失败：' + error.message);
      } finally {
        btnGenTTS.disabled = false;
        btnGenTTS.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          合成语音`;
      }
    });
  }

  // ============================================
  // 语音转写 STT（支持模型切换）
  // ============================================
  const btnSTT = document.querySelector('#audio-stt-area .btn-primary');
  if (btnSTT) {
    btnSTT.addEventListener('click', async () => {
      const fileInput = document.getElementById('audio-upload');
      if (!fileInput?.files?.length) {
        alert('请先上传音频文件');
        return;
      }

      const model = document.getElementById('stt-model')?.value || 'whisper-largev3';
      const formData = new FormData();
      formData.append('audio', fileInput.files[0]);

      btnSTT.disabled = true;
      btnSTT.innerHTML = '<span class="animate-pulse">转写中...</span>';

      try {
        const response = await authFetch(`/api/audio/stt?model=${model}`, {
          method: 'POST',
          body: formData,
        });

        const result = await response.json();

        if (result.success) {
          const preview = document.querySelector('#panel-tts .preview-area');
          if (preview) {
            preview.innerHTML = `
              <div class="w-full max-w-sm text-left">
                <p class="text-sm text-brand-800 leading-relaxed">${escapeHtml(result.data.text)}</p>
              </div>
            `;
          }
        } else {
          alert('转写失败：' + result.error);
        }
      } catch (error) {
        alert('转写失败：' + error.message);
      } finally {
        btnSTT.disabled = false;
        btnSTT.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          开始转写`;
      }
    });
  }

  // TTS 字数统计
  const ttsText = document.getElementById('tts-text');
  const ttsCount = document.getElementById('tts-char-count');
  if (ttsText && ttsCount) {
    ttsText.addEventListener('input', () => {
      ttsCount.textContent = ttsText.value.length + ' 字';
    });
  }

  // 从 URL 参数读取 mode 并切换面板
  const urlParams = new URLSearchParams(window.location.search);
  const mode = urlParams.get('mode');
  if (mode && ['agent', 'image', 'tts', 'stt', 'suite'].includes(mode)) {
    // stt 映射到 tts 面板并切换到 STT tab
    if (mode === 'stt') {
      switchMode('tts');
      switchAudioTab('stt');
    } else {
      switchMode(mode);
    }
  }
});

// HTML 转义，防止 XSS
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// 带认证头的 fetch 封装
async function authFetch(url, options = {}) {
  const headers = { ...options.headers };
  const token = localStorage.getItem('chovy_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(url, { ...options, headers });
}

// 风格映射
function mapStyleToEnglish(style) {
  const map = {
    '写实': 'realistic',
    '插画': 'anime',
    '水彩': 'oil-painting',
    '赛博朋克': 'cyberpunk',
    '极简': 'sketch',
    '国风': 'chinese'
  };
  return map[style] || 'realistic';
}

// 音色映射
function mapVoiceToEnglish(voice) {
  const map = {
    '女声-温柔': 'female-soft',
    '男声-沉稳': 'male-deep',
    '女声-活力': 'female-energetic',
    '男声-阳光': 'male-sunny',
  };
  return map[voice] || 'default';
}
