// content/features/nickname_fx_renderer.js
// =============================================================================
// FOXEN - ZERO-SPAM GPU-COMPOSITOR NICKNAME EFFECTS RENDERER FOR FUNPAY
//  • Zero <canvas> elements in DOM, Zero requestAnimationFrame loops
//  • Single bulk ETag/304 sync from GET https://api.foxen.cc/api/nicknames/all
//  • Cross-tab chrome.storage.local lock + 10-minute TTL
//  • 100% O(1) in-memory lookup on offer tables, chats, orders & profiles
// =============================================================================

(function () {
    'use strict';

    if (typeof window === 'undefined' || !window.location.hostname.includes('funpay.com')) return;

    const FX_API_URL = 'https://api.foxen.cc/api/nicknames/all';
    const FALLBACK_REGISTRY_URL = 'https://raw.githubusercontent.com/SanoSenpay/Foxen/data/effects.json';
    const STORAGE_KEY = 'fxn_nicknames_v2';
    const LOCK_KEY = 'fxn_nicknames_v2_lock';
    const REGISTRY_TTL_MS = 10 * 60 * 1000; // 10 minutes
    const LOCK_LEASE_MS = 15 * 1000; // 15 seconds cross-tab lock

    const cleanUser = (u) => String(u || '').toLowerCase().replace(/[\s_\-]+/g, '').trim();

    let registryN = {}; // fp_user_id -> compact effect ("01" or "01:rrggbb,...")
    let registryB = {}; // fp_user_id -> lot banner ("banner1" .. "banner80")
    let registryA = {}; // clean_username -> fp_user_id
    let registryE = {}; // fp_user_id -> custom emoji
    let registryEtag = null;
    let lastRegistryFetchTime = 0;

    let myFoxenEffect = null;
    let myFoxenEffectCleared = false;
    let myFoxenEmoji = null;
    let myUsername = null;
    let myUserId = null;

    let fxObserver = null;
    const mountedNodes = new Map(); // hostEl -> { maskKey }

    const emojiDataUrlCache = new Map();

    // Seed with bundled defaults so founder badges paint immediately
    registryN = {
        '13781813': '91:0071e3,a855f7,f43f5e',
        '15508026': '51'
    };
    registryA = {
        sanosenpai: '13781813',
        foxenteam: '13781813',
        vireonshop: '15508026'
    };

    function getExtStorage() {
        const api = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        return api?.storage?.local || null;
    }

    function normalizeLotBannerId(raw) {
        if (!raw) return null;
        const s = String(raw).trim().toLowerCase();
        if (!s || s === 'none' || s === 'null' || s === 'off' || s === 'clear') return null;
        const m = s.match(/^(?:banner)?(\d{1,2})$/);
        if (!m) return null;
        const n = parseInt(m[1], 10);
        if (!Number.isFinite(n) || n < 1 || n > 80) return null;
        return `banner${n}`;
    }

    function proxiedApiFetch(url, options = {}) {
        const extApi = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        if (extApi?.runtime?.sendMessage) {
            return new Promise((resolve, reject) => {
                try {
                    extApi.runtime.sendMessage({ action: 'fxnFetchProxy', url, options }, (res) => {
                        if (extApi.runtime.lastError || !res) {
                            fetch(url, options).then(resolve).catch(reject);
                            return;
                        }
                        if (res.error) {
                            resolve({
                                ok: false,
                                status: res.status || 0,
                                headers: new Headers(res.headers || {}),
                                json: async () => null,
                                text: async () => ''
                            });
                            return;
                        }
                        resolve({
                            ok: Boolean(res.ok),
                            status: res.status || (res.ok ? 200 : 500),
                            headers: new Headers(res.headers || {}),
                            text: async () => res.text || '',
                            json: async () => {
                                try { return JSON.parse(res.text); } catch (_) { return null; }
                            }
                        });
                    });
                } catch (_) {
                    fetch(url, options).then(resolve).catch(reject);
                }
            });
        }
        return fetch(url, options);
    }

    function applyCompactRegistryData(data, etag, ts) {
        if (!data || typeof data !== 'object') return false;
        const fx = window.FOXEN_NICKNAME_FX;
        if (!fx) return false;

        let changed = false;
        let bannersChanged = false;
        const nextN = {};
        const nextB = {};
        const nextA = {};
        const nextE = {};

        // Compact v2 shape: { v: 2, n: {}, b?: {}, a: {}, e?: {} }
        if ((data.n && typeof data.n === 'object') || (data.b && typeof data.b === 'object')) {
            if (data.n && typeof data.n === 'object') {
                for (const [id, rawVal] of Object.entries(data.n)) {
                    const encoded = fx.encodeCompactEffect(rawVal);
                    if (encoded) nextN[String(id).trim()] = encoded;
                }
            }
            if (data.b && typeof data.b === 'object') {
                for (const [id, rawBanner] of Object.entries(data.b)) {
                    const norm = normalizeLotBannerId(rawBanner);
                    if (norm) nextB[String(id).trim()] = norm;
                }
            }
            if (data.a && typeof data.a === 'object') {
                for (const [alias, id] of Object.entries(data.a)) {
                    const aKey = cleanUser(alias);
                    const idStr = String(id || '').trim();
                    if (aKey && idStr) nextA[aKey] = idStr;
                }
            }
            if (data.e && typeof data.e === 'object') {
                for (const [id, em] of Object.entries(data.e)) {
                    if (typeof em === 'string' && em.trim()) nextE[String(id).trim()] = em.trim();
                }
            }
        } else {
            // Fallback: legacy effects.json shape { registry / users }
            const reg = data.registry || data.users;
            if (reg && typeof reg === 'object') {
                for (const [k, item] of Object.entries(reg)) {
                    if (!item || typeof item !== 'object') continue;
                    const id = String(item.fp_user_id || (/^\d+$/.test(k) ? k : '')).trim();
                    const encoded = item.effect ? fx.encodeCompactEffect(item.effect) : null;
                    if (id && encoded) nextN[id] = encoded;
                    if (id && item.emoji) nextE[id] = item.emoji;
                    const aKey = cleanUser(item.username || (!/^\d+$/.test(k) ? k : ''));
                    if (aKey && id) nextA[aKey] = id;
                }
            }
        }

        if (JSON.stringify(registryN) !== JSON.stringify(nextN) || JSON.stringify(registryA) !== JSON.stringify(nextA)) {
            changed = true;
        }
        if (JSON.stringify(registryB) !== JSON.stringify(nextB) || JSON.stringify(registryA) !== JSON.stringify(nextA)) {
            bannersChanged = true;
        }
        if (Object.keys(nextN).length > 0 || Object.keys(nextB).length > 0 || (data.v === 2 && data.n)) {
            registryN = nextN;
            registryB = nextB;
            registryA = nextA;
            registryE = nextE;
        }
        if (etag) registryEtag = etag;
        if (ts) lastRegistryFetchTime = ts;
        return { changed, bannersChanged };
    }

    async function loadStoredRegistry() {
        const storage = getExtStorage();
        if (!storage) return;
        try {
            const res = await new Promise((resolve) => storage.get([STORAGE_KEY], resolve));
            const entry = res?.[STORAGE_KEY];
            if (entry?.data) {
                applyCompactRegistryData(entry.data, entry.etag || null, Number(entry.ts || 0));
            }
        } catch (_) {}
    }

    async function tryAcquireFetchLock() {
        const storage = getExtStorage();
        if (!storage) return true;
        const now = Date.now();
        try {
            const res = await new Promise((resolve) => storage.get([LOCK_KEY], resolve));
            const lockTs = Number(res?.[LOCK_KEY] || 0);
            if (lockTs && now - lockTs < LOCK_LEASE_MS) return false;
            await new Promise((resolve) => storage.set({ [LOCK_KEY]: now }, resolve));
            return true;
        } catch (_) {
            return true;
        }
    }

    async function releaseFetchLock() {
        const storage = getExtStorage();
        if (!storage) return;
        try {
            await new Promise((resolve) => storage.remove([LOCK_KEY], resolve));
        } catch (_) {}
    }

    function persistRegistryLocal() {
        const storage = getExtStorage();
        if (!storage) return;
        storage.set({
            [STORAGE_KEY]: {
                ts: lastRegistryFetchTime || Date.now(),
                etag: registryEtag,
                data: { v: 2, n: registryN, b: registryB, a: registryA, e: registryE }
            }
        });
    }

    async function syncGlobalRegistry(force = false) {
        const now = Date.now();
        if (!force && lastRegistryFetchTime && now - lastRegistryFetchTime < REGISTRY_TTL_MS) {
            return;
        }
        if (!force && !(await tryAcquireFetchLock())) {
            return;
        }

        try {
            const headers = {};
            if (!force && registryEtag) headers['If-None-Match'] = registryEtag;
            const reqUrl = force ? `${FX_API_URL}?fresh=1&_t=${now}` : FX_API_URL;
            const res = await proxiedApiFetch(reqUrl, { headers, cache: 'no-cache' });

            if (res.status === 304) {
                lastRegistryFetchTime = Date.now();
                persistRegistryLocal();
                return;
            }

            if (res.ok) {
                const data = await res.json();
                const etag = res.headers?.get?.('ETag') || registryEtag;
                const { changed, bannersChanged } = applyCompactRegistryData(data, etag, Date.now()) || {};
                persistRegistryLocal();

                // Keep local effect synced with the authoritative server registry so stale local cache
                // never overrides a newly saved effect on offer tables.
                const info = getMyFunPayInfo();
                const uid = info.id || myUserId;
                const cln = cleanUser(info.name || myUsername);
                let restoredOwn = false;
                if (uid && registryN[String(uid)] && registryN[String(uid)] !== myFoxenEffect) {
                    myFoxenEffect = registryN[String(uid)];
                    myFoxenEffectCleared = false;
                    restoredOwn = true;
                    const storage = getExtStorage();
                    if (storage) {
                        const toSet = {
                            fxn_my_nickname_effect: myFoxenEffect,
                            fxn_my_nickname_effect_cleared: false
                        };
                        if (cln) toSet[`fxn_effect_${cln}`] = myFoxenEffect;
                        storage.set(toSet);
                    }
                }

                if (changed || restoredOwn) reapplyAllEffects();
                if (bannersChanged && typeof window.__foxenApplyLotBanners === 'function') {
                    window.__foxenApplyLotBanners();
                }
                return;
            }
        } catch (err) {
            console.debug('[Foxen Nickname FX] Bulk API sync failed, trying static fallback:', err);
        } finally {
            await releaseFetchLock();
        }

        // Static GitHub fallback ONLY if api.foxen.cc failed
        try {
            const fbRes = await proxiedApiFetch(FALLBACK_REGISTRY_URL, { cache: 'no-cache' });
            if (fbRes.ok) {
                const fbData = await fbRes.json();
                const resState = applyCompactRegistryData(fbData, null, Date.now());
                if (resState?.changed) reapplyAllEffects();
            }
        } catch (_) {}
    }

    function lookupUserEffect(username, userId) {
        const cln = cleanUser(username);
        const idFromAlias = cln ? registryA[cln] : null;
        const resolvedId = (userId && (registryN[String(userId)] || registryE[String(userId)]))
            ? String(userId)
            : (idFromAlias || (userId ? String(userId) : null));
        if (!resolvedId) return null;
        const compact = registryN[resolvedId] || null;
        const emoji = registryE[resolvedId] || null;
        if (!compact && !emoji) return null;
        return { compact, emoji };
    }

    function lookupUserLotBanner(username, userId) {
        const idStr = userId ? String(userId).trim() : null;
        if (idStr && registryB[idStr]) return registryB[idStr];
        const cln = cleanUser(username);
        const idFromAlias = cln ? registryA[cln] : null;
        if (idFromAlias && registryB[idFromAlias]) return registryB[idFromAlias];
        return null;
    }

    function applyLocalLotBanner(bannerId) {
        const norm = normalizeLotBannerId(bannerId);
        const info = getMyFunPayInfo();
        const uid = info.id || myUserId;
        const cln = cleanUser(info.name || myUsername);
        if (uid) {
            if (norm) registryB[String(uid)] = norm;
            else delete registryB[String(uid)];
            if (cln) registryA[cln] = String(uid);
        }
        persistRegistryLocal();
        const storage = getExtStorage();
        if (storage) {
            storage.set({ fxn_my_lot_banner: norm || 'none' });
        }
        if (typeof window.__foxenApplyLotBanners === 'function') {
            window.__foxenApplyLotBanners();
        }
    }

    // --- Custom Emoji Badge (preserved from v1) ---
    function attachCustomEmojiBadge(targetEl, emojiVal) {
        if (!targetEl || !emojiVal) return;
        let val = String(emojiVal).trim();
        if (!val) return;
        const extApi = typeof browser !== 'undefined' ? browser : chrome;
        const localLogoUrl = extApi?.runtime?.getURL?.('icons/icon128.png');
        if ((val.includes('foxenlogo') || val.includes('cdn.foxen.cc') || val.includes('cdn.foxen.site')) && localLogoUrl) {
            val = localLogoUrl;
        }
        const parent = targetEl.parentNode || targetEl;
        const isUrl = /^https?:\/\//i.test(val) || val.startsWith('data:') || val.startsWith('blob:') || val.startsWith('chrome-extension:') || val.startsWith('moz-extension:');
        if (targetEl.nextElementSibling && (targetEl.nextElementSibling.classList.contains('fxn-custom-emoji-img') || targetEl.nextElementSibling.classList.contains('fxn-custom-emoji-badge'))) {
            return;
        }
        if (!isUrl) {
            const span = document.createElement('span');
            span.className = 'fxn-custom-emoji-badge';
            span.textContent = val;
            span.title = 'Foxen Premium';
            span.style.cssText = 'display:inline-block!important;font-size:1.25em!important;line-height:1!important;vertical-align:middle!important;margin-left:4px!important;';
            parent.insertBefore(span, targetEl.nextSibling);
            return;
        }
        const img = document.createElement('img');
        img.className = 'fxn-custom-emoji-img';
        img.alt = '';
        img.title = 'Foxen Premium';
        img.style.cssText = 'display:inline-block!important;width:1.35em!important;height:1.35em!important;vertical-align:middle!important;margin-left:4px!important;object-fit:contain!important;border-radius:4px!important;';
        img.src = emojiDataUrlCache.get(val) || val;
        img.onerror = () => {
            if (localLogoUrl && img.src !== localLogoUrl) img.src = localLogoUrl;
            else img.remove();
        };
        parent.insertBefore(img, targetEl.nextSibling);
    }

    function setupObserver() {
        if (typeof IntersectionObserver !== 'undefined' && !fxObserver) {
            fxObserver = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    entry.target.classList.toggle('fxn-offscreen', !entry.isIntersecting);
                }
            }, { rootMargin: '120px', threshold: 0 });
        }
    }

    function getMyFunPayInfo() {
        let name = myUsername;
        let id = myUserId;
        try {
            if (document.body?.dataset?.appData) {
                const parsed = JSON.parse(document.body.dataset.appData);
                const data = Array.isArray(parsed) ? parsed[0] : parsed;
                const u = data?.userName || data?.username || data?.user?.name;
                const uid = data?.userId || data?.user?.id;
                if (u && typeof u === 'string') name = u.trim();
                if (uid) id = String(uid).trim();
            }
        } catch (_) {}
        if (!name) {
            const navEl = document.querySelector('.navbar-right a.user-link-dropdown .user-link-name, .user-link-dropdown .user-link-name, .user-link-name');
            const origNick = navEl?.querySelector?.('.fxn-gpu-nick[data-fxn-orig-text]')?.dataset?.fxnOrigText;
            const resolved = (origNick && origNick.trim()) || navEl?.textContent?.trim() || '';
            if (resolved) name = resolved;
        }
        return { name, id };
    }

    const NICK_IGNORED_CLASSES = [
        'badge', 'rating', 'avatar', 'media-user', 'fxn-custom-emoji-img',
        'online-status', 'pull-right', 'text-muted', 'time', 'date',
        'contact-item-time', 'media-user-status', 'user-status',
        'foxen-user-status', 'chat-msg-time', 'chat-msg-date', 'text-nowrap'
    ];

    function getCleanNicknameText(el) {
        if (!el || el.tagName === 'IMG' || el.classList.contains('avatar') || el.classList.contains('media-user')) return '';
        let text = '';
        for (const node of el.childNodes) {
            if (node.nodeType === Node.TEXT_NODE) {
                text += node.textContent;
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const tag = node.tagName.toLowerCase();
                if (!['svg', 'canvas', 'img', 'button', 'script', 'style'].includes(tag)) {
                    if (!NICK_IGNORED_CLASSES.some(c => node.classList.contains(c))) {
                        text += node.textContent;
                    }
                }
            }
        }
        return (text || '').trim();
    }

    function applyEffectToElement(rawEl, text, compactEffect, emoji, staticOnly) {
        const fx = window.FOXEN_NICKNAME_FX;
        if (!fx) return;

        const spec = compactEffect ? fx.resolveEffectSpec(compactEffect) : null;
        if (!spec && !emoji) return;

        if (spec) {
            let textNode = null;
            for (const child of rawEl.childNodes) {
                if (child.nodeType === Node.TEXT_NODE && child.nodeValue.trim().includes(text)) {
                    textNode = child;
                    break;
                }
            }
            if (!textNode && typeof document.createTreeWalker === 'function') {
                const walker = document.createTreeWalker(rawEl, NodeFilter.SHOW_TEXT, {
                    acceptNode(tn) {
                        const p = tn.parentElement;
                        if (!p) return NodeFilter.FILTER_REJECT;
                        const tag = p.tagName ? p.tagName.toLowerCase() : '';
                        if (['svg', 'canvas', 'img', 'button', 'script', 'style'].includes(tag)) {
                            return NodeFilter.FILTER_REJECT;
                        }
                        if (p !== rawEl && NICK_IGNORED_CLASSES.some(c => p.classList?.contains(c))) {
                            return NodeFilter.FILTER_REJECT;
                        }
                        return tn.nodeValue && tn.nodeValue.trim().includes(text)
                            ? NodeFilter.FILTER_ACCEPT
                            : NodeFilter.FILTER_SKIP;
                    }
                });
                textNode = walker.nextNode();
            }

            const metricsEl = textNode?.parentElement || rawEl;
            const cs = window.getComputedStyle(metricsEl);
            const rect = metricsEl.getBoundingClientRect();
            const fontSizePx = parseFloat(cs.fontSize) || 14;
            const font = `${cs.fontWeight || '700'} ${cs.fontSize || '14px'} ${cs.fontFamily}`;
            const width = Math.max(16, Math.ceil(rect.width || text.length * fontSizePx * 0.65));
            const height = Math.max(16, Math.ceil(fontSizePx * 1.38));
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            const { node, maskKey } = fx.buildGpuNicknameNode(text, spec, {
                hoverOnly: staticOnly,
                staticOnly: false,
                font,
                width,
                height,
                dpr
            });
            node.dataset.fxnOrigText = text;

            if (textNode && textNode.parentNode) {
                textNode.parentNode.replaceChild(node, textNode);
            } else if (!rawEl.querySelector('a[href], [data-href]')) {
                rawEl.textContent = '';
                rawEl.appendChild(node);
            } else {
                if (fx && maskKey) fx.releaseTextMask(maskKey);
                if (emoji) attachCustomEmojiBadge(rawEl, emoji);
                return;
            }

            mountedNodes.set(node, { maskKey });
            if (fxObserver && !staticOnly) fxObserver.observe(node);
            if (emoji) attachCustomEmojiBadge(node, emoji);
        } else if (emoji) {
            attachCustomEmojiBadge(rawEl, emoji);
        }
    }

    function clearAllMounted() {
        const fx = window.FOXEN_NICKNAME_FX;
        for (const [node, meta] of mountedNodes.entries()) {
            if (fxObserver) fxObserver.unobserve(node);
            if (fx && meta.maskKey) fx.releaseTextMask(meta.maskKey);
            const orig = node.dataset.fxnOrigText;
            if (node.parentNode && orig !== undefined) {
                node.parentNode.replaceChild(document.createTextNode(orig), node);
            }
        }
        mountedNodes.clear();
        document.querySelectorAll('.fxn-custom-emoji-img, .fxn-custom-emoji-badge').forEach(el => el.remove());
        document.querySelectorAll('[data-fxn-checked]').forEach(el => delete el.dataset.fxnChecked);
    }

    function reapplyAllEffects() {
        clearAllMounted();
        scanAndApplyNicknameEffects();
    }

    const SELECTORS = [
        '.fxn-profile-name',
        '.profile-header .mr4',
        '.profile .mr4',
        '.media-body > h1 .mr4',
        '.profile h1 .mr4',
        '.profile h1',
        '.mr4',
        '.contact-item .media-user-name',
        '.chat .media-user-name',
        '.media-user-name',
        '.chat-header .media-user-name a',
        '.chat-header .media-user-name',
        '.chat-msg-author-link',
        '.chat-msg-author-label',
        '.chat-msg-author',
        '.user-link-dropdown .user-link-name',
        '.navbar-right .user-link-name',
        '.user-link-name',
        '.tc-user .media-user-name',
        '.order-desc .media-user-name',
        'a[href*="/users/"]:not(.avatar):not(.media-user):not([class*="avatar"]):not(.fxn-dash-pill-btn):not(.fxn-dash-profile-link):not([data-no-nickname-fx]):not([data-no-fx])',
        '.fxn-spm-username',
        '#fxnSpmUsername',
        '#fxnProfileUsername',
        '#fxnSidebarUsername'
    ].join(', ');

    function pruneDetachedNodes() {
        const fx = window.FOXEN_NICKNAME_FX;
        for (const [node, meta] of mountedNodes.entries()) {
            if (!node.isConnected) {
                if (fxObserver) fxObserver.unobserve(node);
                if (fx && meta.maskKey) fx.releaseTextMask(meta.maskKey);
                mountedNodes.delete(node);
            }
        }
    }

    function scanAndApplyNicknameEffects() {
        if (document.hidden || !window.FOXEN_NICKNAME_FX) return;
        pruneDetachedNodes();

        const info = getMyFunPayInfo();
        if (info.name) myUsername = info.name;
        if (info.id) myUserId = info.id;

        const profileIdMatch = window.location.pathname.match(/\/users\/(\d+)/);
        const currentUrlProfileId = profileIdMatch ? profileIdMatch[1] : null;
        const myClean = cleanUser(myUsername);

        document.querySelectorAll(SELECTORS).forEach((rawEl) => {
            if (!rawEl || rawEl.hidden || rawEl.dataset.fxnChecked) return;
            if (rawEl.style?.display === 'none' || rawEl.style?.visibility === 'hidden') return;
            if (rawEl.closest('.menu-item-lang, .menu-item-currency, .user-cy-switcher') || rawEl.getAttribute('href')?.includes('setlocale')) return;
            if (rawEl.querySelector('.chat-msg-author-link, .user-link-name, .media-user-name, .chat-msg-author, .fxn-gpu-nick')) return;
            if (rawEl.tagName !== 'A' && rawEl.querySelector('a[href*="/users/"]:not(.avatar):not(.media-user):not([class*="avatar"])')) return;
            if (rawEl.closest('#fxnNicknameFxGroup')) return;
            if (rawEl.closest('#fxnSidebarProfileModal, #fxnSpmStatsCard, .fxn-spm-grid-stats, .fxn-spm-card, #foxenMainPopup, .fxn-popup') && !['fxnSpmUsername', 'fxnProfileUsername', 'fxnSidebarUsername'].includes(rawEl.id)) return;
            if (rawEl.hasAttribute('data-no-nickname-fx') || rawEl.closest('[data-no-nickname-fx="true"], [data-no-fx="true"]')) return;

            const text = getCleanNicknameText(rawEl);
            if (!text || text.length > 30 || text.includes('\n')) return;
            if (rawEl.tagName === 'A' && !rawEl.classList.contains('user-link-name') && /\b(лоты|профиль|настройки|заказы|вывод|история|сообщения|диалоги|купить|продать|добавить)\b/i.test(text)) {
                return;
            }

            const userLink = rawEl.tagName === 'A' ? rawEl : rawEl.closest('a[href*="/users/"]');
            let elUserId = userLink?.getAttribute('href')?.match(/\/users\/(\d+)/)?.[1] || null;
            if (!elUserId) {
                const rowWrap = rawEl.closest('.tc-user, .media-user, .tc-item');
                const dataHref = rowWrap?.querySelector('[data-href*="/users/"]')?.getAttribute('data-href') || '';
                const mDataHref = dataHref.match(/\/users\/(\d+)/);
                if (mDataHref) {
                    elUserId = mDataHref[1];
                } else {
                    const du = rawEl.closest('.tc-item')?.getAttribute('data-user');
                    if (du && /^\d+$/.test(String(du).trim())) elUserId = String(du).trim();
                }
            }
            const isProfileHeader = Boolean(
                currentUrlProfileId &&
                (rawEl.classList.contains('fxn-profile-name') || rawEl.closest('.profile-header, .media-body > h1, .profile, .fxn-profile-identity')) &&
                !rawEl.closest('.review-item, .review, .rating, .reviews, .order-desc, .tc-item')
            );

            const isMe = Boolean(
                (myClean && cleanUser(text) === myClean) ||
                ['fxnSpmUsername', 'fxnProfileUsername', 'fxnSidebarUsername'].includes(rawEl.id) ||
                rawEl.classList.contains('fxn-spm-username') ||
                rawEl.closest('a.user-link-dropdown, .nav-profile, .navbar-right')
            );

            const found = lookupUserEffect(text, elUserId || (isProfileHeader ? currentUrlProfileId : null));
            let compact = found?.compact || null;
            let emoji = found?.emoji || null;

            if (isMe) {
                if (myFoxenEffectCleared) {
                    compact = null;
                } else if (myFoxenEffect) {
                    const encoded = window.FOXEN_NICKNAME_FX.encodeCompactEffect(myFoxenEffect);
                    if (encoded) compact = encoded;
                }
                if (myFoxenEmoji) emoji = myFoxenEmoji;
            }

            rawEl.dataset.fxnChecked = '1';
            if (!compact && !emoji) return;

            applyEffectToElement(rawEl, text, compact, emoji, false);
        });
    }

    async function loadOwnEffectFromStorage() {
        const storage = getExtStorage();
        if (!storage) return;
        const info = getMyFunPayInfo();
        if (info.name) myUsername = info.name;
        if (info.id) myUserId = info.id;
        const cln = cleanUser(myUsername);
        try {
            const res = await new Promise((resolve) =>
                storage.get(['fxn_my_nickname_effect', 'fxn_my_nickname_effect_cleared', 'fxn_my_custom_emoji', `fxn_effect_${cln}`, `fxn_custom_emoji_${cln}`], resolve)
            );
            myFoxenEffectCleared = Boolean(res?.fxn_my_nickname_effect_cleared);
            const eff = myFoxenEffectCleared ? null : (res?.[`fxn_effect_${cln}`] || res?.fxn_my_nickname_effect || null);
            myFoxenEffect = eff && window.FOXEN_NICKNAME_FX ? window.FOXEN_NICKNAME_FX.encodeCompactEffect(eff) : eff;
            myFoxenEmoji = res?.[`fxn_custom_emoji_${cln}`] || res?.fxn_my_custom_emoji || null;
        } catch (_) {}
    }

    function applyLocalNicknameEffect(compactEffect) {
        const fx = window.FOXEN_NICKNAME_FX;
        const encoded = compactEffect && fx ? fx.encodeCompactEffect(compactEffect) : null;
        myFoxenEffect = encoded;
        myFoxenEffectCleared = !encoded;
        const info = getMyFunPayInfo();
        const uid = info.id || myUserId;
        const cln = cleanUser(info.name || myUsername);
        if (uid) {
            if (encoded) registryN[String(uid)] = encoded;
            else delete registryN[String(uid)];
            if (cln) registryA[cln] = String(uid);
        }
        persistRegistryLocal();
        const storage = getExtStorage();
        if (storage) {
            const toSet = {
                fxn_my_nickname_effect: encoded || '',
                fxn_my_nickname_effect_cleared: !encoded
            };
            if (cln) toSet[`fxn_effect_${cln}`] = encoded || '';
            storage.set(toSet);
        }
        reapplyAllEffects();
    }

    async function init() {
        setupObserver();
        await loadStoredRegistry();
        await loadOwnEffectFromStorage();

        // Heal immediately if cached registry has own effect while local state was wiped
        const initInfo = getMyFunPayInfo();
        const initUid = initInfo.id || myUserId;
        if (initUid && !myFoxenEffect && registryN[String(initUid)]) {
            myFoxenEffect = registryN[String(initUid)];
            myFoxenEffectCleared = false;
            const storage = getExtStorage();
            if (storage) {
                storage.set({
                    fxn_my_nickname_effect: myFoxenEffect,
                    fxn_my_nickname_effect_cleared: false
                });
            }
        }

        scanAndApplyNicknameEffects();

        // Cached registryB banners may arrive after lot_banners.js initial scan
        if (typeof window.__foxenApplyLotBanners === 'function') {
            window.__foxenApplyLotBanners();
        }

        // Heal immediately if local cache was poisoned/empty from earlier build
        const needForceHeal = Object.keys(registryN).length === 0;
        void syncGlobalRegistry(needForceHeal);

        const extApi = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        if (extApi?.storage?.onChanged) {
            extApi.storage.onChanged.addListener((changes, area) => {
                if (area !== 'local') return;
                if (changes[STORAGE_KEY]?.newValue?.data) {
                    const entry = changes[STORAGE_KEY].newValue;
                    const resState = applyCompactRegistryData(entry.data, entry.etag || null, Number(entry.ts || 0));
                    if (resState?.changed) reapplyAllEffects();
                    if (resState?.bannersChanged && typeof window.__foxenApplyLotBanners === 'function') {
                        window.__foxenApplyLotBanners();
                    }
                }
                if (changes.fxn_my_nickname_effect_cleared) {
                    myFoxenEffectCleared = Boolean(changes.fxn_my_nickname_effect_cleared.newValue);
                    if (myFoxenEffectCleared) myFoxenEffect = null;
                    reapplyAllEffects();
                }
                if (changes.fxn_my_nickname_effect) {
                    myFoxenEffect = changes.fxn_my_nickname_effect.newValue || null;
                    if (myFoxenEffect) myFoxenEffectCleared = false;
                    reapplyAllEffects();
                }
                if (changes.fxn_my_custom_emoji) {
                    myFoxenEmoji = changes.fxn_my_custom_emoji.newValue || null;
                    reapplyAllEffects();
                }
            });
        }

        window.addEventListener('message', (event) => {
            if (event.data && (event.data.action === 'FOXEN_SYNC_NICKNAME_EFFECT' || event.data.type === 'FOXEN_SYNC_NICKNAME_EFFECT')) {
                const encoded = event.data.effect && window.FOXEN_NICKNAME_FX
                    ? window.FOXEN_NICKNAME_FX.encodeCompactEffect(event.data.effect)
                    : null;
                myFoxenEffect = encoded;
                if (typeof event.data.custom_emoji !== 'undefined') myFoxenEmoji = event.data.custom_emoji || null;
                reapplyAllEffects();
            }
        });

        let domTimer = null;
        const domObserver = new MutationObserver(() => {
            if (domTimer) clearTimeout(domTimer);
            domTimer = setTimeout(() => {
                domTimer = null;
                scanAndApplyNicknameEffects();
            }, 250);
        });
        domObserver.observe(document.body, { childList: true, subtree: true });
    }

    let isWindowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
    function syncAnimationPauseState() {
        if (!document.documentElement) return;
        document.documentElement.dataset.fxnTabHidden = document.hidden ? 'true' : 'false';
        document.documentElement.dataset.fxnWinBlurred = isWindowFocused ? 'false' : 'true';
    }
    syncAnimationPauseState();

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            isWindowFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
        }
        syncAnimationPauseState();
    });
    window.addEventListener('blur', () => {
        isWindowFocused = false;
        syncAnimationPauseState();
    });
    window.addEventListener('focus', () => {
        isWindowFocused = true;
        syncAnimationPauseState();
    });

    window.__foxenGetMyNicknameEffect = () => (myFoxenEffectCleared ? null : myFoxenEffect);
    window.__foxenGetMyCustomEmoji = () => myFoxenEmoji;
    window.__foxenScanAndApplyNicknameEffects = scanAndApplyNicknameEffects;
    window.__foxenApplyLocalNicknameEffect = applyLocalNicknameEffect;
    window.__foxenSyncNicknamesRegistry = syncGlobalRegistry;
    window.__foxenGetUserLotBanner = lookupUserLotBanner;
    window.__foxenApplyLocalLotBanner = applyLocalLotBanner;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        void init();
    }
})();
