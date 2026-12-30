// content/features/order_page_enhancements.js

function _throttle(fn, ms) {
    let t = 0;
    return (...args) => {
        const now = Date.now();
        if (now - t < ms) return;
        t = now;
        fn(...args);
    };
}

function addOrderStatusBadge() {
    const statusEl = document.querySelector('.order-status, .tc-status');
    if (!statusEl) return;
    const t = statusEl.textContent.trim().toLowerCase();
    let color = '';
    if (t.includes('оплачен'))    color = '#ff9800';
    if (t.includes('выполнен'))   color = '#4caf82';
    if (t.includes('возврат'))    color = '#e05252';
    if (color) statusEl.style.cssText += `;color:${color}!important;font-weight:700;`;
}

// Копирование номера заказа в один клик по клику на номер в заголовке
function makeOrderNumberCopyable() {
    const header = document.querySelector('h1.page-header');
    if (!header || header.dataset.fpOrderCopy) return;

    // Find the text node that contains "#XXXXXXXX"
    const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT, null);
    let node, target = null, match = null;
    while ((node = walker.nextNode())) {
        const m = node.nodeValue.match(/#([A-Z0-9]{6,})/);
        if (m) { target = node; match = m; break; }
    }
    if (!target || !match) return;
    header.dataset.fpOrderCopy = '1';

    const orderId = match[1];
    const full = target.nodeValue;
    const idx = full.indexOf(match[0]);

    const before = document.createTextNode(full.slice(0, idx));
    const after  = document.createTextNode(full.slice(idx + match[0].length));

    const chip = document.createElement('span');
    chip.className = 'fp-order-copy-chip';
    chip.textContent = `#${orderId}`;
    chip.title = 'Нажмите, чтобы скопировать номер заказа';
    chip.style.cssText =
        'cursor:pointer;display:inline-flex;align-items:center;gap:6px;' +
        'border-radius:6px;padding:0 6px;transition:background .15s ease;';
    const icon = document.createElement('span');
    icon.textContent = '⧉';
    icon.style.cssText = 'font-size:0.75em;opacity:.6;';
    chip.appendChild(icon);

    chip.addEventListener('mouseenter', () => chip.style.background = 'rgba(192,38,211,0.15)');
    chip.addEventListener('mouseleave', () => chip.style.background = '');
    chip.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(orderId);
        } catch (_) {
            // Fallback for older contexts
            const ta = document.createElement('textarea');
            ta.value = orderId; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (_) {}
            ta.remove();
        }
        const old = chip.firstChild.nodeValue;
        chip.firstChild.nodeValue = '✓ скопировано ';
        chip.style.color = '#4caf82';
        setTimeout(() => { chip.firstChild.nodeValue = old; chip.style.color = ''; }, 1200);
        if (typeof showNotification === 'function') showNotification(`Номер заказа ${orderId} скопирован`);
    });

    const frag = document.createDocumentFragment();
    frag.appendChild(before);
    frag.appendChild(chip);
    frag.appendChild(after);
    target.parentNode.replaceChild(frag, target);
}

let _colorCodingActive = false;
function initChatListColorCoding() {
    if (!window.location.pathname.startsWith('/chat/')) return;

    if (!document.getElementById('fp-chat-colors')) {
        const style = document.createElement('style');
        style.id = 'fp-chat-colors';
        style.textContent = `
            .contact-item.fp-sc-paid    .media-user-name::after { content:' 🟠'; font-size:10px; }
            .contact-item.fp-sc-done    .media-user-name::after { content:' ✅'; font-size:10px; }
            .contact-item.fp-sc-refund  .media-user-name::after { content:' 🔴'; font-size:10px; }
        `;
        document.head.appendChild(style);
    }

    _colorItems();

    if (!_colorCodingActive) {
        _colorCodingActive = true;
        const list = document.querySelector('.contact-list, .chat-sidebar');
        if (list) {
            new MutationObserver(_throttle(_colorItems, 500))
                .observe(list, { childList: true, subtree: true });
        }
    }
}

function _colorItems() {
    document.querySelectorAll('.contact-item:not(.fp-sc)').forEach(item => {
        item.classList.add('fp-sc');
        const t = item.querySelector('.contact-item-message')?.textContent || '';
        if (/оплатил заказ/i.test(t))               item.classList.add('fp-sc-paid');
        else if (/подтвердил.*выполнение/i.test(t)) item.classList.add('fp-sc-done');
        else if (/вернул деньги/i.test(t))          item.classList.add('fp-sc-refund');
    });
}

function showDearVendorsBanner() {
    if (document.getElementById('fp-dear-vendors-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'fp-dear-vendors-banner';
    banner.style.cssText = `
        position:fixed;top:70px;left:50%;transform:translateX(-50%);
        background:var(--fxn-surface-2, #2a1a1a);border:1px solid #e05252;border-radius:8px;
        padding:10px 18px;z-index:9999;font-family:Inter,sans-serif;
        font-size:13px;color:var(--fxn-text, #ff8a80);display:flex;align-items:center;gap:10px;
        box-shadow:0 4px 16px var(--fxn-shadow, rgba(0,0,0,0.5));max-width:600px;
    `;
    banner.innerHTML = `<span style="font-size:18px;">⚠️</span><span><strong style="color:#e05252;">Системное сообщение FunPay</strong> - это предупреждение от администрации, не от покупателя.</span><button id="fp-vendors-banner-close-btn" style="background:none;border:none;color:#e05252;cursor:pointer;font-size:16px;margin-left:auto;padding:0 0 0 8px;">✕</button>`;
    banner.querySelector('#fp-vendors-banner-close-btn')?.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
    setTimeout(() => banner?.remove(), 8000);
}

chrome.runtime.onMessage.addListener((request) => {
    if (request.action === 'foxenDearVendors') showDearVendorsBanner();
});

let _priceEditInit = false;
function initQuickPriceEdit() {
    if (!window.location.pathname.includes('/trade')) return;

    document.querySelectorAll('a.tc-item:not([data-fp-pe])').forEach(row => {
        row.setAttribute('data-fp-pe', '1');
        const priceEl = row.querySelector('.tc-price, .tc-price-inside');
        const offerMatch = row.getAttribute('href')?.match(/id=(\d+)/);
        if (!priceEl || !offerMatch) return;
        const offerId = offerMatch[1];
        // node id of the current lots page - needed so the background can load the full
        // offer form and merge the price change without wiping other fields.
        const nodeMatch = window.location.pathname.match(/\/lots\/(\d+)/);
        const nodeId = nodeMatch ? nodeMatch[1] : null;

        const editBtn = document.createElement('span');
        editBtn.style.cssText = 'display:none;font-size:11px;color:#C026D3;cursor:pointer;margin-left:4px;vertical-align:middle;user-select:none;';
        editBtn.textContent = '✎';
        editBtn.title = 'Быстро изменить цену';
        priceEl.appendChild(editBtn);

        row.addEventListener('mouseenter', () => editBtn.style.display = 'inline');
        row.addEventListener('mouseleave', (e) => { if (!e.relatedTarget?.closest('#fp-price-popup')) editBtn.style.display = 'none'; });

        editBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            row.setAttribute('data-fp-pe-editing', '1');
            openPricePopup(offerId, priceEl.textContent.replace(/[^\d.,]/g,'').trim(), row, nodeId);
        });
        row.addEventListener('click', (e) => {
            if (row.getAttribute('data-fp-pe-editing')) {
                e.preventDefault();
                e.stopPropagation();
                row.removeAttribute('data-fp-pe-editing');
            }
        }, true);
    });
}

