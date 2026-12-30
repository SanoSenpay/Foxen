// content/features/order_key_activation.js
// =============================================================================
// Foxen — Парсер автовыдачи ключей Foxen Premium на странице заказа (/orders/ID/)
//
// Отслеживает официальные лоты Foxen Premium на FunPay:
//   - 1 месяц:    https://funpay.com/lots/offer?id=86998864
//   - 3 месяца:   https://funpay.com/lots/offer?id=86998859
//   - 6 месяцев:  https://funpay.com/lots/offer?id=86998853
//   - 12 месяцев: https://funpay.com/lots/offer?id=86998170
//
// Перед показом плашки ВСЕГДА проверяет реальное наличие и доступность ключа
// в Redis через READ-ONLY эндпоинт POST /api/check-key.
// Кнопка «Активировать» открывает дополнительное подтверждение (нативный <dialog>),
// и только после явного подтверждения вызывает fxnRedeemLicenseKey().
// =============================================================================

(function () {
    'use strict';

    const OFFICIAL_PREMIUM_OFFERS = Object.freeze({
        '86998864': Object.freeze({ offerId: '86998864', months: 1, days: 30, label: '1 месяц' }),
        '86998859': Object.freeze({ offerId: '86998859', months: 3, days: 90, label: '3 месяца' }),
        '86998853': Object.freeze({ offerId: '86998853', months: 6, days: 180, label: '6 месяцев' }),
        '86998170': Object.freeze({ offerId: '86998170', months: 12, days: 365, label: '12 месяцев' })
    });

    const RECENT_OFFER_SESSION_KEY = 'fxn_recent_premium_offer';
    const RECENT_OFFER_STORAGE_KEY = 'foxenRecentPremiumOffer';
    const RECENT_OFFER_TTL_MS = 30 * 60 * 1000; // 30 минут

    const DISMISSED_KEYS_STORAGE_KEY = 'foxenDismissedOrderKeys';
    const DISMISSED_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 дней

    const MAX_CANDIDATE_KEYS = 5;

    // Стандартный формат generate_license_key() в FoxenBot: FXN-M01-XXXX-XXXX-XXXX-XXXX
    const STANDARD_KEY_RE = /\bFXN-(?:M01|M03|M06|M12|LIFE)-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/gi;
    // Расширенный формат на случай коротких/кастомных админ-ключей в keys:list
    const EXTENDED_KEY_RE = /\bFXN-[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,8}){1,5}\b/gi;

    const ICONS = {
        key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m17 6 3 3"/><path d="m14.5 8.5 2.5 2.5"/></svg>',
        spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>',
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
        eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
        eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>',
        shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
        warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>'
    };

    const _checkedKeyCache = new Map(); // key -> verification response
    let _scanInFlight = false;
    let _lastRenderedSignature = '';
    let _activeState = null;

    function getStorageLocal() {
        try {
            return (typeof browser !== 'undefined' ? browser : chrome)?.storage?.local || null;
        } catch (_) {
            return null;
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function notify(msg, isErr) {
        if (typeof window.showNotification === 'function') {
            try {
                window.showNotification(msg, !!isErr);
                return;
            } catch (_) {}
        }
        try {
            const el = document.createElement('div');
            el.textContent = msg;
            el.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483640;'
                + 'background:' + (isErr ? '#991b1b' : '#18181b') + ';color:#fff;padding:10px 16px;border-radius:10px;'
                + 'border:1px solid rgba(255,255,255,0.14);font-size:13px;font-family:Inter,system-ui,sans-serif;'
                + 'box-shadow:0 8px 24px rgba(0,0,0,0.35);';
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 3200);
        } catch (_) {}
    }

    function getOrderIdFromPath(pathname) {
        const m = String(pathname || '').match(/^\/orders\/([A-Z0-9]{6,})\/?$/i);
        return m ? m[1].toUpperCase() : '';
    }

    function maskLicenseKey(key) {
        const clean = String(key || '').trim().toUpperCase();
        const parts = clean.split('-');
        if (parts.length >= 4) {
            return parts.map((part, idx) => {
                if (idx <= 1 || idx === parts.length - 1) return part;
                return '•'.repeat(Math.max(4, part.length));
            }).join('-');
        }
        if (clean.length <= 8) return clean;
        return `${clean.slice(0, 4)}${'•'.repeat(Math.max(4, clean.length - 8))}${clean.slice(-4)}`;
    }

    function extractKeysFromText(text) {
        const src = String(text || '');
        if (!src) return [];
        const found = [];
        const seen = new Set();

        for (const re of [STANDARD_KEY_RE, EXTENDED_KEY_RE]) {
            re.lastIndex = 0;
            let match;
            while ((match = re.exec(src)) !== null) {
                const candidate = match[0].toUpperCase();
                if (candidate.length >= 10 && candidate.length <= 64 && !seen.has(candidate)) {
                    seen.add(candidate);
                    found.push(candidate);
                    if (found.length >= MAX_CANDIDATE_KEYS) return found;
                }
            }
        }
        return found;
    }

    function extractOfferIdFromUrl(rawUrl) {
        const s = String(rawUrl || '');
        if (!s) return '';
        const m = s.match(/\/lots\/offer\?(?:[^#]*&)?id=(\d+)/i);
        if (m && OFFICIAL_PREMIUM_OFFERS[m[1]]) return m[1];
        return '';
    }

    // ── Отслеживание посещения/покупки официального лота Foxen Premium ──
    function persistRecentPremiumOffer(offer) {
        if (!offer || !offer.offerId) return;
        const payload = {
            offerId: offer.offerId,
            label: offer.label,
            days: offer.days,
            months: offer.months,
            ts: Date.now()
        };
        try {
            sessionStorage.setItem(RECENT_OFFER_SESSION_KEY, JSON.stringify(payload));
        } catch (_) {}
        const storage = getStorageLocal();
        if (storage) {
            storage.set({ [RECENT_OFFER_STORAGE_KEY]: payload }).catch(() => {});
        }
    }

    function trackOfficialOfferPageVisit() {
        if (!window.location.pathname.includes('/lots/offer')) return;
        const id = new URLSearchParams(window.location.search).get('id') || '';
        const offer = OFFICIAL_PREMIUM_OFFERS[id];
        if (!offer) return;

        persistRecentPremiumOffer(offer);

        const refresh = () => persistRecentPremiumOffer(offer);
        document.addEventListener('submit', (e) => {
            if (e.target && e.target.closest && e.target.closest('form')) refresh();
        }, true);
        document.addEventListener('click', (e) => {
            const btn = e.target && e.target.closest ? e.target.closest('button, input[type="submit"], a.btn') : null;
            if (!btn) return;
            const label = String(btn.textContent || btn.value || '').toLowerCase();
            if (/купить|оплатить|buy|pay/.test(label)) refresh();
        }, true);
    }

    async function loadRecentPremiumOffer() {
        const now = Date.now();
        try {
            const raw = sessionStorage.getItem(RECENT_OFFER_SESSION_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed?.offerId && OFFICIAL_PREMIUM_OFFERS[parsed.offerId] && (now - Number(parsed.ts || 0) <= RECENT_OFFER_TTL_MS)) {
                    return parsed;
                }
            }
        } catch (_) {}

        const storage = getStorageLocal();
        if (storage) {
            try {
                const res = await storage.get([RECENT_OFFER_STORAGE_KEY]);
                const parsed = res?.[RECENT_OFFER_STORAGE_KEY];
                if (parsed?.offerId && OFFICIAL_PREMIUM_OFFERS[parsed.offerId] && (now - Number(parsed.ts || 0) <= RECENT_OFFER_TTL_MS)) {
                    return parsed;
                }
            } catch (_) {}
        }
        return null;
    }

    function detectMatchedOfficialOffer(doc, recentOffer, orderText, referrer) {
        if (doc && typeof doc.querySelectorAll === 'function') {
            const links = doc.querySelectorAll('a[href*="offer?id="]');
            for (const a of links) {
                const id = extractOfferIdFromUrl(a.getAttribute('href'));
                if (id) return OFFICIAL_PREMIUM_OFFERS[id];
            }
        }
        const refId = extractOfferIdFromUrl(referrer);
        if (refId) return OFFICIAL_PREMIUM_OFFERS[refId];

        if (recentOffer?.offerId && OFFICIAL_PREMIUM_OFFERS[recentOffer.offerId]) {
            const lowered = String(orderText || '').toLowerCase();
            if (lowered.includes('foxen') || lowered.includes('fxn-')) {
                return OFFICIAL_PREMIUM_OFFERS[recentOffer.offerId];
            }
        }
        return null;
    }

    function getOrderTextSummary(doc) {
        if (!doc) return '';
        const parts = [];
        doc.querySelectorAll('.param-item').forEach((item) => {
            parts.push(item.textContent || '');
        });
        const header = doc.querySelector('h1.page-header');
        if (header) parts.push(header.textContent || '');
        return parts.join(' ').replace(/\s+/g, ' ').trim();
    }

    async function detectCurrentFunPayUser(doc) {
        const d = doc || document;
        let id = '';
        let username = '';

        // 1. data-app-data на body
        try {
            const rawApp = d.body?.getAttribute('data-app-data') || '';
            if (rawApp) {
                const appData = JSON.parse(rawApp);
                if (appData && appData.userId && /^\d+$/.test(String(appData.userId))) {
                    id = String(appData.userId);
                }
            }
        } catch (_) {}

        // 2. Шапка сайта (.user-link-dropdown)
        const navLink = d.querySelector('.user-link-dropdown[href*="/users/"], .navbar-right a[href*="/users/"]');
        if (navLink) {
            const href = navLink.getAttribute('href') || '';
            const m = href.match(/\/users\/(\d+)/);
            if (m && !id) id = m[1];
            const nameEl = navLink.querySelector('.user-link-name') || d.querySelector('.user-link-dropdown .user-link-name, .navbar-right .user-link-name');
            if (nameEl) username = (nameEl.textContent || '').trim();
        }

        // 3. Fallback к кэшу профиля Foxen
        if ((!id || !username) && typeof window.fxnGetCachedProfile === 'function') {
            try {
                const prof = await window.fxnGetCachedProfile({ ignoreTTL: true });
                if (prof) {
                    const pId = String(prof.FP_USER_ID || prof.funpay_id || '').replace(/^#/, '').trim();
                    if (!id && /^\d+$/.test(pId)) id = pId;
                    if (!username && prof.FP_USER && !String(prof.FP_USER).startsWith('User_')) {
                        username = String(prof.FP_USER).trim();
                    }
                }
            } catch (_) {}
        }

        return { id, username };
    }

    // ── Защита от показа продавцу на странице проданного им заказа ──
    function isCurrentUserBuyerOnOrder(doc, currentUser, orderId) {
        if (!doc) return false;

        // Возвращённые заказы пропускаем
        const statusEl = doc.querySelector('.order-status, .tc-status');
        if (statusEl) {
            const st = String(statusEl.textContent || '').toLowerCase();
            if (st.includes('возврат') || st.includes('refund')) return false;
        }

        // Кнопки/формы возврата денег доступны только продавцу
        if (doc.querySelector('form[action*="refund"], button[data-action*="refund"], a[href*="refund"]')) {
            return false;
        }
        const actionEls = doc.querySelectorAll('.order-actions button, .order-actions a, .page-content button, .page-content a.btn');
        for (const el of actionEls) {
            const txt = String(el.textContent || '').trim().toLowerCase();
            if (/вернуть\s+деньги|refund\s+money/.test(txt)) {
                return false;
            }
        }

        const myName = String(currentUser?.username || '').trim().toLowerCase();
        const myId = String(currentUser?.id || '').trim();

        // Проверяем системное сообщение "Покупатель <Nick> оплатил заказ #<ID>"
        const cleanOrderId = String(orderId || '').toUpperCase();
        const msgItems = doc.querySelectorAll('.chat-msg-list .chat-msg-item, .chat-msg-list .chat-msg-body');
        for (const item of msgItems) {
            const txt = String(item.textContent || '');
            const m = txt.match(/Покупатель\s+([^\s.,:;!?()]+)\s+оплатил\s+заказ\s+#([A-Z0-9]+)/i);
            if (m && (!cleanOrderId || m[2].toUpperCase() === cleanOrderId)) {
                if (myName && m[1].trim().toLowerCase() !== myName) {
                    return false;
                }
                break;
            }
        }

        // Если собеседник в шапке чата совпадает с текущим пользователем — странное состояние, пропускаем
        const peerLink = doc.querySelector('.chat-header .media-user-name a[href*="/users/"]');
        if (peerLink && myId) {
            const pm = (peerLink.getAttribute('href') || '').match(/\/users\/(\d+)/);
            if (pm && pm[1] === myId) return false;
        }

        return true;
    }

    function extractFoxenKeysFromOrder(doc, matchedOffer, currentUser) {
        if (!doc) return [];
        const keys = [];
        const seen = new Set();
        const pushAll = (list) => {
            for (const k of list) {
                if (!seen.has(k)) {
                    seen.add(k);
                    keys.push(k);
                    if (keys.length >= MAX_CANDIDATE_KEYS) break;
                }
            }
        };

        // 1. Основной источник: блок автовыдачи (.order-secrets-box)
        const secretItems = doc.querySelectorAll('.order-secrets-box .order-secrets-list li');
        for (const li of secretItems) {
            const copyBtn = li.querySelector('.btn-copy[data-copy]');
            let raw = copyBtn ? copyBtn.getAttribute('data-copy') : '';
            if (!raw || !raw.trim()) {
                const ph = li.querySelector('.secret-placeholder');
                raw = ph ? (ph.innerText ?? ph.textContent) : (li.innerText ?? li.textContent);
            }
            pushAll(extractKeysFromText(raw));
            if (keys.length >= MAX_CANDIDATE_KEYS) return keys;
        }

        // 2. Резервный источник: сообщения чата НЕ от текущего пользователя,
        //    только если лот официальный или в описании заказа упоминается Foxen
        if (keys.length === 0) {
            const orderText = getOrderTextSummary(doc).toLowerCase();
            if (matchedOffer || orderText.includes('foxen')) {
                const myName = String(currentUser?.username || '').trim().toLowerCase();
                const chatItems = doc.querySelectorAll('.chat-msg-list .chat-msg-item');
                for (const item of chatItems) {
                    const authorEl = item.querySelector('.media-user-name a, .media-user-name span, .chat-msg-author-link');
                    const authorName = String(authorEl?.textContent || '').trim().toLowerCase();
                    if (myName && authorName && authorName === myName) continue;
                    const bodyEl = item.querySelector('.chat-msg-text, .chat-msg-body') || item;
                    pushAll(extractKeysFromText(bodyEl.textContent || ''));
                    if (keys.length >= MAX_CANDIDATE_KEYS) break;
                }
            }
        }

        return keys;
    }

    // ── Хранение отклонённых ключей («Нет, не хочу») ──
    async function loadDismissedMap() {
        const storage = getStorageLocal();
        if (!storage) return {};
        try {
            const res = await storage.get([DISMISSED_KEYS_STORAGE_KEY]);
            const raw = res?.[DISMISSED_KEYS_STORAGE_KEY];
            if (!raw || typeof raw !== 'object') return {};
            const now = Date.now();
            const cleaned = {};
            let mutated = false;
            for (const [k, ts] of Object.entries(raw)) {
                if (typeof ts === 'number' && (now - ts <= DISMISSED_TTL_MS)) {
                    cleaned[k] = ts;
                } else {
                    mutated = true;
                }
            }
            if (mutated) {
                storage.set({ [DISMISSED_KEYS_STORAGE_KEY]: cleaned }).catch(() => {});
            }
            return cleaned;
        } catch (_) {
            return {};
        }
    }

    async function saveDismissedKeys(orderId, keys) {
        const storage = getStorageLocal();
        if (!storage || !orderId || !Array.isArray(keys) || !keys.length) return;
        try {
            const map = await loadDismissedMap();
            const now = Date.now();
            for (const k of keys) {
                map[`${orderId}:${k}`] = now;
            }
            await storage.set({ [DISMISSED_KEYS_STORAGE_KEY]: map });
        } catch (_) {}
    }

    function formatPlanBadge(entry, matchedOffer) {
        if (entry.is_lifetime) return 'Навсегда · Бессрочно';
        const label = entry.plan_label || matchedOffer?.label || '';
        const days = Number(entry.duration_days || matchedOffer?.days || 0);
        if (label && days > 0) return `${label} · ${days} дн.`;
        if (label) return label;
        if (days > 0) return `${days} дн.`;
        return 'Premium';
    }

    function formatPlanLine(entry, matchedOffer) {
        if (entry.is_lifetime) return 'Foxen Premium — Навсегда (бессрочно)';
        const label = entry.plan_label || matchedOffer?.label || 'Premium';
        const days = Number(entry.duration_days || matchedOffer?.days || 0);
        return days > 0
            ? `Foxen Premium — ${label} (${days} дн.)`
            : `Foxen Premium — ${label}`;
    }

    function removeExistingPrompt() {
        const el = document.getElementById('fxn-premium-key-prompt');
        if (el) el.remove();
        _lastRenderedSignature = '';
    }

    function renderSuccessState(card, result, selectedEntry, remainingCount) {
        const sub = result?.subscription;
        let expText = 'Подписка активирована на ваш аккаунт.';
        if (sub?.is_lifetime) {
            expText = 'Предоставлен бессрочный доступ Foxen Premium.';
        } else if (sub?.expires_at) {
            try {
                const dateStr = new Date(sub.expires_at).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                });
                expText = `Действует до ${dateStr}.`;
            } catch (_) {
                expText = `Активна (${selectedEntry.plan_label || 'Premium'}).`;
            }
        }
        if (remainingCount > 0) {
            expText += ` Осталось ключей в заказе: ${remainingCount}.`;
        }

        card.className = 'fxn-key-prompt is-success';
        card.innerHTML = `
            <div class="fxn-key-prompt-top">
                <div class="fxn-key-prompt-icon is-success">${ICONS.check}</div>
                <div class="fxn-key-prompt-copy">
                    <div class="fxn-key-prompt-eyebrow">
                        <span class="fxn-key-brand">FOXEN PREMIUM</span>
                        <span class="fxn-key-plan-pill is-success">Активировано</span>
                    </div>
                    <div class="fxn-key-prompt-title">Foxen Premium успешно активирован</div>
                    <div class="fxn-key-prompt-desc">${escapeHtml(expText)}</div>
                </div>
                <button type="button" class="fxn-key-icon-close" data-action="close-success" aria-label="Закрыть">${ICONS.close}</button>
            </div>
        `;
        card.querySelector('[data-action="close-success"]')?.addEventListener('click', () => {
            card.classList.add('is-dismissing');
            setTimeout(() => card.remove(), 220);
        });
    }

    // ── Шаг 2: Нативный <dialog> с дополнительным подтверждением активации ──
    function openConfirmModal(state, entry) {
        document.getElementById('fxn-key-confirm-modal')?.remove();

        const dialog = document.createElement('dialog');
        dialog.id = 'fxn-key-confirm-modal';
        dialog.className = 'fxn-key-modal';
        dialog.setAttribute('closedby', 'any');
        dialog.setAttribute('aria-labelledby', 'fxn-key-modal-title');

        const hasUserId = Boolean(state.currentUser?.id && /^\d+$/.test(state.currentUser.id));
        const masked = maskLicenseKey(entry.key);
        const planLine = formatPlanLine(entry, state.matchedOffer);
        const userLabel = state.currentUser?.username
            ? `${state.currentUser.username} (#${state.currentUser.id})`
            : `#${state.currentUser.id}`;

        dialog.innerHTML = `
            <div class="fxn-key-modal-surface">
                <div class="fxn-key-modal-head">
                    <div class="fxn-key-modal-badge">${ICONS.shield}<span>Подтверждение</span></div>
                    <button type="button" class="fxn-key-icon-close" data-action="cancel" aria-label="Закрыть">${ICONS.close}</button>
                </div>
                <h1 id="fxn-key-modal-title" class="fxn-key-modal-title">Активировать Foxen Premium?</h1>
                <p class="fxn-key-modal-lead">Проверьте данные перед активацией. После подтверждения ключ будет немедленно использован и привязан к указанному аккаунту.</p>

                <div class="fxn-key-modal-rows">
                    <div class="fxn-key-modal-row">
                        <span class="fxn-key-modal-label">Тариф</span>
                        <span class="fxn-key-modal-val">${escapeHtml(planLine)}</span>
                    </div>
                    <div class="fxn-key-modal-row">
                        <span class="fxn-key-modal-label">Ключ</span>
                        <div class="fxn-key-modal-keywrap">
                            <code class="fxn-key-modal-code" data-role="key-code">${escapeHtml(masked)}</code>
                            <button type="button" class="fxn-key-eye-btn" data-action="toggle-key" title="Показать или скрыть ключ" aria-label="Показать или скрыть ключ" aria-pressed="false">${ICONS.eye}</button>
                        </div>
                    </div>
                    <div class="fxn-key-modal-row">
                        <span class="fxn-key-modal-label">Аккаунт FunPay</span>
                        ${hasUserId
                            ? `<span class="fxn-key-modal-val">${escapeHtml(userLabel)}</span>`
                            : `<input type="text" inputmode="numeric" pattern="[0-9]*" class="fxn-key-modal-input" data-role="fp-id-input" placeholder="Введите ваш FunPay ID" autocomplete="off" />`
                        }
                    </div>
                </div>

                <div class="fxn-key-modal-note">
                    ${ICONS.warn}
                    <span>Ключ одноразовый и не подлежит повторной активации. Если на аккаунте уже есть активная подписка, новый срок добавится к текущему.</span>
                </div>

                <div class="fxn-key-modal-error" data-role="error" role="alert" aria-live="polite"></div>

                <div class="fxn-key-modal-actions">
                    <button type="button" class="fxn-key-btn fxn-key-btn-ghost" data-action="cancel" autofocus>Отмена</button>
                    <button type="button" class="fxn-key-btn fxn-key-btn-primary" data-action="confirm">
                        <span class="fxn-key-btn-label">Подтвердить активацию</span>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        const keyCodeEl = dialog.querySelector('[data-role="key-code"]');
        const eyeBtn = dialog.querySelector('[data-action="toggle-key"]');
        const errorEl = dialog.querySelector('[data-role="error"]');
        const confirmBtn = dialog.querySelector('[data-action="confirm"]');
        const confirmLabel = confirmBtn?.querySelector('.fxn-key-btn-label');
        const fpIdInput = dialog.querySelector('[data-role="fp-id-input"]');
        const cancelBtns = dialog.querySelectorAll('[data-action="cancel"]');

        let revealed = false;
        let isSubmitting = false;

        const setError = (msg) => {
            if (!errorEl) return;
            if (msg) {
                errorEl.textContent = msg;
                errorEl.classList.add('is-visible');
            } else {
                errorEl.textContent = '';
                errorEl.classList.remove('is-visible');
            }
        };

        eyeBtn?.addEventListener('click', () => {
            revealed = !revealed;
            if (keyCodeEl) keyCodeEl.textContent = revealed ? entry.key : masked;
            eyeBtn.innerHTML = revealed ? ICONS.eyeOff : ICONS.eye;
            eyeBtn.setAttribute('aria-pressed', String(revealed));
        });

        cancelBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!isSubmitting) dialog.close('cancel');
            });
        });

        dialog.addEventListener('cancel', (e) => {
            if (isSubmitting) e.preventDefault();
        });

        // Fallback для браузеров без <dialog closedby="any">
        if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
            const isOutside = (ev) => {
                const r = dialog.getBoundingClientRect();
                return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
            };
            let pressedOutside = false;
            dialog.addEventListener('pointerdown', (ev) => { pressedOutside = isOutside(ev); });
            dialog.addEventListener('pointerup', (ev) => {
                if (pressedOutside && isOutside(ev) && !isSubmitting) dialog.close('backdrop');
            });
        }

        dialog.addEventListener('close', () => {
            dialog.returnValue = '';
            document.body.classList.remove('fxn-key-modal-open');
            dialog.remove();
        });

        confirmBtn?.addEventListener('click', async () => {
            if (isSubmitting) return;
            setError('');

            const targetId = hasUserId
                ? state.currentUser.id
                : String(fpIdInput?.value || '').replace(/^#/, '').trim();

            if (!/^\d+$/.test(targetId)) {
                setError('Укажите корректный числовой FunPay ID.');
                fpIdInput?.focus();
                return;
            }

            if (typeof window.fxnRedeemLicenseKey !== 'function') {
                setError('Модуль активации недоступен. Обновите страницу.');
                return;
            }

            isSubmitting = true;
            confirmBtn.disabled = true;
            cancelBtns.forEach((b) => { b.disabled = true; });
            if (confirmLabel) confirmLabel.innerHTML = '<span class="fxn-key-spin"></span>Активация…';

            try {
                const res = await window.fxnRedeemLicenseKey(
                    entry.key,
                    targetId,
                    state.currentUser?.username || ''
                );

                // Помечаем ключ как использованный в локальном кэше
                _checkedKeyCache.set(entry.key, { ok: true, valid: false, reason: 'KEY_NOT_FOUND' });

                isSubmitting = false;
                dialog.close('confirmed');

                // Обновляем список доступных ключей в карточке
                state.entries = state.entries.filter((item) => item.key !== entry.key);
                const card = document.getElementById('fxn-premium-key-prompt');
                if (state.entries.length === 0) {
                    if (card) renderSuccessState(card, res, entry, 0);
                } else {
                    state.selectedKey = state.entries[0].key;
                    renderPromptCard(state);
                }

                notify(res?.message || 'Foxen Premium успешно активирован!');
            } catch (err) {
                isSubmitting = false;
                confirmBtn.disabled = false;
                cancelBtns.forEach((b) => { b.disabled = false; });
                if (confirmLabel) confirmLabel.textContent = 'Подтвердить активацию';
                setError(err?.message || 'Не удалось активировать ключ. Попробуйте позже.');
            }
        });

        document.body.classList.add('fxn-key-modal-open');
        try {
            dialog.showModal();
        } catch (_) {
            document.body.classList.remove('fxn-key-modal-open');
            dialog.remove();
        }
    }

    // ── Шаг 1: Встраиваемая Liquid Glass карточка на странице заказа ──
    function renderPromptCard(state) {
        if (!state || !Array.isArray(state.entries) || state.entries.length === 0) {
            removeExistingPrompt();
            return;
        }

        const selected = state.entries.find((e) => e.key === state.selectedKey) || state.entries[0];
        state.selectedKey = selected.key;

        const signature = `${state.orderId}:${state.entries.map((e) => e.key).join(',')}:${selected.key}`;
        const existing = document.getElementById('fxn-premium-key-prompt');
        if (existing && _lastRenderedSignature === signature) return;

        const card = existing || document.createElement('section');
        card.id = 'fxn-premium-key-prompt';
        card.className = 'fxn-key-prompt';
        card.setAttribute('aria-label', 'Активация Foxen Premium');

        const planBadge = formatPlanBadge(selected, state.matchedOffer);
        const maskedKey = maskLicenseKey(selected.key);
        const hasMultiple = state.entries.length > 1;
        const accountText = state.currentUser?.id
            ? `Аккаунт: ${state.currentUser.username ? state.currentUser.username + ' ' : ''}(#${state.currentUser.id})`
            : 'Укажите FunPay ID на следующем шаге';

        const pickerHtml = hasMultiple
            ? `<div class="fxn-key-picker" role="tablist" aria-label="Выберите ключ">
                ${state.entries.map((item, idx) => `
                    <button type="button" role="tab" aria-selected="${item.key === selected.key}" class="fxn-key-pill${item.key === selected.key ? ' is-active' : ''}" data-select-key="${escapeHtml(item.key)}">
                        Ключ #${idx + 1} · ${escapeHtml(item.plan_label || 'Premium')}
                    </button>
                `).join('')}
               </div>`
            : '';

        card.innerHTML = `
            <div class="fxn-key-prompt-top">
                <div class="fxn-key-prompt-icon">${ICONS.spark}</div>
                <div class="fxn-key-prompt-copy">
                    <div class="fxn-key-prompt-eyebrow">
                        <span class="fxn-key-brand">FOXEN PREMIUM</span>
                        <span class="fxn-key-plan-pill">${escapeHtml(planBadge)}</span>
                    </div>
                    <div class="fxn-key-prompt-title">Вы купили Foxen Premium, хотите активировать?</div>
                    <div class="fxn-key-prompt-meta">
                        <span class="fxn-key-inline-chip">${ICONS.key}<code>${escapeHtml(maskedKey)}</code></span>
                        <span class="fxn-key-account-hint">${escapeHtml(accountText)}</span>
                    </div>
                </div>
            </div>
            ${pickerHtml}
            <div class="fxn-key-prompt-actions">
                <button type="button" class="fxn-key-btn fxn-key-btn-primary" data-action="activate">Активировать</button>
                <button type="button" class="fxn-key-btn fxn-key-btn-ghost" data-action="dismiss">Нет, не хочу</button>
            </div>
        `;

        card.querySelectorAll('[data-select-key]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.selectedKey = btn.dataset.selectKey;
                renderPromptCard(state);
            });
        });

        card.querySelector('[data-action="activate"]')?.addEventListener('click', () => {
            const current = state.entries.find((e) => e.key === state.selectedKey) || state.entries[0];
            if (current) openConfirmModal(state, current);
        });

        card.querySelector('[data-action="dismiss"]')?.addEventListener('click', async () => {
            const keysToDismiss = state.entries.map((e) => e.key);
            await saveDismissedKeys(state.orderId, keysToDismiss);
            card.classList.add('is-dismissing');
            _lastRenderedSignature = '';
            setTimeout(() => card.remove(), 220);
        });

        if (!existing) {
            const secretsBox = document.querySelector('.order-secrets-box');
            if (secretsBox) {
                secretsBox.insertAdjacentElement('beforebegin', card);
            } else {
                const header = document.querySelector('h1.page-header');
                if (header) header.insertAdjacentElement('afterend', card);
                else return;
            }
        }

        _lastRenderedSignature = signature;
    }

    async function verifyKeyCached(key, funpayId) {
        if (_checkedKeyCache.has(key)) return _checkedKeyCache.get(key);
        if (typeof window.fxnCheckLicenseKey !== 'function') {
            return { ok: false, valid: false, reason: 'NO_CLIENT' };
        }
        const res = await window.fxnCheckLicenseKey(key, funpayId);
        // Не кэшируем сетевые ошибки навсегда, чтобы можно было повторить при следующем скане
        if (res && res.ok) {
            _checkedKeyCache.set(key, res);
        }
        return res;
    }

    async function scanOrderPage() {
        const orderId = getOrderIdFromPath(window.location.pathname);
        if (!orderId) return;
        if (_scanInFlight) return;
        if (document.getElementById('fxn-premium-key-prompt')?.classList.contains('is-success')) return;

        _scanInFlight = true;
        try {
            const currentUser = await detectCurrentFunPayUser(document);
            if (!isCurrentUserBuyerOnOrder(document, currentUser, orderId)) {
                removeExistingPrompt();
                return;
            }

            const recentOffer = await loadRecentPremiumOffer();
            const orderText = getOrderTextSummary(document);
            const matchedOffer = detectMatchedOfficialOffer(document, recentOffer, orderText, document.referrer);

            const candidateKeys = extractFoxenKeysFromOrder(document, matchedOffer, currentUser);
            if (!candidateKeys.length) return;

            const dismissedMap = await loadDismissedMap();
            const uncheckedKeys = candidateKeys.filter((k) => !dismissedMap[`${orderId}:${k}`]);
            if (!uncheckedKeys.length) {
                removeExistingPrompt();
                return;
            }

            const checks = await Promise.all(
                uncheckedKeys.map(async (key) => ({
                    key,
                    res: await verifyKeyCached(key, currentUser.id)
                }))
            );

            const validEntries = checks
                .filter((item) => item.res && item.res.ok && item.res.valid === true)
                .map((item) => ({
                    key: item.key,
                    duration_days: Number(item.res.duration_days || 0),
                    is_lifetime: Boolean(item.res.is_lifetime),
                    plan_label: item.res.plan_label || matchedOffer?.label || '',
                    remaining_uses: item.res.remaining_uses ?? null
                }));

            if (!validEntries.length) {
                removeExistingPrompt();
                return;
            }

            _activeState = {
                orderId,
                currentUser,
                matchedOffer,
                entries: validEntries,
                selectedKey: (_activeState?.orderId === orderId && validEntries.some((e) => e.key === _activeState.selectedKey))
                    ? _activeState.selectedKey
                    : validEntries[0].key
            };

            renderPromptCard(_activeState);
        } catch (err) {
            console.warn('[Foxen] Order key activation scan error:', err);
        } finally {
            _scanInFlight = false;
        }
    }

    let _scanTimer = null;
    function scheduleScan() {
        clearTimeout(_scanTimer);
        _scanTimer = setTimeout(() => { scanOrderPage(); }, 260);
    }

    function init() {
        trackOfficialOfferPageVisit();
        if (!getOrderIdFromPath(window.location.pathname)) return;

        scanOrderPage();
        if (typeof MutationObserver !== 'undefined') {
            const root = document.getElementById('content') || document.body;
            let ticks = 0;
            const obs = new MutationObserver(() => {
                ticks++;
                if (ticks > 40) {
                    obs.disconnect();
                    return;
                }
                scheduleScan();
            });
            obs.observe(root, { childList: true, subtree: true });
        }
    }

    // Экспорт чистых хелперов для автотестов
    if (typeof window !== 'undefined') {
        window.__fxnOrderKeyActivation = {
            OFFICIAL_PREMIUM_OFFERS,
            getOrderIdFromPath,
            maskLicenseKey,
            extractKeysFromText,
            extractOfferIdFromUrl,
            detectMatchedOfficialOffer,
            isCurrentUserBuyerOnOrder,
            extractFoxenKeysFromOrder,
            scanOrderPage
        };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
