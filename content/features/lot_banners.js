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
        try {
            return api.runtime.getURL(`content/banners/banner${num}.png`);
        } catch (_) {
            return `chrome-extension://${api.runtime?.id || ''}/content/banners/banner${num}.png`;
        }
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
    let isEnabled = true;
    let myLotBannerChoice = 'banner11'; // По умолчанию banner11.png
    let myCustomBannerUrl = null;
    let myBannerBrightness = 95;
    let applyToAllLotsMode = false;

    function applyBrightnessVariables(brightness) {
        const b = Math.max(20, Math.min(100, parseInt(brightness, 10) || 95));
        const opacityVal = (b / 100).toFixed(2);
        if (document.documentElement) {
            document.documentElement.style.setProperty('--fxn-lot-banner-opacity', opacityVal);
        }
    } // true = показывать демо-баннер на всех лотах, false = на лотах с баннерами и своих
    let publicProfilesRegistry = null;
    let myUserId = null;
    let myUsername = null;
    let myProfileBannerUrl = null;
    let myProfileBannerId = null;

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
                return `https://cdn.foxen.site/download/Catalog/Banners/${trimmed.toUpperCase()}.png`;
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
        const userLink = row.querySelector('.media-user a[href*="/users/"], .tc-user a[href*="/users/"], a[href*="/users/"]');
        let userId = null;
        if (userLink && userLink.href) {
            const m = userLink.href.match(/\/users\/(\d+)/);
            if (m) userId = m[1];
        }

        const userEl = row.querySelector('.media-user-name, .tc-user-name, .media-user a, .user-name');
        let username = '';
        if (userEl) {
            username = userEl.textContent.trim();
        }

        // Проверяем, является ли лот нашим собственным:
        // В FunPay только у собственных лотов в таблице есть чекбокс .lot-box
        const hasLotBox = Boolean(row.querySelector('.lot-box, input[type="checkbox"][name*="offer"]'));
        const isOwn = hasLotBox ||
            (myUserId && userId && String(userId) === String(myUserId)) ||
            (myUsername && username && cleanUser(username) === cleanUser(myUsername));

        return { userId, username, cleanName: cleanUser(username), isOwn };
    }

    function getBannerForRow(sellerInfo) {
        // 1. Собственный лот пользователя
        if (sellerInfo.isOwn) {
            if (myLotBannerChoice === 'custom' && myCustomBannerUrl) {
                return resolveBannerUrl(myCustomBannerUrl);
            }
            if (myLotBannerChoice === 'profile') {
                const profUrl = myProfileBannerUrl || (myProfileBannerId && resolveBannerUrl(myProfileBannerId));
                if (profUrl) return profUrl;
            }
            if (myLotBannerChoice && PRESETS[myLotBannerChoice]) {
                return PRESETS[myLotBannerChoice].url;
            }
            if (myLotBannerChoice && (myLotBannerChoice.startsWith('http') || myLotBannerChoice.startsWith('data:') || myLotBannerChoice.startsWith('chrome-extension:'))) {
                return myLotBannerChoice;
            }
            // По умолчанию для собственных лотов - banner11.png
            return PRESETS['banner11'].url;
        }

        // 2. Чужой лот: ищем в публичном реестре профилей Foxen
        if (publicProfilesRegistry) {
            let prof = null;
            if (sellerInfo.userId && publicProfilesRegistry.by_fp_id) {
                prof = publicProfilesRegistry.by_fp_id[String(sellerInfo.userId)];
            }
            if (!prof && sellerInfo.cleanName && publicProfilesRegistry.by_username) {
                prof = publicProfilesRegistry.by_username[sellerInfo.cleanName];
            }
            if (prof && (prof.banner_url || prof.banner_id)) {
                return resolveBannerUrl(prof.banner_url || prof.banner_id);
            }
        }

        // 3. Режим "Применять ко всем лотам" (для демонстрации / оформления всех лотов)
        if (applyToAllLotsMode) {
            return PRESETS['banner11'].url;
        }

        return null;
    }

    function applyBannerToRow(row, bannerUrl) {
        // Удаляем любые ранее вставленные DOM-слои, которые смещали ячейки и колонки таблицы
        const legacyLayers = row.querySelectorAll('.fxn-lot-banner-layer');
        if (legacyLayers.length > 0) {
            legacyLayers.forEach(el => el.remove());
        }

        if (!bannerUrl) {
            if (row.classList.contains('fxn-has-banner')) {
                row.classList.remove('fxn-has-banner');
                row.style.removeProperty('--fxn-lot-banner-url');
                row.style.removeProperty('background-image');
            }
            return;
        }

        const targetBg = `url("${bannerUrl.replace(/"/g, '%22')}")`;
        row.style.setProperty('--fxn-lot-banner-url', targetBg);
        row.style.setProperty('background-image', targetBg, 'important');
        if (!row.classList.contains('fxn-has-banner')) {
            row.classList.add('fxn-has-banner');
        }
    }

    function scanAndApply() {
        if (!isEnabled) {
            document.querySelectorAll('.fxn-lot-banner-layer').forEach(el => el.remove());
            document.querySelectorAll('.fxn-has-banner').forEach(el => {
                el.classList.remove('fxn-has-banner');
                el.style.removeProperty('--fxn-lot-banner-url');
                el.style.removeProperty('background-image');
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

            const res = await new Promise(r => storage.local.get([
                'offerBannersEnabled',
                'fxn_my_lot_banner',
                'fxn_my_lot_banner_custom_url',
                'fxn_lot_banner_brightness',
                'fxn_lot_banners_mode',
                'fxnPublicProfilesRegistry',
                'foxenUserProfile',
                'foxen_user_profile',
                'fxnProfileDescrCache',
                'fpCurrentUserInfo'
            ], r));

            isEnabled = res.offerBannersEnabled !== false; // по умолчанию включено
            myLotBannerChoice = res.fxn_my_lot_banner || 'banner11';
            if (['heart_hands', 'screen1', 'crimson_roses', 'white_roses'].includes(myLotBannerChoice)) {
                myLotBannerChoice = 'banner11';
            }
            myCustomBannerUrl = res.fxn_my_lot_banner_custom_url || null;
            myBannerBrightness = res.fxn_lot_banner_brightness !== undefined ? parseInt(res.fxn_lot_banner_brightness, 10) : 95;
            applyBrightnessVariables(myBannerBrightness);
            applyToAllLotsMode = res.fxn_lot_banners_mode === 'all';

            if (res.fxnPublicProfilesRegistry && res.fxnPublicProfilesRegistry.data) {
                publicProfilesRegistry = res.fxnPublicProfilesRegistry.data;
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
                    myLotBannerChoice = changes.fxn_my_lot_banner.newValue || 'heart_hands';
                    needUpdate = true;
                }
                if (changes.fxn_my_lot_banner_custom_url) {
                    myCustomBannerUrl = changes.fxn_my_lot_banner_custom_url.newValue || null;
                    needUpdate = true;
                }
                if (changes.fxn_lot_banner_brightness) {
                    myBannerBrightness = parseInt(changes.fxn_lot_banner_brightness.newValue, 10) || 95;
                    applyBrightnessVariables(myBannerBrightness);
                }
                if (changes.fxn_lot_banners_mode) {
                    applyToAllLotsMode = changes.fxn_lot_banners_mode.newValue === 'all';
                    needUpdate = true;
                }
                if (changes.fxnPublicProfilesRegistry) {
                    publicProfilesRegistry = changes.fxnPublicProfilesRegistry.newValue?.data || null;
                    needUpdate = true;
                }
                if (needUpdate) scheduleScan();
            });
        }
    } catch (_) {}

    // Глобальная точка доступа для вызова из других модулей/настроек
    window.__foxenApplyLotBanners = scheduleScan;
    window.__foxenLotBannersPresets = PRESETS;
    window.__foxenLotBannersNums = AVAILABLE_BANNER_NUMS;

    // Первичная инициализация
    detectMyUserInfo();
    reloadSettings(() => {
        scheduleScan();
    });

    // Наблюдение за динамическими изменениями DOM (фильтры лотов, поиск, переключение вкладок)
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

    observer.observe(document.body, { childList: true, subtree: true });

    // Повторный запуск после полной загрузки страницы
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleScan);
    }
    window.addEventListener('load', scheduleScan);
})();
