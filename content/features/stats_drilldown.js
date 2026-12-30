// content/features/stats_drilldown.js
// Делает карточки статистики кликабельными: по клику открывается модалка со
// СПИСКОМ ВСЕХ заказов за этой цифрой (не топ-10), с суммой, статусами и
// ссылками на FunPay. Работает и для продаж (/orders/trade), и для покупок
// (/orders/), источник данных берётся из window.fxnOrdersDB.

(function () {
    'use strict';

    const SYM = { RUB: '₽', USD: '$', EUR: '€' };
    function _ddCur() { return (typeof window !== 'undefined' && window.FoxenCurrency) ? window.FoxenCurrency : null; }
    function _ddDisplayCur() { const c = _ddCur(); return c ? c.getDisplayCurrency() : 'ORIG'; }
    function _ddConvert(amount, fromCur, toCur) {
        const c = _ddCur();
        if (c) return c.convert(amount, fromCur, toCur);
        const toRub = { RUB: 1, USD: 85, EUR: 92 };
        const f = String(fromCur || 'RUB').toUpperCase();
        const t = String(toCur || 'RUB').toUpperCase();
        if (f === t) return Number(amount) || 0;
        return ((Number(amount) || 0) * (toRub[f] || 1)) / (toRub[t] || 1);
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
        ));
    }

    function cfg() { return window.fxnStatsCfg || null; }
    function db() { return window.fxnOrdersDB || window.FPTSalesDB; }

    // Те же фильтры статусов, что и в остальных режимах.
    function statusFilters() {
        try {
            if (typeof window.fxnGetStatsFilters === 'function') return window.fxnGetStatsFilters();
        } catch (_) {}
        const purchases = !!cfg();
        return { stClosed: true, stPaid: true, stRefunded: !purchases };
    }
    function statusAllowed(st, flt) {
        if (st === 'refunded') return flt.stRefunded !== false;
        if (st === 'paid') return flt.stPaid !== false;
        if (st === 'closed') return flt.stClosed !== false;
        return true;
    }

    // Диапазон периода из селектора (MSK-день, как в displaySalesStats).
    function periodRange() {
        const sel = document.getElementById('fpTools-stats-period');
        const period = sel ? sel.value : 'all';
        const oneDay = 24 * 3600 * 1000;
        const MSK = 3 * 3600 * 1000;
        const now = Date.now();
        const todayStart = Math.floor((now + MSK) / oneDay) * oneDay - MSK;
        let start = null, end = null;
        switch (period) {
            case 'today': start = todayStart; break;
            case 'yesterday': end = todayStart; start = end - oneDay; break;
            case '24h': start = now - oneDay; break;
            case '7d': start = now - 7 * oneDay; break;
            case '30d': start = now - 30 * oneDay; break;
            case '365d': start = now - 365 * oneDay; break;
        }
        return { start, end };
    }

    function inRange(o, r) {
        const ts = (typeof window.fxnNormalizeOrderTimestamp === 'function')
            ? window.fxnNormalizeOrderTimestamp(o)
            : (typeof o.orderDate === 'number' && o.orderDate > 0 ? o.orderDate : Number(o.orderDate) || 0);
        if (r.start && (!ts || ts < r.start)) return false;
        if (r.end && (!ts || ts > r.end)) return false;
        return true;
    }

    function money(n, cur) {
        const c = _ddCur();
        if (c) return c.format(n, cur || 'RUB', { compact: true });
        return `${Math.round(n).toLocaleString('ru-RU')} ${SYM[cur] || cur || ''}`;
    }

    // Сумма по валютам -> строка «1 234 ₽ · 56 $» (или пересчитанная в выбранную валюту)
    function sumByCurrency(list, onlyValid) {
        const acc = {};
        for (const o of list) {
            if (onlyValid && !(o.orderStatus === 'closed' || o.orderStatus === 'paid')) continue;
            acc[o.currency] = (acc[o.currency] || 0) + (o.price || 0);
        }
        const displayCur = _ddDisplayCur();
        const c = _ddCur();
        if (displayCur !== 'ORIG' && c) {
            const total = c.sumToCurrency(acc, displayCur);
            const orig = c.formatBreakdown(acc);
            const main = c.format(total, displayCur, { compact: true });
            return (orig && c.hasForeignCurrency(acc, displayCur)) ? `${main} (${orig})` : main;
        }
        const parts = Object.entries(acc).filter(([, v]) => v > 0)
            .map(([c, v]) => money(v, c));
        return parts.length ? parts.join(' · ') : '0 ₽';
    }

    function orderRow(o) {
        const st = { closed: 'Закрыт', paid: 'Оплачен', refunded: 'Возврат' }[o.orderStatus] || o.orderStatus || '';
        const d = o.orderDate ? new Date(o.orderDate) : null;
        const dateStr = d ? d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
        const displayCur = _ddDisplayCur();
        const c = _ddCur();
        let price = '';
        let priceTitle = '';
        if (o.price != null) {
            const orig = money(o.price, o.currency);
            if (displayCur !== 'ORIG' && c && c.normalize(o.currency) !== displayCur) {
                price = c.format(c.convert(o.price, o.currency, displayCur), displayCur, { compact: true });
                priceTitle = ` title="Оригинал: ${esc(orig)}"`;
            } else {
                price = orig;
            }
        }
        const link = o.orderId ? `https://funpay.com/orders/${o.orderId}/` : null;
        const party = esc(o.buyerUsername || '-'); // на покупках это продавец
        const inner = `
            <div class="fxn-dd-row-top">
                <span class="fxn-dd-row-title">${esc(o.description || o.subcategoryName || 'Заказ')}</span>
                ${price ? `<span class="fxn-dd-row-price"${priceTitle}>${esc(price)}</span>` : ''}
            </div>
            <div class="fxn-dd-row-meta">
                <span>${party}</span>
                <span>${esc(o.subcategoryName || '')}</span>
                <span class="fxn-dd-st fxn-dd-st-${esc(o.orderStatus || '')}">${esc(st)}</span>
                <span>${esc(dateStr)}</span>
            </div>`;
        return link
            ? `<a class="fxn-dd-row" href="${link}" target="_blank" rel="noopener">${inner}</a>`
            : `<div class="fxn-dd-row">${inner}</div>`;
    }

    function ensureStyles() {
        if (document.getElementById('fxn-dd-styles')) return;
        const css = document.createElement('style');
        css.id = 'fxn-dd-styles';
        css.textContent = `
        .fxn-dd-overlay{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;
            justify-content:center;background:var(--fxn-scrim-bg, rgba(8,9,14,0.65));backdrop-filter:none;
            -webkit-backdrop-filter:none;animation:fxnDdFade .15s ease;}
        @keyframes fxnDdFade{from{opacity:0}to{opacity:1}}
        .fxn-dd-modal{width:min(680px,94vw);max-height:86vh;display:flex;flex-direction:column;
            background:var(--fxn-content-color,#141414);color:var(--fxn-text-main,#f4f4f3);
            border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));border-radius:20px;
            box-shadow:var(--fxn-shadow,0 24px 60px rgba(0,0,0,0.65));overflow:hidden;font-family:var(--fxn-font-sans);}
        .fxn-dd-head{display:flex;align-items:center;justify-content:space-between;gap:12px;
            padding:16px 20px;background:var(--fxn-header-color, rgba(255,255,255,0.02));border-bottom:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));}
        .fxn-dd-title{font-size:16px;font-weight:700;color:var(--fxn-text-main);}
        .fxn-dd-sub{font-size:12px;color:var(--fxn-text-desc,#96969a);margin-top:2px;}
        .fxn-dd-close{background:transparent;border:none;color:var(--fxn-text-subtle,#5c5c60);font-size:22px;line-height:1;
            cursor:pointer;width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;transition:all .15s ease;}
        .fxn-dd-close:hover{background:var(--fxn-card-color-hover);color:var(--fxn-text-main);}
        .fxn-dd-tools{display:flex;gap:8px;padding:12px 20px 0;background:var(--fxn-header-color, transparent);}
        .fxn-dd-search{flex:1;padding:9px 12px;border-radius:10px;font-size:13px;
            background:var(--fxn-card-color,#1c1c1e);color:var(--fxn-text-main,#fff);
            border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));outline:none;transition:border-color .15s;}
        .fxn-dd-search:focus{border-color:var(--fxn-accent,#c026d3);box-shadow:0 0 0 3px var(--fxn-accent-soft, rgba(192,38,211,0.15));}
        .fxn-dd-sort{padding:9px 12px;border-radius:10px;font-size:13px;
            background:var(--fxn-card-color,#1c1c1e);color:var(--fxn-text-main,#fff);
            border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));cursor:pointer;outline:none;}
        .fxn-dd-sort:focus{border-color:var(--fxn-accent,#c026d3);}
        .fxn-dd-list{padding:14px 20px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;}
        .fxn-dd-row{display:block;text-decoration:none;background:var(--fxn-card-color,#1c1c1e);
            border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));border-radius:12px;padding:10px 14px;color:var(--fxn-text-main);transition:all .15s ease;}
        .fxn-dd-row:hover{background:var(--fxn-card-color-hover);border-color:var(--fxn-accent,#c026d3);transform:translateY(-1px);}
        .fxn-dd-row-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline;}
        .fxn-dd-row-title{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--fxn-text-main);}
        .fxn-dd-row-price{font-size:13px;font-weight:700;color:var(--fxn-accent,#c026d3);white-space:nowrap;}
        .fxn-dd-row-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:11.5px;
            color:var(--fxn-text-desc,#96969a);}
        .fxn-dd-st{font-weight:600;}
        .fxn-dd-st-closed{color:#10b981;} .fxn-dd-st-paid{color:#3b82f6;} .fxn-dd-st-refunded{color:#ef4444;}
        .fxn-dd-empty{padding:28px;text-align:center;color:var(--fxn-text-desc,#96969a);font-size:13px;}
        .fp-stat-card{cursor:pointer;transition:transform .08s ease,box-shadow .12s ease;}
        .fp-stat-card:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(0,0,0,0.18);}
        .fxn-dd-hint{font-size:10px;color:var(--fxn-text-subtle,#5c5c60);opacity:.7;margin-top:6px;}
        `;
        document.head.appendChild(css);
    }

    let _list = []; // текущий показанный список (для сортировки/поиска)
    let _titleBase = '';

    function renderList(container, list, sortMode, query) {
        let arr = list.slice();
        if (query) {
            const q = query.toLowerCase();
            arr = arr.filter(o =>
                (o.description || '').toLowerCase().includes(q) ||
                (o.buyerUsername || '').toLowerCase().includes(q) ||
                (o.subcategoryName || '').toLowerCase().includes(q)
            );
        }
        const valUSD = o => _ddConvert(o.price || 0, o.currency, 'USD');
        if (sortMode === 'price-desc') arr.sort((a, b) => valUSD(b) - valUSD(a));
        else if (sortMode === 'price-asc') arr.sort((a, b) => valUSD(a) - valUSD(b));
        else if (sortMode === 'date-asc') arr.sort((a, b) => (a.orderDate || 0) - (b.orderDate || 0));
        else arr.sort((a, b) => (b.orderDate || 0) - (a.orderDate || 0)); // date-desc
        container.innerHTML = arr.length
            ? arr.map(orderRow).join('')
            : `<div class="fxn-dd-empty">Ничего не найдено.</div>`;
    }

    function openModal(title, subtitle, list) {
        ensureStyles();
        _list = list;
        _titleBase = title;
        const old = document.getElementById('fxn-dd-overlay');
        if (old) old.remove();

        const overlay = document.createElement('div');
        overlay.id = 'fxn-dd-overlay';
        overlay.className = 'fxn-dd-overlay';
        overlay.innerHTML = `
            <div class="fxn-dd-modal" role="dialog" aria-modal="true">
                <div class="fxn-dd-head">
                    <div>
                        <div class="fxn-dd-title">${esc(title)}</div>
                        <div class="fxn-dd-sub">${esc(subtitle)}</div>
                    </div>
                    <button class="fxn-dd-close" title="Закрыть">×</button>
                </div>
                <div class="fxn-dd-tools">
                    <input class="fxn-dd-search" type="text" placeholder="Поиск: товар, продавец, категория…" autocomplete="off">
                    <select class="fxn-dd-sort">
                        <option value="date-desc">Сначала новые</option>
                        <option value="date-asc">Сначала старые</option>
                        <option value="price-desc">Дороже сверху</option>
                        <option value="price-asc">Дешевле сверху</option>
                    </select>
                </div>
                <div class="fxn-dd-list" id="fxn-dd-list"></div>
            </div>`;
        document.body.appendChild(overlay);

        const listEl = overlay.querySelector('#fxn-dd-list');
        const searchEl = overlay.querySelector('.fxn-dd-search');
        const sortEl = overlay.querySelector('.fxn-dd-sort');
        const rerender = () => renderList(listEl, _list, sortEl.value, searchEl.value.trim());
        rerender();

        searchEl.addEventListener('input', rerender);
        sortEl.addEventListener('change', rerender);

        const close = () => overlay.remove();
        overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
        overlay.querySelector('.fxn-dd-close').addEventListener('click', close);
        document.addEventListener('keydown', function onEsc(e) {
            if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
        });
    }

    // Собирает заказы по предикату + период + (опц.) фильтры статусов + выбранный лот.
    async function collect(predicate, applyStatusFilter) {
        let all = await db().getAllAsArray();
        if ((!all || all.length === 0) && window._fxnOrdersMap) {
            all = Object.values(window._fxnOrdersMap);
        }
        const r = periodRange();
        const flt = statusFilters();
        const selectedLot = (typeof window.fxnGetSelectedLot === 'function') ? window.fxnGetSelectedLot() : null;
        return all.filter(o => {
            if (!inRange(o, r)) return false;
            if (applyStatusFilter && !statusAllowed(o.orderStatus, flt)) return false;
            if (selectedLot) {
                const matchesFn = (typeof window.fxnMatchesLot === 'function')
                    ? window.fxnMatchesLot
                    : (d, l) => (d || '').trim() === (l || '').trim();
                if (!matchesFn(o.description, selectedLot)) return false;
            }
            return predicate(o);
        });
    }

    function periodLabel() {
        const sel = document.getElementById('fpTools-stats-period');
        const map = { today: 'за сегодня', yesterday: 'за вчера', '24h': 'за 24 часа',
            '7d': 'за неделю', '30d': 'за месяц', '365d': 'за год', all: 'за всё время' };
        return map[sel ? sel.value : 'all'] || '';
    }

    // Описание карточек: id -> { title, predicate, onlyValid, moneyMode }
    function cardDefs() {
        const c = cfg();
        const moneyWord = (c && c.totalMoneyLabel) || 'Всего заработано';
        const valid = o => o.orderStatus === 'closed' || o.orderStatus === 'paid';
        return {
            'fpTools-stats-total-revenue': {
                title: moneyWord,
                predicate: o => valid(o),
                applyStatusFilter: true,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, true)}`
            },
            'fpTools-stats-total-orders': {
                title: (c ? 'Все покупки' : 'Все заказы'),
                predicate: () => true,
                applyStatusFilter: true,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, true)}`
            },
            'fpTools-stats-average-sale-price': {
                title: 'Средний чек — все учтённые заказы',
                predicate: o => valid(o),
                applyStatusFilter: true,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, true)}`
            },
            'fpTools-stats-orders-closed': {
                title: 'Закрытые заказы',
                predicate: o => o.orderStatus === 'closed',
                applyStatusFilter: false,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, true)}`
            },
            'fpTools-stats-orders-pending': {
                title: 'В ожидании (оплачены, не подтверждены)',
                predicate: o => o.orderStatus === 'paid',
                applyStatusFilter: false,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, true)}`
            },
            'fpTools-stats-orders-refund': {
                title: 'Возвраты',
                predicate: o => o.orderStatus === 'refunded',
                applyStatusFilter: false,
                summary: list => `${list.length} заказ. · ${sumByCurrency(list, false)}`
            }
        };
    }

    async function openCard(id) {
        const defs = cardDefs();
        const def = defs[id];
        if (!def) return;
        const list = await collect(def.predicate, def.applyStatusFilter);
        const selectedLot = (typeof window.fxnGetSelectedLot === 'function') ? window.fxnGetSelectedLot() : null;
        const lotInfo = selectedLot ? ` · 🎯 Лот: «${selectedLot}»` : '';
        const subtitle = `${periodLabel()}${lotInfo} · ${def.summary(list)}`;
        openModal(def.title, subtitle, list);
    }

    function wire() {
        const cardsHost = document.getElementById('fpTools-stats-cards');
        if (!cardsHost || cardsHost.dataset.ddWired) return;
        cardsHost.dataset.ddWired = '1';
        ensureStyles();

        const defs = cardDefs();
        Object.keys(defs).forEach(valueId => {
            const valueEl = document.getElementById(valueId);
            if (!valueEl) return;
            const card = valueEl.closest('.fp-stat-card') || valueEl;
            card.style.cursor = 'pointer';
            card.title = 'Показать все заказы за этой цифрой';
            if (card.dataset.ddBound) return;
            card.dataset.ddBound = '1';
            card.addEventListener('click', () => openCard(valueId));
        });
    }

    // Карточки появляются асинхронно (displaySalesStats). Ждём их и привязываемся.
    function boot() {
        // первая попытка + наблюдатель за появлением/перерисовкой карточек
        const tryWire = () => { try { wire(); } catch (_) {} };
        tryWire();
        const host = document.getElementById('fpTools-stats-cards')
            || document.querySelector('.foxen-stats-container');
        if (host) {
            const mo = new MutationObserver(() => tryWire());
            mo.observe(document.body, { childList: true, subtree: true });
        }
        // подстраховка: периодически в первые секунды
        let n = 0;
        const iv = setInterval(() => { tryWire(); if (++n > 20) clearInterval(iv); }, 500);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