function openPricePopup(offerId, currentPrice, anchor, nodeId) {
    document.getElementById('fp-price-popup')?.remove();
    const popup = document.createElement('div');
    popup.id = 'fp-price-popup';
    const rect = anchor.getBoundingClientRect();
    popup.style.cssText = `position:fixed;left:${Math.min(rect.right+8, window.innerWidth-200)}px;top:${rect.top}px;background:#13141a;border:1px solid #22253a;border-radius:8px;padding:12px;z-index:10000;box-shadow:0 8px 24px rgba(0,0,0,0.5);font-family:Inter,sans-serif;width:176px;`;
    popup.innerHTML = `<div style="font-size:10px;color:#5a5f7a;margin-bottom:6px;font-weight:700;text-transform:uppercase;">Цена</div><input id="fp-pe-input" type="number" step="0.01" value="${parseFloat(currentPrice)||''}" style="width:100%;background:#0e0f16;border:1px solid #22253a;border-radius:5px;padding:6px;color:#d8dae8;font-size:13px;outline:none;font-family:inherit;margin-bottom:8px;"><div style="display:flex;gap:6px;"><button id="fp-pe-save" style="flex:1;background:#C026D3;border:none;color:#fff;border-radius:5px;padding:6px;font-size:12px;cursor:pointer;font-weight:600;">Сохранить</button><button id="fp-pe-cancel" style="background:#1e2030;border:1px solid #2a2d44;color:#9099b8;border-radius:5px;padding:6px 8px;font-size:12px;cursor:pointer;">✕</button></div><div id="fp-pe-status" style="font-size:11px;margin-top:6px;min-height:14px;color:#5a5f7a;"></div>`;
    document.body.appendChild(popup);

    const input = popup.querySelector('#fp-pe-input');
    input.focus(); input.select();
    popup.querySelector('#fp-pe-cancel').addEventListener('click', () => popup.remove());

    const closeHandler = (e) => { if (!popup.contains(e.target) && !anchor.contains(e.target)) { popup.remove(); document.removeEventListener('click', closeHandler); } };
    setTimeout(() => document.addEventListener('click', closeHandler), 10);

    popup.querySelector('#fp-pe-save').addEventListener('click', async () => {
        const price = parseFloat(input.value);
        if (isNaN(price) || price <= 0) { popup.querySelector('#fp-pe-status').textContent = 'Неверная цена'; return; }
        const saveBtn = popup.querySelector('#fp-pe-save');
        saveBtn.textContent = '...'; saveBtn.disabled = true;
        popup.querySelector('#fp-pe-status').textContent = 'Сохраняем...';
        try {
            const res = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'saveSingleLot', nodeId, data: { offer_id: offerId, price: String(price) } });
            if (res?.success) {
                popup.querySelector('#fp-pe-status').style.color = '#4caf82';
                popup.querySelector('#fp-pe-status').textContent = '✓ Сохранено';
                const priceNum = anchor.querySelector('.tc-price, .tc-price-inside');
                if (priceNum) {
                    const unit = priceNum.querySelector('.unit');
                    priceNum.textContent = `${price} `;
                    if (unit) priceNum.appendChild(unit);
                }
                setTimeout(() => popup.remove(), 1000);
            } else throw new Error(res?.error || 'Ошибка');
        } catch (e) {
            popup.querySelector('#fp-pe-status').style.color = '#e05252';
            popup.querySelector('#fp-pe-status').textContent = e.message;
            saveBtn.textContent = 'Сохранить'; saveBtn.disabled = false;
        }
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') popup.querySelector('#fp-pe-save').click(); if (e.key === 'Escape') popup.remove(); });
}

