/**
 * 食光手札 · 线上版 AES-256-GCM 安全码门禁与解密模块
 *
 * - 线上网页版：使用 Web Crypto API (PBKDF2-SHA256 + AES-256-GCM) 解密 data/recipes.enc.js；
 *   未输入正确安全码前不解密、不渲染任何配方数据。
 * - 支持「记住本机」：仅缓存派生后的原始会话密钥与盐值指纹，下次打开本机秒解直入，
 *   点击顶部「🔒 锁定」按钮即可随时清除缓存并重新上锁。
 * - 手机单文件直开版：注入 window.__SHIGUANG_OFFLINE_DIRECT__ = true，直接免密进入。
 */
(() => {
  const VAULT_STORAGE_KEY = 'shiguang_vault_key_v1';

  const overlay = document.getElementById('authGateOverlay');
  const form = document.getElementById('authGateForm');
  const input = document.getElementById('authPasscodeInput');
  const toggleBtn = document.getElementById('authToggleVisibility');
  const rememberCheckbox = document.getElementById('authRememberCheckbox');
  const submitBtn = document.getElementById('authSubmitBtn');
  const errorEl = document.getElementById('authErrorMsg');
  const cardEl = document.getElementById('authGateCard');
  const lockBtn = document.getElementById('lockSiteBtn');

  function startApp() {
    document.body.classList.remove('auth-locked');
    if (overlay) overlay.hidden = true;
    if (typeof window.__SHIGUANG_START_APP__ === 'function') {
      window.__SHIGUANG_START_APP__();
    }
  }

  // 手机单文件直开版（明文内置本地使用）：免安全码直接进入，隐藏锁定按钮
  if (window.__SHIGUANG_OFFLINE_DIRECT__ === true || (!window.ENCRYPTED_RECIPES_PAYLOAD && window.INITIAL_RECIPES)) {
    if (lockBtn) lockBtn.hidden = true;
    startApp();
    return;
  }

  const payload = window.ENCRYPTED_RECIPES_PAYLOAD;

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      arr[i] = bin.charCodeAt(i);
    }
    return arr;
  }

  function bytesToB64(bytes) {
    let bin = '';
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i += 1) {
      bin += String.fromCharCode(arr[i]);
    }
    return btoa(bin);
  }

  function showError(msg) {
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
    }
    if (cardEl) {
      cardEl.classList.remove('auth-shake');
      void cardEl.offsetWidth;
      cardEl.classList.add('auth-shake');
    }
  }

  function clearError() {
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function setBusy(busy, label) {
    if (submitBtn) {
      submitBtn.disabled = busy;
      submitBtn.textContent = label || (busy ? '正在解密配方库...' : '解锁进入配方库');
    }
    if (input) input.disabled = busy;
  }

  function applyDecryptedData(data) {
    if (!data || !Array.isArray(data.INITIAL_RECIPES)) {
      throw new Error('Invalid decrypted payload');
    }
    window.RECIPE_CATEGORIES = data.RECIPE_CATEGORIES || [];
    window.DIFFICULTY_LEVELS = data.DIFFICULTY_LEVELS || {};
    window.INITIAL_RECIPES = data.INITIAL_RECIPES;
  }

  async function decryptWithAesKey(aesKey) {
    const iv = b64ToBytes(payload.iv);
    const ct = b64ToBytes(payload.ct);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      ct
    );
    const text = new TextDecoder('utf-8').decode(plainBuf);
    return JSON.parse(text);
  }

  async function deriveAesKeyFromPasscode(passcode, extractable) {
    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(passcode),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: b64ToBytes(payload.salt),
        iterations: payload.iter || 120000,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      extractable,
      ['decrypt']
    );
  }

  function bindLockButton() {
    if (!lockBtn) return;
    lockBtn.hidden = false;
    lockBtn.addEventListener('click', () => {
      if (!window.confirm('确定锁定网站吗？锁定后需要重新输入安全码才能进入。')) {
        return;
      }
      try {
        localStorage.removeItem(VAULT_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      window.location.reload();
    });
  }

  async function tryAutoUnlock() {
    if (!payload) {
      showError('未找到加密数据包，请刷新页面重试。');
      return false;
    }
    if (!window.crypto || !window.crypto.subtle) {
      showError('当前为非加密 HTTP 连接，浏览器限制无法解密。请使用 HTTPS 线上地址或本地手机单文件直开版。');
      if (submitBtn) submitBtn.disabled = true;
      return false;
    }

    let saved = null;
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }

    if (!saved || saved.salt !== payload.salt || !saved.key) {
      return false;
    }

    try {
      setBusy(true, '正在验证本机授权...');
      const rawKeyBytes = b64ToBytes(saved.key);
      const aesKey = await window.crypto.subtle.importKey(
        'raw',
        rawKeyBytes,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );
      const data = await decryptWithAesKey(aesKey);
      applyDecryptedData(data);
      bindLockButton();
      startApp();
      return true;
    } catch {
      try {
        localStorage.removeItem(VAULT_STORAGE_KEY);
      } catch {
        // ignore
      }
      setBusy(false);
      return false;
    }
  }

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    clearError();

    if (!window.crypto || !window.crypto.subtle) {
      showError('当前浏览器环境不支持 Web Crypto 解密，请通过 HTTPS 地址访问。');
      return;
    }

    const rawCode = input ? input.value : '';
    if (!rawCode.trim()) {
      showError('请输入安全码');
      if (input) input.focus();
      return;
    }

    const remember = rememberCheckbox ? rememberCheckbox.checked : true;
    setBusy(true, '正在验证并解密配方...');

    const candidates = [rawCode];
    if (rawCode.trim() !== rawCode) candidates.push(rawCode.trim());

    let unlockedData = null;
    let validKey = null;

    for (const candidate of candidates) {
      try {
        const key = await deriveAesKeyFromPasscode(candidate, remember);
        const data = await decryptWithAesKey(key);
        unlockedData = data;
        validKey = key;
        break;
      } catch {
        // try next candidate
      }
    }

    if (!unlockedData || !validKey) {
      setBusy(false);
      showError('安全码不正确，请检查大小写后重试');
      if (input) {
        input.focus();
        input.select();
      }
      return;
    }

    try {
      if (remember) {
        const rawExported = await window.crypto.subtle.exportKey('raw', validKey);
        localStorage.setItem(
          VAULT_STORAGE_KEY,
          JSON.stringify({ salt: payload.salt, key: bytesToB64(rawExported) })
        );
      } else {
        localStorage.removeItem(VAULT_STORAGE_KEY);
      }
    } catch {
      // ignore localStorage quota/privacy mode errors
    }

    applyDecryptedData(unlockedData);
    bindLockButton();
    startApp();
  }

  if (toggleBtn && input) {
    toggleBtn.addEventListener('click', () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      toggleBtn.textContent = showing ? '显示' : '隐藏';
      toggleBtn.setAttribute('aria-label', showing ? '显示安全码' : '隐藏安全码');
      input.focus();
    });
  }

  if (input) {
    input.addEventListener('input', clearError);
  }

  if (form) {
    form.addEventListener('submit', handleUnlockSubmit);
  }

  // 启动时优先尝试本机已记住的授权，否则显示安全码输入页
  tryAutoUnlock().then((unlocked) => {
    if (!unlocked && overlay) {
      overlay.hidden = false;
      if (input) {
        setTimeout(() => input.focus(), 50);
      }
    }
  });
})();
