// content/features/sales_modes.js
// Несколько режимов отображения статистики продаж на /orders/trade:
//   cards (стандартные карточки - управляется ui_enhancements),
//   charts (линия выручки + столбцы заказов по дням),
//   diagrams (круговые: по категориям, по статусам, по валютам),
//   detailed (топ покупателей/товаров/категорий - таблицы),
//   full (всё сразу).
// Цвета - из живой палитры (--fxn-*).

(function () {
    'use strict';

    const MODE_KEY = 'foxenStatsViewMode';
    const PALETTE = ['#C026D3', '#7c3aed', '#2563eb', '#059669', '#d97706', '#dc2626', '#0891b2', '#db2777', '#65a30d', '#9333ea'];

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    const SYMBOLS = { RUB: '₽', USD: '$', EUR: '€' };
    const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
    function normalizeCurrency(cur) {
        const raw = String(cur || 'RUB').toUpperCase().trim();
        if (raw.includes('USD') || raw.includes('$')) return 'USD';
        if (raw.includes('EUR') || raw.includes('€')) return 'EUR';
        return 'RUB';
    }
    function _smCur() {
        return (typeof window !== 'undefined' && window.FoxenCurrency) ? window.FoxenCurrency : null;
    }
    function _smDisplayCur() {
        const c = _smCur();
        return c ? c.getDisplayCurrency() : 'ORIG';
    }
    function _smConvert(v, fromCur, toCur) {
        const c = _smCur();
        if (c) return c.convert(v, fromCur, toCur);
        const toRub = { RUB: 1, USD: 85, EUR: 92 };
        const f = normalizeCurrency(fromCur), t = normalizeCurrency(toCur);
        if (f === t) return Number(v) || 0;
        return ((Number(v) || 0) * (toRub[f] || 1)) / (toRub[t] || 1);
    }
    function formatPrice(v, cur) {
        const n = Number(v) || 0;
        const c = normalizeCurrency(cur);
        const curApi = _smCur();
        if (curApi) return curApi.format(n, c);
        const digits = Number.isInteger(n) ? 0 : 2;
        return `${n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} ${SYMBOLS[c] || c}`;
    }
    function money(v, cur) {
        const curApi = _smCur();
        if (curApi) return curApi.format(v || 0, cur || 'RUB', { compact: true });
        return `${Math.round((v || 0)).toLocaleString('ru-RU')} ${SYMBOLS[normalizeCurrency(cur)] || cur || '₽'}`;
    }
    function getOrderTs(o) {
        if (typeof window.fxnNormalizeOrderTimestamp === 'function') {
            return window.fxnNormalizeOrderTimestamp(o);
        }
        return (typeof o?.orderDate === 'number' && o.orderDate > 0 ? o.orderDate : Number(o?.orderDate) || 0);
    }
    function toMskDayKey(ts) {
        const d = new Date(ts + MSK_OFFSET_MS);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
    function formatMultiCurrencyRevenue(list) {
        const totals = { RUB: 0, USD: 0, EUR: 0 };
        for (const o of list) {
            const st = _smNormalizeStatus(o.orderStatus);
            if (st === 'closed' || st === 'paid') {
                const cur = normalizeCurrency(o.currency);
                totals[cur] += Number(o.price) || 0;
            }
        }
        const displayCur = _smDisplayCur();
        const curApi = _smCur();
        if (displayCur !== 'ORIG' && curApi) {
            const sum = curApi.sumToCurrency(totals, displayCur);
            return curApi.format(sum, displayCur, { compact: true });
        }
        const parts = [];
        for (const cur of ['RUB', 'USD', 'EUR']) {
            if (totals[cur] > 0) parts.push(formatPrice(totals[cur], cur));
        }
        return parts.length ? parts.join(' · ') : '0 ₽';
    }

    // период из выпадающего списка статистики
    function getPeriodRange() {
        const sel = document.getElementById('fpTools-stats-period');
        const period = sel ? sel.value : '30d';
        const now = Date.now();
        const oneDay = 24 * 3600 * 1000;
        const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
        const mskNow = now + MSK_OFFSET_MS;
        const mskMidnight = Math.floor(mskNow / oneDay) * oneDay;
        const todayStart = mskMidnight - MSK_OFFSET_MS;
        switch (period) {
            case 'today': return { start: todayStart, end: null, label: 'сегодня' };
            case 'yesterday': return { start: todayStart - oneDay, end: todayStart, label: 'вчера' };
            case '24h': return { start: now - oneDay, end: null, label: '24 часа' };
            case '7d': return { start: now - 7 * oneDay, end: null, label: '7 дней' };
            case '30d': return { start: now - 30 * oneDay, end: null, label: '30 дней' };
            case '90d': return { start: now - 90 * oneDay, end: null, label: '90 дней' };
            case '365d': return { start: now - 365 * oneDay, end: null, label: 'год' };
            default: return { start: null, end: null, label: 'всё время' };
        }
    }

    // Глобальное состояние фильтров/сортировки (применяется во ВСЕХ режимах).
    // У продаж и покупок РАЗНЫЕ ключи и разные дефолты: для покупок возвраты по
    // умолчанию выключены (возвращённые деньги ты по факту не тратил).
    const _cfg = (typeof window !== 'undefined' && window.fxnStatsCfg) || null;
    const FILTER_KEY = (_cfg && _cfg.filterKey) || 'foxenStatsFilters';
    const _defRefunded = _cfg ? false : true; // покупки: по умолчанию без возвратов
    let filters = { stClosed: true, stPaid: true, stRefunded: _defRefunded, sort: 'date-desc' };
    function loadFilters() {
        try {
            const raw = localStorage.getItem(FILTER_KEY);
            if (raw) filters = Object.assign(filters, JSON.parse(raw));
        } catch (_) {}
    }
    function saveFilters() {
        try { localStorage.setItem(FILTER_KEY, JSON.stringify(filters)); } catch (_) {}
    }

    function _smNormalizeStatus(st) {
        if (!st) return 'closed';
        const s = String(st).toLowerCase().trim();
        if (s === 'refunded' || s === 'warning' || s.includes('возврат') || s.includes('отмен') || s.includes('refund') || s.includes('cancel')) return 'refunded';
        if (s === 'paid' || s === 'info' || s.includes('оплач') || s.includes('в работе') || s.includes('active') || s.includes('pending')) return 'paid';
        return 'closed';
    }

    function statusAllowed(status) {
        const st = _smNormalizeStatus(status);
        if (st === 'refunded') return filters.stRefunded !== false;
        if (st === 'paid') return filters.stPaid !== false;
        if (st === 'closed') return filters.stClosed !== false;
        return true;
    }

    function sortOrders(arr) {
        const a = arr.slice();
        const getTs = (o) => (typeof window.fxnNormalizeOrderTimestamp === 'function')
            ? window.fxnNormalizeOrderTimestamp(o)
            : (typeof o.orderDate === 'number' && o.orderDate > 0 ? o.orderDate : Number(o.orderDate) || 0);
        switch (filters.sort) {
            case 'date-asc': a.sort((x, y) => getTs(x) - getTs(y)); break;
            case 'price-desc': a.sort((x, y) => (y.price || 0) - (x.price || 0)); break;
            case 'price-asc': a.sort((x, y) => (x.price || 0) - (y.price || 0)); break;
            case 'date-desc':
            default: a.sort((x, y) => getTs(y) - getTs(x)); break;
        }
        return a;
    }

    function getOrders(range) {
        return new Promise(async resolve => {
            let all = await (window.fxnOrdersDB || FPTSalesDB).getAllAsArray();
            if (window._fxnOrdersMap) {
                // Обогащаем заказы из оперативной карты DOM, если в БД сохранены записи без никнеймов
                all = (all || []).map(o => {
                    const mapped = window._fxnOrdersMap[o.orderId];
                    if (mapped && (!o.buyerUsername || o.buyerUsername === '-') && mapped.buyerUsername && mapped.buyerUsername !== '-') {
                        return Object.assign({}, o, { buyerUsername: mapped.buyerUsername, buyerId: o.buyerId || mapped.buyerId });
                    }
                    return o;
                });
            }
            if ((!all || all.length === 0) && window._fxnOrdersMap) {
                all = Object.values(window._fxnOrdersMap);
            }
            const selectedLot = (typeof window.fxnGetSelectedLot === 'function') ? window.fxnGetSelectedLot() : null;
            let filtered = all.filter(o => {
                const oDate = typeof window.fxnNormalizeOrderTimestamp === 'function' ? window.fxnNormalizeOrderTimestamp(o) : (o.orderDate || 0);
                if (range.start && (!oDate || oDate < range.start)) return false;
                if (range.end && (!oDate || oDate > range.end)) return false;
                if (!statusAllowed(o.orderStatus)) return false;
                if (selectedLot) {
                    const matchesFn = (typeof window.fxnMatchesLot === 'function')
                        ? window.fxnMatchesLot
                        : (d, l) => (d || '').trim() === (l || '').trim();
                    if (!matchesFn(o.description, selectedLot)) return false;
                }
                return true;
            });
            filtered = sortOrders(filtered);
            resolve(filtered);
        });
    }

    function countStoredOrders() {
        return new Promise(async resolve => {
            try { resolve(await (window.fxnOrdersDB || FPTSalesDB).count()); } catch (_) { resolve(0); }
        });
    }

    let _salesUpdateTriggered = false;
    function triggerSalesUpdateOnce() {
        if (_salesUpdateTriggered) return;
        _salesUpdateTriggered = true;
        try {
            if (chrome.runtime && chrome.runtime.id) {
                chrome.runtime.sendMessage({ action: (_cfg && _cfg.updateAction) || 'updateSales' });
            }
        } catch (_) {}
        // если за 8 сек данные так и не пришли - позволим повторить попытку позже
        setTimeout(() => { _salesUpdateTriggered = false; }, 8000);
    }

    // ── агрегаты ──────────────────────────────────────────────────────────────
    function aggregate(orders) {
        const displayCur = _smDisplayCur();
        const chartCur = displayCur !== 'ORIG' ? displayCur : 'RUB';
        const byDay = {};
        const byCategory = {};
        const byStatus = { closed: 0, paid: 0, refunded: 0 };
        const byCurrency = {};
        const byBuyer = {};
        const byProduct = {};
        let revenueUSD = 0, count = 0;

        for (const o of orders) {
            const st = _smNormalizeStatus(o.orderStatus);
            const cur = normalizeCurrency(o.currency);
            const valid = (st === 'closed' || st === 'paid');
            const ts = getOrderTs(o);
            if (ts > 0) {
                const dayKey = toMskDayKey(ts);
                if (!byDay[dayKey]) byDay[dayKey] = { count: 0, revenue: 0 };
                byDay[dayKey].count++;
                if (valid) byDay[dayKey].revenue += _smConvert(o.price || 0, cur, chartCur);
            }

            const cat = o.subcategoryName || 'Без категории';
            byCategory[cat] = (byCategory[cat] || 0) + 1;

            if (byStatus[st] != null) byStatus[st]++;

            if (valid) {
                byCurrency[cur] = (byCurrency[cur] || 0) + (o.price || 0);
                revenueUSD += _smConvert(o.price || 0, cur, 'USD');
                count++;
            }

            const buyer = (o.buyerUsername || o.buyer || o.buyerName || o.user || '').trim() || '-';
            const buyerId = o.buyerId || o.buyerUserId || o.userId || '';
            if (!byBuyer[buyer]) byBuyer[buyer] = { count: 0, id: buyerId };
            byBuyer[buyer].count++;
            if (!byBuyer[buyer].id && buyerId) byBuyer[buyer].id = buyerId;

            const prod = o.description || '-';
            byProduct[prod] = (byProduct[prod] || 0) + 1;
        }

        return { byDay, byCategory, byStatus, byCurrency, byBuyer, byProduct, revenueUSD, count, total: orders.length };
    }

    // ── line+bar chart (выручка линией, заказы столбцами) ──────────────────────
    // Один график = одна метрика = одна ось. Возвращает SVG со столбцами,
    // у каждого столбца data-атрибуты для интерактивной подсказки.
    function singleChart(title, days, getVal, fmt, color) {
        if (!days.length) return `<div class="fp-sm-card"><div class="fp-sm-card-title">${esc(title)}</div>${emptyHTML('Нет данных')}</div>`;
        const W = 560, H = 200, PAD = { t: 16, r: 14, b: 28, l: 52 };
        const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;
        const vals = days.map(getVal);
        const maxV = Math.max(1, ...vals);
        const slot = cw / days.length;
        const barW = Math.max(2, Math.min(26, slot - 4));

        let bars = '', xL = '', yL = '';
        // Подписи дат: копим по пиксельному интервалу, чтобы не накладывались.
        // Последнюю дату ("сегодня") ставим всегда и удаляем все предыдущие подписи,
        // которые к ней ближе порога - иначе две крайние даты налезали друг на друга.
        const MIN_GAP = 40;
        const xlParts = []; // { x, anchor, label }
        days.forEach((day, i) => {
            const v = vals[i];
            const x = PAD.l + slot * i + slot / 2;
            const bh = (v / maxV) * ch;
            const y = PAD.t + ch - bh;
            bars += `<rect class="fp-sm-bar" x="${x - barW / 2}" y="${y}" width="${barW}" height="${bh}" rx="2"
                fill="${color}" data-label="${esc(day)}" data-val="${esc(fmt(v))}" data-day="${esc(day)}"
                tabindex="0"></rect>`;

            const isLast = i === days.length - 1;
            if (isLast) {
                const tx = Math.min(x, W - PAD.r);
                while (xlParts.length && (tx - xlParts[xlParts.length - 1].x) < MIN_GAP) xlParts.pop();
                xlParts.push({ x: tx, anchor: 'end', label: day.slice(5) });
            } else if (!xlParts.length || (x - xlParts[xlParts.length - 1].x) >= MIN_GAP) {
                xlParts.push({ x, anchor: 'middle', label: day.slice(5) });
            }
        });
        xL = xlParts.map(p => `<text x="${p.x}" y="${H - 8}" text-anchor="${p.anchor}" font-size="9" fill="var(--fxn-text-muted)">${esc(p.label)}</text>`).join('');
        const steps = 4;
        for (let i = 0; i <= steps; i++) {
            const y = PAD.t + ch - (i / steps) * ch;
            const rv = (maxV / steps) * i;
            const lbl = rv >= 1000 ? Math.round(rv / 1000) + 'к' : Math.round(rv);
            yL += `<line x1="${PAD.l}" y1="${y}" x2="${W - PAD.r}" y2="${y}" stroke="var(--fxn-border)" stroke-width="1" opacity="0.5"/>`;
            yL += `<text x="${PAD.l - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="var(--fxn-text-muted)">${lbl}</text>`;
        }

        return `
        <div class="fp-sm-card">
            <div class="fp-sm-card-title">${esc(title)}</div>
            <svg class="fp-sm-chart" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible;">
                ${yL}${bars}${xL}
            </svg>
        </div>`;
    }

    function chartHTML(agg) {
        const days = Object.keys(agg.byDay).sort();
        if (!days.length) return emptyHTML('Нет данных за период');
        const chartCur = _smDisplayCur() !== 'ORIG' ? _smDisplayCur() : 'RUB';
        const curApi = _smCur();
        const chartSym = (curApi ? curApi.getSymbol(chartCur) : '₽') || chartCur;
        const baseTitle = ((_cfg && _cfg.moneyByDayLabel) || 'Выручка по дням, ₽').replace(/,\s*[₽$€₴₸₺£a-zA-Z]+$/, `, ${chartSym}`);
        const revChart = singleChart(baseTitle, days, d => agg.byDay[d].revenue, v => money(v, chartCur), 'var(--fxn-accent)');
        const cntChart = singleChart('Заказы по дням, шт.', days, d => agg.byDay[d].count, v => v + ' заказ.', '#2563eb');
        return `<div class="fp-sm-charts-stack">${revChart}${cntChart}</div>`;
    }

    // ── pie/donut diagrams ──────────────────────────────────────────────────────
    function donut(title, entries, fmtVal) {
        const total = entries.reduce((s, e) => s + e.value, 0);
        if (!total) return `<div class="fp-sm-card"><div class="fp-sm-card-title">${esc(title)}</div>${emptyHTML('Нет данных')}</div>`;
        const cx = 70, cy = 70, r = 56, rin = 34;
        let acc = 0, paths = '', legend = '';
        const top = entries.slice(0, 8);
        top.forEach((e, i) => {
            const frac = e.value / total;
            const a0 = acc * 2 * Math.PI - Math.PI / 2;
            acc += frac;
            const a1 = acc * 2 * Math.PI - Math.PI / 2;
            const large = frac > 0.5 ? 1 : 0;
            const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
            const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
            const xi1 = cx + rin * Math.cos(a1), yi1 = cy + rin * Math.sin(a1);
            const xi0 = cx + rin * Math.cos(a0), yi0 = cy + rin * Math.sin(a0);
            const col = PALETTE[i % PALETTE.length];
            const valStr = fmtVal ? fmtVal(e.value) : String(e.value);
            const ttVal = `${valStr} (${Math.round(frac * 100)}%)`;
            paths += `<path class="fp-sm-seg" d="M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${xi1},${yi1} A${rin},${rin} 0 ${large} 0 ${xi0},${yi0} Z" fill="${col}" data-label="${esc(e.label)}" data-val="${esc(ttVal)}" tabindex="0"></path>`;
            legend += `<div class="fp-sm-leg"><span class="fp-sm-dot" style="background:${col}"></span><span class="fp-sm-leg-label">${esc(e.label)}</span><span class="fp-sm-leg-val">${Math.round(frac * 100)}%</span></div>`;
        });
        return `
        <div class="fp-sm-card">
            <div class="fp-sm-card-title">${esc(title)}</div>
            <div class="fp-sm-donut-row">
                <svg class="fp-sm-donut" viewBox="0 0 140 140" width="140" height="140" style="flex-shrink:0;overflow:visible;">${paths}<text x="70" y="74" text-anchor="middle" font-size="14" font-weight="700" fill="var(--fxn-text)">${total}</text></svg>
                <div class="fp-sm-legend">${legend}</div>
            </div>
        </div>`;
    }

    function diagramsHTML(agg) {
        const catEntries = Object.entries(agg.byCategory).map(([k, v]) => ({ label: k, value: v })).sort((a, b) => b.value - a.value);
        const statusLabels = { closed: 'Закрыто', paid: 'В ожидании', refunded: 'Возврат' };
        const statusEntries = Object.entries(agg.byStatus).filter(([, v]) => v > 0).map(([k, v]) => ({ label: statusLabels[k] || k, value: v }));
        const curEntries = Object.entries(agg.byCurrency).map(([k, v]) => ({ label: k, value: v })).sort((a, b) => b.value - a.value);
        const curApi = _smCur();
        const displayCur = _smDisplayCur();

        return `<div class="fp-sm-grid">
            ${donut('Заказы по категориям', catEntries)}
            ${donut('Заказы по статусам', statusEntries)}
            ${donut(((_cfg && _cfg.moneyByCurLabel) || 'Выручка по валютам'), curEntries, (v) => {
                if (displayCur !== 'ORIG' && curApi) return curApi.format(v, displayCur, { compact: true });
                return Math.round(v).toLocaleString('ru-RU');
            })}
        </div>`;
    }

    // ── detailed tables ──────────────────────────────────────────────────────────
    // rows: { name, value, href?, filterType?, filterKey? }
    function tableHTML(title, rows) {
        if (!rows.length) return `<div class="fp-sm-card"><div class="fp-sm-card-title">${esc(title)}</div>${emptyHTML('Нет данных')}</div>`;
        const VISIBLE = 10; // показываем 10, остальное прячем под «Показать ещё»
        const rowHTML = (r, i) => {
            const nameInner = r.href
                ? `<a class="fp-sm-row-link" href="${esc(r.href)}" target="_blank" rel="noopener" title="Открыть профиль">${esc(r.name)}</a>`
                : `<span>${esc(r.name)}</span>`;
            const focusBtn = (r.focusLot && typeof window.fxnSetSelectedLot === 'function')
                ? `<button type="button" class="fp-sm-row-focus-btn" data-lot-focus="${esc(r.focusLot)}" title="Сфокусировать аналитику на этом лоте"><span class="material-symbols-rounded" aria-hidden="true" style="font-size:13px;vertical-align:-2px;">filter_alt</span> Анализ</button>`
                : '';
            const valInner = (r.filterType && r.filterKey != null)
                ? `<button type="button" class="fp-sm-row-val fp-sm-row-valbtn" data-filter-type="${esc(r.filterType)}" data-filter-key="${esc(r.filterKey)}" title="Показать эти заказы">${esc(r.value)}</button>`
                : `<span class="fp-sm-row-val">${esc(r.value)}</span>`;
            return `
            <div class="fp-sm-row">
                <span class="fp-sm-row-rank">${i + 1}</span>
                <span class="fp-sm-row-name">${nameInner}${focusBtn}</span>
                ${valInner}
            </div>`;
        };
        const head = rows.slice(0, VISIBLE).map(rowHTML).join('');
        const restRows = rows.slice(VISIBLE);
        let moreBlock = '';
        if (restRows.length) {
            const hidden = restRows.map((r, i) => rowHTML(r, i + VISIBLE)).join('');
            moreBlock = `<div class="fp-sm-more-hidden" style="display:none;">${hidden}</div>` +
                `<button type="button" class="fp-sm-more-btn" data-fp-more="1" data-more-count="${restRows.length}">Показать ещё ${restRows.length}</button>`;
        }
        return `<div class="fp-sm-card"><div class="fp-sm-card-title">${esc(title)}</div>${head}${moreBlock}</div>`;
    }

    function detailedHTML(agg) {
        const topBuyers = Object.entries(agg.byBuyer).map(([name, v]) => ({ name, count: v.count, id: v.id }))
            .sort((a, b) => b.count - a.count).slice(0, 100)
            .map(b => ({
                name: (b.name && b.name !== '-') ? b.name : (b.id ? `ID ${b.id}` : '-'),
                value: `${b.count} зак.`,
                href: b.id ? `https://funpay.com/users/${b.id}/` : null,
                filterType: 'buyer', filterKey: b.name
            }));
        const topProducts = Object.entries(agg.byProduct).map(([name, c]) => ({ name, c }))
            .sort((a, b) => b.c - a.c).slice(0, 100)
            .map(p => ({
                name: p.name,
                value: `${p.c} шт.`,
                filterType: 'product',
                filterKey: p.name,
                focusLot: p.name
            }));
        const topCats = Object.entries(agg.byCategory).map(([name, c]) => ({ name, c }))
            .sort((a, b) => b.c - a.c).slice(0, 100)
            .map(c => ({ name: c.name, value: `${c.c} зак.`, filterType: 'category', filterKey: c.name }));

        return `<div class="fp-sm-grid">
            ${tableHTML((_cfg && _cfg.topTableLabel) || 'Топ покупателей', topBuyers)}
            ${tableHTML('Топ товаров', topProducts)}
            ${tableHTML('Топ категорий', topCats)}
        </div>`;
    }

    function emptyHTML(msg) {
        return `<p style="color:var(--fxn-text-muted);font-size:12px;text-align:center;padding:18px;">${esc(msg)}</p>`;
    }

    // ── styles ──────────────────────────────────────────────────────────────────
    function ensureStyles() {
        if (document.getElementById('fp-sm-styles')) return;
        const s = document.createElement('style');
        s.id = 'fp-sm-styles';
        s.textContent = `
        .fp-stats-modebar{display:inline-flex;gap:4px;flex-wrap:wrap;align-items:center;
            padding:4px;border-radius:10px;background:rgba(255,255,255,0.05);
            border:1px solid rgba(255,255,255,0.09);margin:0;}
        .fp-stats-mode-btn{display:inline-flex;align-items:center;gap:6px;background:transparent;
            border:1px solid transparent;color:var(--fxn-text-muted,#9099b8);border-radius:7px;
            padding:6px 12px;min-block-size:30px;font-size:12px;font-weight:600;cursor:pointer;
            transition:background .15s,color .15s,border-color .15s;font-family:inherit;white-space:nowrap;}
        .fp-stats-mode-btn .material-symbols-rounded{font-size:15px;}
        .fp-stats-mode-btn:hover{color:var(--fxn-text,#fff);background:rgba(255,255,255,0.07);}
        .fp-stats-mode-btn.active{background:var(--fxn-accent,#c026d3);border-color:var(--fxn-accent,#c026d3);color:#fff;
            box-shadow:0 2px 10px color-mix(in srgb, var(--fxn-accent,#c026d3) 35%, transparent);}
        #fpTools-stats-modeview{margin-top:12px;}
        .fp-sm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;}
        .fp-sm-card{background:var(--fxn-surface,#1a1c26);border:1px solid var(--fxn-border,#22253a);border-radius:10px;padding:14px;}
        .fp-sm-card-title{font-size:12px;font-weight:700;color:var(--fxn-text,#d8dae8);margin-bottom:10px;}
        .fp-sm-more-btn{margin-top:6px;padding:2px 0;background:none;border:none;cursor:pointer;
            font-size:11px;color:var(--fxn-text-muted,#9099b8);opacity:.85;width:auto;}
        .fp-sm-more-btn:hover{opacity:1;color:var(--fxn-accent,#C026D3);text-decoration:underline;}
        .fp-sm-donut-row{display:flex;align-items:center;gap:14px;}
        .fp-sm-legend{display:flex;flex-direction:column;gap:5px;flex:1;min-width:0;}
        .fp-sm-leg{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--fxn-text-muted,#9099b8);}
        .fp-sm-dot{width:9px;height:9px;border-radius:2px;flex-shrink:0;}
        .fp-sm-leg-label{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
        .fp-sm-leg-val{color:var(--fxn-text,#d8dae8);font-weight:600;flex-shrink:0;}
        .fp-sm-row{display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--fxn-border,#22253a);font-size:12px;}
        .fp-sm-row:last-child{border-bottom:none;}
        .fp-sm-row-rank{width:18px;text-align:center;color:var(--fxn-accent,#C026D3);font-weight:700;flex-shrink:0;}
        .fp-sm-row-name{flex:1;color:var(--fxn-text,#d8dae8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
        .fp-sm-row-link{color:var(--fxn-text,#d8dae8);text-decoration:none;}
        .fp-sm-row-link:hover{color:var(--fxn-accent,#C026D3);text-decoration:underline;}
        .fp-sm-row-val{color:var(--fxn-text-muted,#9099b8);flex-shrink:0;}
        button.fp-sm-row-valbtn{background:transparent;border:none;font:inherit;cursor:pointer;
            color:var(--fxn-text-muted,#9099b8);padding:2px 6px;border-radius:6px;transition:color .12s,background .12s;}
        button.fp-sm-row-valbtn:hover{color:var(--fxn-accent,#C026D3);background:var(--fxn-accent-soft,rgba(192,38,211,0.12));text-decoration:underline;}
        .fp-sm-summary{display:flex;gap:18px;flex-wrap:wrap;margin-bottom:12px;font-size:12px;color:var(--fxn-text-muted,#9099b8);}
        .fp-sm-summary strong{color:var(--fxn-text,#d8dae8);}
        .fp-sm-charts-stack{display:flex;flex-direction:column;gap:12px;}
        .fp-sm-bar{cursor:pointer;transition:opacity .12s;outline:none;}
        .fp-sm-bar:hover,.fp-sm-bar:focus{opacity:0.78;}
        .fp-sm-seg{transition:opacity .12s;outline:none;}
        .fp-sm-seg:hover,.fp-sm-seg:focus{opacity:0.82;}
        #fp-sm-tooltip{position:fixed;z-index:100001;pointer-events:none;background:var(--fxn-bg,#13141a);
            border:1px solid var(--fxn-border,#22253a);border-radius:8px;padding:6px 10px;font-size:12px;
            color:var(--fxn-text,#d8dae8);box-shadow:0 6px 18px var(--fxn-shadow,rgba(0,0,0,0.4));
            font-family:Inter,'Segoe UI',sans-serif;white-space:nowrap;opacity:0;transition:opacity .1s;}
        #fp-sm-tooltip .fp-sm-tt-label{color:var(--fxn-text-muted,#9099b8);font-size:10px;margin-bottom:2px;}
        #fp-sm-tooltip .fp-sm-tt-val{font-weight:700;}
        .fp-stats-searchbar{display:flex;align-items:center;gap:8px;margin:10px 0 4px;position:relative;}
        .fp-stats-searchbar .fp-stats-search-ico{position:absolute;left:10px;font-size:18px;color:var(--fxn-text-muted,#9099b8);pointer-events:none;}
        #fpTools-stats-search{flex:1;padding:8px 10px 8px 34px;border-radius:8px;font-size:13px;
            background:var(--fxn-surface,#1a1c26);border:1px solid var(--fxn-border,#22253a);color:var(--fxn-text,#d8dae8);outline:none;}
        #fpTools-stats-search:focus{border-color:var(--fxn-accent,#C026D3);}
        #fpTools-stats-search-btn{padding:8px 14px;border-radius:8px;border:none;background:var(--fxn-accent,#C026D3);
            color:#fff;font-size:13px;font-weight:600;cursor:pointer;flex-shrink:0;}
        #fpTools-stats-search-btn:hover{filter:brightness(1.1);}
        #fpTools-stats-search-clear{width:34px;height:34px;border-radius:8px;border:1px solid var(--fxn-border,#22253a);
            background:var(--fxn-surface,#1a1c26);color:var(--fxn-text-muted,#9099b8);font-size:18px;cursor:pointer;flex-shrink:0;line-height:1;}
        #fpTools-stats-search-clear:hover{color:var(--fxn-text,#fff);border-color:var(--fxn-accent,#C026D3);}
        .fp-sm-sr-list{display:flex;flex-direction:column;gap:8px;}
        .fp-sm-sr-row{display:block;text-decoration:none;background:var(--fxn-surface-2,#20222e);
            border:1px solid var(--fxn-border,#22253a);border-radius:9px;padding:9px 11px;transition:border-color .15s;}
        a.fp-sm-sr-row:hover{border-color:var(--fxn-accent,#C026D3);}
        .fp-sm-sr-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline;}
        .fp-sm-sr-title{font-size:12.5px;color:var(--fxn-text,#d8dae8);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
        .fp-sm-sr-price{font-size:12.5px;font-weight:700;color:var(--fxn-accent,#C026D3);white-space:nowrap;}
        .fp-sm-sr-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:5px;font-size:11px;color:var(--fxn-text-muted,#9099b8);}
        .fp-sm-sr-status{font-weight:600;}
        .fp-sm-st-closed{color:#4caf82;}
        .fp-sm-st-paid{color:#f4c84a;}
        .fp-sm-st-refunded{color:#ff6b6b;}
        .fp-sm-day-head{display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap;}
        .fp-sm-back{display:inline-flex;align-items:center;gap:4px;background:var(--fxn-surface-2,rgba(127,127,127,0.12));
            border:1px solid var(--fxn-border,rgba(127,127,127,0.25));color:var(--fxn-text,#d8dae8);
            border-radius:7px;padding:4px 10px;font-size:12px;cursor:pointer;}
        .fp-sm-back:hover{border-color:var(--fxn-accent,#C026D3);}
        .fp-sm-back .material-symbols-rounded{font-size:15px;}
        .fp-stats-search-toggle.active{color:var(--fxn-accent,#C026D3);}
        .fp-stats-filterbar{display:flex;flex-direction:column;gap:8px;margin:10px 0 4px;padding:10px 12px;
            background:var(--fxn-surface,#1a1c26);border:1px solid var(--fxn-border,#22253a);border-radius:9px;}
        .fp-stats-filter-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
        .fp-stats-filter-cap{font-size:12px;font-weight:700;color:var(--fxn-text,#d8dae8);}
        .fp-stats-status-btn{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;
            background:var(--fxn-surface-2,#20222e);border:1px solid var(--fxn-border,#22253a);
            color:var(--fxn-text-muted,#9099b8);border-radius:7px;padding:5px 12px;cursor:pointer;
            transition:color .12s,border-color .12s,background .12s;font-family:inherit;}
        .fp-stats-status-btn:hover{border-color:var(--fxn-text-muted,#8a8f9c);}
        .fp-stats-status-btn.active{color:#4caf82;border-color:#4caf82;background:rgba(76,175,130,0.12);}
        .fp-stats-status-btn::before{content:'';width:7px;height:7px;border-radius:50%;flex-shrink:0;
            background:var(--fxn-text-muted,#555);transition:background .12s;}
        .fp-stats-status-btn.active::before{background:#4caf82;}
        .fp-stats-sort-select{width:auto;min-width:150px;height:32px;padding:4px 8px;font-size:12px;
            background:var(--fxn-surface-2,#20222e);border:1px solid var(--fxn-border,#22253a);
            color:var(--fxn-text,#d8dae8);border-radius:7px;}
        .fp-stats-sort-select option{background:#1a1c26;color:#d8dae8;}
        .fp-stats-filter-reset{margin-left:auto;background:transparent;border:1px solid var(--fxn-border,#22253a);
            color:var(--fxn-text-muted,#9099b8);border-radius:7px;padding:5px 10px;font-size:12px;cursor:pointer;}
        .fp-stats-filter-reset:hover{color:var(--fxn-text,#fff);border-color:var(--fxn-accent,#C026D3);}

        /* === При включённой кастомной теме делаем все панели полупрозрачными,
              как карточки (glassmorphism), чтобы не было чёрных блоков. === */
        .fxn-custom-theme-on .fp-sm-card,
        .fxn-custom-theme-on .fp-stats-filterbar{
            background:rgba(255,255,255,0.05) !important;
            border:1px solid rgba(255,255,255,0.1) !important;
            backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);}
        .fxn-custom-theme-on .fp-stats-modebar{
            background:rgba(255,255,255,0.05) !important;
            border:1px solid rgba(255,255,255,0.1) !important;}
        .fxn-custom-theme-on .fp-stats-mode-btn{
            background:transparent !important;
            border-color:transparent !important;}
        .fxn-custom-theme-on .fp-stats-status-btn,
        .fxn-custom-theme-on .fp-stats-sort-select,
        .fxn-custom-theme-on .fp-sm-back{
            background:rgba(255,255,255,0.06) !important;
            border:1px solid rgba(255,255,255,0.12) !important;}
        .fxn-custom-theme-on .fp-stats-sort-select option{background:#15161c !important;color:#e8eaf2 !important;}
        .fxn-custom-theme-on .fp-stats-mode-btn.active{
            background:var(--fxn-accent,#c026d3) !important;
            border-color:var(--fxn-accent,#c026d3) !important;
            color:#fff !important;}
        .fxn-custom-theme-on .fp-stats-status-btn.active{
            background:rgba(76,175,130,0.18) !important;border-color:#4caf82 !important;}
        .fxn-custom-theme-on .fp-sm-sr-row{
            background:rgba(255,255,255,0.05) !important;border:1px solid rgba(255,255,255,0.1) !important;}
        .fxn-custom-theme-on #fp-sm-tooltip{
            background:rgba(20,20,20,0.85) !important;border:1px solid rgba(255,255,255,0.15) !important;
            backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}

        /* === Кастомная тема ВЫКЛЮЧЕНА → ФИКСИРОВАННЫЕ светлые значения.
              НЕ используем var(--fxn-*): палитра считается от фона страницы и может
              стать тёмной (например при перемещении меню) → чёрные блоки. === */
        .fxn-custom-theme-off .fp-sm-card,
        .fxn-custom-theme-off .fp-stats-filterbar{
            background:#ffffff !important;
            border:1px solid rgba(0,0,0,0.12) !important;
            backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}
        .fxn-custom-theme-off .fp-stats-modebar{
            background:#f1f2f5 !important;
            border:1px solid rgba(0,0,0,0.08) !important;}
        .fxn-custom-theme-off .fp-stats-mode-btn{
            background:transparent !important;
            border-color:transparent !important;
            color:#444 !important;}
        .fxn-custom-theme-off .fp-stats-status-btn,
        .fxn-custom-theme-off .fp-stats-sort-select,
        .fxn-custom-theme-off .fp-sm-back,
        .fxn-custom-theme-off .fp-sm-sr-row{
            background:#f4f4f6 !important;
            border:1px solid rgba(0,0,0,0.12) !important;
            color:#222 !important;}
        .fxn-custom-theme-off .fp-stats-sort-select option{background:#ffffff !important;color:#222 !important;}
        .fxn-custom-theme-off .fp-sm-card-title,
        .fxn-custom-theme-off .fp-sm-row-name,
        .fxn-custom-theme-off .fp-sm-row-link,
        .fxn-custom-theme-off .fp-sm-summary strong,
        .fxn-custom-theme-off .fp-sm-leg-val,
        .fxn-custom-theme-off .fp-sm-sr-title{color:#222 !important;}
        .fxn-custom-theme-off .fp-sm-summary,
        .fxn-custom-theme-off .fp-sm-row-val,
        .fxn-custom-theme-off .fp-sm-leg{color:#666 !important;}
        .fxn-custom-theme-off .fp-stats-mode-btn.active{
            background:var(--fxn-accent,#c026d3) !important;
            border-color:var(--fxn-accent,#c026d3) !important;
            color:#fff !important;}
        .fxn-custom-theme-off .fp-stats-status-btn.active{
            background:rgba(76,175,130,0.12) !important;border-color:#3a9e6e !important;color:#2e7d54 !important;}
        .fxn-custom-theme-off #fp-sm-tooltip{
            background:#ffffff !important;border:1px solid rgba(0,0,0,0.15) !important;color:#222 !important;
            backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}
        `;
        (document.head || document.documentElement).appendChild(s);
    }

    // ── render orchestrator ───────────────────────────────────────────────────────
    let currentMode = 'cards';
    let searchQuery = '';
    // Текущий «дрилл-даун» (просмотр заказов дня/покупателя/...). Если задан -
    // изменение фильтров/сортировки перерисовывает именно его, а не выкидывает в режим.
    let currentView = null; // { type:'day', key } | { type:'buyer'|'product'|'category', key } | null

    function orderMatches(o, q) {
        const hay = [
            o.buyerUsername, o.description, o.subcategoryName, o.orderId,
            o.price != null ? String(o.price) : ''
        ].join(' ').toLowerCase();
        return hay.includes(q);
    }

    function searchResultsHTML(orders, q) {
        const matched = orders.filter(o => orderMatches(o, q))
            .sort((a, b) => (b.orderDate || 0) - (a.orderDate || 0));
        if (!matched.length) {
            return `<div class="fp-sm-card">${emptyHTML('По запросу «' + esc(q) + '» ничего не найдено за выбранный период.')}</div>`;
        }
        const sym = { RUB: '₽', USD: '$', EUR: '€' };
        const displayCur = _smDisplayCur();
        const curApi = _smCur();
        const rows = matched.slice(0, 200).map(o => {
            const d = o.orderDate ? new Date(o.orderDate) : null;
            const dateStr = d ? d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
            let price = '';
            let priceTitle = '';
            if (o.price != null) {
                const origPrice = curApi ? curApi.format(o.price, o.currency) : `${Math.round(o.price).toLocaleString('ru-RU')} ${sym[o.currency] || o.currency || ''}`;
                if (displayCur !== 'ORIG' && curApi && curApi.normalize(o.currency) !== displayCur) {
                    price = curApi.format(curApi.convert(o.price, o.currency, displayCur), displayCur, { compact: true });
                    priceTitle = ` title="Оригинал: ${esc(origPrice)}"`;
                } else {
                    price = origPrice;
                }
            }
            const stMap = { closed: 'Закрыт', paid: 'Оплачен', refunded: 'Возврат' };
            const st = stMap[o.orderStatus] || o.orderStatus || '';
            const link = o.orderId ? `https://funpay.com/orders/${o.orderId}/` : null;
            const inner = `
                <div class="fp-sm-sr-top">
                    <span class="fp-sm-sr-title">${esc(o.description || o.subcategoryName || 'Заказ')}</span>
                    ${price ? `<span class="fp-sm-sr-price"${priceTitle}>${esc(price)}</span>` : ''}
                </div>
                <div class="fp-sm-sr-meta">
                    <span>${esc(o.buyerUsername || '-')}</span>
                    <span>${esc(o.subcategoryName || '')}</span>
                    <span class="fp-sm-sr-status fp-sm-st-${esc(o.orderStatus || '')}">${esc(st)}</span>
                    <span>${esc(dateStr)}</span>
                </div>`;
            return link
                ? `<a class="fp-sm-sr-row" href="${link}" target="_blank" rel="noopener">${inner}</a>`
                : `<div class="fp-sm-sr-row">${inner}</div>`;
        }).join('');
        return `<div class="fp-sm-card">
            <div class="fp-sm-card-title">Найдено заказов: ${matched.length}${matched.length > 200 ? ' (показаны первые 200)' : ''}</div>
            <div class="fp-sm-sr-list">${rows}</div>
        </div>`;
    }

    async function render() {
        ensureStyles();
        currentView = null; // переход в режим/поиск всегда выходит из дрилл-дауна
        const view = document.getElementById('fpTools-stats-modeview');
        const cards = document.getElementById('fpTools-stats-cards');
        if (!view) return;

        // Режим поиска перекрывает всё: показываем список совпадений.
        if (searchQuery) {
            const range = getPeriodRange();
            const orders = await getOrders(range);
            view.innerHTML = searchResultsHTML(orders, searchQuery.toLowerCase());
            if (cards) cards.style.display = 'none'; // прячем ПОСЛЕ готовности контента
            return;
        }

        // карточки - показываем стандартный блок, очищаем доп. view
        if (currentMode === 'cards') {
            if (cards) cards.style.display = '';
            view.innerHTML = '';
            return;
        }

        const range = getPeriodRange();
        const orders = await getOrders(range);
        if (!orders.length) {
            // Определяем: данных нет ВООБЩЕ (ещё не загрузились) или нет за период/из-за фильтров.
            const totalStored = await countStoredOrders();
            if (totalStored === 0) {
                view.innerHTML = `<div class="fp-sm-card">${emptyHTML('Загрузка данных о продажах…')}</div>`;
                if (cards) cards.style.display = 'none';
                triggerSalesUpdateOnce(); // подтянем данные и перерисуемся по storage.onChanged
                return;
            }
            view.innerHTML = `<div class="fp-sm-card">${emptyHTML('Нет данных за период «' + range.label + '» (с учётом фильтров).')}</div>`;
            if (cards) cards.style.display = 'none';
            return;
        }
        const agg = aggregate(orders);

        const summary = `<div class="fp-sm-summary">
            <span>Период: <strong>${esc(range.label)}</strong></span>
            <span>Заказов: <strong>${agg.total}</strong></span>
            <span>${(_cfg && _cfg.countLabel) || "Продаж"}: <strong>${agg.count}</strong></span>
        </div>`;

        let html = summary;
        if (currentMode === 'charts') html += chartHTML(agg);
        else if (currentMode === 'diagrams') html += diagramsHTML(agg);
        else if (currentMode === 'detailed') html += detailedHTML(agg);
        else if (currentMode === 'full') {
            html += chartHTML(agg) + '<div style="height:12px;"></div>' + diagramsHTML(agg) + '<div style="height:12px;"></div>' + detailedHTML(agg);
        }
        // Сначала заполняем view готовым контентом, и только потом прячем карточки -
        // так между переключением вкладок не возникает пустого «провала» статистики.
        view.innerHTML = html;
        if (cards) cards.style.display = 'none';
        attachBarTooltips(view);
        // клики по «N зак.» в детальных таблицах → показать эти заказы
        view.querySelectorAll('.fp-sm-row-valbtn').forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.getAttribute('data-filter-type');
                const key = btn.getAttribute('data-filter-key');
                if (type && key != null) showFilteredOrders(type, key);
            });
        });
        // клик по кнопке «🎯 Анализ» у товара в детальной таблице
        view.querySelectorAll('.fp-sm-row-focus-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const lot = btn.getAttribute('data-lot-focus');
                if (lot && typeof window.fxnSetSelectedLot === 'function') {
                    window.fxnSetSelectedLot(lot);
                }
            });
        });
        // «Показать ещё» / «Скрыть» в топ-таблицах — раскрывает и сворачивает на месте
        view.querySelectorAll('.fp-sm-more-btn').forEach(btn => {
            const totalMore = btn.getAttribute('data-more-count') || '';
            let bound = false;
            btn.addEventListener('click', () => {
                const hidden = btn.previousElementSibling;
                if (!hidden || !hidden.classList.contains('fp-sm-more-hidden')) return;
                const isOpen = hidden.style.display !== 'none';
                if (isOpen) {
                    hidden.style.display = 'none';
                    btn.textContent = `Показать ещё ${totalMore}`;
                } else {
                    hidden.style.display = '';
                    btn.textContent = 'Скрыть';
                    if (!bound) {
                        bound = true;
                        hidden.querySelectorAll('.fp-sm-row-valbtn').forEach(b => {
                            b.addEventListener('click', () => {
                                const t = b.getAttribute('data-filter-type');
                                const k = b.getAttribute('data-filter-key');
                                if (t && k != null) showFilteredOrders(t, k);
                            });
                        });
                    }
                }
            });
        });
    }

    // Перерисовать то, что сейчас открыто: дрилл-даун (день/покупатель/…) либо режим.
    function rerenderActive() {
        if (currentView) {
            const v = currentView;
            if (v.type === 'day') { showDayOrders(v.key); return; }
            showFilteredOrders(v.type, v.key);
            return;
        }
        render();
    }

    // Плавающая подсказка для столбцов графиков И сегментов диаграмм.
    function attachBarTooltips(root) {
        let tip = document.getElementById('fp-sm-tooltip');
        if (!tip) {
            tip = document.createElement('div');
            tip.id = 'fp-sm-tooltip';
            tip.innerHTML = '<div class="fp-sm-tt-label"></div><div class="fp-sm-tt-val"></div>';
            document.body.appendChild(tip);
        }
        const lbl = tip.querySelector('.fp-sm-tt-label');
        const val = tip.querySelector('.fp-sm-tt-val');
        const HOVER_SEL = '.fp-sm-bar, .fp-sm-seg';

        const show = (e) => {
            const el = e.target.closest(HOVER_SEL);
            if (!el) return;
            lbl.textContent = el.getAttribute('data-label') || '';
            val.textContent = el.getAttribute('data-val') || '';
            tip.style.opacity = '1';
            move(e);
        };
        const move = (e) => {
            const x = (e.touches ? e.touches[0].clientX : e.clientX);
            const y = (e.touches ? e.touches[0].clientY : e.clientY);
            const r = tip.getBoundingClientRect();
            let tx = x + 14, ty = y - r.height - 8;
            if (tx + r.width > window.innerWidth - 8) tx = x - r.width - 14;
            if (ty < 8) ty = y + 16;
            tip.style.left = tx + 'px';
            tip.style.top = ty + 'px';
        };
        const hide = () => { tip.style.opacity = '0'; };

        const wireSvg = (svg) => {
            svg.addEventListener('mouseover', show);
            svg.addEventListener('mousemove', (e) => { if (e.target.closest(HOVER_SEL)) move(e); });
            svg.addEventListener('mouseout', hide);
            svg.addEventListener('focusin', (e) => {
                const el = e.target.closest(HOVER_SEL);
                if (!el) return;
                lbl.textContent = el.getAttribute('data-label') || '';
                val.textContent = el.getAttribute('data-val') || '';
                const br = el.getBoundingClientRect();
                tip.style.opacity = '1';
                tip.style.left = (br.left + br.width / 2) + 'px';
                tip.style.top = (br.top - tip.offsetHeight - 6) + 'px';
            });
            svg.addEventListener('focusout', hide);
        };

        root.querySelectorAll('.fp-sm-chart').forEach(svg => {
            wireSvg(svg);
            // клик по столбцу - показать все заказы за этот день
            svg.style.cursor = 'default';
            svg.addEventListener('click', (e) => {
                const bar = e.target.closest('.fp-sm-bar');
                if (!bar) return;
                const day = bar.getAttribute('data-day');
                if (day) showDayOrders(day);
            });
        });
        root.querySelectorAll('.fp-sm-donut').forEach(wireSvg);
        root.querySelectorAll('.fp-sm-bar').forEach(b => { b.style.cursor = 'pointer'; });
        root.querySelectorAll('.fp-sm-seg').forEach(s => { s.style.cursor = 'default'; });
    }

    // Показать все заказы за конкретный день (клик по столбцу графика).
    async function showDayOrders(dayKey) {
        const view = document.getElementById('fpTools-stats-modeview');
        if (!view) return;
        currentView = { type: 'day', key: dayKey };
        const all = await getOrders({ start: null, end: null });
        const dayOrders = sortOrders(all.filter(o => {
            const ts = getOrderTs(o);
            if (!ts) return false;
            return toMskDayKey(ts) === dayKey;
        }));

        const revenueText = formatMultiCurrencyRevenue(dayOrders);
        const rows = dayOrders.map(o => orderRowHTML(o, false)).join('');

        view.innerHTML = `
            <div class="fp-sm-card">
                <div class="fp-sm-day-head">
                    <button class="fp-sm-back" id="fp-sm-day-back"><span class="material-symbols-rounded">arrow_back</span> Назад</button>
                    <span class="fp-sm-card-title" style="margin:0;">${esc(dayKey)} · ${dayOrders.length} заказ. · ${esc(revenueText)}</span>
                </div>
                <div class="fp-sm-sr-list">${rows || emptyHTML('Нет заказов за этот день.')}</div>
            </div>`;
        const back = document.getElementById('fp-sm-day-back');
        if (back) back.addEventListener('click', () => { currentView = null; render(); });
    }

    // Общий рендер строки заказа (используется в поиске, дне и фильтрах).
    function orderRowHTML(o, showDate) {
        const stMap = { closed: 'Закрыт', paid: 'Оплачен', refunded: 'Возврат' };
        const st = _smNormalizeStatus(o.orderStatus);
        const ts = getOrderTs(o);
        const d = ts > 0 ? new Date(ts) : null;
        const dateStr = d ? (showDate
            ? d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
            : d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })) : '';
        const displayCur = _smDisplayCur();
        const curApi = _smCur();
        let price = '';
        let priceTitle = '';
        if (o.price != null) {
            const origPrice = formatPrice(o.price, o.currency);
            if (displayCur !== 'ORIG' && curApi && curApi.normalize(o.currency) !== displayCur) {
                price = curApi.format(curApi.convert(o.price, o.currency, displayCur), displayCur, { compact: true });
                priceTitle = ` title="Оригинал: ${esc(origPrice)}"`;
            } else {
                price = origPrice;
            }
        }
        const link = o.orderId ? `https://funpay.com/orders/${o.orderId}/` : null;
        const inner = `
            <div class="fp-sm-sr-top">
                <span class="fp-sm-sr-title">${esc(o.description || o.subcategoryName || 'Заказ')}</span>
                ${price ? `<span class="fp-sm-sr-price"${priceTitle}>${esc(price)}</span>` : ''}
            </div>
            <div class="fp-sm-sr-meta">
                <span>${esc(o.buyerUsername || '-')}</span>
                <span>${esc(o.subcategoryName || '')}</span>
                <span class="fp-sm-sr-status fp-sm-st-${esc(st)}">${esc(stMap[st] || st)}</span>
                <span>${esc(dateStr)}</span>
            </div>`;
        return link ? `<a class="fp-sm-sr-row" href="${link}" target="_blank" rel="noopener">${inner}</a>` : `<div class="fp-sm-sr-row">${inner}</div>`;
    }

    // Показать заказы конкретного покупателя/товара/категории (клик по «N зак.»).
    async function showFilteredOrders(type, key) {
        const view = document.getElementById('fpTools-stats-modeview');
        if (!view) return;
        currentView = { type, key };
        const range = getPeriodRange();
        const orders = await getOrders(range);
        const match = (o) => {
            if (type === 'buyer') return (o.buyerUsername || '-') === key;
            if (type === 'product') return (o.description || '-') === key;
            if (type === 'category') return (o.subcategoryName || 'Без категории') === key;
            return false;
        };
        const list = sortOrders(orders.filter(match));
        const revenueText = formatMultiCurrencyRevenue(list);
        const typeLabel = type === 'buyer' ? ((_cfg && _cfg.partyLabel) || 'Покупатель') : (type === 'product' ? 'Товар' : 'Категория');
        const rows = list.map(o => orderRowHTML(o, true)).join('');

        view.innerHTML = `
            <div class="fp-sm-card">
                <div class="fp-sm-day-head">
                    <button class="fp-sm-back" id="fp-sm-filter-back"><span class="material-symbols-rounded">arrow_back</span> Назад</button>
                    <span class="fp-sm-card-title" style="margin:0;">${esc(typeLabel)}: ${esc(key)} · ${list.length} зак. · ${esc(revenueText)}</span>
                </div>
                <div class="fp-sm-sr-list">${rows || emptyHTML('Нет заказов.')}</div>
            </div>`;
        const back = document.getElementById('fp-sm-filter-back');
        if (back) back.addEventListener('click', () => { currentView = null; render(); });
    }

    function bindModeBar() {
        const bar = document.getElementById('fpTools-stats-modebar');
        if (!bar || bar.dataset.bound) return;
        bar.dataset.bound = '1';
        bar.querySelectorAll('.fp-stats-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                currentMode = btn.dataset.mode;
                bar.querySelectorAll('.fp-stats-mode-btn').forEach(b => {
                    const isAct = b === btn;
                    b.classList.toggle('active', isAct);
                    b.setAttribute('aria-selected', isAct ? 'true' : 'false');
                });
                try { localStorage.setItem(MODE_KEY, currentMode); } catch (_) {}
                render();
            });
        });
        // период меняется - перерисуем активный режим
        const period = document.getElementById('fpTools-stats-period');
        if (period && !period.dataset.smBound) {
            period.dataset.smBound = '1';
            period.addEventListener('change', () => { if (currentMode !== 'cards' || searchQuery) render(); });
        }
        // обновление данных
        if (chrome.storage && chrome.storage.onChanged) {
            chrome.storage.onChanged.addListener((changes, area) => {
                const _luk = (window.fxnStatsCfg && window.fxnStatsCfg.lastUpdateKey) || 'foxenSalesLastUpdate';
                if (area === 'local' && changes[_luk] && (currentMode !== 'cards' || searchQuery)) render();
            });
        }

        // поиск по заказам (обновление по Enter / кнопке, чтобы не лагало)
        const searchBar = document.getElementById('fpTools-stats-searchbar');
        const searchToggle = document.getElementById('fpTools-stats-search-toggle');
        const searchInput = document.getElementById('fpTools-stats-search');
        const searchBtn = document.getElementById('fpTools-stats-search-btn');
        const searchClear = document.getElementById('fpTools-stats-search-clear');
        if (searchToggle && !searchToggle.dataset.bound) {
            searchToggle.dataset.bound = '1';
            searchToggle.addEventListener('click', () => {
                const open = searchBar && searchBar.style.display !== 'none';
                if (!searchBar) return;
                if (open) {
                    searchBar.style.display = 'none';
                    if (searchInput) searchInput.value = '';
                    if (searchQuery) { searchQuery = ''; render(); }
                    searchToggle.classList.remove('active');
                    searchToggle.setAttribute('aria-pressed', 'false');
                } else {
                    searchBar.style.display = 'flex';
                    searchToggle.classList.add('active');
                    searchToggle.setAttribute('aria-pressed', 'true');
                    if (searchInput) searchInput.focus();
                }
            });
        }
        const runSearch = () => {
            searchQuery = (searchInput && searchInput.value || '').trim();
            render();
        };
        if (searchInput && !searchInput.dataset.bound) {
            searchInput.dataset.bound = '1';
            searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
        }
        searchBtn && searchBtn.addEventListener('click', runSearch);
        searchClear && searchClear.addEventListener('click', () => {
            // Крестик ПОЛНОСТЬЮ закрывает поиск: чистит ввод, сбрасывает запрос,
            // прячет панель поиска и снимает подсветку кнопки-переключателя.
            if (searchInput) searchInput.value = '';
            searchQuery = '';
            if (searchBar) searchBar.style.display = 'none';
            if (searchToggle) {
                searchToggle.classList.remove('active');
                searchToggle.setAttribute('aria-pressed', 'false');
            }
            render();
        });

        // ── фильтры и сортировка ──────────────────────────────────────────────
        const filterBar = document.getElementById('fpTools-stats-filterbar');
        const filterToggle = document.getElementById('fpTools-stats-filter-toggle');
        const fClosed = document.getElementById('fpFilt-st-closed');
        const fPaid = document.getElementById('fpFilt-st-paid');
        const fRefunded = document.getElementById('fpFilt-st-refunded');
        const fSort = document.getElementById('fpFilt-sort');
        const fReset = document.getElementById('fpFilt-reset');

        const setBtn = (btn, on) => { if (btn) btn.classList.toggle('active', !!on); };
        // выставить контролы из сохранённого состояния
        setBtn(fClosed, filters.stClosed);
        setBtn(fPaid, filters.stPaid);
        setBtn(fRefunded, filters.stRefunded);
        if (fSort) fSort.value = filters.sort;

        if (filterToggle && !filterToggle.dataset.bound) {
            filterToggle.dataset.bound = '1';
            filterToggle.addEventListener('click', () => {
                if (!filterBar) return;
                const open = filterBar.style.display !== 'none';
                filterBar.style.display = open ? 'none' : 'flex';
                filterToggle.setAttribute('aria-expanded', open ? 'false' : 'true');
                filterToggle.classList.toggle('is-open', !open);
            });
        }
        const syncFilterBadge = () => {
            if (!filterToggle) return;
            const hasActive = (filters.stClosed === false || filters.stPaid === false || filters.stRefunded === false || (filters.sort && filters.sort !== 'date-desc'));
            filterToggle.classList.toggle('has-active-filter', hasActive);
        };
        syncFilterBadge();
        const applyFilterChange = () => {
            filters.stClosed = fClosed ? fClosed.classList.contains('active') : true;
            filters.stPaid = fPaid ? fPaid.classList.contains('active') : true;
            filters.stRefunded = fRefunded ? fRefunded.classList.contains('active') : true;
            filters.sort = fSort ? fSort.value : 'date-desc';
            saveFilters();
            syncFilterBadge();
            rerenderActive();
            // обновить и стандартные карточки (их считает ui_enhancements)
            if (typeof window.fxnRefreshStatsCards === 'function') {
                try { window.fxnRefreshStatsCards(); } catch (_) {}
            }
        };
        [fClosed, fPaid, fRefunded].forEach(btn => {
            if (btn && !btn.dataset.bound) {
                btn.dataset.bound = '1';
                btn.addEventListener('click', () => { btn.classList.toggle('active'); applyFilterChange(); });
            }
        });
        if (fSort && !fSort.dataset.bound) { fSort.dataset.bound = '1'; fSort.addEventListener('change', applyFilterChange); }
        if (fReset && !fReset.dataset.bound) {
            fReset.dataset.bound = '1';
            fReset.addEventListener('click', () => {
                filters = { stClosed: true, stPaid: true, stRefunded: _defRefunded, sort: 'date-desc' };
                setBtn(fClosed, true); setBtn(fPaid, true); setBtn(fRefunded, _defRefunded);
                if (fSort) fSort.value = 'date-desc';
                applyFilterChange();
            });
        }
    }

    function refreshFilterToggleState(btn) {
        // Кнопка фильтров - простой клон кнопки поиска, без фиолетовой подсветки.
        // (оставлено как заглушка, чтобы не трогать места вызова)
    }

    // Экспортируем состояние фильтров, чтобы ui_enhancements мог учитывать его в карточках.
    function fxnGetStatsFilters() { return Object.assign({}, filters); }
    if (typeof window !== 'undefined') window.fxnGetStatsFilters = fxnGetStatsFilters;

    function initSalesModes() {
        const bar = document.getElementById('fpTools-stats-modebar');
        if (!bar) return;
        loadFilters();
        // восстановить последний режим
        try { currentMode = localStorage.getItem(MODE_KEY) || 'cards'; } catch (_) { currentMode = 'cards'; }
        bar.querySelectorAll('.fp-stats-mode-btn').forEach(b => {
            const isAct = b.dataset.mode === currentMode;
            b.classList.toggle('active', isAct);
            b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        bindModeBar();
        render();
    }

    if (typeof window !== 'undefined') {
        window.initSalesModes = initSalesModes;
        window.fxnRefreshStatsModes = function () {
            try { render(); } catch (_) {}
        };
        window.fxnShowDayOrders = function (dayKey) {
            try {
                const cards = document.getElementById('fpTools-stats-cards');
                if (cards) cards.style.display = 'none';
                ensureStyles();
                showDayOrders(dayKey);
            } catch (_) {}
        };
    }
})();
