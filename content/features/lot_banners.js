// content/features/lot_banners.js
// =============================================================================
// FOXEN OFFER BANNERS (Кастомные баннеры в таблице предложений)
//  • Отображает стилизованные графические баннеры на строках предложений (a.tc-item)
//  • Предустановленные пресеты:
//      - heart_hands   : Баннер #1 со скриншота (руки в перчатках в форме сердца с красным свечением)
//      - screen1       : Полный оригинальный скриншот #1
//      - crimson_roses : Баннер со скриншота #2 (алые розы и струящийся белый шелк)
//      - white_roses   : Белые розы на глубоком синем фоне (со второго ряда первого скриншота)
//      - profile       : Баннер из профиля Foxen пользователя
//      - custom URL    : Произвольная ссылка на картинку/гифку
//  • Интеграция с единым реестром Foxen public_profiles.json (баннеры других продавцов)
//  • Не блокирует клики (pointer-events: none) и сохраняет 100% читаемость текста
// =============================================================================

(function () {
    'use strict';

    if (typeof window === 'undefined' || !window.location.hostname.includes('funpay.com')) return;

    const api = (typeof browser !== 'undefined' && browser.runtime?.getURL) ? browser : chrome;
    function getLocalBannerUrl(num) {
        return `https://cdn.foxen.cc/download/Catalog/LotBanners/banner${num}.webp`;
    }

    // Все доступные локальные баннеры (74 шт.)
    const AVAILABLE_BANNER_NUMS = [
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
        41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 58, 59, 60, 61, 62, 63,
        64, 65, 67, 68, 69, 70, 71, 72, 74, 75, 76, 77, 78, 80
    ];

    // Пресеты баннеров
    const PRESETS = {};
    AVAILABLE_BANNER_NUMS.forEach(num => {
        PRESETS[`banner${num}`] = {
            id: `banner${num}`,
            num: num,
            title: `Баннер #${num}`,
            url: getLocalBannerUrl(num)
        };
    });

    // Состояние
    const LOT_BANNER_COOLDOWN_MS = 15 * 60 * 1000; // 15 минут
    const LOT_BANNER_COOLDOWN_KEY = 'fxn_last_lot_banner_update_ts';

    let isEnabled = true;
    let myLotBannerChoice = 'none';
    let hasLocalBannerChoice = false;
    let myBannerBrightness = 70;
    let isMyPremiumCached = false;
    let lastLotBannerUpdateTs = 0;
    let activeCooldownTimer = null;
    let activeCooldownSyncFn = null;

    function normalizeLotBannerCooldownTs(rawTs, now = Date.now()) {
        const ts = Number(rawTs);
        if (!Number.isFinite(ts) || ts <= 0) return 0;
        let corrected = ts;
        if (corrected > now + 5000) {
            const hourShiftMs = Math.round((corrected - now) / 3600000) * 3600000;
            corrected = hourShiftMs > 0 ? (corrected - hourShiftMs) : now;
            if (corrected > now) corrected = now;
        } else if (corrected > now) {
            corrected = now;
        }
        if (corrected + LOT_BANNER_COOLDOWN_MS <= now) return 0;
        return corrected;
    }

    function getLotBannerCooldownRemainingMs() {
        if (!lastLotBannerUpdateTs) return 0;
        const now = Date.now();
        const norm = normalizeLotBannerCooldownTs(lastLotBannerUpdateTs, now);
        if (!norm) return 0;
        return Math.max(0, Math.min(LOT_BANNER_COOLDOWN_MS, (norm + LOT_BANNER_COOLDOWN_MS) - now));
    }

    function formatCooldownClock(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function formatCooldownVerbose(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        if (m <= 0) return `${s} сек`;
        if (s === 0) return `${m} мин`;
        return `${m} мин ${s} сек`;
    }

    function persistLotBannerCooldownTs(ts) {
        lastLotBannerUpdateTs = normalizeLotBannerCooldownTs(ts, Date.now());
        try {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
            storage?.local?.set({ [LOT_BANNER_COOLDOWN_KEY]: lastLotBannerUpdateTs });
        } catch (_) {}
    }

    function confirmLotBannerAction(targetBannerId) {
        return new Promise((resolve) => {
            const existing = document.getElementById('fxnLbspConfirmDialog');
            if (existing) existing.remove();

            const dialog = document.createElement('dialog');
            dialog.id = 'fxnLbspConfirmDialog';
            dialog.className = 'fxn-lbsp-confirm-dialog';
            dialog.setAttribute('closedby', 'any');
            dialog.setAttribute('aria-labelledby', 'fxnLbspConfirmTitle');

            const popupTheme = document.documentElement?.getAttribute('data-fxn-popup-theme') || 'dark';
            dialog.setAttribute('data-fxn-popup-theme', popupTheme);

            const isClearing = !targetBannerId || targetBannerId === 'none';
            if (isClearing) {
                dialog.innerHTML = `
                    <div class="fxn-lbsp-confirm-body">
                        <h1 id="fxnLbspConfirmTitle" class="fxn-lbsp-confirm-title">Убрать баннер со всех лотов?</h1>
                        <p class="fxn-lbsp-confirm-text">Баннер перестанет отображаться на ваших предложениях у других пользователей. Повторно изменить выбор можно будет через <strong>15 минут</strong>.</p>
                        <form method="dialog" class="fxn-lbsp-confirm-actions">
                            <button type="submit" value="cancel" class="fxn-lbsp-btn" autofocus>Отмена</button>
                            <button type="submit" value="confirm" class="fxn-lbsp-btn primary">Убрать</button>
                        </form>
                    </div>
                `;
            } else {
                const m = String(targetBannerId).match(/^banner(\d+)$/i);
                const num = m ? parseInt(m[1], 10) : null;
                const label = num ? `#${num}` : String(targetBannerId);
                const previewUrl = resolveBannerUrl(targetBannerId) || (num ? getLocalBannerUrl(num) : '');
                const previewHtml = previewUrl
                    ? `<div class="fxn-lbsp-confirm-preview" style="background-image:url('${previewUrl.replace(/'/g, '%27')}');"></div>`
                    : '';
                dialog.innerHTML = `
                    <div class="fxn-lbsp-confirm-body">
                        ${previewHtml}
                        <h1 id="fxnLbspConfirmTitle" class="fxn-lbsp-confirm-title">Сохранить баннер для всех?</h1>
                        <p class="fxn-lbsp-confirm-text">Баннер <strong>${label}</strong> появится на ваших предложениях у других пользователей. После сохранения сменить его снова получится только через <strong>15 минут</strong>.</p>
                        <form method="dialog" class="fxn-lbsp-confirm-actions">
                            <button type="submit" value="cancel" class="fxn-lbsp-btn" autofocus>Отмена</button>
                            <button type="submit" value="confirm" class="fxn-lbsp-btn primary">Сохранить</button>
                        </form>
                    </div>
                `;
            }

            if (!('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e) => {
                    const r = dialog.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
                dialog.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e)) dialog.close();
                });
            }

            dialog.addEventListener('close', () => {
                const confirmed = dialog.returnValue === 'confirm';
                dialog.returnValue = '';
                dialog.remove();
                resolve(confirmed);
            }, { once: true });

            document.body.appendChild(dialog);
            dialog.returnValue = '';
            dialog.showModal();
        });
    }

    function applyBrightnessVariables(brightness) {
        const b = Math.max(20, Math.min(100, parseInt(brightness, 10) || 70));
        const opacityVal = (b / 100).toFixed(2);
        if (document.documentElement) {
            document.documentElement.style.setProperty('--fxn-lot-banner-opacity', opacityVal);
        }
    }
    let myUserId = null;
    let myUsername = null;
    let myProfileBannerUrl = null;
    let myProfileBannerId = null;

    function isProfilePremiumActive(prof) {
        if (typeof window.isFoxenAdmin === 'function' && myUserId && window.isFoxenAdmin(myUserId)) {
            return true;
        }
        if (!prof || typeof prof !== 'object') return false;
        const sub = prof.subscription || {};
        if (sub.is_active === false) return false;
        const expRaw = sub.expires_at || prof.premium_expires_at || prof.expires_at || null;
        if (expRaw && !sub.is_lifetime) {
            const expMs = new Date(expRaw).getTime();
            if (!Number.isNaN(expMs) && expMs <= Date.now()) return false;
        }
        return Boolean(
            prof.is_premium ||
            prof.has_premium ||
            sub.is_active === true ||
            sub.status === 'active' ||
            (prof.SUBSCRIPTION && prof.SUBSCRIPTION !== 'free')
        );
    }

    function cleanUser(name) {
        if (!name || typeof name !== 'string') return '';
        return name.toLowerCase().replace(/[^a-z0-9_-]/g, '').trim();
    }

    function getAppData() {
        try {
            const raw = document.body?.dataset?.appData || document.body?.getAttribute('data-app-data');
            if (!raw) return null;
            const d = JSON.parse(raw);
            return Array.isArray(d) ? d[0] : d;
        } catch { return null; }
    }

    function detectMyUserInfo() {
        const app = getAppData();
        if (app && app.userId) {
            myUserId = String(app.userId);
        }
        if (app && app.userName) {
            myUsername = String(app.userName);
        }
        if (!myUserId) {
            const navProfileLink = document.querySelector('.navbar-right a[href*="/users/"], .user-link-dropdown a[href*="/users/"]');
            const m = navProfileLink?.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) myUserId = m[1];
        }
        if (!myUsername) {
            const userLink = document.querySelector('.user-link-name, .user-header h1, a.user-link');
            if (userLink) myUsername = userLink.textContent.trim();
        }
    }

    function resolveBannerUrl(raw) {
        if (!raw) return null;
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (PRESETS[trimmed]) return PRESETS[trimmed].url;
            const numMatch = trimmed.match(/^banner(\d+)$/i);
            if (numMatch) {
                const n = parseInt(numMatch[1], 10);
                return getLocalBannerUrl(n);
            }
            if (['heart_hands', 'screen1', 'crimson_roses', 'white_roses'].includes(trimmed)) {
                return PRESETS['banner11'] ? PRESETS['banner11'].url : getLocalBannerUrl(11);
            }
            if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:') || trimmed.startsWith('chrome-extension://') || trimmed.startsWith('moz-extension://')) {
                return trimmed;
            }
            if (/^FXNB-\d+$/i.test(trimmed)) {
                return `https://cdn.foxen.cc/download/Catalog/Banners/${trimmed.toUpperCase()}.png`;
            }
            if (/\.(gif|png|jpg|jpeg|webp)$/i.test(trimmed)) {
                return `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${trimmed}`;
            }
            if (["foxen_blackhole", "foxen_blackhole2"].includes(trimmed) || trimmed.includes("anim") || trimmed.includes("gif")) {
                return `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${trimmed}.gif`;
            }
            return `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${trimmed}.jpg`;
        }
        return null;
    }

    function extractSellerInfo(row) {
        let userId = null;
        // 1. В таблицах категорий FunPay строка сама является <a class="tc-item">, поэтому ссылка на
        //    профиль продавца лежит в data-href на .avatar-photo / внутреннем блоке, а не вложенным <a>.
        const dataHrefEl = row.querySelector('.avatar-photo[data-href*="/users/"], [data-href*="/users/"]');
        const dataHref = dataHrefEl?.getAttribute('data-href') || '';
        if (dataHref) {
            const m = dataHref.match(/\/users\/(\d+)/);
            if (m) userId = m[1];
        }

        // 2. Обычный вложенный <a href="/users/..."> (если есть)
        if (!userId) {
            const userLink = row.querySelector('.media-user a[href*="/users/"], .tc-user a[href*="/users/"], a[href*="/users/"]');
            const href = userLink?.getAttribute('href') || '';
            if (href) {
                const m = href.match(/\/users\/(\d+)/);
                if (m) userId = m[1];
            }
        }

        // 3. Атрибут data-user на строке
        if (!userId) {
            const du = row.getAttribute('data-user') || row.dataset?.user;
            if (du && /^\d+$/.test(String(du).trim())) {
                userId = String(du).trim();
            }
        }

        const userEl = row.querySelector('.media-user-name, .tc-user-name, .media-user a, .user-name');
        let username = '';
        if (userEl) {
            username = userEl.textContent.trim();
        }

        const profileMatch = window.location.pathname.match(/^\/users\/(\d+)\/?$/);
        const profilePageUserId = profileMatch ? profileMatch[1] : null;
        const hasOtherSellerBlock = Boolean(row.querySelector('.tc-user, .media-user-name'));
        const inProfileOffers = Boolean(profilePageUserId && row.closest('.profile-data-container, .offer, #content'));
        if (!userId && inProfileOffers && !hasOtherSellerBlock) {
            userId = profilePageUserId;
        }

        // Проверяем, является ли лот нашим собственным:
        const hasLotBox = Boolean(row.querySelector('.lot-box, input[type="checkbox"][name*="offer"]'));
        const isOwn = hasLotBox ||
            (inProfileOffers && isOwnProfilePage() && !row.querySelector('.tc-user')) ||
            (myUserId && userId && String(userId) === String(myUserId)) ||
            (myUsername && username && cleanUser(username) === cleanUser(myUsername));

        return { userId, username, cleanName: cleanUser(username), isOwn };
    }

    function getBannerForRow(sellerInfo) {
        // 1. Собственный лот пользователя
        if (sellerInfo.isOwn) {
            if (myLotBannerChoice === 'none' || myLotBannerChoice === null) {
                return null;
            }
            const isPreviewOpen = Boolean(isOwnProfilePage() && document.getElementById('fxnProfileBannerSideCol'));
            if (isPreviewOpen) {
                if (myLotBannerChoice === 'profile') {
                    const profUrl = myProfileBannerUrl || (myProfileBannerId && resolveBannerUrl(myProfileBannerId));
                    if (profUrl) return profUrl;
                }
                if (myLotBannerChoice && myLotBannerChoice !== 'custom' && PRESETS[myLotBannerChoice]) {
                    return PRESETS[myLotBannerChoice].url;
                }
                if (myLotBannerChoice && (myLotBannerChoice.startsWith('http') || myLotBannerChoice.startsWith('data:') || myLotBannerChoice.startsWith('chrome-extension:'))) {
                    return myLotBannerChoice;
                }
            }
            const serverOwn = (typeof window.__foxenGetUserLotBanner === 'function')
                ? window.__foxenGetUserLotBanner(sellerInfo.username, sellerInfo.userId)
                : null;
            if (serverOwn) {
                const resolved = resolveBannerUrl(serverOwn);
                if (resolved) return resolved;
            }
            if (isMyPremiumCached && myLotBannerChoice && myLotBannerChoice !== 'custom' && PRESETS[myLotBannerChoice]) {
                return PRESETS[myLotBannerChoice].url;
            }
            return null;
        }

        // 2. Чужой лот: ТОЛЬКО единый кэшированный реестр /api/nicknames/all
        //    (1 запрос / 10 мин + ETag 304 + Edge Cache; сервер включает только активных Foxen Premium)
        if (typeof window.__foxenGetUserLotBanner === 'function') {
            const unifiedBanner = window.__foxenGetUserLotBanner(sellerInfo.username, sellerInfo.userId);
            if (unifiedBanner) {
                const resolved = resolveBannerUrl(unifiedBanner);
                if (resolved) return resolved;
            }
        }

        return null;
    }

    const processedBannerCache = new Map();
    const processedBannerInFlight = new Map();
    const MAX_PROCESSED_CACHE = 36;
    let brightnessRescanTimer = null;
    let resizeRescanTimer = null;

    const BANNER_BUCKETS = {
        wide: { w: 960, h: 64 },
        medium: { w: 640, h: 96 },
        compact: { w: 480, h: 112 }
    };

    function getBannerBucketForRow(row) {
        const rect = row.getBoundingClientRect ? row.getBoundingClientRect() : null;
        if (!rect || rect.width < 10 || rect.height < 10) {
            return (window.innerWidth || 1280) < 640 ? 'compact' : 'wide';
        }
        const aspect = rect.width / Math.max(1, rect.height);
        if (aspect < 4) return 'compact';
        if (aspect < 7) return 'medium';
        return 'wide';
    }

    function buildFadedDarkBanner(bannerUrl, brightness, bucket = 'wide') {
        const b = Math.max(20, Math.min(100, parseInt(brightness, 10) || 70));
        const dims = BANNER_BUCKETS[bucket] || BANNER_BUCKETS.wide;
        const cacheKey = `${bannerUrl}::${b}::${bucket}`;
        if (processedBannerCache.has(cacheKey)) {
            return Promise.resolve(processedBannerCache.get(cacheKey));
        }
        if (processedBannerInFlight.has(cacheKey)) {
            return processedBannerInFlight.get(cacheKey);
        }

        const promise = (async () => {
            let source = null;
            let objectUrl = null;
            let shouldCloseBitmap = false;
            let canvas = null;
            try {
                const res = await fetch(bannerUrl);
                if (!res.ok) return null;
                const blob = await res.blob();

                if (typeof createImageBitmap === 'function') {
                    try {
                        source = await createImageBitmap(blob);
                        shouldCloseBitmap = true;
                    } catch (_) {
                        source = null;
                    }
                }
                if (!source) {
                    objectUrl = URL.createObjectURL(blob);
                    source = await new Promise((resolve, reject) => {
                        const img = new Image();
                        img.onload = () => resolve(img);
                        img.onerror = reject;
                        img.src = objectUrl;
                    });
                }

                const w = dims.w;
                const h = dims.h;
                canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) return null;

                const sw = source.width || w;
                const sh = source.height || h;
                const scale = Math.max(w / sw, h / sh);
                const dw = sw * scale;
                const dh = sh * scale;
                const dx = (w - dw) / 2;
                const dy = (h - dh) / 2;

                ctx.filter = `brightness(${((b / 100) * 0.82).toFixed(3)}) contrast(1.06) saturate(0.92)`;
                ctx.drawImage(source, dx, dy, dw, dh);
                ctx.filter = 'none';

                // Тёмный вертикальный скрим для спокойного контраста текста
                const scrim = ctx.createLinearGradient(0, 0, 0, h);
                scrim.addColorStop(0, 'rgba(6, 7, 10, 0.42)');
                scrim.addColorStop(0.5, 'rgba(6, 7, 10, 0.28)');
                scrim.addColorStop(1, 'rgba(6, 7, 10, 0.46)');
                ctx.fillStyle = scrim;
                ctx.fillRect(0, 0, w, h);

                // Плавное затухание прозрачности по всем 4 краям
                ctx.globalCompositeOperation = 'destination-in';

                const hFade = ctx.createLinearGradient(0, 0, w, 0);
                hFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
                hFade.addColorStop(0.06, 'rgba(0, 0, 0, 0.42)');
                hFade.addColorStop(0.14, 'rgba(0, 0, 0, 0.88)');
                hFade.addColorStop(0.20, 'rgba(0, 0, 0, 1)');
                hFade.addColorStop(0.80, 'rgba(0, 0, 0, 1)');
                hFade.addColorStop(0.86, 'rgba(0, 0, 0, 0.88)');
                hFade.addColorStop(0.94, 'rgba(0, 0, 0, 0.42)');
                hFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = hFade;
                ctx.fillRect(0, 0, w, h);

                const vFade = ctx.createLinearGradient(0, 0, 0, h);
                vFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
                vFade.addColorStop(0.14, 'rgba(0, 0, 0, 0.78)');
                vFade.addColorStop(0.26, 'rgba(0, 0, 0, 1)');
                vFade.addColorStop(0.74, 'rgba(0, 0, 0, 1)');
                vFade.addColorStop(0.86, 'rgba(0, 0, 0, 0.78)');
                vFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = vFade;
                ctx.fillRect(0, 0, w, h);

                let dataUrl = canvas.toDataURL('image/webp', 0.85);
                if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
                    dataUrl = canvas.toDataURL('image/png');
                }
                if (processedBannerCache.size >= MAX_PROCESSED_CACHE) {
                    const oldestKey = processedBannerCache.keys().next().value;
                    processedBannerCache.delete(oldestKey);
                }
                processedBannerCache.set(cacheKey, dataUrl);
                return dataUrl;
            } catch (_) {
                return null;
            } finally {
                if (canvas) { try { canvas.width = 0; canvas.height = 0; } catch (_) {} }
                if (shouldCloseBitmap && source && typeof source.close === 'function') {
                    try { source.close(); } catch (_) {}
                }
                if (objectUrl) {
                    try { URL.revokeObjectURL(objectUrl); } catch (_) {}
                }
                processedBannerInFlight.delete(cacheKey);
            }
        })();

        processedBannerInFlight.set(cacheKey, promise);
        return promise;
    }

    function applyBannerToRow(row, bannerUrl) {
        // Удаляем любые ранее вставленные DOM-слои, которые смещали ячейки и колонки таблицы
        const legacyLayers = row.querySelectorAll('.fxn-lot-banner-layer');
        if (legacyLayers.length > 0) {
            legacyLayers.forEach(el => el.remove());
        }

        if (!bannerUrl) {
            if (row.classList.contains('fxn-has-banner') || row.classList.contains('fxn-banner-processed')) {
                row.classList.remove('fxn-has-banner', 'fxn-banner-processed');
                row.style.removeProperty('--fxn-lot-banner-url');
                row.style.removeProperty('--fxn-lot-banner-processed-url');
                row.style.removeProperty('background-image');
                delete row.dataset.fxnBannerKey;
            }
            return;
        }

        const b = Math.max(20, Math.min(100, parseInt(myBannerBrightness, 10) || 70));
        const bucket = getBannerBucketForRow(row);
        const cacheKey = `${bannerUrl}::${b}::${bucket}`;
        if (row.dataset.fxnBannerKey === cacheKey && row.classList.contains('fxn-has-banner')) {
            return;
        }

        row.dataset.fxnBannerKey = cacheKey;
        const targetBg = `url("${bannerUrl.replace(/"/g, '%22')}")`;
        row.style.setProperty('--fxn-lot-banner-url', targetBg);
        row.style.removeProperty('background-image');
        if (!row.classList.contains('fxn-has-banner')) {
            row.classList.add('fxn-has-banner');
        }

        if (processedBannerCache.has(cacheKey)) {
            row.style.setProperty('--fxn-lot-banner-processed-url', `url("${processedBannerCache.get(cacheKey)}")`);
            row.classList.add('fxn-banner-processed');
        } else {
            row.classList.remove('fxn-banner-processed');
            row.style.removeProperty('--fxn-lot-banner-processed-url');
            buildFadedDarkBanner(bannerUrl, b, bucket).then(dataUrl => {
                if (dataUrl && row.dataset.fxnBannerKey === cacheKey && isEnabled) {
                    row.style.setProperty('--fxn-lot-banner-processed-url', `url("${dataUrl}")`);
                    row.classList.add('fxn-banner-processed');
                }
            });
        }
    }

    function scanAndApply() {
        if (!isEnabled) {
            document.querySelectorAll('.fxn-lot-banner-layer').forEach(el => el.remove());
            document.querySelectorAll('.fxn-has-banner').forEach(el => {
                el.classList.remove('fxn-has-banner', 'fxn-banner-processed');
                el.style.removeProperty('--fxn-lot-banner-url');
                el.style.removeProperty('--fxn-lot-banner-processed-url');
                el.style.removeProperty('background-image');
                delete el.dataset.fxnBannerKey;
            });
            return;
        }

        // Селекторы строк предложений (на страницах разделов, чужих профилей, поиска и витрины)
        const rows = document.querySelectorAll(
            '.tc:not(.tc-orders):not(.tc-finance) a.tc-item, ' +
            '#content a.tc-item:not([href*="/orders/"]), ' +
            '.showcase-items a.tc-item, ' +
            '.offer a.tc-item'
        );

        if (!rows || rows.length === 0) return;

        detectMyUserInfo();

        if (!hasLocalBannerChoice && typeof window.__foxenGetUserLotBanner === 'function') {
            const serverOwn = window.__foxenGetUserLotBanner(myUsername, myUserId);
            if (serverOwn && PRESETS[serverOwn]) {
                myLotBannerChoice = serverOwn;
            }
        }

        rows.forEach(row => {
            // Исключаем системные и служебные строки (например, шапку таблицы)
            if (row.classList.contains('tc-header')) return;

            const seller = extractSellerInfo(row);
            const bannerUrl = getBannerForRow(seller);
            applyBannerToRow(row, bannerUrl);
        });
    }

    let scanPending = false;
    function scheduleScan() {
        if (scanPending) return;
        scanPending = true;
        requestAnimationFrame(() => {
            scanPending = false;
            scanAndApply();
        });
    }

    async function reloadSettings(callback) {
        try {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
            if (!storage || !storage.local) return;

            const res = (await storage.local.get([
                'offerBannersEnabled',
                'fxn_my_lot_banner',
                'fxn_lot_banner_brightness',
                'fxn_lot_banners_mode',
                LOT_BANNER_COOLDOWN_KEY,
                'fxnPublicProfilesRegistry',
                'foxenUserProfile',
                'foxen_user_profile',
                'fxnProfileDescrCache',
                'fpCurrentUserInfo'
            ])) || {};

            isEnabled = res.offerBannersEnabled !== false; // по умолчанию включено
            if (res.fxn_my_lot_banner === 'none' || res.fxn_my_lot_banner === null) {
                myLotBannerChoice = 'none';
                hasLocalBannerChoice = true;
            } else if (res.fxn_my_lot_banner) {
                myLotBannerChoice = res.fxn_my_lot_banner;
                hasLocalBannerChoice = true;
            } else {
                const serverOwn = (typeof window.__foxenGetUserLotBanner === 'function')
                    ? window.__foxenGetUserLotBanner(myUsername, myUserId)
                    : null;
                myLotBannerChoice = serverOwn || 'none';
                hasLocalBannerChoice = false;
            }
            if (['heart_hands', 'screen1', 'crimson_roses', 'white_roses', 'custom'].includes(myLotBannerChoice)) {
                myLotBannerChoice = 'banner11';
            }
            myBannerBrightness = res.fxn_lot_banner_brightness !== undefined ? parseInt(res.fxn_lot_banner_brightness, 10) : 70;
            const rawCooldownTs = Number(res[LOT_BANNER_COOLDOWN_KEY] || 0);
            lastLotBannerUpdateTs = normalizeLotBannerCooldownTs(rawCooldownTs, Date.now());
            if (rawCooldownTs > 0 && lastLotBannerUpdateTs !== rawCooldownTs) {
                try { storage.local.set({ [LOT_BANNER_COOLDOWN_KEY]: lastLotBannerUpdateTs }); } catch (_) {}
            }
            applyBrightnessVariables(myBannerBrightness);
            if (res.fxn_lot_banners_mode !== undefined) {
                try { storage.local.remove(['fxn_lot_banners_mode']); } catch (_) {}
            }

            const prof = res.foxenUserProfile || res.foxen_user_profile;
            if (prof) {
                myProfileBannerUrl = prof.banner_url || null;
                myProfileBannerId = prof.banner_id || null;
                if (!myUserId && (prof.fp_user_id || prof.userId)) {
                    myUserId = String(prof.fp_user_id || prof.userId);
                }
                if (!myUsername && (prof.fp_user || prof.username)) {
                    myUsername = String(prof.fp_user || prof.username);
                }
            }
            isMyPremiumCached = isProfilePremiumActive(prof);

            if (res.fpCurrentUserInfo) {
                if (res.fpCurrentUserInfo.userId) myUserId = String(res.fpCurrentUserInfo.userId);
                if (res.fpCurrentUserInfo.username) myUsername = String(res.fpCurrentUserInfo.username);
            }

            if (callback) callback();
            scanAndApply();
        } catch (e) {
            console.warn('[Foxen Lot Banners] Error reloading settings:', e);
        }
    }

    // Слушаем изменения в storage для мгновенного обновления
    try {
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        if (storage && storage.onChanged) {
            storage.onChanged.addListener((changes, area) => {
                if (area !== 'local') return;
                let needUpdate = false;
                if (changes.offerBannersEnabled) {
                    isEnabled = changes.offerBannersEnabled.newValue !== false;
                    needUpdate = true;
                }
                if (changes.fxn_my_lot_banner) {
                    const rawNext = changes.fxn_my_lot_banner.newValue;
                    hasLocalBannerChoice = true;
                    if (rawNext === 'none' || rawNext === null || rawNext === '') {
                        myLotBannerChoice = 'none';
                    } else {
                        myLotBannerChoice = (rawNext === 'custom') ? 'banner11' : rawNext;
                    }
                    needUpdate = true;
                }
                if (changes.fxn_lot_banner_brightness) {
                    myBannerBrightness = parseInt(changes.fxn_lot_banner_brightness.newValue, 10) || 70;
                    applyBrightnessVariables(myBannerBrightness);
                    if (brightnessRescanTimer) clearTimeout(brightnessRescanTimer);
                    brightnessRescanTimer = setTimeout(() => {
                        brightnessRescanTimer = null;
                        scheduleScan();
                    }, 80);
                }
                if (changes[LOT_BANNER_COOLDOWN_KEY]) {
                    lastLotBannerUpdateTs = normalizeLotBannerCooldownTs(changes[LOT_BANNER_COOLDOWN_KEY].newValue || 0, Date.now());
                    if (typeof activeCooldownSyncFn === 'function') activeCooldownSyncFn();
                }
                if (changes.foxenUserProfile || changes.foxen_user_profile) {
                    const nextProf = changes.foxenUserProfile?.newValue || changes.foxen_user_profile?.newValue || null;
                    isMyPremiumCached = isProfilePremiumActive(nextProf);
                    needUpdate = true;
                }
                if (needUpdate) scheduleScan();
            });
        }
    } catch (_) {}

    window.addEventListener('foxen:premium-updated', (e) => {
        isMyPremiumCached = isProfilePremiumActive(e?.detail || null);
        scheduleScan();
    });

    // === Own-profile Pencil Dropdown & Right-Side Lot Banner Panel ===
    function isOwnProfilePage() {
        const m = window.location.pathname.match(/^\/users\/(\d+)\/?$/);
        if (!m) return false;
        if (document.querySelector('.chat-profile-container')) return false;
        detectMyUserInfo();
        if (myUserId && String(myUserId) !== String(m[1])) return false;
        return true;
    }

    function proxiedBannerApiFetch(url, options = {}) {
        const toResponse = (res) => {
            if (!res || res.error) {
                return {
                    ok: false,
                    status: res?.status || 0,
                    json: async () => ({ error: res?.error || 'Network error' })
                };
            }
            return {
                ok: Boolean(res.ok),
                status: res.status || (res.ok ? 200 : 500),
                text: async () => res.text || '',
                json: async () => {
                    try { return JSON.parse(res.text); } catch (_) { return {}; }
                }
            };
        };
        if (typeof browser !== 'undefined' && browser.runtime?.sendMessage) {
            return browser.runtime.sendMessage({ action: 'fxnFetchProxy', url, options })
                .then((res) => res ? toResponse(res) : fetch(url, options))
                .catch(() => fetch(url, options));
        }
        if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
            return new Promise((resolve, reject) => {
                try {
                    chrome.runtime.sendMessage({ action: 'fxnFetchProxy', url, options }, (res) => {
                        if (chrome.runtime.lastError || !res) {
                            fetch(url, options).then(resolve).catch(reject);
                            return;
                        }
                        resolve(toResponse(res));
                    });
                } catch (_) {
                    fetch(url, options).then(resolve).catch(reject);
                }
            });
        }
        return fetch(url, options);
    }

    async function saveLotBannerToServer(bannerId) {
        detectMyUserInfo();
        const urlIdMatch = window.location.pathname.match(/^\/users\/(\d+)\/?$/);
        const fpId = myUserId || (urlIdMatch ? urlIdMatch[1] : null);
        if (!fpId) {
            return { ok: false, error: 'Не удалось определить FunPay ID' };
        }
        const localRem = getLotBannerCooldownRemainingMs();
        if (localRem > 0) {
            return {
                ok: false,
                cooldown: true,
                error: `Менять баннер лотов можно раз в 15 минут. Осталось ${formatCooldownVerbose(localRem)}`
            };
        }
        const normalized = (!bannerId || bannerId === 'none') ? null : bannerId;
        const reqHeaders = { 'Content-Type': 'application/json' };
        try {
            const st = (typeof browser !== 'undefined' ? browser : chrome)?.storage;
            if (st?.local) {
                const perUserKey = `fxnProfileSession_${fpId}`;
                const sd = await st.local.get([perUserKey, 'fxnProfileSession']);
                const sess = sd?.[perUserKey] || (String(sd?.fxnProfileSession?.funpayUserId || '') === String(fpId) ? sd.fxnProfileSession : null);
                const tok = sess?.session || sess?.token;
                if (tok && typeof tok === 'string') {
                    reqHeaders['Authorization'] = 'Bearer ' + tok;
                }
            }
        } catch (_) {}
        const res = await proxiedBannerApiFetch('https://api.foxen.cc/api/user/lot-banner', {
            method: 'POST',
            headers: reqHeaders,
            body: JSON.stringify({
                fp_user_id: String(fpId),
                username: myUsername || '',
                banner: normalized
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const errMsg = typeof data.error === 'string'
                ? data.error
                : (data.error?.message || `Ошибка HTTP ${res.status}`);
            if (res.status === 429) {
                const now = Date.now();
                const relMs = Number(data.retryAfterMs || data.remainingMs || data.error?.remainingMs || 0);
                const relSec = Number(data.retryAfterSec || data.retryAfter || data.remainingSec || data.error?.retryAfterSec || 0);
                let remMs = 0;
                if (Number.isFinite(relMs) && relMs > 0) remMs = relMs;
                else if (Number.isFinite(relSec) && relSec > 0) remMs = relSec * 1000;

                if (remMs > 0) {
                    remMs = Math.min(LOT_BANNER_COOLDOWN_MS, remMs);
                    persistLotBannerCooldownTs(now - (LOT_BANNER_COOLDOWN_MS - remMs));
                } else {
                    const serverTs = Number(data.lastLotBannerUpdate || 0)
                        || (data.error?.nextAllowedAt ? Number(data.error.nextAllowedAt) - LOT_BANNER_COOLDOWN_MS : 0);
                    const normalized = normalizeLotBannerCooldownTs(serverTs, now);
                    persistLotBannerCooldownTs(normalized || now);
                }
                return { ok: false, cooldown: true, error: errMsg };
            }
            return { ok: false, error: errMsg };
        }
        const saved = data.banner || null;
        myLotBannerChoice = saved || 'none';
        hasLocalBannerChoice = true;
        if (saved) isEnabled = true;
        if (!data.unchanged) {
            persistLotBannerCooldownTs(Date.now());
        }
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        storage?.local?.set({ fxn_my_lot_banner: saved || 'none', offerBannersEnabled: Boolean(saved) });
        if (typeof window.__foxenApplyLocalLotBanner === 'function') {
            window.__foxenApplyLocalLotBanner(saved);
        }
        if (typeof window.__foxenSyncNicknamesRegistry === 'function') {
            window.__foxenSyncNicknamesRegistry(true);
        }
        scheduleScan();
        return { ok: true, banner: saved, unchanged: Boolean(data.unchanged) };
    }

    let activePencilDropdown = null;
    let activeAlignResizeHandler = null;
    function closePencilDropdown() {
        if (activePencilDropdown) {
            activePencilDropdown.remove();
            activePencilDropdown = null;
        }
    }

    function alignSideColToOffers(col, profileCol) {
        if (!col || !profileCol || !profileCol.parentElement) return;
        if (window.innerWidth <= 991) {
            if (col.nextElementSibling !== profileCol) {
                profileCol.insertAdjacentElement('beforebegin', col);
            }
            col.style.marginTop = '';
            return;
        }
        if (profileCol.nextElementSibling !== col) {
            profileCol.insertAdjacentElement('afterend', col);
        }
        const firstOffer = profileCol.querySelector('.offer');
        const row = profileCol.parentElement;
        if (!firstOffer || !row) {
            col.style.marginTop = '';
            return;
        }
        const offset = Math.max(0, Math.round(firstOffer.getBoundingClientRect().top - row.getBoundingClientRect().top));
        col.style.marginTop = `${offset}px`;
    }

    function closeProfileBannerPanel() {
        if (activeCooldownTimer) {
            clearInterval(activeCooldownTimer);
            activeCooldownTimer = null;
        }
        activeCooldownSyncFn = null;
        if (activeAlignResizeHandler) {
            window.removeEventListener('resize', activeAlignResizeHandler);
            activeAlignResizeHandler = null;
        }
        const col = document.getElementById('fxnProfileBannerSideCol');
        if (col) col.remove();
    }

    function openProfileBannerPanel() {
        closePencilDropdown();
        const profileCol = document.querySelector('.profile-data-container');
        if (!profileCol || !profileCol.parentElement) return;

        let col = document.getElementById('fxnProfileBannerSideCol');
        if (col) {
            alignSideColToOffers(col, profileCol);
            col.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            return;
        }

        if (!hasLocalBannerChoice && typeof window.__foxenGetUserLotBanner === 'function') {
            detectMyUserInfo();
            const serverOwn = window.__foxenGetUserLotBanner(myUsername, myUserId);
            if (serverOwn && PRESETS[serverOwn]) myLotBannerChoice = serverOwn;
        }

        col = document.createElement('div');
        col.id = 'fxnProfileBannerSideCol';
        col.className = 'col-md-5 fxn-pb-side-col';

        let currentRange = 'all';
        let currentQuery = '';
        const getActiveLabel = () => {
            if (!myLotBannerChoice || myLotBannerChoice === 'none') return 'Без баннера';
            const m = String(myLotBannerChoice).match(/^banner(\d+)$/i);
            return m ? `Баннер #${m[1]}` : 'Выбран';
        };

        col.innerHTML = `
            <div class="fxn-lot-banner-side-panel">
                <div class="fxn-lbsp-head">
                    <div class="fxn-lbsp-title-wrap">
                        <span class="fxn-lbsp-title">Баннер лотов</span>
                        <span class="fxn-lbsp-badge" id="fxnLbspActiveBadge">${getActiveLabel()}</span>
                    </div>
                    <button type="button" class="fxn-lbsp-close" id="fxnLbspCloseBtn" aria-label="Закрыть">
                        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path>
                        </svg>
                    </button>
                </div>

                <div class="fxn-lbsp-controls">
                    <div class="fxn-lbsp-row">
                        <span class="fxn-lbsp-row-label">Показывать баннеры лотов</span>
                        <button type="button" class="fxn-lbsp-switch${isEnabled ? ' on' : ''}" id="fxnLbspEnableToggle" aria-pressed="${isEnabled ? 'true' : 'false'}" aria-label="Показывать баннеры лотов"></button>
                    </div>
                    <div class="fxn-lbsp-row fxn-lbsp-slider-row">
                        <span class="fxn-lbsp-row-label">Яркость</span>
                        <input type="range" class="fxn-lbsp-slider" id="fxnLbspBrightness" min="20" max="100" step="1" value="${myBannerBrightness}">
                        <span class="fxn-lbsp-val" id="fxnLbspBrightnessVal">${myBannerBrightness}%</span>
                    </div>
                    <div class="fxn-lbsp-actions">
                        <button type="button" class="fxn-lbsp-btn" id="fxnLbspClearBtn">Убрать</button>
                        <button type="button" class="fxn-lbsp-btn primary" id="fxnLbspSaveBtn">Сохранить для всех</button>
                    </div>
                    <div class="fxn-lbsp-status" id="fxnLbspStatus"></div>
                </div>

                <div class="fxn-lbsp-filter">
                    <input type="search" class="fxn-lbsp-search" id="fxnLbspSearch" placeholder="Поиск по номеру..." autocomplete="off">
                    <div class="fxn-lbsp-chips" id="fxnLbspChips">
                        <button type="button" class="fxn-lbsp-chip active" data-range="all">Все</button>
                        <button type="button" class="fxn-lbsp-chip" data-range="1-20">1–20</button>
                        <button type="button" class="fxn-lbsp-chip" data-range="21-40">21–40</button>
                        <button type="button" class="fxn-lbsp-chip" data-range="41-60">41–60</button>
                        <button type="button" class="fxn-lbsp-chip" data-range="61-80">61–80</button>
                    </div>
                </div>

                <div class="fxn-lbsp-grid" id="fxnLbspGrid"></div>
            </div>
        `;

        if (window.innerWidth <= 991) {
            profileCol.insertAdjacentElement('beforebegin', col);
        } else {
            profileCol.insertAdjacentElement('afterend', col);
        }
        alignSideColToOffers(col, profileCol);
        requestAnimationFrame(() => {
            alignSideColToOffers(col, profileCol);
            if (window.innerWidth <= 991) {
                col.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
        if (activeAlignResizeHandler) {
            window.removeEventListener('resize', activeAlignResizeHandler);
        }
        activeAlignResizeHandler = () => alignSideColToOffers(col, profileCol);
        window.addEventListener('resize', activeAlignResizeHandler, { passive: true });

        const badgeEl = col.querySelector('#fxnLbspActiveBadge');
        const statusEl = col.querySelector('#fxnLbspStatus');
        const gridEl = col.querySelector('#fxnLbspGrid');
        const searchEl = col.querySelector('#fxnLbspSearch');
        const chips = col.querySelectorAll('#fxnLbspChips .fxn-lbsp-chip');
        const toggleBtn = col.querySelector('#fxnLbspEnableToggle');
        const brightInput = col.querySelector('#fxnLbspBrightness');
        const brightVal = col.querySelector('#fxnLbspBrightnessVal');
        const clearBtn = col.querySelector('#fxnLbspClearBtn');
        const saveBtn = col.querySelector('#fxnLbspSaveBtn');
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;

        let isSaving = false;

        const setStatus = (msg, ok = true) => {
            if (!statusEl) return;
            delete statusEl.dataset.cdHint;
            statusEl.textContent = msg || '';
            statusEl.classList.remove('is-ok', 'is-err');
            if (msg) statusEl.classList.add(ok ? 'is-ok' : 'is-err');
        };

        const syncCooldownUi = () => {
            if (isSaving) {
                if (saveBtn) saveBtn.disabled = true;
                if (clearBtn) clearBtn.disabled = true;
                return;
            }
            const rem = getLotBannerCooldownRemainingMs();
            if (rem > 0) {
                if (saveBtn) {
                    saveBtn.disabled = true;
                    saveBtn.textContent = `КД · ${formatCooldownClock(rem)}`;
                }
                if (clearBtn) clearBtn.disabled = true;
                if (statusEl && (!statusEl.textContent || statusEl.dataset.cdHint === '1')) {
                    statusEl.textContent = `Следующее сохранение доступно через ${formatCooldownVerbose(rem)}`;
                    statusEl.dataset.cdHint = '1';
                    statusEl.classList.remove('is-ok', 'is-err');
                }
            } else {
                if (saveBtn) {
                    saveBtn.disabled = false;
                    saveBtn.textContent = 'Сохранить для всех';
                }
                if (clearBtn) clearBtn.disabled = false;
                if (statusEl && statusEl.dataset.cdHint === '1') {
                    delete statusEl.dataset.cdHint;
                    statusEl.textContent = '';
                    statusEl.classList.remove('is-ok', 'is-err');
                }
            }
        };

        if (activeCooldownTimer) clearInterval(activeCooldownTimer);
        activeCooldownSyncFn = syncCooldownUi;
        activeCooldownTimer = setInterval(syncCooldownUi, 1000);
        syncCooldownUi();

        const renderSideGrid = () => {
            if (!gridEl) return;
            gridEl.innerHTML = '';
            const q = currentQuery.trim().toLowerCase();
            const filtered = AVAILABLE_BANNER_NUMS.filter(num => {
                if (currentRange !== 'all') {
                    const [min, max] = currentRange.split('-').map(Number);
                    if (num < min || num > max) return false;
                }
                if (q && !String(num).includes(q) && !`banner${num}`.includes(q) && !`#${num}`.includes(q)) {
                    return false;
                }
                return true;
            });

            if (filtered.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'fxn-lbsp-empty';
                empty.textContent = 'Ничего не найдено';
                gridEl.appendChild(empty);
                return;
            }

            const frag = document.createDocumentFragment();
            filtered.forEach(num => {
                const bId = `banner${num}`;
                const bUrl = getLocalBannerUrl(num);
                const isSelected = myLotBannerChoice === bId;
                const card = document.createElement('button');
                card.type = 'button';
                card.className = `fxn-lbsp-card${isSelected ? ' active' : ''}`;
                card.dataset.bannerId = bId;
                card.innerHTML = `
                    <span class="fxn-lbsp-thumb" style="background-image:url('${bUrl}');"></span>
                    <span class="fxn-lbsp-card-meta">
                        <span>#${num}</span>
                        ${isSelected ? '<span class="fxn-lbsp-sel-dot">✓</span>' : ''}
                    </span>
                `;
                card.addEventListener('click', () => {
                    myLotBannerChoice = bId;
                    hasLocalBannerChoice = true;
                    isEnabled = true;
                    if (toggleBtn) {
                        toggleBtn.classList.add('on');
                        toggleBtn.setAttribute('aria-pressed', 'true');
                    }
                    if (badgeEl) badgeEl.textContent = getActiveLabel();
                    storage?.local?.set({ fxn_my_lot_banner: bId, offerBannersEnabled: true });
                    scheduleScan();
                    renderSideGrid();
                    setStatus('Выбрано · нажмите «Сохранить для всех»', true);
                });
                frag.appendChild(card);
            });
            gridEl.appendChild(frag);
        };

        col.querySelector('#fxnLbspCloseBtn')?.addEventListener('click', closeProfileBannerPanel);

        toggleBtn?.addEventListener('click', () => {
            isEnabled = !isEnabled;
            toggleBtn.classList.toggle('on', isEnabled);
            toggleBtn.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
            storage?.local?.set({ offerBannersEnabled: isEnabled });
            scheduleScan();
        });

        brightInput?.addEventListener('input', () => {
            myBannerBrightness = parseInt(brightInput.value, 10) || 70;
            if (brightVal) brightVal.textContent = `${myBannerBrightness}%`;
            applyBrightnessVariables(myBannerBrightness);
            storage?.local?.set({ fxn_lot_banner_brightness: myBannerBrightness });
            if (brightnessRescanTimer) clearTimeout(brightnessRescanTimer);
            brightnessRescanTimer = setTimeout(() => {
                brightnessRescanTimer = null;
                scheduleScan();
            }, 80);
        });

        clearBtn?.addEventListener('click', async () => {
            if (getLotBannerCooldownRemainingMs() > 0) {
                syncCooldownUi();
                return;
            }
            const confirmed = await confirmLotBannerAction(null);
            if (!confirmed) return;
            isSaving = true;
            syncCooldownUi();
            setStatus('Удаление...', true);
            const result = await saveLotBannerToServer(null);
            isSaving = false;
            if (badgeEl) badgeEl.textContent = getActiveLabel();
            renderSideGrid();
            if (result.ok) {
                setStatus(result.unchanged ? 'Баннер уже отключён' : 'Баннер убран для всех · следующее изменение через 15 мин', true);
            } else {
                setStatus(result.error || 'Ошибка удаления', false);
            }
            syncCooldownUi();
        });

        saveBtn?.addEventListener('click', async () => {
            if (getLotBannerCooldownRemainingMs() > 0) {
                syncCooldownUi();
                return;
            }
            const target = myLotBannerChoice === 'none' ? null : myLotBannerChoice;
            const confirmed = await confirmLotBannerAction(target);
            if (!confirmed) return;
            isSaving = true;
            syncCooldownUi();
            setStatus('Сохранение...', true);
            const result = await saveLotBannerToServer(target);
            isSaving = false;
            if (result.ok) {
                if (result.unchanged) {
                    setStatus(result.banner ? 'Этот баннер уже сохранён для всех' : 'Баннер уже отключён', true);
                } else {
                    setStatus(result.banner ? 'Сохранено для всех · следующее изменение через 15 мин' : 'Баннер отключён для всех', true);
                }
            } else {
                setStatus(result.error || 'Ошибка сохранения', false);
            }
            syncCooldownUi();
        });

        searchEl?.addEventListener('input', () => {
            currentQuery = searchEl.value || '';
            renderSideGrid();
        });

        chips.forEach(chip => {
            chip.addEventListener('click', () => {
                chips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                currentRange = chip.dataset.range || 'all';
                renderSideGrid();
            });
        });

        renderSideGrid();
    }

    function openPencilDropdown(anchorEl, editHref) {
        closePencilDropdown();
        const rect = anchorEl.getBoundingClientRect();
        const menu = document.createElement('div');
        menu.className = 'fxn-offer-pencil-dropdown';
        menu.innerHTML = `
            <button type="button" class="fxn-opd-item" data-act="banner">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="2"></rect>
                    <circle cx="8.5" cy="9.5" r="1.5"></circle>
                    <path d="M21 15l-5-5L5 20"></path>
                </svg>
                <span>Изменить баннер</span>
            </button>
            <button type="button" class="fxn-opd-item" data-act="edit">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 20h9"></path>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
                <span>Открыть редактирование</span>
            </button>
        `;
        document.body.appendChild(menu);

        const menuW = 228;
        const left = Math.min(window.innerWidth - menuW - 12, Math.max(12, rect.right - menuW));
        const top = Math.min(window.innerHeight - 108, rect.bottom + 6);
        menu.style.left = `${Math.round(left)}px`;
        menu.style.top = `${Math.round(top)}px`;

        menu.querySelector('[data-act="banner"]')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closePencilDropdown();
            openProfileBannerPanel();
        });
        menu.querySelector('[data-act="edit"]')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closePencilDropdown();
            if (editHref) window.location.href = editHref;
        });

        activePencilDropdown = menu;
    }

    document.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!target) return;

        if (activePencilDropdown && !target.closest('.fxn-offer-pencil-dropdown')) {
            const clickedBtn = target.closest('.offer-list-title-button a, a.offer-list-title-button, .offer-list-title-container a.btn, .offer-list-title-container a[href*="/trade"]');
            if (!clickedBtn) closePencilDropdown();
        }

        if (!isOwnProfilePage()) return;
        const pencilLink = target.closest('.offer .offer-list-title-button a, .offer a.offer-list-title-button, .offer .offer-list-title-container a[href*="/trade"], .offer .offer-list-title-container a.btn');
        if (!pencilLink) return;
        if (pencilLink.closest('h3')) return;

        const editHref = pencilLink.getAttribute('href') || '';
        e.preventDefault();
        e.stopPropagation();
        openPencilDropdown(pencilLink, editHref);
    }, true);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closePencilDropdown();
        }
    });

    // Глобальная точка доступа для вызова из других модулей/настроек
    window.__foxenApplyLotBanners = scheduleScan;
    window.__foxenOpenProfileBannerPanel = openProfileBannerPanel;
    window.__foxenCloseProfileBannerPanel = closeProfileBannerPanel;
    window.__foxenSaveLotBannerToServer = saveLotBannerToServer;
    window.__foxenLotBannersPresets = PRESETS;
    window.__foxenLotBannersNums = AVAILABLE_BANNER_NUMS;

    // Первичная инициализация
    detectMyUserInfo();
    reloadSettings(() => {
        scheduleScan();
    });

    // Наблюдение за динамическими изменениями DOM (только на страницах со списками лотов)
    const mayHaveLotTables = /\/(lots|chips|users)\//.test(window.location.pathname)
        || !!document.querySelector('.tc, .offer, .profile-data-container, .showcase-table');
    if (mayHaveLotTables) {
        const observer = new MutationObserver((mutations) => {
            let shouldScan = false;
            for (const m of mutations) {
                if (m.addedNodes.length > 0) {
                    for (let i = 0; i < m.addedNodes.length; i++) {
                        const node = m.addedNodes[i];
                        if (node.nodeType === 1) { // ELEMENT_NODE
                            if (node.classList?.contains('tc-item') || node.querySelector?.('.tc-item')) {
                                shouldScan = true;
                                break;
                            }
                        }
                    }
                }
                if (shouldScan) break;
            }
            if (shouldScan) scheduleScan();
        });

        observer.observe(document.getElementById('content') || document.body, { childList: true, subtree: true });
    }

    // Повторный запуск после полной загрузки страницы и при смене ширины экрана
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleScan);
    }
    window.addEventListener('load', scheduleScan);
    window.addEventListener('resize', () => {
        if (resizeRescanTimer) clearTimeout(resizeRescanTimer);
        resizeRescanTimer = setTimeout(() => {
            resizeRescanTimer = null;
            scheduleScan();
        }, 150);
    }, { passive: true });
})();