function initOfferListFilter() {
    const offerBlocks = document.querySelectorAll('.offer');
    if (!offerBlocks.length || document.getElementById('fp-offer-filter')) return;

    const BOLT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';

    const bar = document.createElement('div');
    bar.id = 'fp-offer-filter';
    bar.className = 'fxn-offer-filter-seg';
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'Фильтр предложений');

    const filters = [
        { html: '<span>Все</span>', fn: () => true },
        { html: `${BOLT_SVG}<span>Автовыдача</span>`, fn: b => b.querySelectorAll('a.tc-item .auto-dlv-icon, a.tc-item i.auto-dlv-icon').length > 0 },
    ];

    filters.forEach(({ html, fn }, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `fxn-offer-filter-btn${i === 0 ? ' is-active' : ''}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        btn.innerHTML = html;
        btn.addEventListener('click', () => {
            bar.querySelectorAll('.fxn-offer-filter-btn').forEach(b => {
                const isAct = b === btn;
                b.classList.toggle('is-active', isAct);
                b.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
            document.querySelectorAll('.offer').forEach(b => {
                b.classList.toggle('fxn-offer-autodlv-hidden', !fn(b));
            });
        });
        bar.appendChild(btn);
    });

    const searchBar = document.getElementById('fp-lot-search-bar');
    if (searchBar) {
        const countEl = searchBar.querySelector('#fp-lot-search-count');
        searchBar.insertBefore(bar, countEl || null);
    } else {
        const parent = offerBlocks[0].parentElement;
        parent?.insertBefore(bar, offerBlocks[0]);
    }
}

// ── Smart Auto-Delivery Secrets Parser & Liquid Glass Viewer ────────────────
const FXN_SEC_ICONS = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>'
};

const FXN_SEC_LABEL_MAP = [
    { re: /^(?:логин|login|log|user(?:name)?|nick(?:name)?|ник(?:нейм)?|акк(?:аунт)?|account|acc|id)$/i, label: 'Логин' },
    { re: /^(?:пароль\s*(?:от\s*)?почт[ыа]?|email\s*pass(?:word)?|mail\s*pass(?:word)?|pass(?:word)?\s*mail|mailpass|epass)$/i, label: 'Пароль от почты' },
    { re: /^(?:пароль|pass(?:word)?|pwd|pw|пас+)$/i, label: 'Пароль' },
    { re: /^(?:почта|e-?mail|mail|мыло|ем[еэ]йл|родная\s*почта|first\s*mail)$/i, label: 'Почта' },
    { re: /^(?:ключ(?:\s*активации)?|key|cd-?key|serial|лицензия|license)$/i, label: 'Ключ' },
    { re: /^(?:код(?:\s*подтверждения|\s*восстановления)?|code|pin|пин)$/i, label: 'Код' },
    { re: /^(?:токен|token|auth\s*token|session|cookie|куки)$/i, label: 'Токен' },
    { re: /^(?:2fa|totp|two-?factor|secret|секрет|секретка|резерв(?:ный\s*код)?|backup)$/i, label: '2FA' },
    { re: /^(?:ссылка|link|url|сайт|site|mail\s*url|webmail)$/i, label: 'Ссылка' },
    { re: /^(?:прокси|proxy)$/i, label: 'Прокси' },
    { re: /^(?:промо(?:код)?|promo(?:code)?|coupon|купон)$/i, label: 'Промокод' }
];

const FXN_URL_SCHEME_RE = /^(?:https?|ftp|tg|mailto|steam|discord)$/i;
const FXN_KEY_RE = /^[A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,5}$/;
const FXN_STANDALONE_URL_RE = /^https?:\/\/\S+$/i;

function escapeSecretHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
}

function sanitizeSecretUrl(url) {
    const raw = String(url ?? '').trim();
    if (!raw) return '';
    try {
        const u = new URL(raw);
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch (_) {}
    return '';
}

function normalizeSecretLabel(raw) {
    const trimmed = String(raw ?? '').replace(/\s+/g, ' ').trim();
    for (const entry of FXN_SEC_LABEL_MAP) {
        if (entry.re.test(trimmed)) return entry.label;
    }
    return trimmed;
}

function looksLikeEmail(str) {
    return /^[^\s@:]+@[^\s@:]+\.[^\s@:]+$/.test(String(str ?? '').trim());
}

function isUrlPrefix(str) {
    return /^https?:\/\//i.test(String(str ?? '').trim());
}

function pushSecretField(fields, label, value) {
    const v = String(value ?? '').trim();
    if (!v) return;
    const isUrl = !!sanitizeSecretUrl(v) && FXN_STANDALONE_URL_RE.test(v);
    const out = { label: label || 'Данные', value: v };
    if (isUrl) out.isUrl = true;
    fields.push(out);
}

function parseOrderSecretLine(line, fields, notes) {
    const text = String(line ?? '').trim();
    if (!text) return;

    // 1. Standalone URL
    if (FXN_STANDALONE_URL_RE.test(text) && sanitizeSecretUrl(text)) {
        pushSecretField(fields, 'Ссылка', text);
        return;
    }

    // 2. Standalone activation key (XXXXX-XXXXX-XXXXX)
    if (FXN_KEY_RE.test(text)) {
        pushSecretField(fields, 'Ключ', text);
        return;
    }

    // 3. Pipe-separated or semicolon-separated labeled segments ("Логин: a | Пароль: b | Почта: c")
    const segSep = text.includes('|') ? '|' : (text.includes(';') ? ';' : null);
    if (segSep) {
        const rawParts = text.split(segSep).map(p => p.trim()).filter(Boolean);
        const labeledHits = rawParts.filter(p => {
            if (isUrlPrefix(p)) return false;
            const m = p.match(/^([^:=]{2,32})\s*[:=]\s*(.+)$/);
            return !!(m && !FXN_URL_SCHEME_RE.test(m[1].trim()));
        });
        if (rawParts.length >= 2 && labeledHits.length >= 1) {
            rawParts.forEach(part => {
                if (FXN_STANDALONE_URL_RE.test(part) && sanitizeSecretUrl(part)) {
                    pushSecretField(fields, 'Ссылка', part);
                    return;
                }
                const m = part.match(/^([^:=]{2,32})\s*[:=]\s*(.+)$/);
                if (m && !FXN_URL_SCHEME_RE.test(m[1].trim())) {
                    const label = normalizeSecretLabel(m[1]);
                    const val = m[2].trim();
                    // Split nested "Почта: email@domain:mailpass"
                    if (label === 'Почта' && !isUrlPrefix(val)) {
                        const colonIdx = val.indexOf(':');
                        if (colonIdx > 0) {
                            const left = val.slice(0, colonIdx).trim();
                            const right = val.slice(colonIdx + 1).trim();
                            if (looksLikeEmail(left) && right) {
                                pushSecretField(fields, 'Почта', left);
                                pushSecretField(fields, 'Пароль от почты', right);
                                return;
                            }
                        }
                    }
                    pushSecretField(fields, label, val);
                } else if (FXN_KEY_RE.test(part)) {
                    pushSecretField(fields, 'Ключ', part);
                } else {
                    notes.push(part);
                }
            });
            return;
        }
    }

    // 4. Single "Label: value" or "Label = value" line (excluding URLs & compact login:pass)
    if (!isUrlPrefix(text)) {
        const kv = text.match(/^([A-Za-zА-Яа-яЁё0-9 _()-]{2,32})(\s*[:=]\s*)(.+)$/);
        if (kv && !FXN_URL_SCHEME_RE.test(kv[1].trim())) {
            const rawK = kv[1].trim();
            const sepRaw = kv[2];
            const val = kv[3].trim();
            const isKnown = FXN_SEC_LABEL_MAP.some(e => e.re.test(rawK));
            const isExplicitEq = sepRaw.includes('=');
            const hasColonSpace = /:\s+/.test(sepRaw);
            const looksLikeHumanLabel = hasColonSpace && (/[А-Яа-яЁё]/.test(rawK) || /\s/.test(rawK)) && !/[.!?]$/.test(rawK);
            const hasCyrillicLabel = /[А-Яа-яЁё]/.test(rawK);
            const looksLikeCompactMulti = !hasColonSpace && !isExplicitEq && text.split(':').length >= 3;
            // Require ": ", "=", or a Cyrillic label for labeled "Key: val" lines so compact ASCII
            // credentials like "acc:pw", "myuser:secret123", and "user:p1:mail@x.ru:p2" fall through to step 5!
            if ((isKnown && (hasColonSpace || hasCyrillicLabel) && !looksLikeCompactMulti) || isExplicitEq || looksLikeHumanLabel) {
                const label = normalizeSecretLabel(rawK);
                if (label === 'Почта' && !isUrlPrefix(val)) {
                    const ci = val.indexOf(':');
                    if (ci > 0) {
                        const left = val.slice(0, ci).trim();
                        const right = val.slice(ci + 1).trim();
                        if (looksLikeEmail(left) && right) {
                            pushSecretField(fields, 'Почта', left);
                            pushSecretField(fields, 'Пароль от почты', right);
                            return;
                        }
                    }
                }
                pushSecretField(fields, label, val);
                return;
            }
        }
    }

    // 5. Compact delimited credentials (login:pass, email:pass, login:pass:mail:mailpass[:2fa], |, ;)
    if (!isUrlPrefix(text) && !/\s{2,}/.test(text)) {
        let delim = null;
        if (text.includes(':')) delim = ':';
        else if (text.includes(';')) delim = ';';
        else if (text.includes('|')) delim = '|';

        if (delim) {
            const parts = text.split(delim).map(p => p.trim());
            // Reject prose containing colons/spaces in first segment
            const validTokens = parts.length >= 2 && parts.length <= 8
                && parts.every(p => p.length > 0 && p.length <= 180)
                && !/\s/.test(parts[0])
                && !/^(https?|ftp|tg)$/i.test(parts[0]);

            if (validTokens) {
                if (parts.length === 2) {
                    pushSecretField(fields, looksLikeEmail(parts[0]) ? 'Почта' : 'Логин', parts[0]);
                    pushSecretField(fields, 'Пароль', parts[1]);
                    return;
                }
                if (parts.length === 3) {
                    if (looksLikeEmail(parts[0])) {
                        pushSecretField(fields, 'Почта', parts[0]);
                        pushSecretField(fields, 'Пароль', parts[1]);
                        pushSecretField(fields, 'Доп. данные', parts[2]);
                    } else if (looksLikeEmail(parts[2])) {
                        pushSecretField(fields, 'Логин', parts[0]);
                        pushSecretField(fields, 'Пароль', parts[1]);
                        pushSecretField(fields, 'Почта', parts[2]);
                    } else {
                        pushSecretField(fields, 'Логин', parts[0]);
                        pushSecretField(fields, 'Пароль', parts[1]);
                        pushSecretField(fields, 'Код / Доп.', parts[2]);
                    }
                    return;
                }
                if (parts.length === 4) {
                    if (looksLikeEmail(parts[2])) {
                        pushSecretField(fields, 'Логин', parts[0]);
                        pushSecretField(fields, 'Пароль', parts[1]);
                        pushSecretField(fields, 'Почта', parts[2]);
                        pushSecretField(fields, 'Пароль от почты', parts[3]);
                    } else {
                        pushSecretField(fields, 'Логин', parts[0]);
                        pushSecretField(fields, 'Пароль', parts[1]);
                        pushSecretField(fields, 'Поле 3', parts[2]);
                        pushSecretField(fields, 'Поле 4', parts[3]);
                    }
                    return;
                }
                // 5+ parts
                const defaultLabels = ['Логин', 'Пароль', 'Почта', 'Пароль от почты', '2FA'];
                parts.forEach((p, idx) => {
                    pushSecretField(fields, defaultLabels[idx] || `Поле ${idx + 1}`, p);
                });
                return;
            }
        }
    }

    // 6. Fallback: seller instruction / note (preserve verbatim)
    notes.push(text);
}

function parseOrderSecretItem(rawText) {
    const raw = String(rawText ?? '').replace(/\r\n?/g, '\n').trim();
    const fields = [];
    const notes = [];
    if (!raw) return { raw, fields, notes };

    const lines = raw.split('\n');
    lines.forEach(line => parseOrderSecretLine(line, fields, notes));
    return { raw, fields, notes };
}

if (typeof window !== 'undefined') {
    window.__fxnParseOrderSecretItem = parseOrderSecretItem;
}

async function copySecretText(text, btn) {
    const value = String(text ?? '');
    let ok = false;
    try {
        await navigator.clipboard.writeText(value);
        ok = true;
    } catch (_) {
        try {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            ok = document.execCommand('copy');
            ta.remove();
        } catch (_) {}
    }
    if (ok && btn) {
        btn.classList.add('is-copied');
        const prevHtml = btn.dataset.fxnOrigHtml || btn.innerHTML;
        if (!btn.dataset.fxnOrigHtml) btn.dataset.fxnOrigHtml = prevHtml;
        if (btn.classList.contains('fxn-sec-copy-btn')) {
            btn.innerHTML = FXN_SEC_ICONS.check;
        } else {
            const span = btn.querySelector('span');
            if (span) span.textContent = 'Скопировано';
        }
        clearTimeout(btn._fxnCopyTimer);
        btn._fxnCopyTimer = setTimeout(() => {
            btn.classList.remove('is-copied');
            btn.innerHTML = prevHtml;
        }, 1200);
    }
    if (ok && typeof showNotification === 'function') {
        showNotification('Скопировано в буфер обмена');
    }
    return ok;
}

function loadSecCopiedState(storageKey) {
    try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return { items: new Set(), fields: new Set() };
        const parsed = JSON.parse(raw);
        return {
            items: new Set(Array.isArray(parsed?.items) ? parsed.items : []),
            fields: new Set(Array.isArray(parsed?.fields) ? parsed.fields : [])
        };
    } catch (_) {
        return { items: new Set(), fields: new Set() };
    }
}

function saveSecCopiedState(storageKey, copiedItems, copiedFields) {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify({
            items: Array.from(copiedItems),
            fields: Array.from(copiedFields)
        }));
    } catch (_) {}
}

function attachRubberMagnetCarousel(viewport, track, opts) {
    const plaques = Array.from(track.querySelectorAll('.fxn-sec-plaque'));
    const count = plaques.length;
    if (count <= 1) {
        return { snapTo: () => {}, getActiveIndex: () => 0, destroy: () => {} };
    }

    const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const onActiveChange = typeof opts?.onActiveChange === 'function' ? opts.onActiveChange : () => {};
    let activeIdx = Math.max(0, Math.min(count - 1, opts?.initialIndex || 0));
    let snapPoints = [];
    let maxScroll = 0;

    // Physics state (in scroll px coordinates, where positive moves track left)
    let rawPos = 0;
    let visualPos = 0;
    let vel = 0;
    let targetPos = 0;
    let springActive = false;
    let rafId = 0;
    let wheelTimer = 0;
    let lastWheelDelta = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartRaw = 0;
    let dragLastX = 0;
    let dragLastT = 0;
    let dragVel = 0;
    let activePointerId = null;

    const rubber = (over) => Math.sign(over) * (1 - 1 / (1 + Math.abs(over) / 140)) * 88;
    const applyRubber = (pos) => {
        if (pos < 0) return rubber(pos);
        if (pos > maxScroll) return maxScroll + rubber(pos - maxScroll);
        return pos;
    };

    const renderTransform = (pos) => {
        track.style.transform = `translate3d(${(-pos).toFixed(2)}px, 0, 0)`;
    };

    const computeSnaps = () => {
        const vw = viewport.clientWidth || 1;
        const last = plaques[count - 1];
        const totalW = last ? (last.offsetLeft + last.offsetWidth) : track.scrollWidth;
        maxScroll = Math.max(0, totalW - vw);
        snapPoints = plaques.map(el => Math.min(maxScroll, Math.max(0, el.offsetLeft)));
    };

    const setActive = (idx) => {
        const clamped = Math.max(0, Math.min(count - 1, idx));
        if (clamped !== activeIdx) {
            activeIdx = clamped;
            onActiveChange(activeIdx);
        }
        plaques.forEach((p, i) => p.classList.toggle('is-active', i === activeIdx));
    };

    const nearestIndex = (pos, biasDir = 0) => {
        if (!snapPoints.length) return 0;
        let best = 0;
        let bestDist = Infinity;
        for (let i = 0; i < snapPoints.length; i++) {
            const d = Math.abs(snapPoints[i] - pos);
            if (d < bestDist) {
                bestDist = d;
                best = i;
            }
        }
        if (biasDir > 0 && best < count - 1 && pos > snapPoints[best] + 18) {
            return best + 1;
        }
        if (biasDir < 0 && best > 0 && pos < snapPoints[best] - 18) {
            return best - 1;
        }
        return best;
    };

    const stopRaf = () => {
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    };

    const tickSpring = () => {
        if (!springActive || isDragging) {
            rafId = 0;
            return;
        }
        const stiffness = 0.14;
        const damping = 0.74;
        const force = (targetPos - visualPos) * stiffness;
        vel = (vel + force) * damping;
        visualPos += vel;
        rawPos = visualPos;
        renderTransform(visualPos);

        if (Math.abs(targetPos - visualPos) < 0.35 && Math.abs(vel) < 0.25) {
            visualPos = targetPos;
            rawPos = targetPos;
            vel = 0;
            springActive = false;
            renderTransform(visualPos);
            rafId = 0;
            return;
        }
        rafId = requestAnimationFrame(tickSpring);
    };

    const snapTo = (idx, instant = false) => {
        computeSnaps();
        const clamped = Math.max(0, Math.min(count - 1, idx));
        targetPos = snapPoints[clamped] ?? 0;
        setActive(clamped);
        if (instant || reducedMotion) {
            stopRaf();
            springActive = false;
            vel = 0;
            rawPos = targetPos;
            visualPos = targetPos;
            renderTransform(visualPos);
            return;
        }
        springActive = true;
        if (!rafId) rafId = requestAnimationFrame(tickSpring);
    };

    const onWheel = (e) => {
        const useX = Math.abs(e.deltaX) >= Math.abs(e.deltaY);
        const delta = useX ? e.deltaX : e.deltaY;
        if (delta === 0) return;

        // Always allow elastic tug when interacting horizontally or inside multi-plaque rail
        const absDelta = Math.abs(delta);
        if (absDelta < 0.5) return;
        e.preventDefault();
        e.stopPropagation();

        stopRaf();
        springActive = false;
        rawPos += delta * (useX ? 1.0 : 0.92);
        // Clamp runaway rawPos so rubber stretch always feels snappy
        rawPos = Math.max(-280, Math.min(maxScroll + 280, rawPos));
        visualPos = applyRubber(rawPos);
        renderTransform(visualPos);
        lastWheelDelta = delta;

        const previewIdx = nearestIndex(Math.max(0, Math.min(maxScroll, rawPos)));
        setActive(previewIdx);

        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => {
            const clampedRaw = Math.max(0, Math.min(maxScroll, rawPos));
            const bias = Math.abs(lastWheelDelta) > 6 ? Math.sign(lastWheelDelta) : 0;
            let nextIdx = nearestIndex(clampedRaw, bias);
            // Make a single gentle wheel notch reliably step one card when near current snap
            const curSnap = snapPoints[activeIdx] ?? 0;
            if (nextIdx === activeIdx && Math.abs(clampedRaw - curSnap) > 10 && Math.abs(lastWheelDelta) >= 12) {
                nextIdx = Math.max(0, Math.min(count - 1, activeIdx + (lastWheelDelta > 0 ? 1 : -1)));
            }
            vel = Math.max(-22, Math.min(22, lastWheelDelta * 0.14));
            lastWheelDelta = 0;
            snapTo(nextIdx);
        }, 110);
    };

    const onPointerDown = (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('button, a, .fxn-sec-val, .fxn-sec-raw-text, .fxn-sec-notes, .fxn-sec-notes-alone')) {
            return;
        }
        isDragging = true;
        activePointerId = e.pointerId;
        clearTimeout(wheelTimer);
        stopRaf();
        springActive = false;
        dragStartX = e.clientX;
        dragStartRaw = visualPos;
        dragLastX = e.clientX;
        dragLastT = performance.now();
        dragVel = 0;
        viewport.classList.add('is-dragging');
        try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
    };

    const onPointerMove = (e) => {
        if (!isDragging || e.pointerId !== activePointerId) return;
        const dx = dragStartX - e.clientX;
        rawPos = dragStartRaw + dx;
        visualPos = applyRubber(rawPos);
        renderTransform(visualPos);

        const now = performance.now();
        const dt = Math.max(8, now - dragLastT);
        dragVel = (dragLastX - e.clientX) / dt; // px/ms
        dragLastX = e.clientX;
        dragLastT = now;

        setActive(nearestIndex(Math.max(0, Math.min(maxScroll, visualPos))));
    };

    const endDrag = (e) => {
        if (!isDragging) return;
        if (e && activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
        isDragging = false;
        viewport.classList.remove('is-dragging');
        if (activePointerId !== null) {
            try { viewport.releasePointerCapture(activePointerId); } catch (_) {}
            activePointerId = null;
        }
        const projected = Math.max(0, Math.min(maxScroll, rawPos + dragVel * 180));
        const bias = Math.abs(dragVel) > 0.18 ? Math.sign(dragVel) : 0;
        const targetIdx = nearestIndex(projected, bias);
        vel = Math.max(-24, Math.min(24, dragVel * 10));
        snapTo(targetIdx);
    };

    const onKeyDown = (e) => {
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            snapTo(activeIdx + 1);
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            snapTo(activeIdx - 1);
        }
    };

    let ro = null;
    const onResize = () => {
        computeSnaps();
        targetPos = snapPoints[activeIdx] ?? 0;
        if (!isDragging && !springActive) {
            rawPos = targetPos;
            visualPos = targetPos;
            renderTransform(visualPos);
        }
    };

    viewport.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('keydown', onKeyDown);

    if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(onResize);
        ro.observe(viewport);
    } else {
        window.addEventListener('resize', onResize);
    }

    computeSnaps();
    snapTo(activeIdx, true);
    onActiveChange(activeIdx);

    return {
        snapTo,
        getActiveIndex: () => activeIdx,
        destroy: () => {
            clearTimeout(wheelTimer);
            stopRaf();
            viewport.removeEventListener('wheel', onWheel);
            viewport.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', endDrag);
            window.removeEventListener('pointercancel', endDrag);
            viewport.removeEventListener('keydown', onKeyDown);
            if (ro) {
                ro.disconnect();
            } else {
                window.removeEventListener('resize', onResize);
            }
        }
    };
}

function enhanceOrderSecretsBox() {
    if (!window.location.pathname.includes('/orders/')) return;
    document.querySelectorAll('.order-secrets-box').forEach(box => {
        if (box.dataset.fxnSecEnhanced === '1') return;
        const list = box.querySelector('.order-secrets-list');
        if (!list) return;
        const rawItems = Array.from(list.querySelectorAll('li')).map(li => {
            const copyBtn = li.querySelector('.btn-copy[data-copy]');
            const raw = copyBtn ? copyBtn.getAttribute('data-copy') : '';
            if (raw && raw.trim()) return raw.replace(/\r\n?/g, '\n').trim();
            const ph = li.querySelector('.secret-placeholder');
            return String(ph ? (ph.innerText ?? ph.textContent) : (li.innerText ?? li.textContent) || '').replace(/\r\n?/g, '\n').trim();
        }).filter(Boolean);
        if (!rawItems.length) return;

        const parsedItems = rawItems.map(parseOrderSecretItem);
        const total = parsedItems.length;
        const isMulti = total > 1;
        const storageKey = `fxn_sec_copied:${window.location.pathname}`;
        const loaded = loadSecCopiedState(storageKey);

        box.dataset.fxnSecEnhanced = '1';
        box.classList.add('fxn-sec-enhanced', isMulti ? 'fxn-sec-multi' : 'fxn-sec-single');
        // Keep native list intact (only visually hidden) so order_lot_copy.js keeps working!
        list.classList.add('fxn-sec-native-hidden');

        const headingText = (box.querySelector('h5')?.textContent || (isMulti ? 'Оплаченные товары' : 'Оплаченный товар')).trim();

        const state = {
            mode: 'smart',
            activeIdx: 0,
            copiedItems: loaded.items,
            copiedFields: loaded.fields
        };

        let carouselCtrl = null;

        const root = document.createElement('div');
        root.className = 'fxn-sec-root';
        root.innerHTML = `
            <div class="fxn-sec-header">
                <div class="fxn-sec-title-wrap">
                    <span class="fxn-sec-title">${escapeSecretHtml(headingText)}</span>
                    ${isMulti ? `<span class="fxn-sec-count">1 / ${total}</span>` : ''}
                    <span class="fxn-sec-copied-stat" hidden></span>
                </div>
                <div class="fxn-sec-head-controls">
                    <div class="fxn-sec-seg" role="tablist" aria-label="Режим отображения">
                        <button type="button" class="fxn-sec-seg-btn is-active" data-mode="smart">Умный</button>
                        <button type="button" class="fxn-sec-seg-btn" data-mode="raw">Исходный</button>
                    </div>
                    <button type="button" class="fxn-sec-action-btn fxn-sec-copy-all" title="${isMulti ? 'Скопировать все выданные товары' : 'Скопировать данные товара'}">${FXN_SEC_ICONS.copy}<span>${isMulti ? 'Скопировать всё' : 'Скопировать'}</span></button>
                </div>
            </div>
            <div class="fxn-sec-body"></div>
        `;

        box.appendChild(root);

        const bodyEl = root.querySelector('.fxn-sec-body');
        const countEl = root.querySelector('.fxn-sec-count');
        const copiedStatEl = root.querySelector('.fxn-sec-copied-stat');
        const copyAllBtn = root.querySelector('.fxn-sec-copy-all');

        const updateCopiedUI = () => {
            const copiedCount = parsedItems.reduce((acc, _, idx) => acc + (state.copiedItems.has(idx) ? 1 : 0), 0);
            if (copiedStatEl) {
                if (copiedCount > 0) {
                    copiedStatEl.hidden = false;
                    copiedStatEl.textContent = isMulti ? `✓ ${copiedCount}/${total}` : '✓ Скопировано';
                } else {
                    copiedStatEl.hidden = true;
                    copiedStatEl.textContent = '';
                }
            }
            root.querySelectorAll('.fxn-sec-plaque').forEach(plaque => {
                const idx = parseInt(plaque.dataset.plaqueIdx, 10);
                const isCopied = state.copiedItems.has(idx);
                plaque.classList.toggle('is-plaque-copied', isCopied);
                const badge = plaque.querySelector('.fxn-sec-copied-badge');
                if (badge) badge.hidden = !isCopied;
            });
            root.querySelectorAll('.fxn-sec-field[data-field-key]').forEach(fieldEl => {
                fieldEl.classList.toggle('is-field-copied', state.copiedFields.has(fieldEl.dataset.fieldKey));
            });
            root.querySelectorAll('.fxn-sec-dot').forEach(dot => {
                const idx = parseInt(dot.dataset.dotIdx, 10);
                dot.classList.toggle('is-copied', state.copiedItems.has(idx));
            });
            if (!isMulti) {
                bodyEl.querySelector('.fxn-sec-single-body')?.classList.toggle('is-plaque-copied', state.copiedItems.has(0));
            }
        };

        const markFieldCopied = (itemIdx, fieldIdx) => {
            state.copiedFields.add(`${itemIdx}:${fieldIdx}`);
            const fields = parsedItems[itemIdx]?.fields || [];
            if (fields.length > 0 && fields.every((_, fi) => state.copiedFields.has(`${itemIdx}:${fi}`))) {
                state.copiedItems.add(itemIdx);
            }
            saveSecCopiedState(storageKey, state.copiedItems, state.copiedFields);
            updateCopiedUI();
        };

        const markItemCopied = (itemIdx) => {
            state.copiedItems.add(itemIdx);
            const fields = parsedItems[itemIdx]?.fields || [];
            fields.forEach((_, fi) => state.copiedFields.add(`${itemIdx}:${fi}`));
            saveSecCopiedState(storageKey, state.copiedItems, state.copiedFields);
            updateCopiedUI();
        };

        const unmarkItemCopied = (itemIdx) => {
            state.copiedItems.delete(itemIdx);
            const fields = parsedItems[itemIdx]?.fields || [];
            fields.forEach((_, fi) => state.copiedFields.delete(`${itemIdx}:${fi}`));
            saveSecCopiedState(storageKey, state.copiedItems, state.copiedFields);
            updateCopiedUI();
        };

        const buildItemContentHtml = (item, idx) => {
            if (state.mode === 'raw') {
                return `
                    <div class="fxn-sec-raw-block">
                        <span class="fxn-sec-raw-text">${escapeSecretHtml(item.raw)}</span>
                        <div class="fxn-sec-field-actions">
                            <button type="button" class="fxn-sec-copy-btn" data-copy-idx="${idx}" title="Скопировать" aria-label="Скопировать товар ${idx + 1}">${FXN_SEC_ICONS.copy}</button>
                        </div>
                    </div>
                `;
            }
            const fieldsHtml = item.fields.length
                ? `<div class="fxn-sec-fields">${item.fields.map((f, fIdx) => {
                      const safeUrl = f.isUrl ? sanitizeSecretUrl(f.value) : '';
                      const isWide = f.value.length > 44 || f.value.includes('\n');
                      const fKey = `${idx}:${fIdx}`;
                      const isCopied = state.copiedFields.has(fKey);
                      return `
                          <div class="fxn-sec-field${isWide ? ' is-wide' : ''}${isCopied ? ' is-field-copied' : ''}" data-field-key="${fKey}">
                              <span class="fxn-sec-label">${escapeSecretHtml(f.label)}</span>
                              <div class="fxn-sec-codebox${safeUrl ? ' has-open-btn' : ''}">
                                  <span class="fxn-sec-val">${escapeSecretHtml(f.value)}</span>
                                  <div class="fxn-sec-field-actions">
                                      ${safeUrl ? `<a class="fxn-sec-open-btn" href="${escapeSecretHtml(safeUrl)}" target="_blank" rel="noopener" title="Открыть ссылку" aria-label="Открыть ссылку">${FXN_SEC_ICONS.external}</a>` : ''}
                                      <button type="button" class="fxn-sec-copy-btn" data-copy-item="${idx}" data-copy-field="${fIdx}" title="Скопировать ${escapeSecretHtml(f.label)}" aria-label="Скопировать ${escapeSecretHtml(f.label)}">${FXN_SEC_ICONS.copy}</button>
                                  </div>
                              </div>
                          </div>`;
                  }).join('')}</div>`
                : '';
            const notesText = item.notes.join('\n');
            const notesHtml = notesText
                ? `<div class="${item.fields.length ? 'fxn-sec-notes' : 'fxn-sec-notes-alone'}">${escapeSecretHtml(notesText)}</div>`
                : '';
            return `${fieldsHtml}${notesHtml}`;
        };

        const bindContentHandlers = () => {
            bodyEl.querySelectorAll('[data-copy-field]').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const i = parseInt(btn.dataset.copyItem, 10);
                    const fi = parseInt(btn.dataset.copyField, 10);
                    const val = parsedItems[i]?.fields?.[fi]?.value;
                    if (val !== undefined) {
                        const ok = await copySecretText(val, btn);
                        if (ok) markFieldCopied(i, fi);
                    }
                });
            });
            bodyEl.querySelectorAll('[data-copy-idx]').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const i = parseInt(btn.dataset.copyIdx, 10);
                    const val = parsedItems[i]?.raw;
                    if (val !== undefined) {
                        const ok = await copySecretText(val, btn);
                        if (ok) markItemCopied(i);
                    }
                });
            });
            bodyEl.querySelectorAll('.fxn-sec-copied-badge').forEach(badge => {
                badge.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const idx = parseInt(badge.dataset.unmarkIdx, 10);
                    if (!Number.isNaN(idx)) unmarkItemCopied(idx);
                });
            });
        };

        const render = () => {
            if (carouselCtrl) {
                state.activeIdx = carouselCtrl.getActiveIndex();
                carouselCtrl.destroy();
                carouselCtrl = null;
            }

            if (!isMulti) {
                bodyEl.innerHTML = `<div class="fxn-sec-single-body${state.copiedItems.has(0) ? ' is-plaque-copied' : ''}">${buildItemContentHtml(parsedItems[0], 0)}</div>`;
                bindContentHandlers();
                updateCopiedUI();
                return;
            }

            const dotsHtml = total <= 14
                ? `<div class="fxn-sec-dots" role="tablist" aria-label="Навигация по товарам">
                       ${parsedItems.map((_, idx) => `<button type="button" class="fxn-sec-dot${idx === state.activeIdx ? ' is-active' : ''}${state.copiedItems.has(idx) ? ' is-copied' : ''}" data-dot-idx="${idx}" title="Товар #${idx + 1}" aria-label="Перейти к товару ${idx + 1}"></button>`).join('')}
                   </div>`
                : `<span class="fxn-sec-pager-counter">${state.activeIdx + 1} / ${total}</span>`;

            bodyEl.innerHTML = `
                <div class="fxn-sec-carousel">
                    <div class="fxn-sec-viewport" tabindex="0" aria-label="Выданные товары">
                        <div class="fxn-sec-track">
                            ${parsedItems.map((item, idx) => {
                                const isCopied = state.copiedItems.has(idx);
                                return `
                                    <div class="fxn-sec-plaque${idx === state.activeIdx ? ' is-active' : ''}${isCopied ? ' is-plaque-copied' : ''}" data-plaque-idx="${idx}">
                                        <div class="fxn-sec-plaque-head">
                                            <div class="fxn-sec-plaque-meta">
                                                <span class="fxn-sec-item-idx">#${idx + 1} из ${total}</span>
                                                <button type="button" class="fxn-sec-copied-badge" data-unmark-idx="${idx}" title="Нажмите, чтобы снять отметку"${isCopied ? '' : ' hidden'}>${FXN_SEC_ICONS.check}<span>Скопировано</span></button>
                                            </div>
                                            <button type="button" class="fxn-sec-item-copy" data-copy-idx="${idx}">${FXN_SEC_ICONS.copy}<span>Копировать</span></button>
                                        </div>
                                        ${buildItemContentHtml(item, idx)}
                                    </div>`;
                            }).join('')}
                        </div>
                    </div>
                    <div class="fxn-sec-pager">
                        <button type="button" class="fxn-sec-nav-btn" data-dir="-1" title="Предыдущий товар" aria-label="Предыдущий товар">${FXN_SEC_ICONS.prev}</button>
                        ${dotsHtml}
                        <button type="button" class="fxn-sec-nav-btn" data-dir="1" title="Следующий товар" aria-label="Следующий товар">${FXN_SEC_ICONS.next}</button>
                    </div>
                </div>
            `;

            bindContentHandlers();

            const viewport = bodyEl.querySelector('.fxn-sec-viewport');
            const track = bodyEl.querySelector('.fxn-sec-track');
            const prevBtn = bodyEl.querySelector('.fxn-sec-nav-btn[data-dir="-1"]');
            const nextBtn = bodyEl.querySelector('.fxn-sec-nav-btn[data-dir="1"]');
            const pagerCounter = bodyEl.querySelector('.fxn-sec-pager-counter');

            const syncPager = (idx) => {
                state.activeIdx = idx;
                if (countEl) countEl.textContent = `${idx + 1} / ${total}`;
                if (pagerCounter) pagerCounter.textContent = `${idx + 1} / ${total}`;
                if (prevBtn) prevBtn.disabled = idx <= 0;
                if (nextBtn) nextBtn.disabled = idx >= total - 1;
                bodyEl.querySelectorAll('.fxn-sec-dot').forEach((d, di) => {
                    d.classList.toggle('is-active', di === idx);
                });
            };

            carouselCtrl = attachRubberMagnetCarousel(viewport, track, {
                initialIndex: state.activeIdx,
                onActiveChange: syncPager
            });

            prevBtn?.addEventListener('click', () => carouselCtrl?.snapTo(state.activeIdx - 1));
            nextBtn?.addEventListener('click', () => carouselCtrl?.snapTo(state.activeIdx + 1));
            bodyEl.querySelectorAll('.fxn-sec-dot').forEach(dot => {
                dot.addEventListener('click', () => {
                    const idx = parseInt(dot.dataset.dotIdx, 10);
                    if (!Number.isNaN(idx)) carouselCtrl?.snapTo(idx);
                });
            });

            updateCopiedUI();
        };

        root.querySelectorAll('.fxn-sec-seg-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.mode = btn.dataset.mode === 'raw' ? 'raw' : 'smart';
                root.querySelectorAll('.fxn-sec-seg-btn').forEach(b => b.classList.toggle('is-active', b === btn));
                render();
            });
        });

        copyAllBtn?.addEventListener('click', async () => {
            const textToCopy = parsedItems.map(item => item.raw).join('\n');
            const ok = await copySecretText(textToCopy, copyAllBtn);
            if (ok) {
                parsedItems.forEach((_, idx) => {
                    state.copiedItems.add(idx);
                    (parsedItems[idx].fields || []).forEach((__, fi) => state.copiedFields.add(`${idx}:${fi}`));
                });
                saveSecCopiedState(storageKey, state.copiedItems, state.copiedFields);
                updateCopiedUI();
            }
        });

        render();
    });
}

function initOrderPageGlassBackdrop() {
    const p = window.location.pathname;
    if (!p.includes('/orders/') && !p.includes('/lots/offer')) return;
    const pageContent = document.querySelector('.product-page .page-content');
    if (!pageContent || pageContent.dataset.fxnGlassInit === '1') return;
    const host = pageContent.offsetParent;
    if (!host || host === document.body || host === document.documentElement) return;

    pageContent.dataset.fxnGlassInit = '1';
    host.classList.add('fxn-order-glass-host');

    const layer = document.createElement('div');
    layer.className = 'fxn-order-glass-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('position', 'absolute', 'important');
    layer.style.setProperty('float', 'none', 'important');
    layer.style.setProperty('margin', '0', 'important');
    layer.style.setProperty('padding', '0', 'important');
    host.prepend(layer);
    pageContent.classList.add('fxn-has-glass-layer');

    const sync = () => {
        if (!pageContent.isConnected || !layer.isConnected || !host.isConnected) return;
        const pr = pageContent.getBoundingClientRect();
        const hr = host.getBoundingClientRect();
        const hcs = getComputedStyle(host);
        const bl = parseFloat(hcs.borderLeftWidth) || 0;
        const bt = parseFloat(hcs.borderTopWidth) || 0;
        layer.style.setProperty('left', `${Math.round(pr.left - hr.left - bl)}px`, 'important');
        layer.style.setProperty('top', `${Math.round(pr.top - hr.top - bt)}px`, 'important');
        layer.style.setProperty('width', `${Math.round(pr.width)}px`, 'important');
        layer.style.setProperty('height', `${Math.round(pr.height)}px`, 'important');
    };

    sync();
    requestAnimationFrame(sync);
    setTimeout(sync, 150);
    setTimeout(sync, 400);

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(sync);
        ro.observe(pageContent);
        ro.observe(host);
        layer._fxnRO = ro;
    }
    if (typeof MutationObserver !== 'undefined') {
        const mo = new MutationObserver(_throttle(sync, 80));
        mo.observe(pageContent, { childList: true, subtree: true });
        layer._fxnMO = mo;
    }
    window.addEventListener('resize', sync);
}

function initAllOrderEnhancements() {
    if (window.location.pathname.startsWith('/chat/') || window.location.pathname.includes('/orders/')) {
        addOrderStatusBadge();
        initChatListColorCoding();
    }
    if (window.location.pathname.includes('/orders/')) {
        makeOrderNumberCopyable();
        enhanceOrderSecretsBox();
        initOrderPageGlassBackdrop();
    } else if (window.location.pathname.includes('/lots/offer')) {
        initOrderPageGlassBackdrop();
    }
    if (window.location.pathname.match(/\/users\/\d+/) || window.location.pathname.startsWith('/lots/')) {
        initQuickPriceEdit();
        initOfferListFilter();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllOrderEnhancements);
} else {
    initAllOrderEnhancements();
}

const _oeContent = document.getElementById('content') || document.body;
new MutationObserver(_throttle(() => {
    initChatListColorCoding();
    initQuickPriceEdit();
    initOfferListFilter();
    if (window.location.pathname.includes('/orders/')) {
        makeOrderNumberCopyable();
        enhanceOrderSecretsBox();
        initOrderPageGlassBackdrop();
    } else if (window.location.pathname.includes('/lots/offer')) {
        initOrderPageGlassBackdrop();
    }
}, 800)).observe(_oeContent, { childList: true, subtree: false });