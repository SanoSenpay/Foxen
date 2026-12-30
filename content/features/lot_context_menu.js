(function () {
    'use strict';

    const MENU_ID  = 'fp-lot-ctx-menu';
    const CHAT_ID  = 'fp-lot-ctx-chat';
    const DRAWER_CACHE_TTL = 5 * 60 * 1000;
    const DRAWER_CACHE_MAX = 60;
    const lotDetailsCache = new Map();
    const rowToDrawer = new WeakMap();
    const activeDrawers = new Set();
    let pinnedLots    = [];
    let _ctxInverted  = false; // When true: Shift+RMB = this menu, plain RMB = browser

    const EXCLUDE_PARAM_HEADERS = [
        'цена', 'продавец', 'отзывы', 'вопросы', 'наличие', 'в наличии', 'количество', 'тип',
        'краткое описание', 'подробное описание', 'картинки',
        'короткий опис', 'докладний опис', 'зображення', 'в наявності',
        'price', 'seller', 'reviews', 'questions', 'in stock', 'amount', 'type',
        'short description', 'detailed description', 'images'
    ];
    const EXCLUDE_PARAM_CONTAINS = [
        'с вашего баланса', 'останется оплатить', 'рейтинг продавца', 'скидка за оплату',
        'способ оплаты', 'with your balance', 'left to pay', 'seller rating', 'payment method',
        'discount', 'balance'
    ];

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, ch => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
        ));
    }

    function sanitizeImageUrl(url) {
        const raw = String(url ?? '').trim();
        if (!raw) return '';
        if (raw.startsWith('/')) return `${location.origin}${raw}`;
        try {
            const parsed = new URL(raw);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
        } catch (_) {}
        return '';
    }

    function cleanOfferDescriptionHtml(html) {
        const raw = String(html ?? '');
        if (!raw.trim()) return '';
        const withBreaks = raw
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
            .replace(/<li[^>]*>/gi, '• ');
        let text = withBreaks;
        try {
            const tpl = document.createElement('div');
            tpl.innerHTML = withBreaks;
            text = tpl.textContent || tpl.innerText || '';
        } catch (_) {
            text = withBreaks.replace(/<[^>]+>/g, '');
        }
        return text
            .replace(/\r\n?/g, '\n')
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n[ \t]+/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function parseOfferPageHtml(html, fallbackLot = {}) {
        const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
        const pageHeader = doc.querySelector('h1.page-header');
        if (pageHeader && /Предложение не найдено|Пропозицію не знайдено|Offer not found/i.test(pageHeader.textContent || '')) {
            return { notFound: true };
        }

        let categoryName = '';
        let categoryUrl = '';
        const backLink = doc.querySelector('a.js-back-link') || doc.querySelector('a[href*="/lots/"], a[href*="/chips/"]');
        if (backLink) {
            categoryName = (backLink.textContent || '').trim();
            const cHref = backLink.getAttribute('href') || '';
            if (cHref) categoryUrl = sanitizeImageUrl(cHref);
        }

        const SUMMARY_H = ['краткое описание', 'короткий опис', 'short description'];
        const DESC_H = ['подробное описание', 'докладний опис', 'detailed description'];
        const IMG_H = ['картинки', 'зображення', 'images'];
        const AMOUNT_H = ['количество', 'наличие', 'в наличии', 'кількість', 'в наявності', 'amount', 'in stock'];

        let summary = '';
        let description = '';
        let amount = '';
        const attributePairs = [];
        const images = [];

        doc.querySelectorAll('div.param-item').forEach(item => {
            const h5 = item.querySelector('h5');
            if (!h5) return;
            const headerRaw = (h5.textContent || '').trim();
            const header = headerRaw.toLowerCase();
            const valDiv = item.querySelector('div');
            const valText = valDiv ? (valDiv.textContent || '').replace(/\s+/g, ' ').trim() : '';

            if (SUMMARY_H.includes(header)) {
                summary = valText;
            } else if (DESC_H.includes(header)) {
                description = valDiv ? cleanOfferDescriptionHtml(valDiv.innerHTML) : '';
            } else if (IMG_H.includes(header)) {
                item.querySelectorAll('a.attachments-thumb').forEach(a => {
                    const full = sanitizeImageUrl(a.getAttribute('href'));
                    const imgEl = a.querySelector('img');
                    const thumb = sanitizeImageUrl(imgEl?.getAttribute('src')) || full;
                    if (full || thumb) images.push({ full: full || thumb, thumb: thumb || full });
                });
            } else if (AMOUNT_H.includes(header)) {
                const m = valText.match(/\d[\d\s]*/);
                if (m) amount = m[0].replace(/\s+/g, '');
            } else if (!EXCLUDE_PARAM_HEADERS.includes(header) &&
                       !EXCLUDE_PARAM_CONTAINS.some(s => header.includes(s))) {
                if (valText) attributePairs.push({ label: headerRaw, value: valText });
            }
        });

        if (images.length === 0) {
            const seenImgs = new Set();
            doc.querySelectorAll('.param-list a.attachments-thumb, .attachments-box a.attachments-thumb').forEach(a => {
                const full = sanitizeImageUrl(a.getAttribute('href'));
                const imgEl = a.querySelector('img');
                const thumb = sanitizeImageUrl(imgEl?.getAttribute('src')) || full;
                const key = full || thumb;
                if (key && !seenImgs.has(key)) {
                    seenImgs.add(key);
                    images.push({ full: full || thumb, thumb: thumb || full });
                }
            });
        }

        if (!summary && pageHeader) summary = (pageHeader.textContent || '').trim();
        if (!amount) {
            const amtInput = doc.querySelector('input[name="amount"]');
            if (amtInput) amount = (amtInput.getAttribute('value') || '').trim();
        }
        if (!amount && fallbackLot.amount) amount = String(fallbackLot.amount).trim();

        const autoDelivery = !!(doc.querySelector('.auto-dlv-icon') || fallbackLot.autoDelivery);

        let price = fallbackLot.price ? String(fallbackLot.price).trim() : '';
        if (!price) {
            const methodSelect = doc.querySelector('select[name="method"]');
            if (methodSelect) {
                const opt = methodSelect.querySelector('option[data-factors]');
                if (opt) {
                    const f = (opt.getAttribute('data-factors') || '').split(',');
                    const v = parseFloat(f[0]);
                    if (!Number.isNaN(v) && v > 0) price = `${v} ₽`;
                }
            }
        }
        if (!price) {
            const priceEl = doc.querySelector('.price-value, [data-price]');
            if (priceEl) {
                const pText = (priceEl.textContent || priceEl.getAttribute('data-price') || '').replace(/\s+/g, ' ').trim();
                if (pText) price = pText;
            }
        }

        const sellerStatus = (doc.querySelector('.media-user-status')?.textContent || '').replace(/\s+/g, ' ').trim();
        const ratingValue = (doc.querySelector('.rating-value')?.textContent || '').replace(/\s+/g, ' ').trim();
        const reviewsCount = (doc.querySelector('.rating-mini-count, .rating-full-count')?.textContent || '').replace(/\s+/g, ' ').trim();

        const recentReviews = [];
        const ratingRe = /(?:^|\s)(?:rating|stars?)[-_]?([1-5])(?:\s|$)/i;
        doc.querySelectorAll('.review-item').forEach(rv => {
            if (recentReviews.length >= 2) return;
            let rating = 0;
            const candidates = [rv, ...rv.querySelectorAll('.rating > div, .rating-stars, [class*="rating"], [class*="star"]')];
            for (const node of candidates) {
                const cls = typeof node.className === 'string' ? node.className : '';
                const m = cls.match(ratingRe);
                if (m) {
                    rating = parseInt(m[1], 10);
                    break;
                }
                const dv = node.getAttribute?.('data-rating') || node.getAttribute?.('data-stars');
                if (dv && /^[1-5]$/.test(String(dv).trim())) {
                    rating = parseInt(String(dv).trim(), 10);
                    break;
                }
            }
            const date = (rv.querySelector('.review-item-date')?.textContent || '').replace(/\s+/g, ' ').trim();
            let text = (rv.querySelector('.review-item-text')?.textContent || '').replace(/\s+/g, ' ').trim();
            if (text.length > 160) text = text.slice(0, 157).trimEnd() + '…';
            if (text || rating) recentReviews.push({ rating, date, text });
        });

        return {
            notFound: false,
            categoryName,
            categoryUrl,
            summary,
            description,
            attributePairs,
            amount,
            autoDelivery,
            images,
            sellerStatus,
            ratingValue,
            reviewsCount,
            recentReviews,
            price
        };
    }

    if (typeof window !== 'undefined') {
        window.__fxnParseOfferPageHtml = parseOfferPageHtml;
    }

    chrome.storage.local.get(['foxenPinnedLots', 'foxenCtxInverted'], d => {
        pinnedLots   = d.foxenPinnedLots   || [];
        _ctxInverted = d.foxenCtxInverted  || false;
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitForLotsAndRender);
        else waitForLotsAndRender();
    });

    function savePinned() { chrome.storage.local.set({ foxenPinnedLots: pinnedLots }); }

    function parseLot(el) {
        const a = el.closest('a.tc-item') ||
                  el.closest('a[href*="lots/offer?id="]') ||
                  el.closest('a[href*="chips/offer?id="]') ||
                  el.closest('a[href*="offerEdit"]') ||
                  (el.tagName === 'A' ? el : null);
        if (!a) return null;
        const href       = a.getAttribute('href') || '';
        // offerId: либо ?id=NNN (публичная страница, включая chips 123-456), либо offer=NNN (offerEdit/своя)
        const offerMatch = href.match(/[?&]id=([\w-]+)/) || href.match(/[?&]offer=([\w-]+)/);
        const offerId    = offerMatch?.[1] || a.getAttribute('data-offer') || null;
        const isChips    = /\/chips\//i.test(href);
        const titleEl    = a.querySelector('.tc-desc-text, .tc-desc');
        const title      = (titleEl?.textContent.trim() || a.textContent.trim() || 'Лот').slice(0, 200);
        const selLink    = a.querySelector('.media-user-name a, .media-user-name span[data-href]');
        const selHref    = selLink?.getAttribute('href') || selLink?.getAttribute('data-href') || '';
        const selIdMatch = selHref.match(/\/users\/(\d+)/);
        const sellerId   = selIdMatch?.[1] || null;
        const selName    = selLink?.textContent.trim() || null;

        const priceEl    = a.querySelector('.tc-price > div, .tc-price');
        const price      = priceEl ? priceEl.textContent.replace(/\s+/g, ' ').trim() : '';
        const amountEl   = a.querySelector('.tc-amount');
        const amount     = amountEl ? amountEl.textContent.replace(/\s+/g, ' ').trim() : '';
        const autoDelivery = !!(a.querySelector('.auto-dlv-icon') || a.dataset?.auto === '1');

        const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin.startsWith('http'))
            ? location.origin
            : 'https://funpay.com';
        const hrefClean  = href.startsWith('http') ? href : `${baseOrigin}${href.startsWith('/') ? '' : '/'}${href}`;
        const lotPath    = offerId
            ? `/${isChips ? 'chips' : 'lots'}/offer?id=${encodeURIComponent(offerId)}`
            : '';
        const lotUrl     = offerId
            ? `https://funpay.com${lotPath}`
            : hrefClean;
        let fetchUrl     = '';
        if (lotPath) {
            fetchUrl = `${baseOrigin}${lotPath}`;
        } else if (hrefClean) {
            try {
                const u = new URL(hrefClean);
                fetchUrl = `${baseOrigin}${u.pathname}${u.search}`;
            } catch (_) {
                fetchUrl = hrefClean;
            }
        }
        return { el: a, offerId, title, sellerId, sellerName: selName, price, amount, autoDelivery, lotUrl, fetchUrl };
    }

    function getCacheKey(lot) {
        return lot.fetchUrl || lot.lotUrl || lot.offerId || '';
    }

    function getCachedDetails(key) {
        if (!key || !lotDetailsCache.has(key)) return null;
        const entry = lotDetailsCache.get(key);
        if (Date.now() - entry.ts > DRAWER_CACHE_TTL) {
            lotDetailsCache.delete(key);
            return null;
        }
        return entry.data;
    }

    function setCachedDetails(key, data) {
        if (!key || !data) return;
        if (lotDetailsCache.size >= DRAWER_CACHE_MAX) {
            const oldestKey = lotDetailsCache.keys().next().value;
            if (oldestKey !== undefined) lotDetailsCache.delete(oldestKey);
        }
        lotDetailsCache.set(key, { ts: Date.now(), data });
    }

    const LD_ICONS = {
        refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>',
        message: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
        copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
        zoomIn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>',
        chevLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
        chevRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
    };

    function renderMediaHtml(images, isHero) {
        if (!Array.isArray(images) || images.length === 0) return '';
        const first = images[0];
        const multi = images.length > 1;
        return `
            <div class="fxn-ld-media${isHero ? ' fxn-ld-media-hero' : ''}">
                <div class="fxn-ld-stage" role="button" tabindex="0" aria-label="Увеличить изображение">
                    <img class="fxn-ld-stage-img" src="${escapeHtml(first.full)}" data-fallback-src="${escapeHtml(first.thumb)}" loading="lazy" alt="">
                    ${multi ? `<button type="button" class="fxn-ld-stage-nav is-prev" data-fxn-ld-img-nav="-1" aria-label="Предыдущее фото">${LD_ICONS.chevLeft}</button>` : ''}
                    ${multi ? `<button type="button" class="fxn-ld-stage-nav is-next" data-fxn-ld-img-nav="1" aria-label="Следующее фото">${LD_ICONS.chevRight}</button>` : ''}
                    ${multi ? `<span class="fxn-ld-stage-count">1 / ${images.length}</span>` : ''}
                    <span class="fxn-ld-stage-zoom" aria-hidden="true">${LD_ICONS.zoomIn}</span>
                </div>
                ${multi ? `<div class="fxn-ld-thumbs">${images.map((img, i) => `<button type="button" class="fxn-ld-thumb-btn${i === 0 ? ' is-active' : ''}" data-fxn-ld-thumb="${i}" aria-label="Фото ${i + 1}"><img src="${escapeHtml(img.thumb)}" loading="lazy" alt=""></button>`).join('')}</div>` : ''}
            </div>`;
    }

    function renderSkeletonHtml() {
        return `
            <div class="fxn-ld-skeleton">
                <div class="fxn-ld-skel-line" style="width:36%;"></div>
                <div class="fxn-ld-skel-line" style="width:88%;"></div>
                <div class="fxn-ld-skel-line" style="width:62%;"></div>
            </div>`;
    }

    function renderDetailsHtml(data, lot) {
        if (!data || data.notFound) {
            return `
                <div class="fxn-ld-error">
                    <span>Предложение не найдено или снято с продажи.</span>
                    <button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="close">Закрыть</button>
                </div>`;
        }

        const isPinned = pinnedLots.some(p => p.offerId === lot.offerId);
        const attrs = Array.isArray(data.attributePairs) ? data.attributePairs : [];
        const reviews = Array.isArray(data.recentReviews) ? data.recentReviews : [];
        const showSpecsInAside = attrs.length >= 3;
        const hasAside = reviews.length > 0 || showSpecsInAside;

        // Quiet inline metadata strip (avoid repeating price, stock, rating, online already visible in the row)
        const metaParts = [];
        if (data.categoryName) {
            if (data.categoryUrl) {
                metaParts.push(`<a class="fxn-ld-meta-item fxn-ld-meta-link" href="${escapeHtml(data.categoryUrl)}" target="_blank" rel="noopener">${escapeHtml(data.categoryName)}</a>`);
            } else {
                metaParts.push(`<span class="fxn-ld-meta-item">${escapeHtml(data.categoryName)}</span>`);
            }
        }
        if (!showSpecsInAside && attrs.length > 0) {
            attrs.forEach(p => {
                metaParts.push(`<span class="fxn-ld-meta-item">${escapeHtml(p.label)}: <span class="fxn-ld-meta-val">${escapeHtml(p.value)}</span></span>`);
            });
        }
        if (data.autoDelivery) {
            metaParts.push(`<span class="fxn-ld-meta-item"><span class="fxn-ld-dot-auto" aria-hidden="true"></span><span class="fxn-ld-meta-val">Автовыдача</span></span>`);
        }

        const metaHtml = metaParts.join('<span class="fxn-ld-sep" aria-hidden="true">·</span>');

        const normStr = (v) => String(v || '').replace(/\s+/g, ' ').trim();
        const rowTitle = normStr(lot.title);
        const fullSummary = normStr(data.summary);
        const showLead = fullSummary && fullSummary !== rowTitle && fullSummary.length > rowTitle.length + 3;

        const leadHtml = showLead ? `<div class="fxn-ld-lead">${escapeHtml(fullSummary)}</div>` : '';
        const hasText = !!(showLead || data.description);
        const images = Array.isArray(data.images) ? data.images : [];
        const hasImages = images.length > 0;
        const descHtml = data.description
            ? `<div class="fxn-ld-desc">${escapeHtml(data.description)}</div>`
            : '';

        let mainClass = 'fxn-ld-main';
        let mainInner = '';
        if (hasText && hasImages) {
            mainClass = 'fxn-ld-main has-media-split';
            mainInner = `<div class="fxn-ld-text-col">${leadHtml}${descHtml}</div>${renderMediaHtml(images, false)}`;
        } else if (!hasText && hasImages) {
            mainInner = renderMediaHtml(images, true);
        } else if (hasText) {
            mainInner = `${leadHtml}${descHtml}`;
        } else {
            mainInner = `<div class="fxn-ld-desc-empty">Продавец не добавил подробное описание</div>`;
        }

        const asideSpecsHtml = showSpecsInAside
            ? `<div>
                   <div class="fxn-ld-aside-title">Параметры</div>
                   <div class="fxn-ld-specs">${attrs.map(p => `<span class="fxn-ld-spec-k">${escapeHtml(p.label)}</span><span class="fxn-ld-spec-v">${escapeHtml(p.value)}</span>`).join('')}</div>
               </div>`
            : '';

        const asideReviewsHtml = reviews.length
            ? `<div>
                   <div class="fxn-ld-aside-title">Последние отзывы</div>
                   <div class="fxn-ld-reviews">${reviews.map(r => {
                       const stars = r.rating > 0 ? '★'.repeat(r.rating) + '☆'.repeat(Math.max(0, 5 - r.rating)) : '';
                       return `<div class="fxn-ld-review">
                           <div class="fxn-ld-review-head">
                               <span class="fxn-ld-review-stars">${escapeHtml(stars)}</span>
                               <span class="fxn-ld-review-date">${escapeHtml(r.date || '')}</span>
                           </div>
                           ${r.text ? `<div class="fxn-ld-review-text">${escapeHtml(r.text)}</div>` : ''}
                       </div>`;
                   }).join('')}</div>
               </div>`
            : '';

        return `
            <div class="fxn-ld-topbar">
                <div class="fxn-ld-meta">${metaHtml}</div>
                <div class="fxn-ld-tools">
                    <button type="button" class="fxn-ld-icon-btn" data-fxn-ld-action="refresh" title="Обновить" aria-label="Обновить">${LD_ICONS.refresh}</button>
                    <button type="button" class="fxn-ld-icon-btn" data-fxn-ld-action="close" title="Скрыть" aria-label="Скрыть">${LD_ICONS.close}</button>
                </div>
            </div>
            <div class="fxn-ld-body${hasAside ? ' has-aside' : ''}">
                <div class="${mainClass}">
                    ${mainInner}
                </div>
                ${hasAside ? `<div class="fxn-ld-aside">${asideSpecsHtml}${asideReviewsHtml}</div>` : ''}
            </div>
            <div class="fxn-ld-footer">
                <a class="fxn-ld-btn fxn-ld-btn-primary" href="${escapeHtml(lot.lotUrl)}" target="_blank" rel="noopener">Открыть лот ${LD_ICONS.external}</a>
                ${lot.sellerId ? `<button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="msg">${LD_ICONS.message}<span>Написать</span></button>` : ''}
                <button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="copy">${LD_ICONS.copy}<span>Копировать ссылку</span></button>
                ${lot.offerId ? `<button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="pin">${LD_ICONS.pin}<span class="fxn-ld-pin-label">${isPinned ? 'Открепить' : 'Закрепить'}</span></button>` : ''}
            </div>`;
    }

    function createDrawerStructure(anchorEl) {
        const parent = anchorEl.parentElement;
        const isTable = !!(parent && typeof getComputedStyle === 'function' && getComputedStyle(parent).display === 'table');

        const drawerRow = document.createElement('div');
        drawerRow.className = `fxn-lot-drawer-row ${isTable ? 'fxn-lot-drawer-table' : 'fxn-lot-drawer-block'}`;
        drawerRow.setAttribute('role', 'region');
        drawerRow.setAttribute('aria-label', 'Подробности лота');

        const spacer = document.createElement('div');
        spacer.className = 'fxn-lot-drawer-spacer';
        const clip = document.createElement('div');
        clip.className = 'fxn-lot-drawer-clip';
        const card = document.createElement('div');
        card.className = 'fxn-lot-drawer-card';

        clip.appendChild(card);
        spacer.appendChild(clip);

        let cell = null;
        if (isTable) {
            cell = document.createElement('div');
            cell.className = 'fxn-lot-drawer-cell';
            cell.appendChild(spacer);
            drawerRow.appendChild(cell);

            let colCount = 0;
            const rowChildren = Array.from(anchorEl.children || []);
            if (rowChildren.length && typeof getComputedStyle === 'function') {
                colCount = rowChildren.filter(ch => getComputedStyle(ch).display === 'table-cell').length;
            }
            if (!colCount && parent) {
                const headerCols = parent.querySelector?.('.tc-header')?.children?.length || 0;
                colCount = headerCols || rowChildren.length || 1;
            }
            const fillers = Math.max(0, colCount - 1);
            for (let i = 0; i < fillers; i++) {
                const filler = document.createElement('div');
                filler.className = 'fxn-lot-drawer-filler';
                filler.setAttribute('aria-hidden', 'true');
                drawerRow.appendChild(filler);
            }
        } else {
            drawerRow.appendChild(spacer);
        }

        // Keep clicks inside the drawer isolated from parent FunPay table handlers
        drawerRow.addEventListener('click', (e) => {
            if (e.target.closest('a')) return;
            e.stopPropagation();
        });

        return { drawerRow, cell, spacer, clip, card, isTable, parent };
    }

    function closeInlineLotDetails(rowOrDrawer) {
        if (!rowOrDrawer) return;
        const rec = rowToDrawer.get(rowOrDrawer) || (rowOrDrawer.drawerRow ? rowOrDrawer : null);
        if (!rec || rec.closing) return;
        rec.closing = true;
        rec.reqToken++;

        const { anchorEl, drawerRow, spacer, card, parentRO, cardRO } = rec;
        if (parentRO) parentRO.disconnect();
        if (cardRO) cardRO.disconnect();

        anchorEl?.classList.remove('fxn-lot-row-expanded');
        card.classList.remove('is-open');
        card.classList.add('is-closing');
        spacer.style.height = `${card.offsetHeight || spacer.offsetHeight || 0}px`;
        void spacer.offsetHeight;
        spacer.style.height = '0px';

        const finalize = () => {
            if (rec.removed) return;
            rec.removed = true;
            if (rec.closeTimer) clearTimeout(rec.closeTimer);
            rowToDrawer.delete(anchorEl);
            activeDrawers.delete(rec);
            drawerRow.remove();
        };

        spacer.addEventListener('transitionend', (e) => {
            if (e.propertyName === 'height') finalize();
        }, { once: true });
        rec.closeTimer = setTimeout(finalize, 420);
    }

    function cleanupDetachedDrawers() {
        Array.from(activeDrawers).forEach(rec => {
            if (!rec.anchorEl || !document.body.contains(rec.anchorEl)) {
                if (rec.parentRO) rec.parentRO.disconnect();
                if (rec.cardRO) rec.cardRO.disconnect();
                if (rec.closeTimer) clearTimeout(rec.closeTimer);
                rowToDrawer.delete(rec.anchorEl);
                activeDrawers.delete(rec);
                rec.drawerRow.remove();
            }
        });
    }

    function syncDrawerGeometry(rec) {
        if (!rec || rec.closing || rec.removed) return;
        const { isTable, parent, cell, clip } = rec;
        if (isTable && parent && cell) {
            const pRect = parent.getBoundingClientRect();
            const cRect = cell.getBoundingClientRect();
            const width = Math.max(240, parent.clientWidth || Math.round(pRect.width));
            const leftOffset = Math.round(pRect.left - cRect.left);
            clip.style.setProperty('--fxn-drawer-w', `${width}px`);
            clip.style.width = `${width}px`;
            clip.style.left = `${leftOffset}px`;
        }
    }

    function syncDrawerHeight(rec) {
        if (!rec || rec.closing || rec.removed) return;
        const { spacer, card } = rec;
        const styles = typeof getComputedStyle === 'function' ? getComputedStyle(card) : null;
        const mt = styles ? parseFloat(styles.marginTop) || 0 : 0;
        const mb = styles ? parseFloat(styles.marginBottom) || 0 : 0;
        const targetH = Math.ceil((card.offsetHeight || card.scrollHeight || 0) + mt + mb);
        if (targetH > 0) spacer.style.height = `${targetH}px`;
    }

    let _lightboxState = null;

    function closeLotLightbox() {
        if (!_lightboxState) return false;
        const { overlay, onKeyDown } = _lightboxState;
        _lightboxState = null;
        document.removeEventListener('keydown', onKeyDown, true);
        overlay.classList.remove('is-open');
        setTimeout(() => overlay.remove(), 200);
        return true;
    }

    function openLotLightbox(images, startIndex = 0) {
        if (!Array.isArray(images) || images.length === 0) return;
        closeLotLightbox();

        let idx = Math.max(0, Math.min(images.length - 1, startIndex | 0));
        let zoomed = false;
        const multi = images.length > 1;

        const overlay = document.createElement('div');
        overlay.id = 'fxn-ld-lightbox';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Просмотр изображения');
        overlay.innerHTML = `
            <div class="fxn-lb-topbar">
                <span class="fxn-lb-counter">${multi ? `${idx + 1} / ${images.length}` : ''}</span>
                <div class="fxn-lb-actions">
                    <a class="fxn-lb-icon-btn fxn-lb-ext" href="${escapeHtml(images[idx].full)}" target="_blank" rel="noopener" title="Открыть оригинал" aria-label="Открыть оригинал">${LD_ICONS.external}</a>
                    <button type="button" class="fxn-lb-icon-btn fxn-lb-close" title="Закрыть (Esc)" aria-label="Закрыть">${LD_ICONS.close}</button>
                </div>
            </div>
            <div class="fxn-lb-stage">
                <img class="fxn-lb-img" src="${escapeHtml(images[idx].full)}" alt="">
            </div>
            ${multi ? `<button type="button" class="fxn-lb-nav is-prev" aria-label="Предыдущее фото">${LD_ICONS.chevLeft}</button>` : ''}
            ${multi ? `<button type="button" class="fxn-lb-nav is-next" aria-label="Следующее фото">${LD_ICONS.chevRight}</button>` : ''}
            ${multi ? `<div class="fxn-lb-thumbs">${images.map((img, i) => `<button type="button" class="fxn-lb-thumb${i === idx ? ' is-active' : ''}" data-lb-idx="${i}" aria-label="Фото ${i + 1}"><img src="${escapeHtml(img.thumb)}" alt=""></button>`).join('')}</div>` : ''}
        `;

        const imgEl = overlay.querySelector('.fxn-lb-img');
        const counterEl = overlay.querySelector('.fxn-lb-counter');
        const extLink = overlay.querySelector('.fxn-lb-ext');

        const setZoom = (next, evt) => {
            zoomed = !!next;
            imgEl.classList.toggle('is-zoomed', zoomed);
            if (zoomed && evt) {
                const r = imgEl.getBoundingClientRect();
                const px = Math.max(0, Math.min(100, ((evt.clientX - r.left) / Math.max(1, r.width)) * 100));
                const py = Math.max(0, Math.min(100, ((evt.clientY - r.top) / Math.max(1, r.height)) * 100));
                imgEl.style.transformOrigin = `${px}% ${py}%`;
            } else if (!zoomed) {
                imgEl.style.transformOrigin = '50% 50%';
            }
        };

        const showIndex = (nextIdx) => {
            idx = (nextIdx + images.length) % images.length;
            setZoom(false);
            imgEl.src = images[idx].full;
            if (extLink) extLink.href = images[idx].full;
            if (counterEl && multi) counterEl.textContent = `${idx + 1} / ${images.length}`;
            overlay.querySelectorAll('.fxn-lb-thumb').forEach((tb, i) => tb.classList.toggle('is-active', i === idx));
        };

        imgEl.addEventListener('error', () => {
            const fb = images[idx]?.thumb;
            if (fb && imgEl.src !== fb) imgEl.src = fb;
        });
        imgEl.addEventListener('click', (e) => {
            e.stopPropagation();
            setZoom(!zoomed, e);
        });
        imgEl.addEventListener('mousemove', (e) => {
            if (!zoomed) return;
            const r = imgEl.getBoundingClientRect();
            const px = Math.max(0, Math.min(100, ((e.clientX - r.left) / Math.max(1, r.width)) * 100));
            const py = Math.max(0, Math.min(100, ((e.clientY - r.top) / Math.max(1, r.height)) * 100));
            imgEl.style.transformOrigin = `${px}% ${py}%`;
        });

        overlay.querySelector('.fxn-lb-close')?.addEventListener('click', (e) => {
            e.stopPropagation();
            closeLotLightbox();
        });
        overlay.querySelector('.fxn-lb-nav.is-prev')?.addEventListener('click', (e) => {
            e.stopPropagation();
            showIndex(idx - 1);
        });
        overlay.querySelector('.fxn-lb-nav.is-next')?.addEventListener('click', (e) => {
            e.stopPropagation();
            showIndex(idx + 1);
        });
        overlay.querySelectorAll('.fxn-lb-thumb').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                showIndex(parseInt(btn.dataset.lbIdx, 10) || 0);
            });
        });
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay || e.target.classList?.contains('fxn-lb-stage')) {
                closeLotLightbox();
            }
        });

        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                closeLotLightbox();
            } else if (multi && e.key === 'ArrowLeft') {
                e.preventDefault();
                showIndex(idx - 1);
            } else if (multi && e.key === 'ArrowRight') {
                e.preventDefault();
                showIndex(idx + 1);
            }
        };

        _lightboxState = { overlay, onKeyDown };
        document.addEventListener('keydown', onKeyDown, true);
        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('is-open'));
    }

    function wireDrawerActions(rec, lot, data) {
        const { card } = rec;
        card.querySelectorAll('[data-fxn-ld-action]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const action = btn.dataset.fxnLdAction;
                if (action === 'close') {
                    closeInlineLotDetails(rec.anchorEl);
                } else if (action === 'refresh') {
                    loadDrawerContent(rec, lot, true);
                } else if (action === 'msg') {
                    showInlineChat(lot);
                } else if (action === 'copy') {
                    handleAction('copy', lot);
                } else if (action === 'pin') {
                    handleAction('pin', lot);
                    const isPinned = pinnedLots.some(p => p.offerId === lot.offerId);
                    const lbl = btn.querySelector('.fxn-ld-pin-label');
                    if (lbl) lbl.textContent = isPinned ? 'Открепить' : 'Закрепить';
                }
            });
        });

        const images = Array.isArray(data?.images) ? data.images : [];
        if (images.length > 0) {
            const stage = card.querySelector('.fxn-ld-stage');
            const stageImg = card.querySelector('.fxn-ld-stage-img');
            const counterEl = card.querySelector('.fxn-ld-stage-count');
            const thumbBtns = Array.from(card.querySelectorAll('.fxn-ld-thumb-btn'));
            let activeIdx = 0;

            const setActiveImage = (nextIdx) => {
                activeIdx = (nextIdx + images.length) % images.length;
                const item = images[activeIdx];
                if (stageImg && item) {
                    stageImg.dataset.fallbackSrc = item.thumb || '';
                    stageImg.src = item.full || item.thumb || '';
                }
                if (counterEl) counterEl.textContent = `${activeIdx + 1} / ${images.length}`;
                thumbBtns.forEach((tb, i) => tb.classList.toggle('is-active', i === activeIdx));
            };

            if (stageImg) {
                stageImg.addEventListener('error', () => {
                    const fb = stageImg.dataset.fallbackSrc;
                    if (fb && stageImg.src !== fb) stageImg.src = fb;
                });
            }

            if (stage) {
                stage.addEventListener('click', (e) => {
                    if (e.target.closest('.fxn-ld-stage-nav')) return;
                    e.preventDefault();
                    e.stopPropagation();
                    openLotLightbox(images, activeIdx);
                });
                stage.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        openLotLightbox(images, activeIdx);
                    }
                });
            }

            card.querySelectorAll('[data-fxn-ld-img-nav]').forEach(navBtn => {
                navBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const delta = parseInt(navBtn.dataset.fxnLdImgNav, 10) || 1;
                    setActiveImage(activeIdx + delta);
                });
            });

            thumbBtns.forEach(tb => {
                tb.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const nextIdx = parseInt(tb.dataset.fxnLdThumb, 10) || 0;
                    if (nextIdx === activeIdx) {
                        openLotLightbox(images, activeIdx);
                    } else {
                        setActiveImage(nextIdx);
                    }
                });
                tb.addEventListener('dblclick', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openLotLightbox(images, parseInt(tb.dataset.fxnLdThumb, 10) || 0);
                });
            });
        }
    }

    async function loadDrawerContent(rec, lot, forceRefresh = false) {
        const token = ++rec.reqToken;
        const key = getCacheKey(lot);

        if (!forceRefresh) {
            const cached = getCachedDetails(key);
            if (cached) {
                rec.card.innerHTML = renderDetailsHtml(cached, lot);
                wireDrawerActions(rec, lot, cached);
                requestAnimationFrame(() => syncDrawerHeight(rec));
                return;
            }
        }

        rec.card.innerHTML = renderSkeletonHtml();
        requestAnimationFrame(() => syncDrawerHeight(rec));

        try {
            if (!lot.fetchUrl) throw new Error('Не удалось определить адрес лота.');
            const resp = await fetch(lot.fetchUrl, { credentials: 'include' });
            if (resp.status === 429) throw new Error('Слишком много запросов (429). Попробуйте чуть позже.');
            if (resp.status >= 500) throw new Error(`Ошибка сервера FunPay (${resp.status}).`);
            if (!resp.ok) throw new Error(`Ошибка загрузки (${resp.status}).`);
            const html = await resp.text();
            if (token !== rec.reqToken || rec.closing || rec.removed) return;

            const parsed = parseOfferPageHtml(html, lot);
            setCachedDetails(key, parsed);
            rec.card.innerHTML = renderDetailsHtml(parsed, lot);
            wireDrawerActions(rec, lot, parsed);
            requestAnimationFrame(() => {
                syncDrawerGeometry(rec);
                syncDrawerHeight(rec);
            });
        } catch (err) {
            if (token !== rec.reqToken || rec.closing || rec.removed) return;
            rec.card.innerHTML = `
                <div class="fxn-ld-error">
                    <span>Не удалось загрузить подробности: ${escapeHtml(err?.message || 'ошибка сети')}</span>
                    <div style="display:flex;gap:6px;">
                        <button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="refresh">${LD_ICONS.refresh}<span>Повторить</span></button>
                        <button type="button" class="fxn-ld-btn fxn-ld-btn-ghost" data-fxn-ld-action="close">Закрыть</button>
                    </div>
                </div>`;
            wireDrawerActions(rec, lot);
            requestAnimationFrame(() => syncDrawerHeight(rec));
        }
    }

    function openInlineLotDetails(lot, forceRefresh = false) {
        const anchorEl = lot?.el;
        if (!anchorEl) return;

        const existing = rowToDrawer.get(anchorEl);
        if (existing && !existing.closing) {
            if (forceRefresh) loadDrawerContent(existing, lot, true);
            return;
        }

        const insertTarget = anchorEl.closest('.chat-panel[data-type="c-p-u"]') || anchorEl;
        const { drawerRow, cell, spacer, clip, card, isTable, parent } = createDrawerStructure(insertTarget);
        const rec = {
            anchorEl: insertTarget,
            drawerRow,
            cell,
            spacer,
            clip,
            card,
            isTable,
            parent,
            reqToken: 0,
            closing: false,
            removed: false,
            closeTimer: null,
            parentRO: null,
            cardRO: null
        };

        insertTarget.insertAdjacentElement('afterend', drawerRow);
        insertTarget.classList.add('fxn-lot-row-expanded');
        rowToDrawer.set(insertTarget, rec);
        if (anchorEl !== insertTarget) rowToDrawer.set(anchorEl, rec);
        activeDrawers.add(rec);

        if (typeof ResizeObserver === 'function') {
            if (parent) {
                rec.parentRO = new ResizeObserver(() => syncDrawerGeometry(rec));
                rec.parentRO.observe(parent);
            }
            rec.cardRO = new ResizeObserver(() => syncDrawerHeight(rec));
            rec.cardRO.observe(card);
        }

        syncDrawerGeometry(rec);
        loadDrawerContent(rec, lot, forceRefresh);

        requestAnimationFrame(() => {
            if (rec.closing || rec.removed) return;
            syncDrawerGeometry(rec);
            syncDrawerHeight(rec);
            card.classList.add('is-open');
        });
    }

    function toggleInlineLotDetails(lot) {
        const anchorEl = lot?.el;
        if (!anchorEl) return;
        const target = anchorEl.closest('.chat-panel[data-type="c-p-u"]') || anchorEl;
        const existing = rowToDrawer.get(target) || rowToDrawer.get(anchorEl);
        if (existing && !existing.closing) {
            closeInlineLotDetails(target);
        } else {
            openInlineLotDetails(lot, false);
        }
    }

    function removeMenu()      { document.getElementById(MENU_ID)?.remove(); }
    function removeChatPanel() { document.getElementById(CHAT_ID)?.remove(); }

    
    function showMenu(x, y, lot) {
        removeMenu();
        const isPinned = pinnedLots.some(p => p.offerId === lot.offerId);
        const drawerTarget = lot.el ? (lot.el.closest('.chat-panel[data-type="c-p-u"]') || lot.el) : null;
        const existingDrawer = drawerTarget ? (rowToDrawer.get(drawerTarget) || rowToDrawer.get(lot.el)) : null;
        const isDetailsOpen = !!(existingDrawer && !existingDrawer.closing);

        const menu = document.createElement('div');
        menu.id = MENU_ID;
        menu.style.cssText = `position:fixed;left:${x}px;top:${y}px;background:var(--fxn-content-color, rgba(19,20,26,0.9));backdrop-filter:blur(14px) saturate(140%);-webkit-backdrop-filter:blur(14px) saturate(140%);border:1px solid var(--fxn-divider-color, #22253a);border-radius:12px;box-shadow:var(--fxn-shadow, 0 8px 24px rgba(0,0,0,0.5));z-index:20000005 !important;min-width:210px;padding:6px 0;font-family:var(--fxn-font-sans, Inter,'Segoe UI',sans-serif);font-size:13px;color:var(--fxn-text-main, #d8dae8);`;

        const hasNote = lot.__hasNote;
        const canPreview = !!(lot.offerId || (lot.lotUrl && /\/(lots|chips)\/offer/i.test(lot.lotUrl)));
        const items = [
            { icon: isDetailsOpen ? '🔼' : '🔍', label: isDetailsOpen ? 'Скрыть подробности' : 'Подробности лота', action: 'details', enabled: canPreview },
            { sep: true },
            { icon: isPinned ? '📌' : '📍', label: isPinned ? 'Открепить из таблицы' : 'Закрепить в таблице', action: 'pin', enabled: !!lot.offerId },
            { icon: '📝', label: hasNote ? 'Заметка (изменить)' : 'Добавить заметку', action: 'note', enabled: !!lot.offerId },
            { icon: '✉️', label: lot.sellerName ? `Написать ${lot.sellerName}` : 'Написать', action: 'msg', enabled: !!lot.sellerId },
            { icon: '🔗', label: 'Скопировать ссылку', action: 'copy', enabled: true },
            { sep: true },
            {
                icon: '🔄',
                label: 'Переключить',
                action: 'toggle_ctx',
                enabled: true,
                tooltip: _ctxInverted
                    ? 'Сейчас: Shift+ПКМ = это меню, обычный ПКМ = браузер'
                    : 'Сейчас: ПКМ = это меню, Shift+ПКМ = браузер'
            },
        ];

        items.forEach(item => {
            if (item.sep) { const d = document.createElement('div'); d.style.cssText = 'height:1px;background:var(--fxn-divider-color, #1e2030);margin:4px 0;'; menu.appendChild(d); return; }
            const row = document.createElement('div');
            row.style.cssText = `display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:8px;margin:0 4px;${item.hint ? 'opacity:0.4;cursor:default;font-size:11px;' : item.enabled ? 'cursor:pointer;' : 'opacity:0.4;cursor:default;'}`;
            const tooltipHtml = item.tooltip ? `<span style="font-size:10px;color:var(--fxn-text-desc, #4a5070);margin-left:auto;max-width:120px;text-align:right;white-space:normal;line-height:1.3;">${item.tooltip}</span>` : '';
            row.innerHTML = `<span style="width:18px;text-align:center;">${item.icon}</span><span>${item.label}</span>${tooltipHtml}`;
            if (item.enabled) {
                row.addEventListener('mouseenter', () => row.style.background = 'var(--fxn-card-color-hover, rgba(255,255,255,0.07))');
                row.addEventListener('mouseleave', () => row.style.background = '');
                row.addEventListener('click', () => { removeMenu(); handleAction(item.action, lot); });
            }
            menu.appendChild(row);
        });

        if (!document.getElementById('fp-ctx-anim')) {
            const s = document.createElement('style');
            s.id = 'fp-ctx-anim';
            s.textContent = '@keyframes fpCtxIn{from{opacity:0;transform:scale(0.96) translateY(-4px)}to{opacity:1;transform:none}}';
            document.head.appendChild(s);
        }
        menu.style.animation = 'fpCtxIn 0.1s ease';
        document.body.appendChild(menu);

        const r = menu.getBoundingClientRect();
        if (r.right  > window.innerWidth)  menu.style.left = `${x - r.width}px`;
        if (r.bottom > window.innerHeight) menu.style.top  = `${y - r.height}px`;
    }

    
    function handleAction(action, lot) {
        if (action === 'details') {
            toggleInlineLotDetails(lot);
            return;
        }
        if (action === 'pin') {
            const idx = pinnedLots.findIndex(p => p.offerId === lot.offerId);
            if (idx !== -1) { pinnedLots.splice(idx, 1); showNotification('Лот откреплён'); }
            else {
                const { el: _el, __hasNote: _hn, fetchUrl: _fu, ...serializable } = lot;
                pinnedLots.unshift({ ...serializable, pinnedAt: Date.now() });
                if (pinnedLots.length > 50) pinnedLots.length = 50;
                showNotification('Лот закреплён 📌');
            }
            savePinned();
            renderPinnedInTable();
        }
        if (action === 'copy') {
            navigator.clipboard?.writeText(lot.lotUrl).then(() => showNotification('Ссылка скопирована 🔗')).catch(() => {
                const ta = document.createElement('textarea'); ta.value = lot.lotUrl; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); showNotification('Ссылка скопирована 🔗');
            });
        }
        if (action === 'msg') showInlineChat(lot);
        if (action === 'note') {
            if (window.FPTNotes) window.FPTNotes.openEditor(lot.offerId, lot.title);
            else showNotification('Модуль заметок не загрузился', true);
        }
        if (action === 'toggle_ctx') {
            _ctxInverted = !_ctxInverted;
            chrome.storage.local.set({ foxenCtxInverted: _ctxInverted });
            const msg = _ctxInverted
                ? 'Переключено: Shift+ПКМ = это меню'
                : 'Переключено: ПКМ = это меню';
            showNotification(msg);
        }
    }

    
    function showInlineChat(lot) {
        removeChatPanel();
        const panel = document.createElement('div');
        panel.id = CHAT_ID;
        panel.style.cssText = 'position:fixed;bottom:24px;right:24px;width:320px;background:var(--fxn-content-color, #13141a);border:1px solid var(--fxn-divider-color, #22253a);border-radius:16px;box-shadow:var(--fxn-shadow, 0 12px 32px rgba(0,0,0,0.6));z-index:20000005 !important;overflow:hidden;font-family:var(--fxn-font-sans, Inter,sans-serif);font-size:13px;color:var(--fxn-text-main, #d8dae8);animation:fpCtxIn 0.15s ease;';
        panel.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid var(--fxn-divider-color, #1e2030);background:var(--fxn-header-color, #0e0f16);color:var(--fxn-text-main);">
                <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${lot.sellerName ? `Написать ${lot.sellerName}` : 'Написать'}</span>
                <button id="fp-ctx-chat-close" style="background:none;border:none;color:var(--fxn-text-subtle, #4a4f68);cursor:pointer;font-size:18px;padding:0 0 0 8px;line-height:1;">✕</button>
            </div>
            <div style="padding:10px 14px;">
                <div style="font-size:11px;color:var(--fxn-text-desc, #4a4f68);margin-bottom:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Лот: ${lot.title}</div>
                <textarea id="fp-ctx-chat-text" placeholder="Сообщение... (Ctrl+Enter отправить)" style="width:100%;height:80px;background:var(--fxn-input-bg, #0e0f16);border:1px solid var(--fxn-input-border, #22253a);border-radius:8px;color:var(--fxn-text-main, #d8dae8);font-size:13px;padding:8px;resize:none;outline:none;font-family:inherit;box-sizing:border-box;"></textarea>
                <div style="display:flex;gap:8px;margin-top:8px;">
                    <button id="fp-ctx-chat-send" style="flex:1;background:var(--fxn-text-main, #C026D3);color:var(--fxn-bg-color, #fff);border:none;border-radius:18px;padding:8px 12px;font-size:13px;font-weight:600;cursor:pointer;">Отправить</button>
                    <a href="https://funpay.com/chat/?node=" id="fp-ctx-open-chat-link" target="_blank" style="display:flex;align-items:center;padding:0 12px;background:var(--fxn-card-color, #1e2030);border:1px solid var(--fxn-divider-color, #2a2d44);border-radius:18px;color:var(--fxn-text-main, #9099b8);text-decoration:none;font-size:12px;white-space:nowrap;">Открыть чат</a>
                </div>
                <div id="fp-ctx-chat-status" style="font-size:11px;color:var(--fxn-text-desc, #5a5f7a);margin-top:6px;min-height:16px;"></div>
            </div>`;
        document.body.appendChild(panel);

        document.getElementById('fp-ctx-chat-close').addEventListener('click', removeChatPanel);
        const ta     = document.getElementById('fp-ctx-chat-text');
        // Fix open-chat link with correct node
        try {
            const _ad = JSON.parse(document.body.dataset.appData || '{}');
            const _myId = String((Array.isArray(_ad) ? _ad[0] : _ad).userId || '');
            const _link = document.getElementById('fp-ctx-open-chat-link');
            if (_link && _myId && lot.sellerId) _link.href = `https://funpay.com/chat/?node=users-${_myId}-${lot.sellerId}`;
        } catch(_) {}
        const sendBt = document.getElementById('fp-ctx-chat-send');
        const status = document.getElementById('fp-ctx-chat-status');

        sendBt.addEventListener('mouseenter', () => sendBt.style.background = '#5d58f0');
        sendBt.addEventListener('mouseleave', () => sendBt.style.background = '#C026D3');
        ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendBt.click(); } });
        ta.focus();

        sendBt.addEventListener('click', async () => {
            const text = ta.value.trim();
            if (!text) { status.textContent = 'Введите сообщение'; return; }
            if (!lot.sellerId) { status.textContent = 'Нет данных о продавце'; return; }
            sendBt.disabled = true; sendBt.textContent = '...';
            status.textContent = 'Отправляем...';
            try {
                const raw = document.body.dataset.appData;
                if (!raw) throw new Error('Нет данных авторизации');
                const d = JSON.parse(raw);
                const appObj = Array.isArray(d) ? d[0] : d;
                const csrf = appObj['csrf-token'];
                const myId = String(appObj.userId || appObj.id || '');
                if (!myId) throw new Error('Не удалось определить ваш ID');
                const keyRes = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'getGoldenKey' });
                if (!keyRes?.success) throw new Error('Нет golden_key');

                // FunPay chat node format: "users-MYID-THEIRID"
                const chatNodeId = `users-${myId}-${lot.sellerId}`;
                const payload = {
                    objects: JSON.stringify([{ type: 'chat_node', id: chatNodeId, tag: '0', data: { node: chatNodeId, last_message: -1, content: '' } }]),
                    request: JSON.stringify({ action: 'chat_message', data: { node: chatNodeId, content: text } }),
                    csrf_token: csrf
                };
                const res = await fetch('https://funpay.com/runner/', {
                    method: 'POST',
                    headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest', 'cookie': `golden_key=${keyRes.key}` },
                    body: new URLSearchParams(payload)
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const result = await res.json();
                
                const chatObj = result?.objects?.find(o => o.type === 'chat_node' || o.type === 'chat_message');
                if (result?.error) throw new Error(result.error);

                status.style.color = '#4caf82';
                status.textContent = 'Сообщение отправлено ✓';
                ta.value = '';
                setTimeout(removeChatPanel, 2000);
            } catch (e) {
                status.style.color = '#e05252';
                status.textContent = `Ошибка: ${e.message}`;
                sendBt.disabled = false; sendBt.textContent = 'Отправить';
            }
        });
    }

    
    // FIX: Each pinned lot appears at the TOP of its own category's .tc table,
    // not in a global container. If lot1 was pinned from category "Minecraft",
    // it appears pinned inside the Minecraft .tc table on the page.
    function renderPinnedInTable() {
        // Remove all previously inserted pinned rows
        document.querySelectorAll('a.tc-item.fp-pinned-row').forEach(el => el.remove());
        if (!pinnedLots.length) return;

        pinnedLots.forEach(lot => {
            if (!lot.offerId) return;

            // Find the category table this lot belongs to.
            // Strategy: find a .tc-item whose href contains our offerId,
            // then get its parent .tc table. If not found on this page, skip.
            let targetTable = null;

            // Look for ANY .tc-item row with this offer id (it might be the lot itself)
            const existingRow = document.querySelector(`a.tc-item[href*="id=${lot.offerId}"]`);
            if (existingRow) {
                targetTable = existingRow.closest('.tc, .showcase-table, .tc-b-main');
            }

            // Fallback: if we stored the nodeId (category), find the .offer block for it
            if (!targetTable && lot.nodeId) {
                const catLink = document.querySelector(`a[href*="/lots/${lot.nodeId}/"], a[href*="/chips/${lot.nodeId}/"]`);
                if (catLink) {
                    const offerBlock = catLink.closest('.offer');
                    if (offerBlock) targetTable = offerBlock.querySelector('.tc, .tc-b-main');
                }
            }

            if (!targetTable) return; // This lot's category is not on the current page

            // Don't duplicate
            if (targetTable.querySelector(`[data-pinned-id="${lot.offerId}"]`)) return;

            const row = document.createElement('a');
            row.className = 'tc-item fp-pinned-row';
            row.href = lot.lotUrl;
            row.setAttribute('data-pinned-id', lot.offerId);
            row.style.cssText = 'display:flex;align-items:center;padding:8px 12px;background:rgba(192,38,211,0.06);border-left:2px solid #C026D3;';

            // Clone original row's structure if we can find it
            const origRow = document.querySelector(`a.tc-item[href*="id=${lot.offerId}"]`);
            if (origRow) {
                // Use the real row's content, just add pinned indicator
                const clone = origRow.cloneNode(true);
                clone.classList.add('fp-pinned-row');
                clone.setAttribute('data-pinned-id', lot.offerId);
                clone.style.cssText = 'border-left:2px solid #C026D3;background:rgba(192,38,211,0.05);';
                // Remove any existing pinned clone to avoid duplication
                targetTable.querySelector(`[data-pinned-id="${lot.offerId}"]`)?.remove();
                // Add unpin button to cloned price cell
                const priceEl = clone.querySelector('.tc-price');
                if (priceEl) {
                    const unpinBtn = document.createElement('button');
                    unpinBtn.innerHTML = '📌';
                    unpinBtn.title = 'Открепить';
                    unpinBtn.style.cssText = 'background:none;border:none;cursor:pointer;font-size:12px;padding:0 2px;opacity:0.6;';
                    unpinBtn.addEventListener('click', (e) => {
                        e.preventDefault(); e.stopPropagation();
                        pinnedLots = pinnedLots.filter(p => p.offerId !== lot.offerId);
                        savePinned(); renderPinnedInTable();
                    });
                    priceEl.appendChild(unpinBtn);
                }
                // Insert at top of table (after header row if present)
                const firstItem = targetTable.querySelector('a.tc-item:not(.fp-pinned-row), .tc-item:not(.fp-pinned-row)');
                if (firstItem) targetTable.insertBefore(clone, firstItem);
                else targetTable.appendChild(clone);
                return;
            }

            // Fallback: minimal row
            row.innerHTML = `
                <div class="tc-desc" style="flex:1;"><div class="tc-desc-text" style="color:#E9A8FF;">📌 ${lot.title}</div></div>
                <div class="tc-price"><button data-unpin="${lot.offerId}" style="background:none;border:none;color:#3a3d52;cursor:pointer;font-size:14px;padding:0 4px;" title="Открепить">✕</button></div>`;
            row.querySelector('button').addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                pinnedLots = pinnedLots.filter(p => p.offerId !== lot.offerId);
                savePinned(); renderPinnedInTable();
            });
            const firstItem = targetTable.querySelector('a.tc-item:not(.fp-pinned-row)');
            if (firstItem) targetTable.insertBefore(row, firstItem);
            else targetTable.appendChild(row);
        });
    }

    
    document.addEventListener('contextmenu', (e) => {
        // _ctxInverted: true  → Shift+RMB = this menu, plain RMB = browser
        //              false → plain RMB = this menu, Shift+RMB = browser (default)
        const wantsMenu = _ctxInverted ? e.shiftKey : !e.shiftKey;
        if (!wantsMenu) { removeMenu(); return; }
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        const lotEl = targetEl?.closest?.('a.tc-item, .tc-item') ||
                      targetEl?.closest?.('.chat-panel[data-type="c-p-u"] a[href*="lots/offer?id="]') ||
                      targetEl?.closest?.('a[href*="lots/offer?id="]') ||
                      targetEl?.closest?.('a[href*="chips/offer?id="]');
        if (!lotEl) { removeMenu(); return; }
        e.preventDefault(); e.stopPropagation();
        const lot = parseLot(lotEl);
        if (!lot) return;
        const x = e.clientX, y = e.clientY;
        // Узнаём, есть ли заметка у этого лота (для подписи пункта меню), затем показываем.
        if (lot.offerId && window.FPTNotes) {
            window.FPTNotes.get(lot.offerId).then(n => { lot.__hasNote = !!n; showMenu(x, y, lot); })
                .catch(() => showMenu(x, y, lot));
        } else {
            showMenu(x, y, lot);
        }
    }, true);

    document.addEventListener('click', (e) => {
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!targetEl?.closest?.(`#${MENU_ID}`)) removeMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (closeLotLightbox()) return;
            removeMenu();
            removeChatPanel();
        }
    });

    // FIX: Don't call renderPinnedInTable() immediately - the lot rows (.tc-item)
    // aren't in the DOM yet at script execution time (FunPay renders them later).
    // Wait until at least one .tc-item appears, then render, then keep watching.
    function waitForLotsAndRender() {
        if (document.querySelector('a.tc-item')) {
            renderPinnedInTable();
            return;
        }
        // Watch for first .tc-item to appear
        const obs = new MutationObserver(() => {
            if (document.querySelector('a.tc-item')) {
                obs.disconnect();
                renderPinnedInTable();
            }
        });
        obs.observe(document.getElementById('content') || document.body, {
            childList: true,
            subtree: true
        });
        // Also set a fallback timeout just in case
        setTimeout(() => { obs.disconnect(); renderPinnedInTable(); }, 5000);
    }

    // Also re-render after SPA-style navigation (page content swap)
    const _navObs = new MutationObserver(() => {
        cleanupDetachedDrawers();
        // If pinned rows disappeared (page changed), re-render them
        if (pinnedLots.length && !document.querySelector('a.tc-item.fp-pinned-row')) {
            setTimeout(renderPinnedInTable, 300);
        }
    });
    _navObs.observe(document.getElementById('content') || document.body, {
        childList: true,
        subtree: false
    });

})();