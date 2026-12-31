// ============================================================================
// RECRUITMPN — UNIVERSAL GOOGLE APPS SCRIPT RPC BRIDGE (FOR VERCEL / GITHUB PAGES)
// ============================================================================
// Menerjemahkan setiap panggilan google.script.run.namaFungsi(...args) secara
// otomatis ke fetch() POST text/plain agar terhindar dari CORS preflight GAS.

(function initRecruitMpnGasBridge() {
  // Jika sudah berjalan di dalam iframe Google Apps Script asli, jangan timpa
  if (typeof window.google !== 'undefined' && window.google.script && window.google.script.run) {
    return;
  }

  const OVERRIDE_KEY = 'recruitmpn_api_override_v1';

  function getActiveConfig() {
    const base = Object.assign(
      { GAS_API_URL: '', API_TOKEN: 'KSNI-MPN-2026', TIMEOUT_MS: 90000 },
      window.RECRUITMPN_CONFIG || {}
    );
    try {
      const raw = localStorage.getItem(OVERRIDE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && saved.GAS_API_URL) base.GAS_API_URL = String(saved.GAS_API_URL).trim();
        if (saved && typeof saved.API_TOKEN === 'string' && saved.API_TOKEN.trim()) {
          base.API_TOKEN = saved.API_TOKEN.trim();
        }
      }
    } catch (_) {}
    return base;
  }

  function isValidGasUrl(url) {
    return /^https?:\/\/.+/i.test(String(url || '').trim());
  }

  const initialCfg = getActiveConfig();
  if (!isValidGasUrl(initialCfg.GAS_API_URL)) {
    // Jika belum diisi URL, biarkan mode preview/demo lokal tetap bisa jalan
    console.warn('[RecruitMPN Bridge] GAS_API_URL belum diisi di config.js — berjalan dalam mode demo lokal.');
    return;
  }

  window.__RECRUITMPN_EXTERNAL_HOST__ = true;

  async function invokeGasRpc(rpcName, args, successCb, failureCb, userObj) {
    const cfg = getActiveConfig();
    const apiUrl = String(cfg.GAS_API_URL || '').trim();
    const apiToken = String(cfg.API_TOKEN || '').trim();
    const timeoutMs = Number(cfg.TIMEOUT_MS) || 90000;

    if (!isValidGasUrl(apiUrl)) {
      const err = new Error('URL Backend Apps Script belum diatur di config.js.');
      if (typeof failureCb === 'function') failureCb(err, userObj);
      return;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const resp = await fetch(apiUrl, {
        method: 'POST',
        redirect: 'follow',
        credentials: 'omit',
        headers: {
          // Wajib text/plain agar browser TIDAK mengirim preflight OPTIONS yang ditolak Apps Script
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          rpc: rpcName,
          args: Array.isArray(args) ? args : [],
          token: apiToken
        }),
        signal: controller ? controller.signal : undefined
      });

      if (timer) clearTimeout(timer);
      const text = await resp.text();

      // Deteksi jika Google mengembalikan halaman HTML (login / error deployment) alih-alih JSON
      const trimmed = (text || '').trim();
      if (!trimmed || trimmed.startsWith('<')) {
        throw new Error(
          'Backend Apps Script mengembalikan halaman HTML (bukan JSON). ' +
          'Pastikan di Apps Script Anda sudah Deploy ulang dengan pengaturan: ' +
          'Execute as = Me, Who has access = Anyone, dan URL di config.js berakhiran /exec.'
        );
      }

      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch (_) {
        throw new Error('Respons backend tidak valid (bukan JSON): ' + trimmed.slice(0, 140));
      }

      if (!parsed || parsed.ok !== true) {
        const msg = (parsed && (parsed.error || parsed.message)) || ('Gagal memanggil ' + rpcName);
        throw new Error(msg);
      }

      if (typeof successCb === 'function') {
        successCb(parsed.result, userObj);
      }
    } catch (err) {
      if (timer) clearTimeout(timer);
      let finalErr = err;
      if (err && err.name === 'AbortError') {
        finalErr = new Error('Koneksi ke Google Apps Script melebihi batas waktu (' + Math.round(timeoutMs / 1000) + ' detik). Silakan coba lagi.');
      } else if (err instanceof TypeError && /fetch|network|cors/i.test(String(err.message || ''))) {
        finalErr = new Error(
          'Gagal terhubung ke Backend Apps Script (CORS / Jaringan). ' +
          'Pastikan URL /exec di config.js sudah benar dan Deployment Apps Script diatur "Who has access: Anyone".'
        );
      }
      if (typeof failureCb === 'function') {
        failureCb(finalErr, userObj);
      } else {
        console.error('[RecruitMPN Bridge Error]', rpcName, finalErr);
      }
    }
  }

  function createRunner(successCb, failureCb, userObj) {
    return new Proxy({}, {
      get(_target, prop) {
        if (prop === 'withSuccessHandler') {
          return (fn) => createRunner(fn, failureCb, userObj);
        }
        if (prop === 'withFailureHandler') {
          return (fn) => createRunner(successCb, fn, userObj);
        }
        if (prop === 'withUserObject') {
          return (obj) => createRunner(successCb, failureCb, obj);
        }
        if (typeof prop !== 'string') return undefined;
        return (...args) => {
          invokeGasRpc(prop, args, successCb, failureCb, userObj);
        };
      }
    });
  }

  // Pasang adapter google.script.run agar Script.html otomatis memakai mode LIVE API!
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null, undefined);

  // Helper diagnostik koneksi 1-klik (bisa dipanggil dari layar Login atau Console)
  window.testRecruitMpnApiConnection = async function() {
    const cfg = getActiveConfig();
    const sep = cfg.GAS_API_URL.includes('?') ? '&' : '?';
    const healthUrl = cfg.GAS_API_URL + sep + 'api=health';
    const t0 = performance.now();
    const resp = await fetch(healthUrl, { method: 'GET', redirect: 'follow', credentials: 'omit' });
    const text = await resp.text();
    if ((text || '').trim().startsWith('<')) {
      throw new Error('Deployment belum publik (Who has access harus Anyone) atau URL bukan /exec.');
    }
    const json = JSON.parse(text);
    const ms = Math.round(performance.now() - t0);
    if (!json || !json.ok) {
      throw new Error((json && json.error) || 'Health check gagal.');
    }
    return Object.assign({ latencyMs: ms }, json);
  };

  window.getRecruitMpnApiConfig = getActiveConfig;
  window.setRecruitMpnApiOverride = function(url, token) {
    const cleanUrl = String(url || '').trim();
    const cleanToken = String(token || '').trim();
    if (!cleanUrl) {
      localStorage.removeItem(OVERRIDE_KEY);
    } else {
      localStorage.setItem(OVERRIDE_KEY, JSON.stringify({ GAS_API_URL: cleanUrl, API_TOKEN: cleanToken }));
    }
  };

  // Tambahkan tombol kecil "Tes Koneksi Backend" di bawah form Login saat berjalan di Vercel/GitHub
  function attachApiHealthFooter() {
    const pane = document.querySelector('#loginScreen .login-form-pane') || document.getElementById('loginForm');
    if (!pane || document.getElementById('extApiStatusBar')) return;
    const bar = document.createElement('div');
    bar.id = 'extApiStatusBar';
    bar.style.cssText = 'margin-top:16px;padding-top:12px;border-top:1px solid var(--border-light);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);';
    bar.innerHTML =
      '<span id="extApiStatusTxt">Mode Hosting Mandiri • Google Sheets API</span>' +
      '<button type="button" id="extApiTestBtn" class="btn btn-secondary btn-xs" style="min-height:26px;font-size:11px;">Tes Koneksi</button>';
    pane.appendChild(bar);

    const btn = document.getElementById('extApiTestBtn');
    const txt = document.getElementById('extApiStatusTxt');
    if (btn && txt) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        txt.style.color = 'var(--text-muted)';
        txt.textContent = 'Mengecek koneksi Apps Script...';
        try {
          const res = await window.testRecruitMpnApiConnection();
          txt.style.color = 'var(--emerald)';
          txt.textContent = 'Terhubung (' + res.latencyMs + ' ms • ' + (res.rpcCount || 34) + ' API siap)';
        } catch (err) {
          txt.style.color = 'var(--rose)';
          txt.textContent = 'Gagal: ' + (err.message || String(err));
        } finally {
          btn.disabled = false;
        }
      });
    }
  }

  // Pre-warm diam-diam saat halaman Login dibuka agar container Apps Script & CacheService
  // sudah "bangun" ketika user selesai mengetik username/password!
  function prewarmGasBackend() {
    try {
      const hasSession = Boolean(localStorage.getItem('recruitmpn_auth_v3'));
      if (hasSession) return; // Jika sudah login, loadInitialData() langsung memanggil API
      const cfg = getActiveConfig();
      if (!isValidGasUrl(cfg.GAS_API_URL)) return;
      const sep = cfg.GAS_API_URL.includes('?') ? '&' : '?';
      fetch(cfg.GAS_API_URL + sep + 'api=warmup', {
        method: 'GET',
        redirect: 'follow',
        credentials: 'omit',
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  }

  function onBridgeReady() {
    attachApiHealthFooter();
    setTimeout(prewarmGasBackend, 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onBridgeReady);
  } else {
    onBridgeReady();
  }
})();
