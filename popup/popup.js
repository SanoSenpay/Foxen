document.addEventListener('DOMContentLoaded', async function () {
    const extApi = (typeof browser !== 'undefined' && browser.permissions) ? browser : chrome;
    const actionApi = extApi.action || extApi.browserAction || chrome.action || chrome.browserAction;
    const storageApi = (typeof browser !== 'undefined' && browser.storage?.local) ? browser.storage.local : chrome.storage.local;
    const tabsApi = (typeof browser !== 'undefined' && browser.tabs) ? browser.tabs : chrome.tabs;

    // ─── Version ────────────────────────────────────────────────────
    const manifest = (extApi.runtime || chrome.runtime).getManifest();
    const version = manifest.version;
    const versionEl = document.getElementById('version-display');
    const footerVerEl = document.getElementById('footer-version');
    if (versionEl)   versionEl.textContent   = `v${version}`;
    if (footerVerEl) footerVerEl.textContent  = version;

    // ─── Host permission check (Firefox / Zen MV3) ──────────────────
    const statusDot = document.getElementById('status-dot');
    const hostPermBanner = document.getElementById('hostPermBanner');
    const grantHostPermBtn = document.getElementById('grantHostPermBtn');
    let hasFunpayAccess = true;

    try {
        if (extApi.permissions?.contains) {
            hasFunpayAccess = await Promise.resolve(extApi.permissions.contains({ origins: ['https://*.funpay.com/*', 'https://*.foxen.cc/*'] }));
        }
    } catch (_) {
        hasFunpayAccess = true;
    }

    if (!hasFunpayAccess) {
        if (hostPermBanner) hostPermBanner.style.display = 'block';
        if (statusDot) {
            statusDot.classList.remove('online', 'offline');
            statusDot.classList.add('warning');
            statusDot.title = 'Нет доступа к funpay.com';
        }
    }

    if (grantHostPermBtn) {
        grantHostPermBtn.addEventListener('click', () => {
            // IMPORTANT: permissions.request() must be called synchronously before any await
            // to preserve the user gesture in Firefox / Chrome.
            const permPromise = extApi.permissions.request({
                origins: ['https://*.funpay.com/*', 'https://*.foxen.cc/*']
            });
            Promise.resolve(permPromise).then(async (granted) => {
                if (!granted) return;
                if (hostPermBanner) hostPermBanner.style.display = 'none';
                try { await Promise.resolve(actionApi?.setBadgeText?.({ text: '' })); } catch (_) {}
                try { await Promise.resolve(actionApi?.setTitle?.({ title: 'Foxen' })); } catch (_) {}
                try {
                    const tabs = await Promise.resolve(tabsApi.query({ url: 'https://funpay.com/*' }));
                    if (Array.isArray(tabs) && tabs.length > 0) {
                        for (const tab of tabs) {
                            try { await Promise.resolve(tabsApi.reload(tab.id)); } catch (_) {}
                        }
                    } else {
                        await Promise.resolve(tabsApi.create({ url: 'https://funpay.com/' }));
                    }
                } catch (_) {}
                window.close();
            }).catch(() => {});
        });
    }

    // ─── Status dot: check if FunPay tab is open + user is logged in ─
    if (hasFunpayAccess) {
        try {
            const tabs = await Promise.resolve(tabsApi.query({ url: 'https://funpay.com/*' }));
            if (Array.isArray(tabs) && tabs.length > 0) {
                statusDot.classList.add('online');
                statusDot.title = 'FunPay открыт';
            } else {
                statusDot.classList.add('offline');
                statusDot.title = 'FunPay не открыт';
            }
        } catch (_) {}
    }

    // ─── Quick stats ─────────────────────────────────────────────────
    try {
        const data = (await Promise.resolve(storageApi.get(['foxenAutoReplies', 'autoBumpEnabled']))) || {};
        const autoReplies = data.foxenAutoReplies || {};
        const anyAR = autoReplies.greetingEnabled
            || autoReplies.keywordsEnabled
            || autoReplies.autoReviewEnabled
            || autoReplies.bonusForReviewEnabled;

        const statsSection = document.getElementById('quickStats');
        const arEl  = document.getElementById('statAutoReply');
        const abEl  = document.getElementById('statAutoBump');

        if (statsSection) statsSection.style.display = 'flex';

        if (arEl) {
            arEl.textContent = anyAR ? 'Включены' : 'Выключены';
            arEl.className   = 'stat-value ' + (anyAR ? 'on' : 'off');
        }
        if (abEl) {
            abEl.textContent = data.autoBumpEnabled ? 'Включено' : 'Выключено';
            abEl.className   = 'stat-value ' + (data.autoBumpEnabled ? 'on' : 'off');
        }
    } catch (_) {}

    // ─── CTA button ──────────────────────────────────────────────────
    document.getElementById('goToFunPayBtn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            const tabs = await Promise.resolve(tabsApi.query({ url: 'https://funpay.com/*' }));
            if (Array.isArray(tabs) && tabs.length > 0) {
                await Promise.resolve(tabsApi.update(tabs[0].id, { active: true }));
                await Promise.resolve((extApi.windows || chrome.windows).update(tabs[0].windowId, { focused: true }));
            } else {
                await Promise.resolve(tabsApi.create({ url: 'https://funpay.com/' }));
            }
        } catch (_) {}
        window.close();
    });

    // ─── Telegram ────────────────────────────────────────────────────
    document.getElementById('telegramBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        tabsApi.create({ url: 'https://t.me/FoxenFF' });
        window.close();
    });

    // ─── Review ──────────────────────────────────────────────────────
    document.getElementById('reviewBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        tabsApi.create({ url: 'https://addons.mozilla.org/ru/firefox/addon/foxen/' });
        window.close();
    });

    // ─── Changelog toggle ────────────────────────────────────────────
    const changelogPanel = document.getElementById('changelog-panel');
    document.getElementById('changelogBtn')?.addEventListener('click', (e) => {
        e.preventDefault();
        if (changelogPanel) {
            const isVisible = changelogPanel.style.display !== 'none';
            changelogPanel.style.display = isVisible ? 'none' : 'block';
        }
    });

    document.getElementById('changelog-close')?.addEventListener('click', () => {
        if (changelogPanel) changelogPanel.style.display = 'none';
    });

    // Auto-show changelog once for new version
    try {
        const { foxenLastSeenVersion } = (await Promise.resolve(storageApi.get('foxenLastSeenVersion'))) || {};
        if (foxenLastSeenVersion !== version) {
            if (changelogPanel) changelogPanel.style.display = 'block';
            await Promise.resolve(storageApi.set({ foxenLastSeenVersion: version }));
        }
    } catch (_) {}
});
