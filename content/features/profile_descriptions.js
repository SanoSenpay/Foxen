(function () {
  'use strict';

  const SERVER = 'https://api.foxen.cc';
  const SHARED_KEY = 'foxen_edge_client_v4_9k2m7p';
  const VERIFY_NODE_ID = '2046';
  const VERIFY_TITLE = 'FPT Verify';
  const VERIFY_PRICE = '1000';
  const DESCRIPTION_MAX = 150;
  const MAX_LINES = 4;
  const ROOT = 'fxn-pd';
  const ROW = 'fxn-pd-row';
  const CARD = 'fxn-profile-card';
  const META = 'fxn-profile-meta';
  const IDENTITY = 'fxn-profile-identity';
  const TEXT = 'fxn-pd-text';
  const EDIT = 'fxn-pd-edit';
  const SESSION_KEY = 'fxnProfileSession';
  const CACHE_KEY = 'fxnProfileDescrCache';
  const CLIENT_CACHE_TTL = 60 * 60 * 1000;
  const PROFILE_RE = /^\/users\/(\d+)\/?$/;

  function getAppData() {
    try {
      const raw = document.body?.dataset?.appData || document.body?.getAttribute('data-app-data');
      if (!raw) return null;
      const d = JSON.parse(raw);
      return Array.isArray(d) ? d[0] : d;
    } catch { return null; }
  }
  function getCsrf() { return getAppData()?.['csrf-token'] || ''; }
  function getMyUserId() {
    const v = Number(getAppData()?.userId);
    return Number.isFinite(v) && v > 0 ? v : null;
  }
  function profileIdFromUrl() {
    const m = location.pathname.match(PROFILE_RE);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function toast(msg, isError) {
    if (typeof showNotification === 'function') showNotification(msg, !!isError);
  }
  function hasProhibitedContacts(text) {
    if (!text || typeof text !== 'string') return false;
    const re = /@([a-zA-Z0-9_]{3,32})|(?:t\.me|telegram\.me|tg:\/\/|discord\.(?:gg|com\/invite)|vk\.com|wa\.me|viber\:\/\/)\/[^\s\n]+|\b(?:тг|tg|telegram|дискорд|discord|вк|vk|вайбер|viber|ватсап|whatsapp)\b|(?:\+?7|8)[\s\-\(]*\d{3}[\s\-\)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/i;
    return re.test(text);
  }

  function waitFor(selector, timeout) {
    return new Promise((resolve) => {
      const found = document.querySelector(selector);
      if (found) return resolve(found);
      let done = false;
      const obs = new MutationObserver(() => {
        const el = document.querySelector(selector);
        if (el && !done) { done = true; obs.disconnect(); resolve(el); }
      });
      obs.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(() => { if (!done) { done = true; obs.disconnect(); resolve(document.querySelector(selector)); } }, timeout || 10000);
    });
  }

  function withTimeout(promise, ms, fallback) {
    return Promise.race([
      Promise.resolve(promise).catch(() => fallback),
      new Promise((res) => setTimeout(() => res(fallback), ms)),
    ]);
  }
  function getStorageLocal() {
    try {
      if (typeof browser !== 'undefined' && browser.storage?.local) return { api: browser.storage.local, isBrowser: true };
      if (typeof chrome !== 'undefined' && chrome.storage?.local) return { api: chrome.storage.local, isBrowser: false };
    } catch {}
    return null;
  }
  async function storageGet(keys) {
    try {
      const s = getStorageLocal();
      if (!s) return {};
      if (s.isBrowser) return (await withTimeout(s.api.get(keys), 2000, {})) || {};
      const p = s.api.get(keys);
      if (p && typeof p.then === 'function') return (await withTimeout(p, 2000, {})) || {};
      return await new Promise((res) => s.api.get(keys, (r) => res(r || {})));
    } catch { return {}; }
  }
  async function storageSet(obj) {
    try {
      const s = getStorageLocal();
      if (!s) return;
      if (s.isBrowser) { await withTimeout(s.api.set(obj), 2000, null); return; }
      const p = s.api.set(obj);
      if (p && typeof p.then === 'function') { await withTimeout(p, 2000, null); return; }
      await new Promise((res) => s.api.set(obj, () => res()));
    } catch {}
  }
  async function storageRemove(keys) {
    try {
      const s = getStorageLocal();
      if (!s) return;
      if (s.isBrowser) { await withTimeout(s.api.remove(keys), 2000, null); return; }
      const p = s.api.remove(keys);
      if (p && typeof p.then === 'function') { await withTimeout(p, 2000, null); return; }
      await new Promise((res) => s.api.remove(keys, () => res()));
    } catch {}
  }
  function sessionKeyFor(id) { return SESSION_KEY + '_' + id; }
  async function loadSession(id) {
    const k = sessionKeyFor(id);
    const s = (await storageGet([k]))[k];
    if (s) return s;
    const legacy = (await storageGet([SESSION_KEY]))[SESSION_KEY];
    if (legacy && legacy.funpayUserId === id) return legacy;
    return null;
  }
  async function saveSession(s) { await storageSet({ [sessionKeyFor(s.funpayUserId)]: s }); }
  async function cacheRead(id) {
    const all = (await storageGet([CACHE_KEY]))[CACHE_KEY] || {};
    const e = all[id] || all[String(id)];
    if (e && (e.description || e.bannerId || e.bannerUrl)) {
      return {
        description: e.description || null,
        bannerId: e.bannerId || null,
        bannerUrl: e.bannerUrl || null,
        lastDescUpdate: e.lastDescUpdate || 0,
        lastBannerUpdate: e.lastBannerUpdate || 0,
        t: e.t || 0,
      };
    }
    const backupKey = 'fxn_saved_desc_' + id;
    const bkp = (await storageGet([backupKey]))[backupKey];
    if (bkp) return { description: bkp, bannerId: null, bannerUrl: null, lastDescUpdate: 0, lastBannerUpdate: 0, t: 0 };
    return null;
  }
  async function cacheWrite(id, profile) {
    const all = (await storageGet([CACHE_KEY]))[CACHE_KEY] || {};
    const prev = all[id] || all[String(id)] || {};
    const has = (k) => Boolean(profile && Object.prototype.hasOwnProperty.call(profile, k));
    const descToSave = has('description') ? (profile.description || null) : (prev.description || null);
    const bannerToSave = has('bannerId') ? (profile.bannerId || null) : (prev.bannerId || null);
    const bannerUrlToSave = has('bannerUrl')
      ? (profile.bannerUrl || null)
      : (has('bannerId') && !profile.bannerId ? null : (prev.bannerUrl || null));

    all[String(id)] = {
      description: descToSave,
      bannerId: bannerToSave,
      bannerUrl: bannerUrlToSave,
      lastDescUpdate: has('lastDescUpdate') ? (profile.lastDescUpdate || 0) : (prev.lastDescUpdate || 0),
      lastBannerUpdate: has('lastBannerUpdate') ? (profile.lastBannerUpdate || 0) : (prev.lastBannerUpdate || 0),
      t: Date.now(),
    };
    if (descToSave) {
      await storageSet({ ['fxn_saved_desc_' + id]: descToSave });
    }
    const keys = Object.keys(all);
    if (keys.length > 300) {
      keys.sort((a, b) => all[a].t - all[b].t).slice(0, keys.length - 300).forEach((k) => delete all[k]);
    }
    await storageSet({ [CACHE_KEY]: all });
  }

  async function proxiedFetch(url, options = {}) {
    const toResponse = (res) => {
      if (!res || res.error) {
        return {
          ok: false,
          status: res?.status || 0,
          statusText: res?.error || 'Network error',
          headers: new Headers(res?.headers || {}),
          text: async () => '',
          json: async () => null
        };
      }
      return {
        ok: Boolean(res.ok),
        status: res.status || (res.ok ? 200 : 500),
        statusText: res.statusText || '',
        headers: new Headers(res.headers || {}),
        text: async () => res.text || '',
        json: async () => {
          try { return JSON.parse(res.text); } catch { return null; }
        }
      };
    };
    const fallbackFetch = (err) => fetch(url, options).catch((e) => toResponse({ status: 0, error: e?.message || err?.message || 'Network error' }));

    if (typeof browser !== 'undefined' && browser.runtime?.sendMessage) {
      try {
        const res = await browser.runtime.sendMessage({ action: 'fxnFetchProxy', url, options });
        if (res) return toResponse(res);
      } catch (err) {
        return fallbackFetch(err);
      }
    }
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      return new Promise((resolve) => {
        try {
          chrome.runtime.sendMessage({ action: 'fxnFetchProxy', url, options }, (res) => {
            if (chrome.runtime.lastError || !res) {
              fallbackFetch(chrome.runtime.lastError).then(resolve);
              return;
            }
            resolve(toResponse(res));
          });
        } catch (err) {
          fallbackFetch(err).then(resolve);
        }
      });
    }
    return fallbackFetch();
  }

  const GITHUB_PUBLIC_REGISTRY_URLS = [
    'https://raw.githubusercontent.com/SanoSenpay/Foxen/data/public_profiles.json',
    'https://cdn.jsdelivr.net/gh/SanoSenpay/Foxen@data/public_profiles.json',
    'https://raw.githubusercontent.com/SanoSenpay/Foxen/main/public_profiles.json'
  ];

  let _publicProfilesRegistry = null;
  let _lastRegistryFetchTime = 0;
  const REGISTRY_TTL_MS = 15 * 60 * 1000; // 15 минут кэш

  async function loadPublicProfilesRegistry(force = false) {
    const now = Date.now();
    if (!force && _publicProfilesRegistry && (now - _lastRegistryFetchTime < REGISTRY_TTL_MS)) {
      return _publicProfilesRegistry;
    }

    if (!_publicProfilesRegistry) {
      try {
        const stored = (await storageGet(['fxnPublicProfilesRegistry']))['fxnPublicProfilesRegistry'];
        if (stored && stored.data && (!stored.ts || (now - stored.ts < REGISTRY_TTL_MS))) {
          _publicProfilesRegistry = stored.data;
          _lastRegistryFetchTime = stored.ts || now;
          if (!force) return _publicProfilesRegistry;
        }
      } catch (_) {}
    }

    _lastRegistryFetchTime = now;

    for (const baseUrl of GITHUB_PUBLIC_REGISTRY_URLS) {
      try {
        const url = baseUrl.includes('raw.githubusercontent.com') ? `${baseUrl}?_t=${now}` : baseUrl;
        const res = await proxiedFetch(url, { cache: 'no-store' });
        if (res && res.ok) {
          const json = await res.json();
          if (json && (json.by_fp_id || json.profiles)) {
            _publicProfilesRegistry = json;
            storageSet({ fxnPublicProfilesRegistry: { ts: now, data: json } }).catch(() => {});
            return _publicProfilesRegistry;
          }
        }
      } catch (err) {
        console.warn('[Foxen PD] Failed to load public profiles registry from', baseUrl, err);
      }
    }

    return _publicProfilesRegistry;
  }

  async function serverGetProfile(id) {
    const cleanId = String(id).trim();
    // 1. Основной источник: FoxenWorkers API (/funpay/users/:id/profile)
    try {
      const r = await proxiedFetch(SERVER + '/funpay/users/' + encodeURIComponent(cleanId) + '/profile', {
        method: 'GET',
        cache: 'no-store',
      });
      if (r && r.ok) {
        const j = await r.json();
        if (j && typeof j === 'object') {
          const bannerId = j.bannerId != null ? j.bannerId : (j.banner_id != null ? j.banner_id : null);
          const bannerUrl = j.bannerUrl != null ? j.bannerUrl : (j.banner_url != null ? j.banner_url : null);
          return {
            description: j.description != null ? j.description : null,
            bannerId,
            bannerUrl,
            lastDescUpdate: Number(j.lastDescUpdate || 0),
            lastBannerUpdate: Number(j.lastBannerUpdate || 0),
          };
        }
      }
    } catch (err) {
      console.warn('[Foxen PD] Failed to fetch profile from /funpay/users:', err);
    }

    // 2. Резервный endpoint FoxenWorkers (/api/users/:id)
    try {
      const r = await proxiedFetch(SERVER + '/api/users/' + encodeURIComponent(cleanId), {
        method: 'GET',
        cache: 'no-store',
      });
      if (r && r.ok) {
        const j = await r.json();
        const p = j && j.profile;
        if (p && typeof p === 'object') {
          return {
            description: p.description != null ? p.description : null,
            bannerId: p.banner_id != null ? p.banner_id : (p.bannerId != null ? p.bannerId : null),
            bannerUrl: p.banner_url != null ? p.banner_url : (p.bannerUrl != null ? p.bannerUrl : null),
            lastDescUpdate: Number(p.lastDescUpdate || p.last_desc_update || 0),
            lastBannerUpdate: Number(p.lastBannerUpdate || p.last_banner_update || 0),
          };
        }
      }
    } catch (err) {
      console.warn('[Foxen PD] Failed to fetch profile from /api/users:', err);
    }

    // 3. Оффлайн-резерв: локальный кэш
    const cached = await cacheRead(id);
    if (cached) return cached;

    // 4. Последний резерв: GitHub-реестр
    try {
      const reg = await loadPublicProfilesRegistry();
      if (reg) {
        const item = (reg.by_fp_id && reg.by_fp_id[cleanId]) ||
                     (reg.by_username && reg.by_username[cleanId.toLowerCase()]) ||
                     (reg.by_foxen_id && reg.by_foxen_id[cleanId.toUpperCase()]);
        if (item && (item.description || item.banner_id || item.banner_url)) {
          return {
            description: item.description || null,
            bannerId: item.banner_id || null,
            bannerUrl: item.banner_url || null,
            lastDescUpdate: item.updated_at ? new Date(item.updated_at).getTime() : 0,
            lastBannerUpdate: item.updated_at ? new Date(item.updated_at).getTime() : 0,
          };
        }
      }
    } catch (_) {}

    return null;
  }
  async function serverLinkStart(id) {
    const r = await proxiedFetch(SERVER + '/me/funpay/link/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-FPT-Key': SHARED_KEY },
      body: JSON.stringify({ funpayUserId: id }),
    });
    if (!r.ok) throw new Error(await safeErr(r));
    return r.json();
  }
  async function serverSaveDescription(session, description) {
    const r = await proxiedFetch(SERVER + '/me/funpay/description', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-FPT-Key': SHARED_KEY, Authorization: 'Bearer ' + session },
      body: JSON.stringify({ description }),
    });
    if (!r.ok) { const c = await safeErr(r); const e = new Error(c); e.httpStatus = r.status; throw e; }
    const j = await r.json();
    return {
      description: j && j.description != null ? j.description : null,
      lastDescUpdate: j && j.lastDescUpdate || 0,
    };
  }
  
  const GH_SYNC_COOLDOWN_MS = 25 * 60 * 1000; // 25 минут кд
  async function triggerGitHubBannerSync() {
    try {
      const data = await storageGet(['fxn_last_gh_sync_dispatch_ts']);
      const lastTs = data?.fxn_last_gh_sync_dispatch_ts || 0;
      const now = Date.now();
      if (now - lastTs < GH_SYNC_COOLDOWN_MS) {
        const minsLeft = Math.ceil((GH_SYNC_COOLDOWN_MS - (now - lastTs)) / 60000);
        console.log(`[Foxen PD] GitHub sync on cooldown (${minsLeft} min remaining), scheduled cron will sync automatically.`);
        return;
      }
      await storageSet({ fxn_last_gh_sync_dispatch_ts: now });
      console.log('[Foxen PD] Triggering GitHub sync for updated banner...');
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ action: 'fxnTriggerGithubSync', reason: 'banner_update' }, () => {});
      }
    } catch (e) {
      console.warn('[Foxen PD] Could not dispatch GitHub sync:', e);
    }
  }

  async function serverSaveBanner(session, bannerId, bannerUrl) {
    const r = await proxiedFetch(SERVER + '/me/funpay/banner', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-FPT-Key': SHARED_KEY, Authorization: 'Bearer ' + session },
      body: JSON.stringify({ bannerId, bannerUrl: bannerUrl || undefined }),
    });
    if (!r.ok) { const c = await safeErr(r); const e = new Error(c); e.httpStatus = r.status; throw e; }
    const j = await r.json();
    return {
      bannerId: j && j.bannerId != null ? j.bannerId : bannerId,
      bannerUrl: (j && (j.bannerUrl || j.banner_url)) || bannerUrl || null,
      lastBannerUpdate: j && j.lastBannerUpdate || 0
    };
  }

  let _catalog = null;
  const CATALOG_CACHE_KEY = 'fxnBannersCatalogCache';
  const CATALOG_CACHE_TTL = 30 * 60 * 1000; // 30 минут

  /**
   * Загрузка свежего каталога баннеров с удаленного сервера
   */
  const BANNER_CATALOG_SOURCES = [
    'https://cdn.foxen.cc/download/Catalog/Banners/banners-catalog.json',
    'https://api.foxen.cc/banners/catalog',
    'https://raw.githubusercontent.com/SanoSenpay/Foxen/main/content/banners-catalog.json',
    'https://cdn.jsdelivr.net/gh/SanoSenpay/Foxen@main/content/banners-catalog.json'
  ];

  async function fetchServerCatalog() {
    const t = Date.now();
    // 1. Попытка загрузки каталога с GitHub Raw / jsDelivr / R2 через proxiedFetch
    for (const baseUrl of BANNER_CATALOG_SOURCES) {
      try {
        const url = `${baseUrl}?_t=${t}`;
        const r = await proxiedFetch(url, { cache: 'no-store' });
        if (r && r.ok) {
          const data = await r.json();
          if (data && Array.isArray(data.banners) && data.banners.length > 0) {
            _catalog = data;
            await storageSet({ [CATALOG_CACHE_KEY]: { catalog: data, t: Date.now() } });
            return _catalog;
          }
        }
      } catch (_) {}
    }

    // 2. Воркер в качестве резерва
    try {
      const r = await proxiedFetch(SERVER + '/banners/catalog', {
        method: 'GET',
        cache: 'no-store',
        headers: { 'X-FPT-Key': SHARED_KEY }
      });
      if (r && r.ok) {
        const data = await r.json();
        if (data && Array.isArray(data.banners) && data.banners.length > 0) {
          _catalog = data;
          await storageSet({ [CATALOG_CACHE_KEY]: { catalog: data, t: Date.now() } });
          return _catalog;
        }
      }
    } catch (_) {}

    // 3. Локальный встроенный файл
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
        const u = chrome.runtime.getURL('content/banners-catalog.json');
        const r = await fetch(u);
        if (r.ok) {
          const data = await r.json();
          if (data && Array.isArray(data.banners)) {
            _catalog = data;
            return _catalog;
          }
        }
      }
    } catch (_) {}

    return null;
  }

  /**
   * Фоновое обновление каталога баннеров
   */
  function refreshCatalogBackground() {
    fetchServerCatalog().catch(() => {});
  }

  /**
   * Полный цикл получения каталога (Локальный кэш -> Сервер -> Резервный файл расширения)
   */
  async function loadCatalog(forceRefresh = false) {
    if (!forceRefresh && _catalog && Array.isArray(_catalog.banners) && _catalog.banners.length >= 20) return _catalog;

    // 1. Быстрое чтение из локального кэша
    if (!forceRefresh) {
      try {
        const cached = (await storageGet([CATALOG_CACHE_KEY]))[CATALOG_CACHE_KEY];
        if (cached && cached.catalog && Array.isArray(cached.catalog.banners) && cached.catalog.banners.length >= 20) {
          _catalog = cached.catalog;
          if (Date.now() - (cached.t || 0) > CATALOG_CACHE_TTL) {
            refreshCatalogBackground();
          }
          return _catalog;
        }
      } catch (e) {}
    }

    // 2. Запрос актуального каталога с бэкенда
    const fetched = await fetchServerCatalog();
    if (fetched) return fetched;

    if (_catalog && Array.isArray(_catalog.banners) && _catalog.banners.length > 0) return _catalog;

    // 3. Запасной вариант: локальный встроенный файл
    try {
      const u = chrome.runtime.getURL('content/banners-catalog.json');
      const r = await fetch(u);
      _catalog = await r.json();
      return _catalog;
    } catch (e) {
      console.error('[Foxen PD] Ошибка загрузки резервного каталога:', e);
      return { version: 1, categories: [], banners: [] };
    }
  }

  function getBannerUrl(bannerId, explicitUrl) {
    if (typeof bannerId === 'string' && (bannerId.startsWith('http://') || bannerId.startsWith('https://') || bannerId.startsWith('data:'))) {
      return bannerId;
    }
    if (bannerId && _catalog && Array.isArray(_catalog.banners)) {
      const b = _catalog.banners.find(x => x.id === bannerId || x.canonicalId === bannerId);
      if (b && b.url) return b.url;
    }
    if (typeof explicitUrl === 'string' && (explicitUrl.startsWith('https://') || explicitUrl.startsWith('http://') || explicitUrl.startsWith('data:'))) {
      return explicitUrl;
    }
    if (!bannerId) return null;
    if (typeof bannerId === 'string' && /^FXNB-\d+$/i.test(bannerId.trim())) {
      return `https://cdn.foxen.cc/download/Catalog/Banners/${bannerId.trim().toUpperCase()}.png`;
    }
    if (typeof bannerId === 'string' && /\.(gif|png|jpg|jpeg|webp)$/i.test(bannerId)) {
      return `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${bannerId}`;
    }
    if (typeof bannerId === 'string' && (["banner1", "banner2", "banner3", "foxen_blackhole", "foxen_blackhole2"].includes(bannerId) || bannerId.includes("anim") || bannerId.includes("gif"))) {
      return `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${bannerId}.gif`;
    }
    return null;
  }

  async function safeErr(res) {
    try {
      const j = await res.json();
      if (j && j.error) {
        if (j.error.code === 'DESCRIPTION_SPAM' && j.error.message) {
          return 'DESCRIPTION_SPAM:' + j.error.message;
        }
        return j.error.code;
      }
      return 'HTTP_' + res.status;
    } catch { return 'HTTP_' + res.status; }
  }

  function collectForm(doc) {
    const out = {};
    doc.querySelectorAll('form input[name]').forEach((n) => {
      const t = (n.type || '').toLowerCase();
      if (t === 'checkbox' || t === 'radio') { if (n.checked) out[n.name] = n.value || 'on'; }
      else out[n.name] = n.value == null ? '' : n.value;
    });
    doc.querySelectorAll('form textarea[name]').forEach((n) => { out[n.name] = n.value == null ? '' : n.value; });
    doc.querySelectorAll('form select[name]').forEach((n) => {
      const opt = n.querySelector('option[selected]');
      let val = opt ? opt.value : (n.value == null ? '' : n.value);
      if (!val) {
        const first = Array.from(n.querySelectorAll('option')).find((o) => o.value.trim() !== '');
        if (first) val = first.value;
      }
      out[n.name] = val;
    });
    return out;
  }
  function pickOfferId(obj) {
    const cand = [obj && obj.id, obj && obj.offer_id, obj && obj.offerId];
    for (let i = 0; i < cand.length; i++) {
      const v = Number(cand[i]); if (Number.isFinite(v) && v > 0) return v;
    }
    if (obj && typeof obj.url === 'string') { const m = obj.url.match(/[?&]id=(\d+)/); if (m) return Number(m[1]); }
    return null;
  }
  async function findLotByCode(code) {
    try {
      const r = await fetch(location.origin + '/lots/' + VERIFY_NODE_ID + '/trade', { credentials: 'same-origin', headers: { accept: 'text/html' } });
      if (!r.ok) return null;
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const ids = Array.from(doc.querySelectorAll('a.tc-item[data-offer]'))
        .filter((el) => { const t = el.querySelector('.tc-desc-text'); return (t ? t.textContent : '').includes(VERIFY_TITLE); })
        .map((el) => Number(el.getAttribute('data-offer')))
        .filter((n) => Number.isFinite(n) && n > 0);
      for (const id of ids.slice(0, 10)) {
        try {
          const a = await fetch(location.origin + '/lots/offer?id=' + id, { credentials: 'same-origin', headers: { accept: 'text/html' } });
          if (a.ok && (await a.text()).includes(code)) return id;
        } catch {}
      }
      if (ids.length === 1) return ids[0];
    } catch {}
    return null;
  }
  async function createVerificationLot(code) {
    const formRes = await fetch(location.origin + '/lots/offerEdit?node=' + VERIFY_NODE_ID, {
      credentials: 'same-origin', headers: { accept: 'text/html' },
    });
    if (!formRes.ok) throw new Error('FUNPAY_FORM_' + formRes.status);
    const doc = new DOMParser().parseFromString(await formRes.text(), 'text/html');
    const f = collectForm(doc);
    f.csrf_token = f.csrf_token || getCsrf();
    f.node_id = f.node_id || VERIFY_NODE_ID;
    f.offer_id = f.offer_id || '0';
    f.location = 'trade';
    if ('fields[summary][ru]' in f) f['fields[summary][ru]'] = VERIFY_TITLE + ' ' + code;
    if ('fields[summary][en]' in f) f['fields[summary][en]'] = VERIFY_TITLE + ' ' + code;
    f['fields[desc][ru]'] = code;
    f['fields[desc][en]'] = code;
    f.price = VERIFY_PRICE;
    f.active = 'on';
    if ('amount' in f) f.amount = f.amount || '1';
    const body = new URLSearchParams();
    for (const k in f) body.append(k, f[k] == null ? '' : f[k]);
    const saveRes = await fetch(location.origin + '/lots/offerSave', {
      method: 'POST', credentials: 'same-origin',
      headers: { accept: '*/*', 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' },
      body,
    });
    if (!saveRes.ok) throw new Error('FUNPAY_SAVE_' + saveRes.status);
    const json = await saveRes.json().catch(() => ({}));
    console.log('[Foxen PD] offerSave response:', json);
    if (json && json.error) {
      const e = typeof json.error === 'string' ? json.error : JSON.stringify(json.error);
      throw new Error('FUNPAY_SAVE_ERROR: ' + e);
    }
    const offerId = pickOfferId(json) || (await findLotByCode(code));
    if (!offerId) throw new Error('OFFER_ID_NOT_FOUND');
    return offerId;
  }
  async function deleteVerificationLot(offerId, csrfToken) {
    let token = csrfToken || getCsrf();
    
    async function attemptDelete(t) {
      if (!t) throw new Error('NO_CSRF_TOKEN');
      const body = new URLSearchParams();
      body.append('offer_id', String(offerId));
      body.append('node_id', VERIFY_NODE_ID);
      body.append('deleted', '1');
      body.append('csrf_token', t);
      const res = await fetch(location.origin + '/lots/offerSave', {
        method: 'POST', credentials: 'same-origin',
        headers: { accept: '*/*', 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' },
        body,
      });
      if (!res.ok) throw new Error('FUNPAY_DELETE_' + res.status);
      const json = await res.json().catch(() => ({}));
      if (json && json.error) throw new Error(typeof json.error === 'string' ? json.error : JSON.stringify(json.error));
      return true;
    }

    try {
      await attemptDelete(token);
    } catch (e) {
      console.warn('[Foxen PD] Ошибка при удалении лота:', e.message, 'Пробуем получить свежий CSRF токен...');
      try {
        const pageRes = await fetch(location.origin + '/lots/offerEdit?node=' + VERIFY_NODE_ID);
        if (pageRes.ok) {
           const html = await pageRes.text();
           const doc = new DOMParser().parseFromString(html, 'text/html');
           const raw = doc.body?.getAttribute('data-app-data');
           if (raw) {
              const d = JSON.parse(raw);
              const freshToken = Array.isArray(d) ? d[0]['csrf-token'] : d['csrf-token'];
              if (freshToken) {
                 console.log('[Foxen PD] Свежий CSRF получен, пробуем удалить...');
                 await attemptDelete(freshToken);
                 return;
              }
           }
        }
      } catch (e2) {
        console.error('[Foxen PD] Ошибка получения свежего CSRF токена:', e2.message);
      }
      throw e;
    }
  };
  async function pollConfirm(id, offerId, maxMs) {
    const deadline = Date.now() + (maxMs || 90000);
    while (Date.now() < deadline) {
      const r = await proxiedFetch(SERVER + '/me/funpay/link/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-FPT-Key': SHARED_KEY },
        body: JSON.stringify({ funpayUserId: id, offerId }),
      });
      if (r.ok) {
        const j = await r.json();
        if (j && j.ok && j.session) return j;
      }
      await new Promise((res) => setTimeout(res, 3000));
    }
    throw new Error('VERIFY_TIMEOUT');
  }

  async function runVerification(id) {
    const lastVerify = Number((await storageGet(['fxnLastVerifyAt']))['fxnLastVerifyAt'] || 0);
    if (lastVerify && Date.now() - lastVerify < 60 * 1000) {
      const e = new Error('VERIFY_COOLDOWN');
      e.retryInSec = Math.ceil((60 * 1000 - (Date.now() - lastVerify)) / 1000);
      throw e;
    }
    await storageSet({ fxnLastVerifyAt: Date.now() });

    const start = await serverLinkStart(id);
    let offerId = null;
    try {
      offerId = await createVerificationLot(start.code);
      console.log('[Foxen PD] lot created, offerId=', offerId, '- ждём проверку сервером…');
      const conf = await pollConfirm(id, offerId, 90000);
      console.log('[Foxen PD] confirmed by server');
      const session = { token: conf.session, funpayUserId: id, funpayUsername: conf.funpayUsername };
      await saveSession(session);
      return session;
    } finally {
      if (offerId !== null) {
        deleteVerificationLot(offerId).catch(e => console.error('[Foxen PD] Ошибка при удалении проверочного лота:', e));
      }
    }
  }

  function injectStyles() {
    if (document.getElementById('fxn-pd-styles')) return;
    const s = document.createElement('style');
    s.id = 'fxn-pd-styles';
    s.textContent =
      '.' + CARD + '{background:var(--fxn-theme-container-bg, rgba(18,18,18,0.75)) !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;overflow:hidden;margin-bottom:24px;box-shadow:0 12px 40px rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.08);position:relative;}' +
      'html.fxn-glass-enabled .' + CARD + ', body.fxn-glass-enabled .' + CARD + '{backdrop-filter:blur(var(--fxn-theme-glass-blur, 12px)) saturate(140%) !important;-webkit-backdrop-filter:blur(var(--fxn-theme-glass-blur, 12px)) saturate(140%) !important;}' +
      'html:not(.fxn-glass-enabled) .' + CARD + ', body:not(.fxn-glass-enabled) .' + CARD + '{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}' +
      'body.fxn-banner-picker-open .' + CARD + ', body.fxn-banner-picker-open .' + CARD + ' *{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}' +
      '.' + CARD + ' .profile.fxn-profile-body{padding:80px 28px 32px;text-align:center;background:transparent;position:relative;}' +
      '.' + CARD + ' .profile h1, .' + CARD + ' h1.mb40, .' + CARD + ' .media-body > h1, .' + CARD + ' .profile > h1{display:none !important;}' +
      '.' + IDENTITY + '{display:grid !important;grid-template-columns:1fr auto 1fr !important;align-items:center !important;justify-items:center !important;margin-bottom:16px !important;width:100% !important;}' +
      '.' + IDENTITY + '::before{content:"" !important;display:block !important;grid-column:1 !important;}' +
      '.fxn-profile-name{grid-column:2 !important;text-align:center !important;font-size:26px !important;font-weight:700 !important;color:#fff !important;line-height:1.2 !important;white-space:nowrap !important;position:relative !important;}' +
      '.fxn-profile-status{display:none !important;}' +
      '.' + IDENTITY + ' .fxn-profile-badges-slot, .' + IDENTITY + ' > .user-badges, .' + IDENTITY + ' > .fxn-custom-emoji-img, .' + IDENTITY + ' > .fxn-custom-emoji-badge{grid-column:3 !important;justify-self:start !important;display:inline-flex !important;align-items:center !important;gap:0px !important;margin:0 !important;line-height:1.2 !important;}' +
      '.fxn-profile-badges-slot .user-badges, .fxn-profile-badges-slot .badge{font-size:13px !important;}' +
      '.fxn-profile-badges-slot .fxn-custom-emoji-img, .fxn-profile-identity .fxn-custom-emoji-img, .fxn-profile-name > .fxn-custom-emoji-img, .profile-header .fxn-custom-emoji-img, .profile .fxn-custom-emoji-img, h1 .fxn-custom-emoji-img{width:48px !important;height:48px !important;max-width:40px !important;max-height:40px !important;min-width:32px !important;min-height:32px !important;display:inline-block !important;vertical-align:middle !important;position:relative !important;top:1px !important;margin-left:-6px !important;margin-right:0px !important;object-fit:contain !important;}' +
      '.fxn-profile-badges-slot .fxn-custom-emoji-badge, .fxn-profile-identity .fxn-custom-emoji-badge, .fxn-profile-name > .fxn-custom-emoji-badge, .profile-header .fxn-custom-emoji-badge, .profile .fxn-custom-emoji-badge, h1 .fxn-custom-emoji-badge{font-size:36px !important;line-height:1 !important;display:inline-block !important;vertical-align:middle !important;position:relative !important;top:1px !important;margin-left:-6px !important;margin-right:0px !important;}' +
      '.fxn-profile-name > .fxn-custom-emoji-img, .fxn-profile-name > .fxn-custom-emoji-badge{position:absolute !important;left:calc(100% - 6px) !important;top:calc(50% + 1px) !important;transform:translateY(-50%) !important;margin:0 !important;}' +
      '.fxn-profile-name > .fxn-custom-emoji-img:hover, .fxn-profile-name > .fxn-custom-emoji-badge:hover{transform:translateY(-50%) scale(1.15) rotate(4deg) !important;}' +
      '.fxn-avatar-status{position:absolute !important;bottom:3px !important;right:3px !important;width:20px !important;height:20px !important;border-radius:50% !important;background-color:#23a55a !important;border:3.5px solid #121318 !important;box-sizing:border-box !important;z-index:15 !important;pointer-events:auto !important;box-shadow:0 2px 6px rgba(0,0,0,0.4) !important;}' +
      '.fxn-avatar-status.fxn-status-online{background-color:#23a55a !important;}' +
      '.fxn-avatar-status.fxn-status-offline{background-color:#80848e !important;}' +
      '.fxn-profile-rating{display:inline-flex;flex-direction:column;align-items:center;gap:4px;margin-bottom:24px;cursor:pointer;position:relative;z-index:20;}' +
      '.fxn-stars-wrapper{position:relative;display:inline-flex;}' +
      '.fxn-stars-bg, .fxn-stars-fg{display:flex;gap:4px;}' +
      '.fxn-stars-bg{color:#d1d5db;}' +
      '.fxn-stars-fg{color:#fbbf24;position:absolute;top:0;left:0;overflow:hidden;width:var(--rating-pct);}' +
      '.fxn-stars-wrapper svg{width:22px;height:22px;flex-shrink:0;}' +
      '.fxn-profile-rating .fxn-count{color:rgba(255,255,255,0.6);font-size:14px;font-weight:500;transition:color 0.2s;margin:0;}' +
      '.fxn-profile-rating:hover .fxn-count{color:#fff;}' +
      '.' + META + '{display:flex;justify-content:center;align-items:flex-start;gap:0;flex-wrap:wrap;max-width:760px;margin:0 auto;text-align:center;}' +
      '.' + META + ' .profile-header-cols{display:block;flex:1 1 50%;min-width:200px;max-width:340px;padding:0 28px;border-right:1px solid rgba(255,255,255,0.08);text-align:center;box-sizing:border-box;}' +
      '.' + META + ' .param-item{margin:0;}' +
      '.' + META + ' .param-item h5,.fxn-profile-meta .' + ROOT + ' h5{margin:0 0 8px;text-transform:uppercase;font-size:11px;letter-spacing:.06em;color:#888;font-weight:600;}' +
      '.' + META + ' .param-item h5.text-bold{font-weight:600;}' +
      '.' + META + ' .param-item .text-nowrap,.fxn-profile-meta .' + ROOT + ' .' + TEXT + '{color:#fff;font-size:14px;line-height:1.5;}' +
      '.' + META + ' .param-item .text-nowrap{font-weight:400;}' +
      '.' + ROW + '{display:flex;align-items:flex-start;gap:40px;flex-wrap:wrap;}' +
      '.' + ROW + ' > .profile-header-cols{flex:0 0 auto;}' +
      '.' + ROOT + '{flex:1 1 50%;min-width:200px;max-width:340px;padding:0 28px;text-align:center;box-sizing:border-box;}' +
      '.' + ROOT + ' h5.fxn-pd-h{font-weight:600;}' +
      '.' + TEXT + '{white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:' + MAX_LINES + ';line-clamp:' + MAX_LINES + ';overflow:hidden;}' +
      '.' + EDIT + '{border:0;background:transparent;color:var(--fxn-pd-primary,#f59e0b);cursor:pointer;font-size:12px;font-weight:600;padding:0;margin-top:6px;}' +
      '.' + EDIT + ':hover{color:var(--fxn-pd-primary-hover,var(--fxn-pd-primary,#f59e0b));text-decoration:underline;}' +
      '.' + ROOT + ' textarea{width:100%;max-width:520px;box-sizing:border-box;resize:none;margin-top:4px;padding:6px 8px;border:1px solid rgba(127,127,127,.35);border-radius:4px;background:transparent;color:inherit;font-family:inherit;font-size:13px;line-height:1.45;}' +
      '.' + ROOT + ' .fxn-pd-actions{display:flex;gap:8px;align-items:center;max-width:520px;margin-top:8px;}' +
      '.' + ROOT + ' .fxn-pd-counter{margin-left:auto;font-size:11px;opacity:.6;}' +
      '.' + ROOT + ' .btn{min-width:90px;}' +
      '.fxn-pd-dots{display:inline-block;line-height:1;}' +
      '.fxn-pd-dots > span{display:inline-block;width:5px;height:5px;margin:0 2px;border-radius:50%;background:currentColor;opacity:.35;animation:fxn-pd-bounce 1.2s infinite ease-in-out;}' +
      '.fxn-pd-dots > span:nth-child(2){animation-delay:.15s;}' +
      '.fxn-pd-dots > span:nth-child(3){animation-delay:.3s;}' +
      '@keyframes fxn-pd-bounce{0%,80%,100%{opacity:.25;transform:translateY(0);}40%{opacity:.9;transform:translateY(-4px);}}' +
      '.' + CARD + ' .profile-cover.fxn-cover-host{position:relative !important;overflow:visible !important;min-height:420px !important;height:420px !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;background:#0d1321 !important;}' +
      '.' + CARD + ' .profile-cover{position:relative !important;overflow:visible !important;min-height:420px !important;height:420px !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;background:#0d1321 !important;}' +
      '.' + CARD + ' .profile-cover.fxn-cover-host .profile-cover-container{display:none !important;}' +
      '.' + CARD + ' .profile-cover:not(.fxn-cover-host) .profile-cover-container{position:absolute !important;inset:0 !important;height:420px !important;overflow:hidden !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;}' +
      '.' + CARD + ' .profile-cover:not(.fxn-cover-host) .profile-cover-img{height:420px !important;background-size:cover !important;background-position:center center !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;}' +
      '.' + CARD + ' .profile-cover-img.fxn-cover{position:absolute !important;top:0 !important;left:0 !important;width:100% !important;height:420px !important;overflow:hidden !important;border-radius:var(--fxn-theme-border-radius, 16px) !important;z-index:0 !important;}' +
      '.' + CARD + ' .fxn-cover-host,' + '.' + CARD + ' .fxn-cover-host .profile-cover-img,' + '.' + CARD + ' .profile-cover-img.fxn-cover,' + '.' + CARD + ' .profile-cover-img.fxn-cover .fxn-cover-pic,' + '.' + CARD + ' .profile-cover-img.fxn-cover .fxn-cover-gtop,' + '.' + CARD + ' .profile-cover-img.fxn-cover .fxn-cover-gbottom,' + '.' + CARD + ' .profile-cover-img.fxn-cover .fxn-cover-gdark{transform:none !important;filter:none !important;opacity:1 !important;}' +
      '.container.profile-header:not(.' + CARD + ') .fxn-cover-host{position:relative !important;overflow:hidden !important;min-height:460px !important;border-radius:0 0 40px 40px !important;background:#0d1321 !important;}' +
      '.container.profile-header:not(.' + CARD + ') .profile-cover-img.fxn-cover{position:absolute !important;top:0 !important;left:0 !important;width:100% !important;height:100% !important;overflow:hidden !important;border-radius:0 0 40px 40px !important;z-index:0 !important;}' +
      '.fxn-cover-pic{position:absolute !important;inset:0 !important;background-size:cover !important;background-position:center center !important;background-repeat:no-repeat !important;border-radius:inherit !important;z-index:0 !important;}' +
      '.fxn-cover-gtop{position:absolute !important;inset:0 !important;background:linear-gradient(180deg,rgba(13,19,33,.15) 0%,transparent 25%,transparent 100%) !important;z-index:1 !important;pointer-events:none;border-radius:inherit !important;}' +
      '.fxn-cover-gbottom{display:none !important;}' +
      '.fxn-cover-gdark{display:none !important;}' +
      '.' + CARD + ' .avatar{position:absolute !important;bottom:-25px !important;left:50% !important;transform:translate(-50%,50%) !important;margin:0 !important;z-index:10 !important;}' +
      '.' + CARD + ' .avatar-photo{border:1.5px solid rgba(255,255,255,0.15);box-shadow:0 8px 24px rgba(0,0,0,0.5);}' +
      '.avatar{position:relative !important;}' +
      '.avatar .edit-avatar{position:absolute !important;top:2px !important;right:2px !important;width:44px !important;height:44px !important;max-width:44px !important;max-height:44px !important;margin:0 !important;padding:0 !important;display:flex !important;align-items:center !important;justify-content:center !important;border-radius:50% !important;overflow:hidden !important;z-index:25 !important;pointer-events:auto !important;}' +
      '.avatar .edit-avatar a,.avatar .edit-avatar button,.avatar .edit-avatar .btn,.avatar .edit-avatar .btn-round,.avatar .edit-avatar .js-edit-avatar{width:44px !important;height:44px !important;min-width:44px !important;min-height:44px !important;max-width:44px !important;max-height:44px !important;line-height:44px !important;padding:0 !important;margin:0 !important;background:transparent !important;border:none !important;outline:none !important;box-shadow:none !important;display:flex !important;align-items:center !important;justify-content:center !important;cursor:pointer !important;border-radius:50% !important;-webkit-tap-highlight-color:transparent !important;}' +
      '.avatar .edit-avatar a::before,.avatar .edit-avatar a::after,.avatar .edit-avatar button::before,.avatar .edit-avatar button::after,.avatar .edit-avatar .btn::before,.avatar .edit-avatar .btn::after{display:none !important;}' +
      '.avatar .edit-avatar a i,.avatar .edit-avatar a .fa,.avatar .edit-avatar button i,.avatar .edit-avatar button .fa,.avatar .edit-avatar .btn i,.avatar .edit-avatar .btn .fa,.avatar .edit-avatar .js-edit-avatar i,.avatar .edit-avatar .js-edit-avatar .fa{width:24px !important;height:24px !important;min-width:24px !important;min-height:24px !important;max-width:24px !important;max-height:24px !important;border-radius:50% !important;background:var(--fxn-theme-primary-color, var(--fxn-accent, #6366f1)) !important;color:#ffffff !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;font-size:11px !important;line-height:1 !important;box-shadow:0 2px 8px rgba(0,0,0,0.45) !important;border:1.5px solid rgba(255,255,255,0.25) !important;transition:transform .18s cubic-bezier(.16,1,.3,1),filter .18s ease,box-shadow .18s ease !important;pointer-events:none !important;box-sizing:border-box !important;}' +
      '.avatar .edit-avatar:hover a i,.avatar .edit-avatar:hover a .fa,.avatar .edit-avatar a:hover i,.avatar .edit-avatar a:hover .fa,.avatar .edit-avatar .js-edit-avatar:hover i,.avatar .edit-avatar .js-edit-avatar:hover .fa{transform:scale(1.1) !important;filter:brightness(1.15) !important;box-shadow:0 3px 12px rgba(0,0,0,0.6) !important;}' +
      '.avatar .edit-avatar:active a i,.avatar .edit-avatar:active a .fa,.avatar .edit-avatar a:active i,.avatar .edit-avatar a:active .fa,.avatar .edit-avatar .js-edit-avatar:active i,.avatar .edit-avatar .js-edit-avatar:active .fa{transform:scale(0.92) !important;}' +
      '@media (max-width:1200px){' +
      '.container.profile-header.' + CARD + '{max-width:min(720px,calc(100% - 32px)) !important;margin:12px auto 20px !important;padding:0 !important;border-radius:20px !important;}' +
      '.' + CARD + ' .profile-cover,.' + CARD + ' .profile-cover.fxn-cover-host,.' + CARD + ' .profile-cover-container,.' + CARD + ' .profile-cover-img.fxn-cover,.' + CARD + ' .profile-cover:not(.fxn-cover-host) .profile-cover-img{min-height:320px !important;height:320px !important;border-radius:20px 20px 0 0 !important;}' +
      '.' + CARD + ' .avatar,.' + CARD + ' .avatar-photo{width:106px !important;height:106px !important;}' +
      '.' + CARD + ' .avatar{bottom:-12px !important;}' +
      '.' + CARD + ' .fxn-avatar-status{width:17px !important;height:17px !important;border-width:3px !important;}' +
      '.' + CARD + ' .profile.fxn-profile-body{padding:68px 24px 22px !important;}' +
      '.' + IDENTITY + '{margin-bottom:10px !important;}' +
      '.fxn-profile-name{font-size:21px !important;}' +
      '.fxn-profile-rating{margin-bottom:18px !important;}' +
      '.fxn-stars-wrapper svg{width:19px !important;height:19px !important;}' +
      '.fxn-profile-rating .fxn-count{font-size:13px !important;}' +
      '.' + META + '{gap:0 !important;flex-wrap:nowrap !important;max-width:600px !important;}' +
      '.' + META + ' .profile-header-cols{min-width:0 !important;flex:1 1 50% !important;padding:0 20px !important;border-right:1px solid rgba(255,255,255,0.08) !important;}' +
      '.' + META + ' .' + ROOT + '{min-width:0 !important;flex:1 1 50% !important;padding:0 20px !important;}' +
      '.' + META + ' .param-item h5,.' + META + ' .' + ROOT + ' h5{font-size:10.5px !important;margin-bottom:6px !important;}' +
      '.' + META + ' .param-item .text-nowrap,.' + META + ' .' + ROOT + ' .' + TEXT + '{font-size:13px !important;line-height:1.45 !important;}' +
      '.' + CARD + ' .fxn-rmth-banner{margin:18px 0 0 !important;border-radius:12px !important;}' +
      '.' + CARD + ' .fxn-rmth-btn{padding:10px 16px !important;font-size:13px !important;}' +
      '}' +
      '@media (max-width:768px){' +
      '.' + CARD + '{max-width:calc(100% - 24px) !important;border-radius:16px !important;}' +
      '.' + CARD + ' .profile-cover,.' + CARD + ' .profile-cover.fxn-cover-host,.' + CARD + ' .profile-cover-img.fxn-cover,.' + CARD + ' .profile-cover-container,.' + CARD + ' .fxn-cover-pic,.' + CARD + ' .profile-cover:not(.fxn-cover-host) .profile-cover-img{min-height:250px !important;height:250px !important;border-radius:16px 16px 0 0 !important;}' +
      '.' + CARD + ' .profile-cover-img.fxn-cover,.' + CARD + ' .profile-cover-container,.' + CARD + ' .fxn-cover-pic{overflow:hidden !important;}' +
      '.' + CARD + ' .avatar,.' + CARD + ' .avatar-photo{width:90px !important;height:90px !important;}' +
      '.' + CARD + ' .profile.fxn-profile-body{padding:60px 16px 18px !important;}' +
      '.fxn-profile-name{font-size:19px !important;}' +
      '.avatar .edit-avatar{top:1px !important;right:1px !important;width:42px !important;height:42px !important;max-width:42px !important;max-height:42px !important;}' +
      '.avatar .edit-avatar a,.avatar .edit-avatar button,.avatar .edit-avatar .btn,.avatar .edit-avatar .btn-round,.avatar .edit-avatar .js-edit-avatar{width:42px !important;height:42px !important;min-width:42px !important;min-height:42px !important;max-width:42px !important;max-height:42px !important;line-height:42px !important;}' +
      '.avatar .edit-avatar a i,.avatar .edit-avatar a .fa,.avatar .edit-avatar button i,.avatar .edit-avatar button .fa,.avatar .edit-avatar .btn i,.avatar .edit-avatar .btn .fa,.avatar .edit-avatar .js-edit-avatar i,.avatar .edit-avatar .js-edit-avatar .fa{width:22px !important;height:22px !important;min-width:22px !important;min-height:22px !important;max-width:22px !important;max-height:22px !important;font-size:10px !important;border-width:1px !important;}' +
      '}' +
      '@media (max-width:560px){' +
      '.' + META + '{flex-wrap:wrap !important;gap:16px !important;}' +
      '.' + META + ' .profile-header-cols{flex:1 1 100% !important;border-right:none !important;padding:0 8px !important;}' +
      '.' + META + ' .' + ROOT + '{flex:1 1 100% !important;padding:0 8px !important;}' +
      '}' +
      '.container.profile-header:not(.' + CARD + ') .fxn-cover-host .avatar,.container.profile-header:not(.' + CARD + ') .profile-cover-img.fxn-cover .avatar{position:relative !important;z-index:10 !important;margin-top:60px !important;transform:none !important;}' +
      '.fxn-banner-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0);opacity:0;transition:opacity .18s ease,background .18s ease;cursor:pointer;z-index:5;border-radius:inherit !important;}' +
      '.profile-cover-img.fxn-cover:hover .fxn-banner-overlay{opacity:1;background:rgba(0,0,0,.45);}' +
      '.fxn-banner-pencil{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;}' +
      '.fxn-banner-modal{position:fixed;inset:0;z-index:20000000;display:flex;align-items:center;justify-content:center;background:var(--fxn-scrim,rgba(0,0,0,.65));backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background .4s ease;}' +
      '.fxn-banner-modal.fxn-preview-mode{background:rgba(0,0,0,.12);backdrop-filter:none;-webkit-backdrop-filter:none;}' +
      '.fxn-banner-box{background:var(--fxn-content-color,#121316);color:var(--fxn-text-main,#f4f4f3);width:min(620px,94vw);border-radius:var(--fxn-radius-lg,16px);border:1px solid var(--fxn-border-color,rgba(255,255,255,0.08));padding:30px 30px 26px;box-shadow:var(--fxn-shadow,0 20px 60px rgba(0,0,0,.55));backdrop-filter:blur(var(--fxn-glass-blur,16px)) saturate(160%);-webkit-backdrop-filter:blur(var(--fxn-glass-blur,16px)) saturate(160%);transition:transform .55s cubic-bezier(.16,1,.3,1),box-shadow .4s ease;will-change:transform;font-family:var(--fxn-font-sans,-apple-system,BlinkMacSystemFont,"SF Pro Display",sans-serif);}' +
      '.fxn-preview-mode .fxn-banner-box{transform:translateY(24vh);box-shadow:0 28px 70px rgba(0,0,0,.5);}' +
      '.fxn-banner-box h5{margin:0 0 18px;font-size:18px;font-weight:600;letter-spacing:-0.015em;color:var(--fxn-text-main,#f4f4f3);}' +
      '.fxn-banner-input{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid var(--fxn-input-border,rgba(255,255,255,0.1));border-radius:var(--fxn-radius-sm,10px);background:var(--fxn-input-bg,rgba(255,255,255,0.04));color:var(--fxn-text-main,#f4f4f3);font-size:14px;outline:none;transition:border-color .18s ease,box-shadow .18s ease;font-family:inherit;}' +
      '.fxn-banner-input:focus{border-color:var(--fxn-accent,#ffffff);box-shadow:0 0 0 2px var(--fxn-focus-ring,rgba(255,255,255,0.15));}' +
      '.fxn-banner-input::placeholder{color:var(--fxn-text-subtle,rgba(255,255,255,0.3));}' +
      '.fxn-banner-hint{font-size:13px;color:var(--fxn-text-desc,rgba(255,255,255,0.5));margin-top:14px;line-height:1.5;min-height:20px;}' +
      '.fxn-banner-hint.fxn-bad{color:#ef4444;}' +
      '.fxn-banner-help{margin-top:14px;padding:14px 16px;background:var(--fxn-card-color,rgba(255,255,255,0.03));border-radius:var(--fxn-radius-md,12px);border:1px solid var(--fxn-card-border,rgba(255,255,255,0.07));}' +
      '.fxn-help-title{font-size:13px;font-weight:600;color:var(--fxn-text-main,#f4f4f3);margin-bottom:8px;}' +
      '.fxn-help-step{font-size:12.5px;color:var(--fxn-text-desc,rgba(255,255,255,0.6));line-height:1.55;margin-bottom:4px;}' +
      '.fxn-help-note{font-size:12px;color:var(--fxn-text-subtle,rgba(255,255,255,0.4));line-height:1.5;margin-top:8px;}' +
      '.fxn-banner-help b{color:var(--fxn-text-main,#f4f4f3);}' +
      '.fxn-banner-actions{display:flex;gap:10px;margin-top:28px;}' +
      '.fxn-banner-actions .btn{min-width:120px;padding:10px 18px;font-size:13px;border-radius:var(--fxn-radius-md,12px);font-weight:600;transition:all .18s cubic-bezier(.16,1,.3,1);}' +
      '.fxn-banner-actions .btn-default{background:var(--fxn-card-color,rgba(255,255,255,0.05));border:1px solid var(--fxn-card-border,rgba(255,255,255,0.1));color:var(--fxn-text-main,#f4f4f3);}' +
      '.fxn-banner-actions .btn-default:hover{background:var(--fxn-card-color-hover,rgba(255,255,255,0.1));color:#fff;}' +
      '.fxn-banner-actions .btn-primary{background:var(--fxn-text-main,#ffffff);border:none;color:var(--fxn-bg-color,#0a0a0a);}' +
      '.fxn-banner-actions .btn-primary:hover{opacity:.9;transform:translateY(-1px);}' +
      '.fxn-banner-actions .btn[disabled]{opacity:.4;cursor:default;transform:none;}' +
      '.fxn-btn-dots{display:inline-block;}' +
      '.fxn-btn-dots > i{display:inline-block;width:5px;height:5px;margin:0 1.5px;border-radius:50%;background:currentColor;opacity:.4;animation:fxn-pd-bounce 1.2s infinite ease-in-out;}' +
      '.fxn-btn-dots > i:nth-child(2){animation-delay:.15s;}' +
      '.fxn-btn-dots > i:nth-child(3){animation-delay:.3s;}' +
      '.fxn-banner-vignette{position:fixed;inset:0;z-index:9998;pointer-events:none;opacity:0;transition:opacity .35s ease;box-shadow:inset 0 0 120px 30px rgba(0,0,0,.28);display:flex;align-items:flex-end;justify-content:center;}' +
      '.fxn-banner-vignette.show{opacity:1;}' +
      '.fxn-banner-vignette span{margin-bottom:26px;background:var(--fxn-content-color,rgba(0,0,0,.65));color:var(--fxn-text-main,#fff);font-size:12px;padding:6px 14px;border-radius:var(--fxn-radius-full,20px);border:1px solid var(--fxn-border-color,rgba(255,255,255,0.1));}';
    document.head.appendChild(s);
  }

  function applyPrimaryColor(el) {
    try {
      const probe = document.createElement('a');
      probe.className = 'btn btn-primary';
      probe.style.cssText = 'position:absolute;left:-9999px;visibility:hidden;';
      document.body.appendChild(probe);
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      if (c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)') el.style.setProperty('--fxn-pd-primary', c);
    } catch {}
  }

  function parseProfileStatus(h1, statusEl) {
    if (h1 && h1.classList.contains('online')) return { text: 'Онлайн', online: true };
    if (!statusEl) return { text: '', online: false };
    const raw = statusEl.textContent.replace(/\s+/g, ' ').trim();
    const paren = raw.match(/\(([^)]+)\)/);
    if (paren) return { text: paren[1].trim(), online: false };
    const first = raw.split(/\n/)[0].trim();
    if (/^онлайн$/i.test(first)) return { text: 'Онлайн', online: true };
    return { text: first, online: false };
  }

  function ensureProfileLayout(descRoot) {
    const card = document.querySelector('.container.profile-header');
    const profile = card && card.querySelector(':scope > .profile');
    if (!card || !profile) return null;

    card.classList.add(CARD);
    profile.classList.add('fxn-profile-body');

    // Always hide native h1 in FunPay profile to prevent duplicate nickname behind avatar
    const allH1 = card.querySelectorAll('h1, h1.mb40, .media-body > h1, .profile h1');
    allH1.forEach(h => {
      h.style.setProperty('display', 'none', 'important');
    });

    if (!profile.querySelector('.' + IDENTITY)) {
      const h1 = profile.querySelector('h1.mb40, .media-body > h1, h1') || card.querySelector('h1');
      if (h1) {
        h1.style.setProperty('display', 'none', 'important');
        const identity = document.createElement('div');
        identity.className = IDENTITY;

        const nameSrc = h1.querySelector('.mr4') || h1.querySelector('a') || h1;
        if (nameSrc) {
          const name = document.createElement('span');
          name.className = 'fxn-profile-name';
          let extractedText = '';
          const walker = document.createTreeWalker(nameSrc, NodeFilter.SHOW_TEXT, null, false);
          while (walker.nextNode()) {
            const val = (walker.currentNode.nodeValue || '').trim();
            if (val && !extractedText) extractedText = val;
          }
          name.textContent = extractedText || (nameSrc.textContent || '').trim();
          identity.appendChild(name);
        }

        const badges = h1.querySelector('.user-badges');
        const badgesSlot = document.createElement('div');
        badgesSlot.className = 'fxn-profile-badges-slot';
        const existingEmoji = h1.querySelector('.fxn-custom-emoji-img, .fxn-custom-emoji-badge');
        if (existingEmoji) {
          existingEmoji.style.setProperty('width', '48px', 'important');
          existingEmoji.style.setProperty('height', '48px', 'important');
          existingEmoji.style.setProperty('max-width', '40px', 'important');
          existingEmoji.style.setProperty('max-height', '40px', 'important');
          existingEmoji.style.setProperty('min-width', '32px', 'important');
          existingEmoji.style.setProperty('min-height', '32px', 'important');
          existingEmoji.style.setProperty('position', 'relative', 'important');
          existingEmoji.style.setProperty('top', '1px', 'important');
          existingEmoji.style.setProperty('margin-left', '-6px', 'important');
          existingEmoji.style.setProperty('margin-right', '0px', 'important');
          existingEmoji.style.setProperty('vertical-align', 'middle', 'important');
          existingEmoji.style.setProperty('object-fit', 'contain', 'important');
          badgesSlot.appendChild(existingEmoji);
        }
        if (badges) badgesSlot.appendChild(badges.cloneNode(true));
        identity.appendChild(badgesSlot);

        if (h1.parentNode) {
          h1.parentNode.insertBefore(identity, h1);
        } else {
          profile.prepend(identity);
        }
      }
    }

    // Attach Discord-style status circle to avatar
    const avatarEl = card.querySelector('.avatar') || document.querySelector('.container.profile-header .avatar');
    if (avatarEl) {
      let statusBadge = avatarEl.querySelector('.fxn-avatar-status');
      if (!statusBadge) {
        statusBadge = document.createElement('div');
        statusBadge.className = 'fxn-avatar-status';
        avatarEl.appendChild(statusBadge);
      }
      const st = parseProfileStatus(profile.querySelector('h1.mb40') || card.querySelector('h1.mb40'), profile.querySelector('.media-user-status') || card.querySelector('.media-user-status'));
      statusBadge.className = 'fxn-avatar-status ' + (st.online ? 'fxn-status-online' : 'fxn-status-offline');
      statusBadge.title = st.online ? 'Онлайн' : (st.text || 'Не в сети');
    }

    const identity = profile.querySelector('.' + IDENTITY);
    if (identity && !profile.querySelector('.fxn-profile-rating')) {
      const ratingCol = profile.querySelector('.profile-header-col-rating');
      if (ratingCol) {
        const txt = ratingCol.textContent;
        const scoreMatch = txt.match(/(\d+(?:\.\d+)?)\s*из\s*\d+/i) || txt.match(/(\d+(?:\.\d+)?)/);
        const score = scoreMatch ? scoreMatch[1] : '';
        const countMatch = txt.match(/(?:Всего\s+)?(\d+)\s*отзыв/i);
        const count = countMatch ? countMatch[1] : '';

        let numScore = parseFloat(score.replace(',', '.'));
        if (isNaN(numScore)) numScore = 0;
        let pct = (numScore / 5) * 100;
        if (pct > 100) pct = 100;

        if (score || count) {
          const rBlock = document.createElement('a');
          rBlock.href = '#reviews';
          rBlock.className = 'fxn-profile-rating';
          rBlock.style.textDecoration = 'none';
          rBlock.title = 'Нажмите, чтобы прочитать отзывы';
          
          const starSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>';
          const fiveStars = starSvg.repeat(5);

          rBlock.innerHTML = 
            '<div class="fxn-stars-wrapper" style="--rating-pct: ' + pct + '%;">' +
               '<div class="fxn-stars-bg">' + fiveStars + '</div>' +
               '<div class="fxn-stars-fg">' + fiveStars + '</div>' +
            '</div>' +
            '<span class="fxn-count">' + count + ' отзывов</span>';

          identity.after(rBlock);
          ratingCol.style.display = 'none';
        }
      }
    }

    let meta = profile.querySelector('.' + META);
    if (!meta) {
      meta = document.createElement('div');
      meta.className = META;
      const cols = profile.querySelector('.profile-header-cols');
      if (cols) {
        profile.insertBefore(meta, cols);
        meta.appendChild(cols);
      } else {
        profile.appendChild(meta);
      }
    }

    const cols = profile.querySelector('.profile-header-cols');
    if (cols && cols.parentElement !== meta) meta.appendChild(cols);

    const legacyRow = profile.querySelector('.' + ROW);
    if (legacyRow) {
      legacyRow.querySelectorAll('.profile-header-cols, .' + ROOT).forEach((el) => {
        if (el.parentElement !== meta) meta.appendChild(el);
      });
      legacyRow.remove();
    }

    if (descRoot && descRoot.parentElement !== meta) meta.appendChild(descRoot);
    return meta;
  }

  function buildRoot(anchor) {
    const root = document.createElement('div');
    root.className = 'param-item ' + ROOT;
    applyPrimaryColor(root);
    const meta = ensureProfileLayout(root);
    if (meta) return root;
    if (anchor.classList.contains('profile-header-cols') && anchor.parentElement) {
      const row = document.createElement('div');
      row.className = ROW;
      anchor.parentElement.insertBefore(row, anchor);
      row.appendChild(anchor);
      row.appendChild(root);
      return root;
    }
    anchor.after(root);
    return root;
  }

  function renderLoading(root) {
    root.innerHTML = '';
    const h = document.createElement('h5');
    h.className = 'fxn-pd-h';
    h.textContent = 'Описание';
    root.appendChild(h);
    const dots = document.createElement('div');
    dots.className = 'fxn-pd-dots';
    dots.innerHTML = '<span></span><span></span><span></span>';
    root.appendChild(dots);
  }

  function renderView(root, state) {
    root.innerHTML = '';
    const h = document.createElement('h5');
    h.className = 'fxn-pd-h';
    h.style.display = 'flex';
    h.style.alignItems = 'center';
    h.style.justifyContent = 'center';
    h.style.gap = '8px';
    
    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'Описание';
    h.appendChild(titleSpan);

    if (state.isOwn) {
      const editIcon = document.createElement('i');
      editIcon.className = 'fa fa-pen';
      editIcon.style.cursor = 'pointer';
      editIcon.style.color = 'rgba(255,255,255,0.6)';
      editIcon.style.fontSize = '11px';
      editIcon.style.transition = 'color 0.2s';
      editIcon.title = state.description ? 'Редактировать описание' : 'Добавить описание';
      editIcon.onmouseover = () => editIcon.style.color = '#fff';
      editIcon.onmouseout = () => editIcon.style.color = 'rgba(255,255,255,0.6)';
      editIcon.addEventListener('click', () => renderEditor(root, state));
      h.appendChild(editIcon);
    }
    
    root.appendChild(h);
    
    if (state.description) {
      const d = document.createElement('div');
      d.className = TEXT;
      d.textContent = state.description;
      root.appendChild(d);
    }
  }

  function renderEditor(root, state) {
    root.innerHTML = '';
    const h = document.createElement('h5');
    h.className = 'fxn-pd-h';
    h.textContent = 'Описание';
    root.appendChild(h);
    const ta = document.createElement('textarea');
    ta.rows = 4;
    ta.maxLength = DESCRIPTION_MAX;
    ta.value = state.description || '';
    ta.placeholder = 'Расскажите о себе - это описание видят все пользователи расширения.';
    root.appendChild(ta);
    const actions = document.createElement('div');
    actions.className = 'fxn-pd-actions';
    const save = document.createElement('button');
    save.type = 'button'; save.className = 'btn btn-primary'; save.textContent = 'Сохранить';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'btn btn-gray'; cancel.textContent = 'Отмена';
    const counter = document.createElement('span');
    counter.className = 'fxn-pd-counter';
    const upd = () => { counter.textContent = ta.value.length + ' / ' + DESCRIPTION_MAX; };
    upd();
    ta.addEventListener('input', upd);
    actions.appendChild(save); actions.appendChild(cancel); actions.appendChild(counter);
    root.appendChild(actions);
    cancel.addEventListener('click', () => renderView(root, state));
    save.addEventListener('click', async () => {
      let text = (ta.value || '').trim();
      if (text === state.description) { renderView(root, state); return; }

      if (text.length > DESCRIPTION_MAX) {
        toast(`Описание не должно превышать ${DESCRIPTION_MAX} символов (сейчас: ${text.length}).`, true);
        return;
      }

      if (hasProhibitedContacts(text)) {
        toast('В описании обнаружены контакты (Telegram / ссылки / телефон). Указывать контакты запрещено.', true);
        return;
      }
      
      const now = Date.now();
      const lastUpdate = state.lastDescUpdate || 0;
      const timePassed = now - lastUpdate;
      const cooldownMs = 24 * 60 * 60 * 1000;
      if (timePassed < cooldownMs) {
        const remaining = cooldownMs - timePassed;
        const h = Math.floor(remaining / (60 * 60 * 1000));
        const m = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
        toast(`Описание можно менять раз в 24 часа. Осталось: ${h} ч. ${m} мин.`, true);
        return;
      }

      const modal = document.createElement('div');
      modal.style.position = 'fixed';
      modal.style.inset = '0';
      modal.style.zIndex = '10000';
      modal.style.display = 'flex';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      modal.style.background = 'rgba(0,0,0,0.4)';
      modal.style.opacity = '0';
      modal.style.transition = 'opacity 0.2s ease';
      
      modal.innerHTML = `
        <div style="background: rgba(20, 20, 20, 0.7); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.1); padding: 24px; border-radius: 16px; max-width: 340px; text-align: center; color: #fff; box-shadow: 0 16px 40px rgba(0,0,0,0.5); transform: translateY(10px); transition: transform 0.2s ease;">
          <h5 style="margin: 0 0 12px; font-size: 18px; font-weight: 600; letter-spacing: 0.3px;">Сохранить описание?</h5>
          <p style="margin: 0 0 24px; font-size: 14px; color: rgba(255,255,255,0.7); line-height: 1.5;">Вы уверены? После сохранения вам придётся подождать 24 часа перед внесением следующего изменения.</p>
          <div style="display: flex; gap: 12px; justify-content: center;">
            <button type="button" class="btn btn-primary fxn-confirm-yes" style="flex: 1; border-radius: 8px; font-weight: 500;">Сохранить</button>
            <button type="button" class="btn btn-gray fxn-confirm-no" style="flex: 1; border-radius: 8px; font-weight: 500; background: rgba(255,255,255,0.1); color: #fff; border: none;">Отмена</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      
      // Animate in
      requestAnimationFrame(() => {
        modal.style.opacity = '1';
        modal.firstElementChild.style.transform = 'translateY(0)';
      });

      const closeModal = () => {
        modal.style.opacity = '0';
        modal.firstElementChild.style.transform = 'translateY(10px)';
        setTimeout(() => modal.remove(), 200);
      };

      modal.querySelector('.fxn-confirm-no').addEventListener('click', closeModal);
      modal.querySelector('.fxn-confirm-yes').addEventListener('click', async () => {
        closeModal();
        save.disabled = true; cancel.disabled = true;
        try {
          let session = state.session || (await loadSession(state.funpayUserId));
          if (!session || session.funpayUserId !== state.funpayUserId) {
            console.log('[Foxen PD] no session, starting verification for', state.funpayUserId);
            toast('Подтверждаем владение аккаунтом…', false);
            session = await runVerification(state.funpayUserId);
            console.log('[Foxen PD] verification OK, got session');
          }
          let res;
          try { res = await serverSaveDescription(session.token, text); }
          catch (e) {
            if (e.httpStatus === 401) {
              console.log('[Foxen PD] session expired, re-verifying');
              session = await runVerification(state.funpayUserId);
              
              // Cloudflare KV might take a moment to propagate the new session
              for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                  res = await serverSaveDescription(session.token, text);
                  break; // success
                } catch (e2) {
                  if (e2.httpStatus === 401 && attempt < 3) {
                    console.log('[Foxen PD] KV не синхронизировался, ждём 2сек...', attempt);
                    await new Promise(r => setTimeout(r, 2000));
                  } else {
                    throw e2;
                  }
                }
              }
            }
            else throw e;
          }
          console.log('[Foxen PD] saved:', res);
          const newDesc = res && res.description != null ? res.description : text;
          const newUpdate = res && res.lastDescUpdate || Date.now();
          const newState = Object.assign({}, state, { description: newDesc, session, lastDescUpdate: newUpdate });
          await cacheWrite(state.funpayUserId, { description: newDesc, bannerUrl: state.bannerUrl, lastDescUpdate: newUpdate });
          renderView(root, newState);
          toast('Описание сохранено', false);
        } catch (e) {
          console.error('[Foxen PD] save error:', e);
          toast(humanError(e && e.message), true);
          save.disabled = false; cancel.disabled = false;
        }
      });
    });
    ta.focus();
  }

  function humanError(code) {
    if (typeof code === 'string') {
      if (code.startsWith('DESCRIPTION_SPAM:')) return 'Модерация отклонила текст: ' + code.substring(17);
      if (code.includes('"NO_SESSION"')) return 'Ваша сессия FunPay истекла. Пожалуйста, обновите страницу (F5).';
    }
    switch (code) {
      case 'DESCRIPTION_SPAM': return 'Описание содержит запрещённые слова или контакты.';
      case 'VERIFY_TIMEOUT': return 'Проверка заняла слишком долго. Попробуйте ещё раз через минуту.';
      case 'VERIFY_COOLDOWN': return 'Подождите минуту перед повторной попыткой.';
      case 'WRITE_COOLDOWN': return 'Описание можно менять раз в 24 часа.';
      case 'BANNER_COOLDOWN': return 'Баннер можно менять раз в 15 минут.';
      case 'BANNER_URL_INVALID': return 'Ссылка должна начинаться с https://';
      case 'RATE_LIMITED': return 'Слишком много попыток. Подождите немного.';
      case 'BAD_KEY': return 'Ошибка доступа к серверу.';
      default:
        if (/^FUNPAY_SAVE_ERROR/.test(code)) return 'FunPay отклонил создание тестового лота: ' + code;
        return 'Не удалось сохранить (' + code + ')';
    }
  }

  function findCover() {
    let cover = document.querySelector('.profile-cover');
    if (!cover) {
      const header = document.querySelector('.profile-header-cols') || document.querySelector('.profile-header');
      if (header && header.parentNode) {
        cover = document.createElement('div');
        cover.className = 'profile-cover';
        header.parentNode.insertBefore(cover, header);
      }
    }
    return cover;
  }


  // Грузит картинку с прогрессом. onProgress(percentOrNull).
  // Долгий таймаут (90с) — большие гифки на слабом инете успеют.
  function preloadImage(url, onProgress) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok, reason) => { if (!done) { done = true; resolve({ ok, reason }); } };

      // Сначала пробуем XHR (даёт проценты загрузки)
      let gotXhr = false;
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'blob';
        xhr.timeout = 160000;
        xhr.onprogress = (e) => {
          gotXhr = true;
          if (onProgress) {
            if (e.lengthComputable && e.total > 0) onProgress(Math.round((e.loaded / e.total) * 100));
            else onProgress(null);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 400 && xhr.response && /^image\//.test(xhr.response.type || '')) {
            finish(true, null);
          } else if (xhr.status >= 200 && xhr.status < 400 && xhr.response) {
            // сервер не дал content-type image — проверим через <img>
            verifyViaImg();
          } else {
            verifyViaImg();
          }
        };
        xhr.onerror = () => { verifyViaImg(); };      // CORS/hotlink — падаем на <img>
        xhr.ontimeout = () => finish(false, 'timeout');
        xhr.send();
      } catch {
        verifyViaImg();
      }

      // Фолбэк: обычная <img> загрузка (работает даже при CORS-запрете на XHR)
      function verifyViaImg() {
        if (done) return;
        if (onProgress) onProgress(null);
        const img = new Image();
        img.onload = () => finish(true, null);
        img.onerror = () => finish(false, 'load');
        img.src = url;
        // запасной таймаут именно для img-пути
        setTimeout(() => finish(false, 'timeout'), 160000);
      }
    });
  }

  let bannerWatch = null;
  let activeBannerUrl = null;
  let editorMount = null;

  function reattachEditor() {
    if (!editorMount) return;
    const cover = findCover();
    if (!cover) return;
    const img = cover.querySelector(':scope > .profile-cover-img.fxn-cover');
    if (img && !img.querySelector('.fxn-banner-overlay')) {
      const overlay = document.createElement('div');
      overlay.className = 'fxn-banner-overlay';
      overlay.innerHTML = '<span class="fxn-banner-pencil"><i class="fa fa-pen"></i></span>';
      img.appendChild(overlay);
      overlay.addEventListener('click', () => openBannerCatalog(cover, editorMount.profileId, editorMount.state));
    }
  }

  function buildCoverBanner(cover, url) {
    const avatar = cover.querySelector('.avatar');
    let img = cover.querySelector(':scope > .profile-cover-img.fxn-cover');
    if (!img) {
      Array.from(cover.querySelectorAll(':scope > .profile-cover-img, :scope > .profile-cover-container'))
        .forEach((el) => { if (!el.classList.contains('fxn-cover')) el.style.display = 'none'; });
      img = document.createElement('div');
      img.className = 'profile-cover-img fxn-cover';
      cover.insertBefore(img, cover.firstChild);
    }
    img.innerHTML = '';

    const pic = document.createElement('div');
    pic.className = 'fxn-cover-pic';
    if (url) pic.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';

    const gTop = document.createElement('div'); gTop.className = 'fxn-cover-gtop';
    const gBottom = document.createElement('div'); gBottom.className = 'fxn-cover-gbottom';
    const gDark = document.createElement('div'); gDark.className = 'fxn-cover-gdark';

    img.appendChild(pic);
    img.appendChild(gTop);
    img.appendChild(gBottom);
    img.appendChild(gDark);

    if (avatar && avatar.parentElement !== cover) cover.appendChild(avatar);
    cover.setAttribute('data-fxn-banner', url || '');
    cover.classList.add('fxn-cover-host');
    return { img, pic };
  }

  function guardBanner() {
    if (bannerWatch) return;
    let timer = null;
    bannerWatch = new MutationObserver(() => {
      if (!activeBannerUrl) return;
      if (document.body?.classList?.contains('fxn-banner-picker-open')) return;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (!activeBannerUrl) return;
        if (document.body?.classList?.contains('fxn-banner-picker-open')) return;
        const cover = findCover();
        if (!cover) return;
        const pic = cover.querySelector(':scope > .profile-cover-img.fxn-cover .fxn-cover-pic');
        if (!pic || cover.getAttribute('data-fxn-banner') !== activeBannerUrl) {
          buildCoverBanner(cover, activeBannerUrl);
          reattachEditor();
        }
      }, 120);
    });
    bannerWatch.observe(document.body, { childList: true, subtree: true });
  }

  function applyBanner(url) {
    if (!url) return;
    activeBannerUrl = url;
    guardBanner();
    const cover = findCover();
    if (!cover) return;
    const pic = cover.querySelector(':scope > .profile-cover-img.fxn-cover .fxn-cover-pic');
    if (pic && cover.getAttribute('data-fxn-banner') === url) return;
    buildCoverBanner(cover, url);
    reattachEditor();
    console.log('[Foxen PD] banner applied');
  }

  function clearBanner() {
    activeBannerUrl = null;
    const cover = findCover();
    if (!cover) return;
    cover.removeAttribute('data-fxn-banner');
    const pic = cover.querySelector(':scope > .profile-cover-img.fxn-cover .fxn-cover-pic');
    if (pic) pic.style.backgroundImage = '';
  }

  function mountBannerEditor(profileId, session, currentBannerId, lastBannerUpdate, currentBannerUrl) {
    let state = {
      bannerId: currentBannerId || null,
      banner: currentBannerId || null,
      bannerUrl: currentBannerUrl || null,
      lastBannerUpdate: Number(lastBannerUpdate || 0),
      session
    };
    editorMount = { profileId, state };
    
    const tryMount = () => {
      const cover = findCover();
      if (!cover) return;

      let img = cover.querySelector(':scope > .profile-cover-img.fxn-cover');
      if (!img) {
        const r = buildCoverBanner(cover, activeBannerUrl || '');
        img = r.img;
      }

      if (!img.querySelector('.fxn-banner-overlay')) {
        const overlay = document.createElement('div');
        overlay.className = 'fxn-banner-overlay';
        overlay.innerHTML = '<span class="fxn-banner-pencil"><i class="fa fa-pen"></i></span>';
        img.appendChild(overlay);
        overlay.addEventListener('click', () => openBannerCatalog(cover, profileId, state));
        console.log('[Foxen PD] banner editor mounted');
      }
    };

    if (findCover()) tryMount();
    else {
      // Use observer to wait for cover
      const obs = new MutationObserver(() => {
        if (findCover()) { tryMount(); obs.disconnect(); }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  async function isCurrentUserAdmin(profileId) {
    const ADMIN_USER_IDS = ['15508026', '13781813'];
    const ADMIN_USERS = ['vireonshop', 'sanosenpai', 'sano'];
    const ADMIN_FOXEN_IDS = ['FX-000000', 'FX-000001', 'FX-774724', 'FX-15508026'];

    const targetId = String(profileId || profileIdFromUrl() || getMyUserId() || '').trim();
    if (targetId && ADMIN_USER_IDS.includes(targetId)) return true;

    const currentUrlId = String(profileIdFromUrl() || '').trim();
    if (currentUrlId && ADMIN_USER_IDS.includes(currentUrlId)) return true;

    const myId = String(getMyUserId() || '').trim();
    if (myId && ADMIN_USER_IDS.includes(myId)) return true;

    const userHeaderEl = document.querySelector('.user-header h1, .profile-header h1, .tc-user-name, .media-user-name');
    if (userHeaderEl) {
      const uText = userHeaderEl.textContent.trim().toLowerCase();
      if (ADMIN_USERS.includes(uText)) return true;
    }

    try {
      if (typeof window.isFoxenAdmin === 'function') {
        const cached = await storageGet(['foxenUserProfile', 'foxen_user_profile']);
        const prof = cached.foxenUserProfile || cached.foxen_user_profile;
        if (prof && window.isFoxenAdmin(prof)) return true;
      }
    } catch (e) {}

    try {
      const data = await storageGet(['foxenUserProfile', 'foxen_user_profile', 'foxen_user_id', 'fpUser', 'fp_user', 'foxenId']);
      const prof = data.foxenUserProfile || data.foxen_user_profile || {};
      const fid = String(prof.FOXEN_ID || prof.foxen_id || prof.foxenId || data.foxenId || '').toUpperCase();
      const uid = String(prof.FP_USER_ID || prof.fp_user_id || prof.userId || data.foxen_user_id || profileId || '');
      const uname = String(prof.FP_USER || prof.fp_user || prof.username || data.fpUser || data.fp_user || '').toLowerCase();

      if (ADMIN_FOXEN_IDS.includes(fid)) return true;
      if (ADMIN_USER_IDS.includes(uid)) return true;
      if (ADMIN_USERS.includes(uname)) return true;
      if (prof.is_admin || prof.isAdmin) return true;
    } catch (e) {}

    return false;
  }

  async function openBannerCatalog(cover, profileId, state) {
    if (document.querySelector('.fxn-banner-catalog')) return;

    const catalog = await loadCatalog(true);

    const modal = document.createElement('div');
    modal.className = 'fxn-banner-catalog';
    modal.style.position = 'fixed';
    modal.style.bottom = '0';
    modal.style.left = '0';
    modal.style.right = '0';
    modal.style.zIndex = '10000';
    modal.style.display = 'flex';
    modal.style.flexDirection = 'column';
    modal.style.justifyContent = 'flex-end';
    modal.style.alignItems = 'center';
    modal.style.pointerEvents = 'none'; // allow clicking through empty space
    modal.style.background = 'transparent';
    modal.style.opacity = '0';
    modal.style.transition = 'opacity 0.35s ease';

    function resolveFoxenPopupTheme(stored) {
      const root = document.documentElement;
      const attr = root?.getAttribute?.('data-fxn-popup-theme');
      if (attr === 'light' || attr === 'dark' || attr === 'transparent') return attr;
      if (root?.classList?.contains('fxn-popup-theme-light')) return 'light';
      if (root?.classList?.contains('fxn-popup-theme-transparent')) return 'transparent';
      if (root?.classList?.contains('fxn-popup-theme-dark')) return 'dark';
      const savedTheme = stored?.foxenPopupTheme;
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'transparent') return savedTheme;
      if (stored?.foxenTheme?.menuTransparent) return 'transparent';
      return 'dark';
    }

    let storedThemeData = {};
    try {
      storedThemeData = await storageGet(['foxenPopupTheme', 'foxenTheme']);
    } catch (_) {}
    modal.setAttribute('data-fxn-popup-theme', resolveFoxenPopupTheme(storedThemeData));

    let html = `
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,450;9..144,600&family=Inter:wght@400;500;600&display=swap');
        
        .fxn-banner-catalog {
          --fxn-bc-bg: linear-gradient(180deg, rgba(20,20,22,0.96), rgba(10,10,12,0.99));
          --fxn-bc-text: #ffffff;
          --fxn-bc-muted: rgba(255,255,255,0.68);
          --fxn-bc-subtle: rgba(255,255,255,0.45);
          --fxn-bc-border: rgba(255,255,255,0.14);
          --fxn-bc-border-strong: rgba(255,255,255,0.32);
          --fxn-bc-divider: rgba(255,255,255,0.08);
          --fxn-bc-primary-bg: #ffffff;
          --fxn-bc-primary-fg: #0a0a0b;
          --fxn-bc-swatch-bg: #111113;
          --fxn-bc-shadow: 0 30px 80px -20px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.15);
          --fxn-bc-blur: 24px;
          --fxn-bc-handle: rgba(255,255,255,0.24);
          --fxn-bc-scroll-thumb: rgba(255,255,255,0.18);
          --fxn-bc-dot: #c084fc;
          --fxn-bc-link: #c084fc;
          --fxn-bc-hint: #f87171;
          --fxn-bc-selected-ring: rgba(255,255,255,0.22);
          --radius-lg: 22px;
          font-family: 'Inter', -apple-system, sans-serif;
          color: var(--fxn-bc-text);
        }

        .fxn-banner-catalog[data-fxn-popup-theme="light"] {
          --fxn-bc-bg: linear-gradient(180deg, rgba(250,250,252,0.98), rgba(242,243,247,0.99));
          --fxn-bc-text: #14151a;
          --fxn-bc-muted: rgba(20,21,26,0.68);
          --fxn-bc-subtle: rgba(20,21,26,0.48);
          --fxn-bc-border: rgba(0,0,0,0.12);
          --fxn-bc-border-strong: rgba(0,0,0,0.28);
          --fxn-bc-divider: rgba(0,0,0,0.08);
          --fxn-bc-primary-bg: #14151a;
          --fxn-bc-primary-fg: #ffffff;
          --fxn-bc-swatch-bg: #e7e8ee;
          --fxn-bc-shadow: 0 26px 70px -18px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.8);
          --fxn-bc-blur: 20px;
          --fxn-bc-handle: rgba(0,0,0,0.2);
          --fxn-bc-scroll-thumb: rgba(0,0,0,0.2);
          --fxn-bc-dot: #9333ea;
          --fxn-bc-link: #7e22ce;
          --fxn-bc-hint: #dc2626;
          --fxn-bc-selected-ring: rgba(20,21,26,0.18);
        }

        .fxn-banner-catalog[data-fxn-popup-theme="transparent"] {
          --fxn-bc-bg: var(--fxn-menu-bg, rgba(14,14,18,0.52));
          --fxn-bc-text: #f4f4f5;
          --fxn-bc-muted: rgba(244,244,245,0.72);
          --fxn-bc-subtle: rgba(244,244,245,0.5);
          --fxn-bc-border: rgba(255,255,255,0.16);
          --fxn-bc-border-strong: rgba(255,255,255,0.34);
          --fxn-bc-divider: rgba(255,255,255,0.1);
          --fxn-bc-primary-bg: #ffffff;
          --fxn-bc-primary-fg: #0a0a0b;
          --fxn-bc-swatch-bg: rgba(12,12,16,0.55);
          --fxn-bc-shadow: 0 24px 60px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12);
          --fxn-bc-blur: var(--fxn-glass-blur, var(--fxn-menu-blur, 16px));
          --fxn-bc-handle: rgba(255,255,255,0.28);
          --fxn-bc-scroll-thumb: rgba(255,255,255,0.22);
          --fxn-bc-dot: #c084fc;
          --fxn-bc-link: #d8b4fe;
          --fxn-bc-hint: #fca5a5;
          --fxn-bc-selected-ring: rgba(255,255,255,0.28);
        }

        .fxn-bottom-sheet {
          position: relative;
          width: 100%; max-width: 1040px; height: 480px; min-height: 280px; max-height: 94vh;
          margin: 0 20px 20px 20px;
          background: var(--fxn-bc-bg);
          border: 1px solid var(--fxn-bc-border); border-radius: var(--radius-lg);
          backdrop-filter: blur(var(--fxn-bc-blur)) saturate(150%);
          -webkit-backdrop-filter: blur(var(--fxn-bc-blur)) saturate(150%);
          box-shadow: var(--fxn-bc-shadow);
          display: flex; flex-direction: column; overflow: hidden;
          pointer-events: auto;
          color: var(--fxn-bc-text);
          transform: translateZ(0);
          backface-visibility: hidden;
          isolation: isolate;
          contain: layout paint;
        }

        .fxn-warning-modal {
          width: 100%; max-width: 1000px; height: 150px; margin: 0 20px 10px 20px;
          background: var(--fxn-bc-bg);
          border: 1px solid var(--fxn-bc-border);
          border-radius: var(--radius-lg);
          backdrop-filter: blur(var(--fxn-bc-blur)) saturate(150%);
          -webkit-backdrop-filter: blur(var(--fxn-bc-blur)) saturate(150%);
          box-shadow: var(--fxn-bc-shadow);
          display: flex; flex-direction: column; justify-content: center; align-items: center;
          color: var(--fxn-bc-text);
          pointer-events: auto;
          opacity: 0;
          transform: translateY(10px) translateZ(0);
          backface-visibility: hidden;
          isolation: isolate;
          contain: layout paint;
          transition: opacity 0.25s ease, transform 0.25s ease;
        }
        .fxn-warning-modal-title {
          font-family: 'Fraunces', serif; font-size: 18px; font-weight: 600; margin-bottom: 8px; color: var(--fxn-bc-text);
        }
        .fxn-warning-modal-desc {
          font-size: 13px; color: var(--fxn-bc-muted); margin-bottom: 16px; text-align: center; padding: 0 16px;
        }

        /* Верхняя зона изменения размера модального окна (drag resize) */
        .fxn-sheet-resizer {
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 14px;
          cursor: ns-resize;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          touch-action: none;
        }
        .fxn-sheet-resizer::after {
          content: '';
          width: 44px;
          height: 4px;
          border-radius: 4px;
          background: var(--fxn-bc-handle);
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .fxn-sheet-resizer:hover::after,
        .fxn-sheet-resizer.is-resizing::after {
          width: 76px;
          height: 5px;
          background: var(--fxn-bc-dot);
          box-shadow: 0 0 14px rgba(192, 132, 252, 0.75);
        }

        .fxn-sheet-header {
          display: flex; align-items: center; justify-content: space-between;
          padding: 20px 24px; border-bottom: 1px solid var(--fxn-bc-divider);
          flex-shrink: 0;
        }
        .fxn-sheet-header-left { display: flex; align-items: center; gap: 16px; }
        .fxn-sheet-header h1 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 20px; letter-spacing: -0.01em; margin: 0; color: var(--fxn-bc-text); }
        
        .fxn-sheet-actions { display: flex; align-items: center; gap: 12px; }
        .fxn-catalog-hint { font-size: 13px; color: var(--fxn-bc-hint); margin-right: 8px; }
        .fxn-catalog-hint-info { color: var(--fxn-bc-muted); }

        .fxn-btn-ghost {
          font-size: 13px; background: transparent; color: var(--fxn-bc-muted);
          border: 1px solid var(--fxn-bc-border); padding: 8px 16px; border-radius: 100px; cursor: pointer;
          transition: all .2s ease;
        }
        .fxn-btn-ghost:hover { border-color: var(--fxn-bc-border-strong); color: var(--fxn-bc-text); }
        .fxn-btn-primary {
          font-size: 13px; background: var(--fxn-bc-primary-bg); color: var(--fxn-bc-primary-fg); border: none;
          padding: 8px 20px; border-radius: 100px; cursor: pointer; font-weight: 500;
          transition: transform .2s ease, opacity .2s ease;
        }
        .fxn-btn-primary:hover:not(:disabled) { opacity: 0.88; transform: translateY(-1px); }
        .fxn-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

        .fxn-filters {
          display: flex; gap: 12px; row-gap: 6px; flex-wrap: wrap;
          align-items: center; justify-content: space-between;
          padding: 14px 24px; flex-shrink: 0;
          border-bottom: 1px solid var(--fxn-bc-divider);
        }
        .fxn-collection-meta {
          font-size: 13px; color: var(--fxn-bc-muted);
          display: flex; align-items: center; gap: 8px;
        }
        .fxn-collection-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: var(--fxn-bc-dot);
          box-shadow: 0 0 8px rgba(192, 132, 252, 0.7);
          display: inline-block; flex-shrink: 0;
        }
        .fxn-banner-source {
          font-size: 12.5px; color: var(--fxn-bc-muted);
          margin-left: auto; text-align: right; line-height: 1.4;
        }
        .fxn-banner-source a {
          color: var(--fxn-bc-link); text-decoration: none; font-weight: 500;
          border-bottom: 1px solid transparent; transition: border-color .15s ease, opacity .15s ease;
        }
        .fxn-banner-source a:hover { border-bottom-color: currentColor; opacity: 0.88; }

        .fxn-sheet-body { padding: 20px 24px; overflow-y: auto; flex-grow: 1; }
        .fxn-sheet-body::-webkit-scrollbar { width: 6px; }
        .fxn-sheet-body::-webkit-scrollbar-thumb { background: var(--fxn-bc-scroll-thumb); border-radius: 10px; }

        .fxn-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .fxn-swatch {
          position: relative; aspect-ratio: 2.5 / 1; border-radius: 12px;
          border: 1.5px solid var(--fxn-bc-border); cursor: pointer; overflow: hidden;
          transition: border-color .18s ease, transform .18s ease, box-shadow .18s ease;
          background-color: var(--fxn-bc-swatch-bg);
        }
        .fxn-swatch:nth-child(n + 13) {
          content-visibility: auto;
          contain-intrinsic-size: auto none auto 128px;
        }
        .fxn-swatch:hover { transform: translateY(-2px); box-shadow: 0 10px 20px -10px rgba(0,0,0,0.45); border-color: var(--fxn-bc-border-strong); }
        .fxn-swatch.selected { border-color: var(--fxn-bc-text); box-shadow: 0 0 0 2px var(--fxn-bc-selected-ring); }

        .fxn-swatch .check {
          position: absolute; top: 6px; right: 6px; width: 20px; height: 20px; border-radius: 50%;
          background: var(--fxn-bc-primary-bg); color: var(--fxn-bc-primary-fg);
          display: flex; align-items: center; justify-content: center;
          opacity: 0; transform: scale(0.6); transition: all .2s cubic-bezier(.34,1.56,.64,1);
        }
        .fxn-swatch.selected .check { opacity: 1; transform: scale(1); }
        .fxn-swatch .check svg { width: 10px; height: 10px; }

        .fxn-swatch .label {
          position: absolute; left: 8px; bottom: 6px; font-size: 11px; font-weight: 500;
          color: rgba(255,255,255,0.95); background: rgba(10,10,14,0.72);
          padding: 4px 10px; border-radius: 100px; opacity: 0; transition: opacity .18s ease; pointer-events: none;
        }
        .fxn-swatch:hover .label, .fxn-swatch.selected .label { opacity: 1; }

      </style>
      <div class="fxn-bottom-sheet" role="dialog" aria-modal="true" aria-label="Выбор баннера профиля">
        <div class="fxn-sheet-resizer" title="Потяните вверх или вниз для изменения размера окна"></div>
        <div class="fxn-sheet-header">
          <div class="fxn-sheet-header-left">
            <h1>Баннер профиля</h1>
          </div>
          <div class="fxn-sheet-actions">
            <span class="fxn-catalog-hint"></span>
            <button class="fxn-btn-ghost fxn-catalog-cancel">Отмена</button>
            <button class="fxn-btn-primary fxn-catalog-save" disabled>Сохранить баннер</button>
          </div>
        </div>

        <div class="fxn-filters">
          <span class="fxn-collection-meta">
            <span class="fxn-collection-dot"></span>
            <span>Коллекция: <b>${catalog.banners.length}</b> баннеров</span>
          </span>
          <span class="fxn-banner-source">Мы берём баннеры из канала <a href="https://t.me/nekomacore" target="_blank" rel="noopener noreferrer">nekomacore</a></span>
        </div>

        <div class="fxn-sheet-body">
          <div class="fxn-grid">
            ${catalog.banners.map((b) => {
              const catStr = Array.isArray(b.category) ? b.category.join(', ') : (b.category || '');
              return `
              <div class="fxn-swatch fxn-banner-item ${state.bannerId === b.id ? 'selected' : ''}" data-id="${b.id}" data-cat="${catStr}" data-url="${b.url}" data-name="${b.title}">
                <img src="${b.preview || b.url}" loading="lazy" decoding="async" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; border-radius: inherit;" />
                <span class="label">${b.title}</span>
                <span class="check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg></span>
              </div>
            `;}).join('')}
            ${catalog.banners.length === 0 ? '<div style="grid-column: 1 / -1; text-align: center; color: var(--fxn-bc-subtle); padding: 40px;">Каталог пуст</div>' : ''}
          </div>
        </div>
      </div>
    `;
    modal.innerHTML = html;
    document.body.classList.add('fxn-banner-picker-open');
    document.body.appendChild(modal);
    modal.querySelectorAll('.fxn-banner-item').forEach((item) => {
      const img = item.querySelector('img');
      const fullUrl = item.getAttribute('data-url');
      if (img && fullUrl) {
        img.addEventListener('error', () => {
          if (img.dataset.fxnFallbackApplied === '1') return;
          img.dataset.fxnFallbackApplied = '1';
          if (img.src !== fullUrl) img.src = fullUrl;
        });
      }
    });
    requestAnimationFrame(() => {
      modal.style.opacity = '1';
    });

    const closeBtn = modal.querySelector('.fxn-catalog-close');
    const cancelBtn = modal.querySelector('.fxn-catalog-cancel');
    const saveBtn = modal.querySelector('.fxn-catalog-save');
    const hint = modal.querySelector('.fxn-catalog-hint');
    const catBtns = modal.querySelectorAll('.fxn-cat-btn');
    const items = modal.querySelectorAll('.fxn-banner-item');

    let selectedId = null;
    let selectedUrl = null;

    // Check cooldown on open (disabled for admins)
    const isAdmin = await isCurrentUserAdmin(profileId);
    const now = Date.now();
    const clampBannerTs = (rawTs) => {
      const ts = Number(rawTs) || 0;
      if (!ts) return 0;
      if (ts > now + 5000) {
        const shift = Math.round((ts - now) / 3600000) * 3600000;
        const fixed = shift > 0 ? ts - shift : now;
        return Math.min(fixed, now);
      }
      return Math.min(ts, now);
    };
    const lastUpdate = clampBannerTs(state.lastBannerUpdate);
    const cooldownMs = 25 * 60 * 1000; // 25 минут строго по правилам защиты
    // Читаем сохраненный таймстемп последнего обновления баннера из storage
    let storedLastBannerUpdate = 0;
    try {
      const st = await storageGet(['fxn_last_banner_update_ts']);
      if (st && st.fxn_last_banner_update_ts) storedLastBannerUpdate = clampBannerTs(st.fxn_last_banner_update_ts);
    } catch (_) {}
    const effectiveLastUpdate = Math.max(lastUpdate, storedLastBannerUpdate);
    const timePassed = effectiveLastUpdate > 0 ? Math.max(0, now - effectiveLastUpdate) : Infinity;
    let isOnCooldown = !isAdmin && (timePassed < cooldownMs);
    
    if (isOnCooldown) {
      const remaining = Math.min(cooldownMs, cooldownMs - timePassed);
      const m = Math.ceil(remaining / (60 * 1000));
      hint.textContent = `Баннер можно менять раз в 25 минут. Осталось: ${m} мин.`;
    } else if (isAdmin) {
      hint.innerHTML = '<span style="color:var(--fxn-bc-link); font-weight:500;">⚡ Режим администратора: без задержки</span>';
    }

    function getPic() {
      const cv = findCover();
      if (!cv) return null;
      let img = cv.querySelector(':scope > .profile-cover-img.fxn-cover');
      if (!img) { const r = buildCoverBanner(cv, getBannerUrl(state.bannerId, state.bannerUrl) || ''); img = r.img; }
      return img.querySelector('.fxn-cover-pic');
    }

    function showPreview(url) {
      const pic = getPic();
      if (pic) {
        if (pic.getAttribute('data-prevbackup') == null) {
          pic.setAttribute('data-prevbackup', pic.style.backgroundImage || '');
        }
        pic.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
      }
    }

    function clearPreview() {
      const cv = findCover();
      const pic = cv && cv.querySelector(':scope > .profile-cover-img.fxn-cover .fxn-cover-pic');
      if (pic && pic.getAttribute('data-prevbackup') != null) {
        pic.style.backgroundImage = pic.getAttribute('data-prevbackup');
        pic.removeAttribute('data-prevbackup');
      }
    }
    
    // Initialize preview
    clearPreview();

    // Live theme sync with Foxen popup window (light / dark / transparent)
    const applyModalTheme = (stored) => {
      modal.setAttribute('data-fxn-popup-theme', resolveFoxenPopupTheme(stored));
    };
    const themeObserver = new MutationObserver(() => applyModalTheme());
    try {
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-fxn-popup-theme', 'class']
      });
    } catch (_) {}
    const storageApi = (typeof browser !== 'undefined' ? browser : chrome).storage;
    const onThemeStorageChanged = (changes, area) => {
      if (area !== 'local') return;
      if (changes.foxenPopupTheme || changes.foxenTheme) {
        applyModalTheme({
          foxenPopupTheme: changes.foxenPopupTheme?.newValue,
          foxenTheme: changes.foxenTheme?.newValue
        });
      }
    };
    try { storageApi?.onChanged?.addListener(onThemeStorageChanged); } catch (_) {}

    let onPointerMoveRef = null;
    let onPointerUpRef = null;

    function closeModal() {
      try { themeObserver.disconnect(); } catch (_) {}
      try { storageApi?.onChanged?.removeListener(onThemeStorageChanged); } catch (_) {}
      if (onPointerMoveRef) window.removeEventListener('pointermove', onPointerMoveRef);
      if (onPointerUpRef) {
        window.removeEventListener('pointerup', onPointerUpRef);
        window.removeEventListener('pointercancel', onPointerUpRef);
      }
      document.body.classList.remove('fxn-banner-picker-open');
      modal.style.opacity = '0';
      if (modal.children[0]) modal.children[0].style.transform = 'translateY(10px) translateZ(0)';
      setTimeout(() => modal.remove(), 250);
    }

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);

    // Интерактивное изменение высоты модального окна (drag resize)
    const sheet = modal.querySelector('.fxn-bottom-sheet');
    const resizer = modal.querySelector('.fxn-sheet-resizer');

    // Восстановление ранее сохраненной пользователем высоты окна
    try {
      const savedH = localStorage.getItem('fxn_banner_sheet_height');
      if (savedH) {
        const val = parseInt(savedH, 10);
        if (val >= 280 && val <= window.innerHeight * 0.94) {
          sheet.style.height = `${val}px`;
        }
      }
    } catch (_) {}

    if (resizer && sheet) {
      let isDragging = false;
      let startY = 0;
      let startH = 0;

      const onPointerDown = (e) => {
        isDragging = true;
        startY = e.clientY;
        startH = sheet.getBoundingClientRect().height;
        resizer.classList.add('is-resizing');
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'ns-resize';
        if (typeof resizer.setPointerCapture === 'function') {
          resizer.setPointerCapture(e.pointerId);
        }
      };

      const onPointerMove = (e) => {
        if (!isDragging) return;
        const deltaY = startY - e.clientY; // тянем вверх -> окно растет
        const minH = 280;
        const maxH = Math.floor(window.innerHeight * 0.94);
        const newH = Math.max(minH, Math.min(maxH, startH + deltaY));
        sheet.style.height = `${newH}px`;
      };

      const onPointerUp = (e) => {
        if (!isDragging) return;
        isDragging = false;
        resizer.classList.remove('is-resizing');
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        try {
          const finalH = Math.round(sheet.getBoundingClientRect().height);
          localStorage.setItem('fxn_banner_sheet_height', String(finalH));
        } catch (_) {}
      };

      onPointerMoveRef = onPointerMove;
      onPointerUpRef = onPointerUp;
      resizer.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }



    // Items
    items.forEach(item => {
      item.addEventListener('click', () => {
        const warning = document.querySelector('.fxn-warning-modal');
        if (warning) {
          warning.style.opacity = '0';
          warning.style.transform = 'translateY(10px)';
          setTimeout(() => warning.remove(), 300);
        }

        items.forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        selectedId = item.getAttribute('data-id');
        selectedUrl = item.getAttribute('data-url');
        saveBtn.disabled = isOnCooldown || selectedId === state.bannerId;
        showPreview(selectedUrl);
        hint.innerHTML = '<span class="fxn-catalog-hint-info">Выбрано: ' + item.getAttribute('data-name') + '</span>';
      });
    });

    saveBtn.addEventListener('click', async () => {
      if (!selectedId) return;

      if (document.querySelector('.fxn-warning-modal')) return;

      const warning = document.createElement('div');
      warning.className = 'fxn-warning-modal';

      warning.innerHTML = `
        <div class="fxn-warning-modal-title">Сохранить баннер?</div>
        <div class="fxn-warning-modal-desc">Новый баннер будет виден всем посетителям вашего профиля.</div>
        <div style="display: flex; gap: 12px;">
          <button class="fxn-btn-ghost fxn-warn-cancel">Отмена</button>
          <button class="fxn-btn-primary fxn-warn-confirm">Да, сохранить</button>
        </div>
      `;

      modal.insertBefore(warning, modal.children[0]);

      requestAnimationFrame(() => {
        warning.style.opacity = '1';
        warning.style.transform = 'translateY(0)';
      });

      const wCancel = warning.querySelector('.fxn-warn-cancel');
      const wConfirm = warning.querySelector('.fxn-warn-confirm');

      wCancel.addEventListener('click', () => {
        warning.style.opacity = '0';
        warning.style.transform = 'translateY(10px)';
        setTimeout(() => warning.remove(), 300);
      });

      wConfirm.addEventListener('click', async () => {
        warning.style.opacity = '0';
        setTimeout(() => warning.remove(), 300);

        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="fxn-btn-dots"><i></i><i></i><i></i></span>';
        
        try {
          let session = state.session || (await loadSession(profileId));
          if (!session || session.funpayUserId !== profileId) {
            hint.textContent = 'Подтверждаем аккаунт...';
            session = await runVerification(profileId);
            state.session = session;
          }
          hint.textContent = 'Сохраняем...';
          
          let res;
          try {
            res = await serverSaveBanner(session.token, selectedId, selectedUrl);
          } catch (e) {
            if (e.httpStatus === 401) {
              console.log('[Foxen PD] Banner session expired, re-verifying...');
              hint.textContent = 'Подтверждаем владение аккаунтом...';
              session = await runVerification(profileId);
              state.session = session;
              
              for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                  res = await serverSaveBanner(session.token, selectedId, selectedUrl);
                  break;
                } catch (e2) {
                  if (e2.httpStatus === 401 && attempt < 3) {
                    await new Promise(r => setTimeout(r, 2000));
                  } else {
                    throw e2;
                  }
                }
              }
            } else {
              throw e;
            }
          }

          const finalBannerId = (res && res.bannerId) || selectedId;
          const finalBannerUrl = (res && res.bannerUrl) || selectedUrl;
          clearPreview();
          applyBanner(finalBannerUrl);
          state.bannerId = finalBannerId;
          state.banner = finalBannerId;
          state.bannerUrl = finalBannerUrl;
          state.lastBannerUpdate = (res && res.lastBannerUpdate) || Date.now();
          
          if (isAdmin) {
            try { await storageRemove(['fxn_last_banner_update_ts']); } catch (_) {}
          } else {
            await storageSet({ fxn_last_banner_update_ts: state.lastBannerUpdate });
          }
          if (_publicProfilesRegistry && _publicProfilesRegistry.by_fp_id) {
            if (!_publicProfilesRegistry.by_fp_id[String(profileId)]) {
              _publicProfilesRegistry.by_fp_id[String(profileId)] = {};
            }
            _publicProfilesRegistry.by_fp_id[String(profileId)].banner_id = finalBannerId;
            _publicProfilesRegistry.by_fp_id[String(profileId)].banner_url = finalBannerUrl;
            _publicProfilesRegistry.by_fp_id[String(profileId)].updated_at = new Date(state.lastBannerUpdate).toISOString();
          }

          const cur = await cacheRead(profileId);
          await cacheWrite(profileId, Object.assign({}, cur, { bannerId: finalBannerId, bannerUrl: finalBannerUrl, lastBannerUpdate: state.lastBannerUpdate }));
          triggerGitHubBannerSync().catch(() => {});
          
          toast('Баннер успешно обновлён', false);
          closeModal();
        } catch (e) {
          console.error('[Foxen PD] banner save failed:', e);
          hint.textContent = humanError(e && e.message);
          saveBtn.disabled = false;
          saveBtn.innerHTML = 'Сохранить';
        }
      });
    });
  }

  let mounted = false;

  async function isProfileDisabled() {
    try {
      const data = await storageGet(['foxenDisabledFeatures']);
      const list = Array.isArray(data.foxenDisabledFeatures) ? data.foxenDisabledFeatures : [];
      return list.includes('profile_descriptions');
    } catch {
      return false;
    }
  }

  function unmount() {
    mounted = false;

    if (bannerWatch) {
      bannerWatch.disconnect();
      bannerWatch = null;
    }
    activeBannerUrl = null;
    editorMount = null;

    const cover = findCover();
    if (cover) {
      cover.classList.remove('fxn-cover-host');
      cover.removeAttribute('data-fxn-banner');

      const customCoverImg = cover.querySelector(':scope > .profile-cover-img.fxn-cover');
      if (customCoverImg) customCoverImg.remove();

      const overlay = cover.querySelector('.fxn-banner-overlay');
      if (overlay) overlay.remove();

      Array.from(cover.querySelectorAll(':scope > .profile-cover-img, :scope > .profile-cover-container'))
        .forEach((el) => {
          if (!el.classList.contains('fxn-cover')) el.style.display = '';
        });
    }

    document.body?.classList?.remove('fxn-banner-picker-open');
    document.querySelector('.fxn-banner-catalog')?.remove();
    document.querySelector('.fxn-banner-vignette')?.remove();
    document.querySelector('.fxn-banner-modal')?.remove();

    const card = document.querySelector('.container.profile-header');
    const profile = card && card.querySelector(':scope > .profile');

    if (card) {
      card.classList.remove(CARD);
    }

    if (profile) {
      profile.classList.remove('fxn-profile-body');

      const identity = profile.querySelector('.' + IDENTITY);
      if (identity) identity.remove();

      const rBlock = profile.querySelector('.fxn-profile-rating');
      if (rBlock) rBlock.remove();

      const ratingCol = profile.querySelector('.profile-header-col-rating');
      if (ratingCol) ratingCol.style.display = '';

      const meta = profile.querySelector('.' + META);
      if (meta) {
        const cols = meta.querySelector('.profile-header-cols');
        if (cols) profile.appendChild(cols);
        meta.remove();
      }

      const legacyRow = profile.querySelector('.' + ROW);
      if (legacyRow) legacyRow.remove();
    }

    const pdRoot = document.querySelector('.' + ROOT);
    if (pdRoot) pdRoot.remove();

    const styles = document.getElementById('fxn-pd-styles');
    if (styles) styles.remove();
  }

  async function mount() {
    const profileId = profileIdFromUrl();
    if (profileId === null) return;
    if (await isProfileDisabled()) {
      unmount();
      return;
    }
    if (mounted) return;
    if (document.querySelector('.' + ROOT)) {
      mounted = true;
      ensureProfileLayout(document.querySelector('.' + ROOT));
      return;
    }

    console.log('[Foxen PD] mount() start, waiting for anchor…');
    const anchor = (await waitFor('.profile-header-cols', 10000))
      || document.querySelector('.profile-header')
      || document.querySelector('.profile-data-container');
    console.log('[Foxen PD] anchor found:', !!anchor, anchor && anchor.className);
    if (!anchor) return;
    if (profileIdFromUrl() !== profileId) return;
    if (document.querySelector('.' + ROOT)) {
      mounted = true;
      ensureProfileLayout(document.querySelector('.' + ROOT));
      return;
    }

    injectStyles();
    mounted = true;
    const root = buildRoot(anchor);
    renderLoading(root);
    console.log('[Foxen PD] mounted, profileId=', profileId);

    const myId = getMyUserId();
    const isOwn = myId !== null && myId === profileId;
    console.log('[Foxen PD] myId=', myId, 'isOwn=', isOwn);

    // Preload catalog early
    await loadCatalog();

    let description = null;
    let bannerId = null;
    let bannerUrl = null;
    let lastDescUpdate = 0;
    let lastBannerUpdate = 0;
    const cached = await cacheRead(profileId);
    console.log('[Foxen PD] cache:', cached);
    if (cached && (cached.description || cached.bannerId || cached.bannerUrl)) {
      description = cached.description;
      bannerId = cached.bannerId;
      bannerUrl = cached.bannerUrl || null;
      lastDescUpdate = cached.lastDescUpdate || 0;
      lastBannerUpdate = cached.lastBannerUpdate || 0;
    }

    const session = await loadSession(profileId);

    const initialBannerUrl = getBannerUrl(bannerId, bannerUrl);
    if (initialBannerUrl) applyBanner(initialBannerUrl);
    if (isOwn) {
      mountBannerEditor(profileId, session, bannerId, lastBannerUpdate, initialBannerUrl);
    } else {
      editorMount = null;
      const overlay = document.querySelector('.fxn-banner-overlay');
      if (overlay) overlay.remove();
    }

    if (description || isOwn) {
      renderView(root, { funpayUserId: profileId, isOwn, description, bannerId, bannerUrl: initialBannerUrl, lastBannerUpdate, session, lastDescUpdate });
    }

    // Stale-while-revalidate: always fetch fresh profile data from FoxenWorkers
    console.log('[Foxen PD] revalidating from server…');
    const fresh = await withTimeout(serverGetProfile(profileId), 8000, null);
    if (profileIdFromUrl() !== profileId) return;
    if (fresh) {
      console.log('[Foxen PD] server profile:', fresh);
      const nextDesc = fresh.description || null;
      const nextBannerId = fresh.bannerId || null;
      const nextBannerUrl = getBannerUrl(nextBannerId, fresh.bannerUrl || null);
      const nextLastDesc = fresh.lastDescUpdate || 0;
      const nextLastBanner = fresh.lastBannerUpdate || 0;

      const changed =
        nextDesc !== description ||
        nextBannerId !== bannerId ||
        nextBannerUrl !== initialBannerUrl ||
        nextLastDesc !== lastDescUpdate ||
        nextLastBanner !== lastBannerUpdate;

      description = nextDesc;
      bannerId = nextBannerId;
      bannerUrl = nextBannerUrl;
      lastDescUpdate = nextLastDesc;
      lastBannerUpdate = nextLastBanner;

      await cacheWrite(profileId, {
        description: nextDesc,
        bannerId: nextBannerId,
        bannerUrl: fresh.bannerUrl || nextBannerUrl || null,
        lastDescUpdate: nextLastDesc,
        lastBannerUpdate: nextLastBanner
      });

      if (editorMount && editorMount.profileId === profileId && editorMount.state) {
        editorMount.state.bannerId = bannerId;
        editorMount.state.banner = bannerId;
        editorMount.state.bannerUrl = nextBannerUrl;
        editorMount.state.lastBannerUpdate = lastBannerUpdate;
      }

      if (changed) {
        if (nextBannerUrl) {
          applyBanner(nextBannerUrl);
        } else {
          clearBanner();
        }
      }
    }

    if (!description && !isOwn) {
      console.log('[Foxen PD] empty + not own → removing block');
      ensureProfileLayout(null);
      root.remove();
      return;
    }
    console.log('[Foxen PD] rendering view, isOwn=', isOwn);
    renderView(root, { funpayUserId: profileId, isOwn, description, bannerId, bannerUrl, lastBannerUpdate, session, lastDescUpdate });
  }

  function checkNav(getLast, setLast) {
    if (location.pathname !== getLast()) {
      setLast(location.pathname);
      mounted = false;
      editorMount = null;
      const overlay = document.querySelector('.fxn-banner-overlay');
      if (overlay) overlay.remove();
      mount();
    }
  }

  async function earlyBanner() {
    if (await isProfileDisabled()) return;
    const profileId = profileIdFromUrl();
    if (profileId === null) return;
    const cached = await cacheRead(profileId);
    if (cached && (cached.bannerId || cached.bannerUrl)) {
      await loadCatalog();
      const bannerUrl = getBannerUrl(cached.bannerId, cached.bannerUrl);
      if (!bannerUrl) return;
      if (await isProfileDisabled()) return;
      injectStyles();
      const tryApply = async (n) => {
        if (await isProfileDisabled()) { unmount(); return; }
        const cover = findCover();
        if (cover) {
          cover.classList.add('fxn-cover-host');
          applyBanner(bannerUrl);
          ensureProfileLayout(null);
          return;
        }
        if (n > 0) setTimeout(() => tryApply(n - 1), 40);
      };
      tryApply(120);
    }
  }

  function boot() {
    console.log('[Foxen PD] feature loaded, path=', location.pathname);
    earlyBanner();
    mount();
    let lastPath = location.pathname;
    const get = () => lastPath, set = (p) => { lastPath = p; };
    window.addEventListener('popstate', () => checkNav(get, set));
    window.addEventListener('hashchange', () => checkNav(get, set));
    document.addEventListener('click', () => setTimeout(() => checkNav(get, set), 300), true);

    const storageApi = (typeof browser !== 'undefined' && browser.storage) ? browser.storage : (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage : null);
    if (storageApi && storageApi.onChanged) {
      storageApi.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes.foxenDisabledFeatures) return;
        const disabled = Array.isArray(changes.foxenDisabledFeatures.newValue)
          ? changes.foxenDisabledFeatures.newValue : [];
        if (disabled.includes('profile_descriptions')) {
          unmount();
        } else {
          mounted = false;
          mount();
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
