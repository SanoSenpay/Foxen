// content/features/finance.js
// Статистика ФИНАНСОВ на странице /account/balance.
// Считает не только заказы, а ВСЕ операции: пополнения, выводы, отмены выводов,
// заказы, прочее. Показывает приход/расход/нетто по валютам, разбивку по типам,
// помесячную динамику и полный кликабельный список операций.
//
// Данные собираются в фоне (FPTFinanceDB.update -> background -> /users/transactions),
// хранятся в отдельной IndexedDB. Автосбор при заходе + кнопка «Обновить».

(function () {
    'use strict';

    if (!/^\/account\/balance\/?$/.test(window.location.pathname)) return;

    // Глобальный тумблер «Показывать статистику финансов» (Что тебе нужно).
    function mountIfEnabled() {
        try {
            chrome.storage.local.get('showFinanceStats', ({ showFinanceStats }) => {
                if (showFinanceStats === false) return;
                mount();
            });
        } catch (_) { mount(); }
    }

    const SYM = { RUB: '₽', USD: '$', EUR: '€', UNKNOWN: '' };
    const TYPE_LABELS = {
        order: 'Заказы',
        payment: 'Пополнения',
        withdraw: 'Выводы',
        withdraw_cancel: 'Отмены выводов',
        other: 'Другое'
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function fmt(n) {
        const neg = n < 0;
        const v = Math.abs(Math.round(n)).toLocaleString('ru-RU');
        return (neg ? '−' : '') + v;
    }
    function _finCur() { return (typeof window !== 'undefined' && window.FoxenCurrency) ? window.FoxenCurrency : null; }
    function _finDisplayCur() { const c = _finCur(); return c ? c.getDisplayCurrency() : 'ORIG'; }
    function _finChartCur() { const d = _finDisplayCur(); return d !== 'ORIG' ? d : 'RUB'; }
    function _finConvert(amount, fromCur, toCur) {
        const c = _finCur();
        if (c) return c.convert(amount, fromCur, toCur);
        const toRub = { RUB: 1, USD: 85, EUR: 92 };
        const f = normCur(fromCur), t = normCur(toCur);
        if (f === t) return Number(amount) || 0;
        return ((Number(amount) || 0) * (toRub[f] || 1)) / (toRub[t] || 1);
    }

    function money(n, cur) {
        const c = _finCur();
        if (c) return c.format(n, cur || 'RUB', { compact: true });
        return `${fmt(n)} ${SYM[cur] || cur || ''}`.trim();
    }

    let _txns = [];
    let _period = 'all';

    function periodRange() {
        const oneDay = 86400000, MSK = 3 * 3600000, now = Date.now();
        const todayStart = Math.floor((now + MSK) / oneDay) * oneDay - MSK;
        let start = null, end = null;
        switch (_period) {
            case 'today': start = todayStart; break;
            case '7d': start = now - 7 * oneDay; break;
            case '30d': start = now - 30 * oneDay; break;
            case '90d': start = now - 90 * oneDay; break;
            case '365d': start = now - 365 * oneDay; break;
        }
        return { start, end };
    }
    function inPeriod(t) {
        const r = periodRange();
        if (r.start && t.date < r.start) return false;
        if (r.end && t.date > r.end) return false;
        return true;
    }

    // Только завершённые операции учитываем в деньгах; отменённые — отдельно.
    function effective() {
        return _txns.filter(t => t.status === 'complete' && inPeriod(t));
    }

    function normCur(c) {
        if (!c) return 'RUB';
        const s = String(c).toUpperCase().trim();
        if (s === 'USD' || s === '$') return 'USD';
        if (s === 'EUR' || s === '€') return 'EUR';
        return 'RUB';
    }

    function aggregate() {
        const list = effective();
        const inByCur = {}, outByCur = {};
        const byType = {}; // type -> { in:{}, out:{}, count }
        const byMonth = {}; // 'YYYY-MM' -> { in:rub, out:rub }
        const byDay = {};   // 'YYYY-MM-DD' -> { in:rub, out:rub }
        const chartCur = _finChartCur();
        for (const t of list) {
            const cur = normCur(t.currency);
            let val = 0;
            if (typeof t.signed === 'number' && !isNaN(t.signed)) {
                val = Math.abs(t.signed);
            } else if (typeof t.amount === 'number' && !isNaN(t.amount)) {
                val = Math.abs(t.amount);
            } else if (t.amount) {
                val = Math.abs(parseFloat(String(t.amount).replace(/[^\d.,]/g, '').replace(',', '.')) || 0);
            }

            const isPositive = (typeof t.signed === 'number' && !isNaN(t.signed))
                ? (t.signed >= 0)
                : (t.type !== 'withdraw');

            if (t.type === 'withdraw_cancel') {
                outByCur[cur] = Math.max(0, (outByCur[cur] || 0) - val);
                if (!byType['withdraw']) byType['withdraw'] = { in: {}, out: {}, count: 0 };
                byType['withdraw'].out[cur] = Math.max(0, (byType['withdraw'].out[cur] || 0) - val);

                if (!byType['withdraw_cancel']) byType['withdraw_cancel'] = { in: {}, out: {}, count: 0 };
                byType['withdraw_cancel'].in[cur] = (byType['withdraw_cancel'].in[cur] || 0) + val;
                byType['withdraw_cancel'].count++;
                continue;
            }

            const acc = isPositive ? inByCur : outByCur;
            acc[cur] = (acc[cur] || 0) + val;
            if (!byType[t.type]) byType[t.type] = { in: {}, out: {}, count: 0 };
            const tacc = isPositive ? byType[t.type].in : byType[t.type].out;
            tacc[cur] = (tacc[cur] || 0) + val;
            byType[t.type].count++;
            const d = new Date(t.date);
            const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const dk = `${mk}-${String(d.getDate()).padStart(2, '0')}`;
            const rub = _finConvert(val, cur, chartCur);
            if (!byMonth[mk]) byMonth[mk] = { in: 0, out: 0 };
            if (!byDay[dk]) byDay[dk] = { in: 0, out: 0 };
            if (isPositive) { byMonth[mk].in += rub; byDay[dk].in += rub; }
            else { byMonth[mk].out += rub; byDay[dk].out += rub; }
        }
        return { list, inByCur, outByCur, byType, byMonth, byDay, count: list.length };
    }

    function sumLine(obj) {
        const displayCur = _finDisplayCur();
        const curApi = _finCur();
        if (displayCur !== 'ORIG' && curApi) {
            const total = curApi.sumToCurrency(obj, displayCur);
            return curApi.format(total, displayCur, { compact: true });
        }
        const parts = Object.entries(obj).filter(([c, v]) => v > 0)
            .map(([c, v]) => money(v, normCur(c)));
        return parts.length ? parts.join(' · ') : '0 ₽';
    }
    function sumOrigTitle(obj) {
        const curApi = _finCur();
        const displayCur = _finDisplayCur();
        if (displayCur === 'ORIG' || !curApi || !curApi.hasForeignCurrency(obj, displayCur)) return '';
        const orig = curApi.formatBreakdown(obj);
        return orig ? `Оригинал: ${orig}` : '';
    }
    function netLine(inObj, outObj) {
        const displayCur = _finDisplayCur();
        const curApi = _finCur();
        if (displayCur !== 'ORIG' && curApi) {
            const net = curApi.sumToCurrency(inObj, displayCur) - curApi.sumToCurrency(outObj, displayCur);
            return curApi.format(net, displayCur, { compact: true });
        }
        const curs = new Set([...Object.keys(inObj), ...Object.keys(outObj)].map(normCur));
        const parts = [];
        for (const c of curs) {
            if (c === 'UNKNOWN') continue;
            const net = (inObj[c] || 0) - (outObj[c] || 0);
            if (Math.abs(net) > 0.005) parts.push(money(net, c));
        }
        return parts.length ? parts.join(' · ') : '0 ₽';
    }
    function netOrigTitle(inObj, outObj) {
        const displayCur = _finDisplayCur();
        const curApi = _finCur();
        if (displayCur === 'ORIG' || !curApi) return '';
        const merged = {};
        const curs = new Set([...Object.keys(inObj), ...Object.keys(outObj)].map(normCur));
        for (const c of curs) {
            if (c === 'UNKNOWN') continue;
            const net = (inObj[c] || 0) - (outObj[c] || 0);
            if (Math.abs(net) > 0.005) merged[c] = net;
        }
        if (!curApi.hasForeignCurrency(merged, displayCur)) return '';
        const orig = curApi.formatBreakdown(merged);
        return orig ? `Оригинал: ${orig}` : '';
    }

    function ensureStyles() {
        if (document.getElementById('fxn-fin-styles')) return;
        const css = document.createElement('style');
        css.id = 'fxn-fin-styles';
        css.textContent = `
        .fxn-fin{margin:0 0 26px;font-family:Inter,'Segoe UI',sans-serif;}
        .fxn-fin-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:18px;}
        .fxn-fin-head h2{font-size:21px;font-weight:800;margin:0;flex:1;color:var(--fxn-text,inherit);letter-spacing:-0.3px;}
        .fxn-fin-period{padding:8px 12px;border-radius:10px;border:1px solid var(--fxn-border,#e3e3ea);
            background:var(--fxn-surface-2,#fff);color:inherit;font-size:13px;cursor:pointer;font-weight:500;transition:border-color .15s;}
        .fxn-fin-period:hover{border-color:var(--fxn-text-muted,#b0b4c0);}
        .fxn-fin-btn{padding:8px 16px;border-radius:10px;border:1px solid var(--fxn-border,#e3e3ea);
            background:var(--fxn-surface-2,#fff);color:inherit;font-size:13px;cursor:pointer;font-weight:600;transition:all .15s;}
        .fxn-fin-btn:hover{border-color:#7c5cff;color:#7c5cff;box-shadow:0 2px 10px rgba(124,92,255,.12);}
        .fxn-fin-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:13px;margin-bottom:18px;}
        .fxn-fin-card{position:relative;background:var(--fxn-surface-2,#fbfbfd);border:1px solid var(--fxn-border,#edeef2);
            border-radius:16px;padding:16px 16px 15px;cursor:pointer;transition:transform .12s cubic-bezier(.2,.8,.2,1),box-shadow .15s;overflow:hidden;}
        .fxn-fin-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--fxn-text-muted,#c8ccd8);opacity:.55;}
        .fxn-fin-card[data-fin-card="in"]::before{background:linear-gradient(180deg,#22c55e,#16a34a);opacity:1;}
        .fxn-fin-card[data-fin-card="out"]::before{background:linear-gradient(180deg,#f87171,#ef4444);opacity:1;}
        .fxn-fin-card[data-fin-card="net"]::before{background:linear-gradient(180deg,#7c5cff,#6d28d9);opacity:1;}
        .fxn-fin-card[data-fin-card="all"]::before{background:linear-gradient(180deg,#38bdf8,#0ea5e9);opacity:1;}
        .fxn-fin-card:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(20,22,40,0.10);border-color:var(--fxn-text-muted,#d4d7e2);}
        .fxn-fin-card-label{font-size:11px;letter-spacing:.2px;color:var(--fxn-text-muted,#8b90a0);font-weight:600;margin-bottom:8px;}
        .fxn-fin-card-val{font-size:20px;font-weight:800;line-height:1.2;color:var(--fxn-text,inherit);letter-spacing:-0.5px;}
        .fxn-fin-in{color:#16a34a;} .fxn-fin-out{color:#ef4444;}
        .fxn-fin-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;}
        @media(max-width:680px){.fxn-fin-grid{grid-template-columns:1fr;}}
        .fxn-fin-block{background:var(--fxn-surface-2,#fbfbfd);border:1px solid var(--fxn-border,#edeef2);
            border-radius:16px;padding:16px 18px;}
        .fxn-fin-block h3{font-size:11.5px;font-weight:700;margin:0 0 12px;color:var(--fxn-text-muted,#8b90a0);
            letter-spacing:.3px;text-transform:uppercase;}
        .fxn-fin-trow{display:flex;justify-content:space-between;align-items:baseline;gap:10px;
            padding:8px 0;border-bottom:1px solid var(--fxn-border,#f0f1f5);font-size:13px;cursor:pointer;transition:padding-left .12s;}
        .fxn-fin-trow:hover{padding-left:4px;}
        .fxn-fin-trow:last-child{border-bottom:none;}
        .fxn-fin-trow:hover .fxn-fin-tname{color:var(--fxn-accent,#ff6d15);text-decoration:underline;}
        .fxn-fin-tname{color:var(--fxn-text,inherit);}
        .fxn-fin-tcount{font-size:11px;color:var(--fxn-text-muted,#8a8a94);margin-left:6px;}
        .fxn-fin-tval{font-weight:700;white-space:nowrap;text-align:right;}
        .fxn-fin-bars{display:flex;flex-direction:column;gap:8px;}
        .fxn-fin-svg{margin-top:4px;}
        .fxn-fin-svgbar{transition:opacity .1s;}
        .fxn-fin-svgbar:hover{opacity:.8;}
        .fxn-fin-donut-row{display:flex;gap:14px;align-items:center;}
        .fxn-fin-legend{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1;}
        .fxn-fin-leg{display:flex;align-items:center;gap:7px;font-size:11.5px;}
        .fxn-fin-dot{width:10px;height:10px;border-radius:2px;flex-shrink:0;}
        .fxn-fin-leg-l{color:var(--fxn-text,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;}
        .fxn-fin-leg-v{color:var(--fxn-text-muted,#8a8a94);white-space:nowrap;}
        .fxn-fin-loading{padding:32px;text-align:center;color:var(--fxn-text-muted,#8a8a94);font-size:14px;}
        .fxn-fin-spin{width:30px;height:30px;border:3px solid var(--fxn-border,#ddd);
            border-top-color:var(--fxn-accent,#ff6d15);border-radius:50%;animation:fxnFinSpin .8s linear infinite;margin:0 auto 12px;}
        @keyframes fxnFinSpin{to{transform:rotate(360deg)}}
        /* модалка списка операций */
        .fxn-fin-ov{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;
            background:var(--fxn-scrim-bg, rgba(8,9,14,0.65));backdrop-filter:none;
            -webkit-backdrop-filter:none;}
        .fxn-fin-modal{width:min(640px,94vw);max-height:86vh;display:flex;flex-direction:column;
            background:var(--fxn-content-color,#141414);color:var(--fxn-text-main,#f4f4f3);border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));
            border-radius:20px;box-shadow:var(--fxn-shadow, 0 24px 60px rgba(0,0,0,0.65));overflow:hidden;font-family:var(--fxn-font-sans);}
        .fxn-fin-mhead{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;
            background:var(--fxn-header-color, rgba(255,255,255,0.02));border-bottom:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));}
        .fxn-fin-mtitle{font-size:16px;font-weight:700;color:var(--fxn-text-main);}
        .fxn-fin-msub{font-size:12px;color:var(--fxn-text-desc,#96969a);margin-top:2px;}
        .fxn-fin-mclose{background:transparent;border:none;font-size:22px;line-height:1;cursor:pointer;color:var(--fxn-text-subtle,#5c5c60);
            width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;transition:all .15s ease;}
        .fxn-fin-mclose:hover{background:var(--fxn-card-color-hover);color:var(--fxn-text-main);}
        .fxn-fin-mtools{display:flex;gap:8px;padding:12px 20px 0;background:var(--fxn-header-color, transparent);}
        .fxn-fin-msearch{flex:1;padding:9px 12px;border-radius:10px;font-size:13px;
            background:var(--fxn-card-color,#1c1c1e);color:var(--fxn-text-main,#fff);border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));outline:none;}
        .fxn-fin-msearch:focus{border-color:var(--fxn-accent,#c026d3);box-shadow:0 0 0 3px var(--fxn-accent-soft, rgba(192,38,211,0.15));}
        .fxn-fin-msort{padding:9px 12px;border-radius:10px;font-size:13px;background:var(--fxn-card-color,#1c1c1e);
            color:var(--fxn-text-main,#fff);border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));cursor:pointer;outline:none;}
        .fxn-fin-msort:focus{border-color:var(--fxn-accent,#c026d3);}
        .fxn-fin-mlist{padding:14px 20px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;}
        .fxn-fin-row{display:flex;justify-content:space-between;gap:10px;align-items:baseline;
            background:var(--fxn-card-color,#1c1c1e);border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));border-radius:12px;padding:10px 14px;color:var(--fxn-text-main);transition:all .15s ease;}
        .fxn-fin-row:hover{background:var(--fxn-card-color-hover);border-color:var(--fxn-accent,#c026d3);transform:translateY(-1px);}
        .fxn-fin-rtitle{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--fxn-text-main);}
        .fxn-fin-rmeta{font-size:11.5px;color:var(--fxn-text-desc,#96969a);margin-top:4px;}
        .fxn-fin-rval{font-size:13px;font-weight:700;white-space:nowrap;}
        .fxn-fin-empty{padding:28px;text-align:center;color:var(--fxn-text-desc,#96969a);font-size:13px;}
        `;
        document.head.appendChild(css);
    }

    function txnRow(t) {
        const cur = t.currency || 'UNKNOWN';
        const valCls = t.signed >= 0 ? 'fxn-fin-in' : 'fxn-fin-out';
        const sign = t.signed >= 0 ? '+ ' : '− ';
        const d = t.date ? new Date(t.date) : null;
        const ds = d ? d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
        const statusTxt = t.status === 'cancel' ? 'Отменено' : (t.status === 'waiting' ? 'Ожидание' : 'Завершено');
        const displayCur = _finDisplayCur();
        const curApi = _finCur();
        const origVal = money(Math.abs(t.signed), cur);
        let displayVal = origVal;
        let valTitle = '';
        if (displayCur !== 'ORIG' && curApi && cur !== 'UNKNOWN' && curApi.normalize(cur) !== displayCur) {
            displayVal = curApi.format(curApi.convert(Math.abs(t.signed), cur, displayCur), displayCur, { compact: true });
            valTitle = ` title="Оригинал: ${esc(sign + origVal)}"`;
        }
        return `<div class="fxn-fin-row">
            <div style="min-width:0;">
                <div class="fxn-fin-rtitle">${esc(t.title || TYPE_LABELS[t.type] || 'Операция')}</div>
                <div class="fxn-fin-rmeta">${esc(TYPE_LABELS[t.type] || t.type)} · ${esc(statusTxt)} · ${esc(ds)}</div>
            </div>
            <div class="fxn-fin-rval ${valCls}"${valTitle}>${sign}${displayVal}</div>
        </div>`;
    }

    function openList(title, list) {
        ensureStyles();
        const old = document.getElementById('fxn-fin-ov');
        if (old) old.remove();
        const ov = document.createElement('div');
        ov.id = 'fxn-fin-ov';
        ov.className = 'fxn-fin-ov';
        ov.innerHTML = `
            <div class="fxn-fin-modal">
                <div class="fxn-fin-mhead">
                    <div><div class="fxn-fin-mtitle">${esc(title)}</div>
                    <div class="fxn-fin-msub">${list.length} операц.</div></div>
                    <button class="fxn-fin-mclose" title="Закрыть">×</button>
                </div>
                <div class="fxn-fin-mtools">
                    <input class="fxn-fin-msearch" type="text" placeholder="Поиск по операциям…" autocomplete="off">
                    <select class="fxn-fin-msort">
                        <option value="date-desc">Сначала новые</option>
                        <option value="date-asc">Сначала старые</option>
                        <option value="amt-desc">Больше сумма</option>
                        <option value="amt-asc">Меньше сумма</option>
                    </select>
                </div>
                <div class="fxn-fin-mlist"></div>
            </div>`;
        document.body.appendChild(ov);
        const listEl = ov.querySelector('.fxn-fin-mlist');
        const searchEl = ov.querySelector('.fxn-fin-msearch');
        const sortEl = ov.querySelector('.fxn-fin-msort');
        const render = () => {
            let arr = list.slice();
            const q = searchEl.value.trim().toLowerCase();
            if (q) arr = arr.filter(t => (t.title || '').toLowerCase().includes(q) ||
                (TYPE_LABELS[t.type] || '').toLowerCase().includes(q));
            const v = sortEl.value;
            if (v === 'amt-desc') arr.sort((a, b) => Math.abs(b.signed) - Math.abs(a.signed));
            else if (v === 'amt-asc') arr.sort((a, b) => Math.abs(a.signed) - Math.abs(b.signed));
            else if (v === 'date-asc') arr.sort((a, b) => a.date - b.date);
            else arr.sort((a, b) => b.date - a.date);
            listEl.innerHTML = arr.length ? arr.map(txnRow).join('') : `<div class="fxn-fin-empty">Ничего не найдено.</div>`;
        };
        render();
        searchEl.addEventListener('input', render);
        sortEl.addEventListener('change', render);
        const close = () => ov.remove();
        ov.addEventListener('click', e => { if (e.target === ov) close(); });
        ov.querySelector('.fxn-fin-mclose').addEventListener('click', close);
        document.addEventListener('keydown', function onEsc(e) {
            if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
        });
    }

    function periodLabel() {
        return { all: 'за всё время', today: 'за сегодня', '7d': 'за неделю',
            '30d': 'за месяц', '90d': 'за 3 месяца', '365d': 'за год' }[_period] || '';
    }

    const PALETTE = ['#ff6d15', '#2563eb', '#22c55e', '#a855f7', '#ef4444', '#14b8a6', '#eab308', '#ec4899'];

    // Столбчатый SVG-график в стиле статистики продаж: приход (зелёный) над осью,
    // расход (красный) под осью. keys — отсортированные периоды (месяцы/дни).
    function barChart(title, keys, getIn, getOut, labelFmt) {
        if (!keys.length) return `<div class="fxn-fin-block"><h3>${esc(title)}</h3><div class="fxn-fin-empty">Нет данных.</div></div>`;
        const W = 560, H = 220, PAD = { t: 16, r: 14, b: 30, l: 54 };
        const cw = W - PAD.l - PAD.r, ch = H - PAD.t - PAD.b;
        const ins = keys.map(getIn), outs = keys.map(getOut);
        const maxV = Math.max(1, ...ins, ...outs);
        const slot = cw / keys.length;
        const barW = Math.max(2, Math.min(22, slot / 2 - 2));
        const zeroY = PAD.t + ch / 2; // ноль по центру: приход вверх, расход вниз
        const half = ch / 2;
        let bars = '', xL = '', grid = '';
        const MIN_GAP = 44; const xlParts = [];
        keys.forEach((k, i) => {
            const xc = PAD.l + slot * i + slot / 2;
            const ih = (ins[i] / maxV) * half;
            const oh = (outs[i] / maxV) * half;
            bars += `<rect class="fxn-fin-svgbar" x="${xc - barW - 1}" y="${zeroY - ih}" width="${barW}" height="${ih}" rx="2" fill="#22c55e" data-tip="${esc(labelFmt(k, ins[i], outs[i]))}" tabindex="0"></rect>`;
            bars += `<rect class="fxn-fin-svgbar" x="${xc + 1}" y="${zeroY}" width="${barW}" height="${oh}" rx="2" fill="#ef4444" data-tip="${esc(labelFmt(k, ins[i], outs[i]))}" tabindex="0"></rect>`;
            const isLast = i === keys.length - 1;
            const lbl = k.length === 7 ? k.slice(5) + '.' + k.slice(2, 4) : k.slice(5);
            if (isLast) {
                const tx = Math.min(xc, W - PAD.r);
                while (xlParts.length && (tx - xlParts[xlParts.length - 1].x) < MIN_GAP) xlParts.pop();
                xlParts.push({ x: tx, anchor: 'end', label: lbl });
            } else if (!xlParts.length || (xc - xlParts[xlParts.length - 1].x) >= MIN_GAP) {
                xlParts.push({ x: xc, anchor: 'middle', label: lbl });
            }
        });
        xL = xlParts.map(p => `<text x="${p.x}" y="${H - 8}" text-anchor="${p.anchor}" font-size="9" fill="var(--fxn-text-muted,#8a8a94)">${esc(p.label)}</text>`).join('');
        // линия нуля + пара ориентиров
        grid += `<line x1="${PAD.l}" y1="${zeroY}" x2="${W - PAD.r}" y2="${zeroY}" stroke="var(--fxn-border,#ddd)" stroke-width="1"/>`;
        const chartCur = _finChartCur();
        const chartApi = _finCur();
        const chartSym = (chartApi ? chartApi.getSymbol(chartCur) : '₽') || chartCur;
        const topLbl = chartApi ? chartApi.formatShortAxis(maxV, chartCur).replace(/\s+\S+$/, '') : (maxV >= 1000 ? Math.round(maxV / 1000) + 'к' : Math.round(maxV));
        grid += `<text x="${PAD.l - 6}" y="${PAD.t + 4}" text-anchor="end" font-size="9" fill="var(--fxn-text-muted,#8a8a94)">${topLbl}</text>`;
        grid += `<text x="${PAD.l - 6}" y="${zeroY + 3}" text-anchor="end" font-size="9" fill="var(--fxn-text-muted,#8a8a94)">0</text>`;
        grid += `<text x="${PAD.l - 6}" y="${PAD.t + ch + 2}" text-anchor="end" font-size="9" fill="var(--fxn-text-muted,#8a8a94)">${topLbl}</text>`;
        return `<div class="fxn-fin-block">
            <h3>${esc(title)}</h3>
            <svg class="fxn-fin-svg" viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible;">${grid}${bars}${xL}</svg>
            <div style="margin-top:6px;font-size:10.5px;color:var(--fxn-text-muted,#8a8a94);">
                <span style="color:#22c55e;">▮</span> приход &nbsp; <span style="color:#ef4444;">▮</span> расход &nbsp;(нормализовано к ${esc(chartSym)})</div>
        </div>`;
    }

    // Кольцевая диаграмма (как в продажах) — доли по типам операций.
    function donut(title, entries, fmtVal) {
        const total = entries.reduce((s, e) => s + e.value, 0);
        if (!total) return `<div class="fxn-fin-block"><h3>${esc(title)}</h3><div class="fxn-fin-empty">Нет данных.</div></div>`;
        const cx = 70, cy = 70, r = 56, rin = 34;
        let acc = 0, paths = '', legend = '';
        entries.slice(0, 8).forEach((e, i) => {
            const frac = e.value / total;
            const a0 = acc * 2 * Math.PI - Math.PI / 2; acc += frac;
            const a1 = acc * 2 * Math.PI - Math.PI / 2;
            const large = frac > 0.5 ? 1 : 0;
            const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
            const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
            const xi1 = cx + rin * Math.cos(a1), yi1 = cy + rin * Math.sin(a1);
            const xi0 = cx + rin * Math.cos(a0), yi0 = cy + rin * Math.sin(a0);
            const col = PALETTE[i % PALETTE.length];
            paths += `<path d="M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${xi1},${yi1} A${rin},${rin} 0 ${large} 0 ${xi0},${yi0} Z" fill="${col}"></path>`;
            const vstr = fmtVal ? fmtVal(e.value) : String(e.value);
            legend += `<div class="fxn-fin-leg"><span class="fxn-fin-dot" style="background:${col}"></span><span class="fxn-fin-leg-l">${esc(e.label)}</span><span class="fxn-fin-leg-v">${Math.round(frac * 100)}% · ${esc(vstr)}</span></div>`;
        });
        return `<div class="fxn-fin-block">
            <h3>${esc(title)}</h3>
            <div class="fxn-fin-donut-row">
                <svg viewBox="0 0 140 140" width="130" height="130" style="flex-shrink:0;overflow:visible;">${paths}<text x="70" y="74" text-anchor="middle" font-size="13" font-weight="700" fill="var(--fxn-text,inherit)">${total}</text></svg>
                <div class="fxn-fin-legend">${legend}</div>
            </div>
        </div>`;
    }

    function attachChartTips(root) {
        let tip = document.getElementById('fxn-fin-tip');
        if (!tip) {
            tip = document.createElement('div');
            tip.id = 'fxn-fin-tip';
            tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;display:none;' +
                'background:#11131a;color:#fff;font-size:12px;padding:5px 8px;border-radius:6px;' +
                'box-shadow:0 4px 14px rgba(0,0,0,.4);white-space:nowrap;';
            document.body.appendChild(tip);
        }
        root.querySelectorAll('.fxn-fin-svgbar').forEach(bar => {
            const show = (e) => {
                tip.textContent = bar.getAttribute('data-tip') || '';
                tip.style.display = 'block';
                const x = (e.touches ? e.touches[0].clientX : e.clientX);
                const y = (e.touches ? e.touches[0].clientY : e.clientY);
                tip.style.left = (x + 12) + 'px';
                tip.style.top = (y - 8) + 'px';
            };
            bar.addEventListener('mouseenter', show);
            bar.addEventListener('mousemove', show);
            bar.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
            bar.style.cursor = 'default';
        });
    }

    function render() {
        const host = document.getElementById('fxn-fin-root');
        if (!host) return;
        const agg = aggregate();

        const typeRows = Object.keys(TYPE_LABELS).filter(t => agg.byType[t]).map(t => {
            const b = agg.byType[t];
            const net = netLine(b.in, b.out);
            const tOrig = netOrigTitle(b.in, b.out);
            return `<div class="fxn-fin-trow" data-fin-type="${t}">
                <span class="fxn-fin-tname">${esc(TYPE_LABELS[t])}<span class="fxn-fin-tcount">${b.count}</span></span>
                <span class="fxn-fin-tval"${tOrig ? ` title="${esc(tOrig)}"` : ''}>${esc(net)}</span>
            </div>`;
        }).join('') || '<div class="fxn-fin-empty">Нет операций за период.</div>';

        // График потока: для коротких периодов — по дням, иначе — по месяцам
        const useDaily = (_period === 'today' || _period === '7d' || _period === '30d');
        const chartCur = _finChartCur();
        const chartSym = (_finCur() ? _finCur().getSymbol(chartCur) : '₽') || chartCur;
        let flowChart;
        if (useDaily) {
            const dk = Object.keys(agg.byDay).sort().slice(-31);
            flowChart = barChart('Поток по дням (приход / расход)', dk,
                k => agg.byDay[k].in, k => agg.byDay[k].out,
                (k, i, o) => `${k}: +${fmt(i)} ${chartSym} / −${fmt(o)} ${chartSym}`);
        } else {
            const mk = Object.keys(agg.byMonth).sort().slice(-12);
            flowChart = barChart('Поток по месяцам (приход / расход)', mk,
                k => agg.byMonth[k].in, k => agg.byMonth[k].out,
                (k, i, o) => `${k}: +${fmt(i)} ${chartSym} / −${fmt(o)} ${chartSym}`);
        }

        // Донат по типам операций (по количеству)
        const typeEntries = Object.keys(TYPE_LABELS).filter(t => agg.byType[t])
            .map(t => ({ label: TYPE_LABELS[t], value: agg.byType[t].count }))
            .sort((a, b) => b.value - a.value);
        const typeDonut = donut('Операции по типам', typeEntries, v => v + ' шт.');

        const inTitle = sumOrigTitle(agg.inByCur);
        const outTitle = sumOrigTitle(agg.outByCur);
        const netTitle = netOrigTitle(agg.inByCur, agg.outByCur);
        const inOrigText = inTitle ? inTitle.replace(/^Оригинал:\s*/, '') : '';
        const outOrigText = outTitle ? outTitle.replace(/^Оригинал:\s*/, '') : '';
        const netOrigText = netTitle ? netTitle.replace(/^Оригинал:\s*/, '') : '';

        host.innerHTML = `
            <div class="fxn-fin-cards">
                <div class="fxn-fin-card" data-fin-card="in"${inTitle ? ` title="${esc(inTitle)}"` : ''}>
                    <div class="fxn-fin-card-label">Поступления</div>
                    <div class="fxn-fin-card-val fxn-fin-in">${esc(sumLine(agg.inByCur))}</div>
                    ${inOrigText ? `<div class="fp-cur-orig-hint">≈ ${esc(inOrigText)}</div>` : ''}
                </div>
                <div class="fxn-fin-card" data-fin-card="out"${outTitle ? ` title="${esc(outTitle)}"` : ''}>
                    <div class="fxn-fin-card-label">Расходы (выводы и пр.)</div>
                    <div class="fxn-fin-card-val fxn-fin-out">${esc(sumLine(agg.outByCur))}</div>
                    ${outOrigText ? `<div class="fp-cur-orig-hint">≈ ${esc(outOrigText)}</div>` : ''}
                </div>
                <div class="fxn-fin-card" data-fin-card="net"${netTitle ? ` title="${esc(netTitle)}"` : ''}>
                    <div class="fxn-fin-card-label">Чистый поток</div>
                    <div class="fxn-fin-card-val">${esc(netLine(agg.inByCur, agg.outByCur))}</div>
                    ${netOrigText ? `<div class="fp-cur-orig-hint">≈ ${esc(netOrigText)}</div>` : ''}
                </div>
                <div class="fxn-fin-card" data-fin-card="all">
                    <div class="fxn-fin-card-label">Всего операций</div>
                    <div class="fxn-fin-card-val">${agg.count}</div>
                </div>
            </div>
            <div class="fxn-fin-grid">
                <div class="fxn-fin-block">
                    <h3>По типам операций</h3>
                    ${typeRows}
                </div>
                ${typeDonut}
            </div>
            <div style="margin-top:14px;">${flowChart}</div>`;

        attachChartTips(host);

        // клики по карточкам
        host.querySelectorAll('[data-fin-card]').forEach(card => {
            card.addEventListener('click', () => {
                const kind = card.getAttribute('data-fin-card');
                const eff = effective();
                let list, title;
                if (kind === 'in') { list = eff.filter(t => t.signed >= 0); title = 'Поступления ' + periodLabel(); }
                else if (kind === 'out') { list = eff.filter(t => t.signed < 0); title = 'Расходы ' + periodLabel(); }
                else { list = eff.slice(); title = 'Все операции ' + periodLabel(); }
                openList(title, list);
            });
        });
        // клики по строкам типов
        host.querySelectorAll('[data-fin-type]').forEach(row => {
            row.addEventListener('click', () => {
                const t = row.getAttribute('data-fin-type');
                const list = effective().filter(x => x.type === t);
                openList(TYPE_LABELS[t] + ' ' + periodLabel(), list);
            });
        });
    }

    function cacheDashboardStats(txns) {
        try {
            // 1. Balance from header
            const headerSmall = document.querySelector('.page-header small, h1 small, .balances-value, .page-header h1, h1.page-header, h1');
            if (headerSmall && headerSmall.textContent.trim()) {
                let text = headerSmall.textContent.replace(/<[^>]+>/g, ' ');
                text = text.replace(/^(?:Финансы|Finance|Баланс|Balance)\s*[·•–—:]?\s*/i, '').trim();
                text = text.replace(/\b(?:Финансы|Finance|Баланс|Balance)\b/gi, '').trim();

                const matches = text.match(/(?:[\d\s.,]+(?:\s*[$€₽]|(?:\s*(?:RUB|USD|EUR|руб))))|(?:(?:[$€₽]|(?:(?:RUB|USD|EUR))\s*)[\d\s.,]+)/gi);
                let cleaned = '';
                if (matches && matches.length) {
                    cleaned = matches.map(m => m.trim().replace(/\s+/g, ' ')).filter(Boolean).join(' · ');
                } else {
                    cleaned = text.split(/[·•|\n\r]+/).map(p => p.trim()).filter(Boolean).join(' · ');
                }
                if (cleaned) {
                    chrome.storage.local.set({ foxen_cached_balance: cleaned });
                }
            }

            // 2. Sales stats from transactions
            if (Array.isArray(txns) && txns.length > 0) {
                const orderTxns = txns.filter(t => t.type === 'order' && t.status === 'complete' && (typeof t.signed === 'number' ? t.signed > 0 : true));
                if (orderTxns.length > 0) {
                    const rev = {};
                    for (const t of orderTxns) {
                        let cur = normCur(t.currency);
                        let val = 0;
                        if (typeof t.signed === 'number' && !isNaN(t.signed)) {
                            val = t.signed > 0 ? t.signed : 0;
                        } else if (typeof t.amount === 'number' && !isNaN(t.amount)) {
                            val = t.amount > 0 ? t.amount : 0;
                        } else if (t.amount) {
                            val = parseFloat(String(t.amount).replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
                        }
                        if (val > 0) {
                            rev[cur] = (rev[cur] || 0) + val;
                        }
                    }
                    const revEntries = Object.entries(rev).filter(([_, v]) => v > 0);
                    revEntries.sort((a, b) => (a[0] === 'RUB' ? -1 : b[0] === 'RUB' ? 1 : 0));
                    const revStr = revEntries.map(([c, v]) => {
                        const formatted = v % 1 === 0 ? v.toLocaleString('ru-RU') : (Math.round(v * 100) / 100).toLocaleString('ru-RU');
                        return formatted + ' ' + (SYM[c] || c);
                    }).join(' · ') || '0 ₽';
                    chrome.storage.local.set({
                        foxen_cached_sales_stat: {
                            count: orderTxns.length,
                            revenue: revStr
                        }
                    });
                }
            }
        } catch (_) {}
    }
    function showLoading() {
        const host = document.getElementById('fxn-fin-root');
        if (host) host.innerHTML = `<div class="fxn-fin-loading"><div class="fxn-fin-spin"></div>
            Собираем историю операций с FunPay…<div id="fxn-fin-count" style="margin-top:6px;font-size:12px;"></div></div>`;
    }

    async function load(forceUpdate) {
        ensureStyles();
        _txns = await FPTFinanceDB.getAllAsArray();
        const hasZeros = _txns.length > 0 && _txns.every(t => (t.amount === 0 || !t.amount) && (t.signed === 0 || !t.signed));
        if (forceUpdate || _txns.length === 0 || hasZeros) {
            showLoading();
            // живой счётчик
            const tick = setInterval(async () => {
                try {
                    const st = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(['foxenFinanceCount', 'foxenFinanceCollecting']);
                    const el = document.getElementById('fxn-fin-count');
                    if (el && st.foxenFinanceCount) el.textContent = `Загружено: ${st.foxenFinanceCount}`;
                    if (st.foxenFinanceCollecting === false) clearInterval(tick);
                } catch (_) { clearInterval(tick); }
            }, 600);
            await FPTFinanceDB.update();
            clearInterval(tick);
            _txns = await FPTFinanceDB.getAllAsArray();
        }
        render();
    }

    function mount() {
        if (document.getElementById('fxn-fin')) return;
        const anchor = document.querySelector('.tc-finance') || document.querySelector('.page-content-full');
        if (!anchor) return;
        ensureStyles();
        const block = document.createElement('div');
        block.id = 'fxn-fin';
        block.className = 'fxn-fin';
        block.innerHTML = `
            <div class="fxn-fin-head">
                <h2>Статистика финансов</h2>
                <span id="fxn-fin-cur-slot" class="fxn-fin-cur-slot"></span>
                <select class="fxn-fin-period" id="fxn-fin-period">
                    <option value="all">Всё время</option>
                    <option value="today">Сегодня</option>
                    <option value="7d">7 дней</option>
                    <option value="30d">30 дней</option>
                    <option value="90d">3 месяца</option>
                    <option value="365d">Год</option>
                </select>
                <button class="fxn-fin-btn" id="fxn-fin-refresh">Обновить</button>
            </div>
            <div id="fxn-fin-root"></div>`;
        // вставляем НАД таблицей операций
        const tableWrap = document.querySelector('.tc-finance');
        if (tableWrap && tableWrap.parentElement) {
            tableWrap.parentElement.insertBefore(block, tableWrap);
        } else {
            anchor.insertBefore(block, anchor.firstChild);
        }
        document.getElementById('fxn-fin-period').addEventListener('change', (e) => {
            _period = e.target.value; render();
        });
        document.getElementById('fxn-fin-refresh').addEventListener('click', async () => {
            try { await FPTFinanceDB.reset(); } catch (_) {}
            load(true);
        });
        if (window.FoxenCurrency && !window.__fxnFinCurrencyBound) {
            window.__fxnFinCurrencyBound = true;
            window.FoxenCurrency.onChange(() => {
                if (document.getElementById('fxn-fin-root')) render();
            });
        }
        load(false);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountIfEnabled);
    } else {
        mountIfEnabled();
    }
})();
