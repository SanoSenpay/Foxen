// content/features/inline_currency.js
// 1-клик сегментный переключатель валюты + встроенная полоса быстрого конвертера (без перекрытия графиков)
// и кликабельные пересчёты сумм на /orders/trade, /orders/ и /account/balance.

(function () {
    'use strict';

    const path = window.location.pathname;
    const isBalancePage = /^\/account\/balance\/?$/.test(path);
    const isSalesPage = /^\/orders\/trade\/?$/.test(path);
    const isPurchasesPage = /^\/orders\/?$/.test(path);
    if (!isBalancePage && !isSalesPage && !isPurchasesPage) return;

    const Cur = window.FoxenCurrency;
    if (!Cur) return;

    const PRIMARY_CODES = ['ORIG', 'RUB', 'USD', 'EUR'];
    const EXTRA_CODES = ['UAH', 'KZT', 'BYN', 'TRY', 'GBP', 'PLN'];
    const ALSO_PRIORITY = ['RUB', 'USD', 'EUR', 'UAH', 'KZT', 'BYN'];

    const CALC_ICON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 16V4m0 0-4 4m4-4 4 4"/><path d="M17 8v12m0 0-4-4m4 4 4-4"/></svg>';
    const CHEV_ICON_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    const SWAP_ICON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 7h12m0 0-3.5-3.5M20 7l-3.5 3.5"/><path d="M16 17H4m0 0 3.5 3.5M4 17l3.5-3.5"/></svg>';
    const REFRESH_ICON_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>';
    const COPY_ICON_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    const CHECK_ICON_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    const CLOSE_ICON_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

    let _controls = null;
    let _moreMenu = null;
    let _inlineBar = null;
    let _observer = null;
    let _annotTimer = null;
    let _lastEdited = 'from';
    let _calcInitialized = false;
    let _copyTimer = null;

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function parseInputNumber(val) {
        const cleaned = String(val || '')
            .replace(/[\s\u00A0\u202F]+/g, '')
            .replace(/,/g, '.')
            .replace(/[^\d.-]/g, '');
        if (!cleaned || cleaned === '-' || cleaned === '.') return NaN;
        const n = parseFloat(cleaned);
        return Number.isFinite(n) ? n : NaN;
    }

    function formatInputValue(n) {
        if (!Number.isFinite(n)) return '';
        const rounded = Math.abs(n) >= 1000 ? Math.round(n * 100) / 100 : Math.round(n * 10000) / 10000;
        const str = rounded.toFixed(Math.abs(rounded - Math.round(rounded)) < 0.005 ? 0 : 2);
        return str.replace(/\.00$/, '');
    }

    function formatAgeShort(updatedAt, apiDate, isLive) {
        if (!isLive || !updatedAt) return 'резервный курс';
        const diffMin = Math.max(0, Math.floor((Date.now() - updatedAt) / 60000));
        const age = diffMin < 1 ? 'сейчас' : (diffMin < 60 ? `${diffMin} мин назад` : `${Math.floor(diffMin / 60)} ч назад`);
        return apiDate ? `${apiDate} · ${age}` : age;
    }

    function detectPageBalanceSample() {
        const el = document.querySelector('.balances-value, .badge-balance, .user-link-balance');
        if (!el) return null;
        const raw = el.dataset?.fxnOrigBalance !== undefined ? el.dataset.fxnOrigBalance : el.textContent;
        const parsed = Cur.parseMoney(raw);
        if (!parsed || parsed.amount <= 0) return null;
        return { amount: parsed.amount, currency: parsed.currency };
    }

    // ── 1. Компактный 1-клик сегментный переключатель + кнопка конвертера ──
    function ensureControls() {
        if (_controls && document.body.contains(_controls)) return _controls;

        const wrap = document.createElement('div');
        wrap.id = 'fxn-cur-bar-wrap';
        wrap.className = 'fxn-cur-controls';

        const segButtons = PRIMARY_CODES.map(code => {
            const meta = Cur.getMeta(code);
            const label = code === 'ORIG' ? 'Ориг.' : meta.symbol;
            return `<button type="button" class="fxn-cur-seg-btn" data-cur-code="${esc(code)}" title="${esc(meta.label)}" aria-pressed="false">${esc(label)}</button>`;
        }).join('');

        wrap.innerHTML = `
            <div class="fxn-cur-seg" role="group" aria-label="Валюта отображения">
                ${segButtons}
                <div class="fxn-cur-more-wrap">
                    <button type="button" class="fxn-cur-seg-btn fxn-cur-more-btn" id="fxn-cur-more-btn" aria-haspopup="menu" aria-expanded="false" title="Другие валюты">
                        <span class="fxn-cur-more-label"></span>
                        <span class="fxn-cur-more-chev" aria-hidden="true">${CHEV_ICON_SVG}</span>
                    </button>
                </div>
            </div>
            <button type="button" class="fxn-cur-calc-toggle" id="fxn-cur-calc-toggle" aria-expanded="false" aria-controls="fxn-cur-inline-bar" title="Быстрый конвертер валют" aria-label="Быстрый конвертер валют">
                ${CALC_ICON_SVG}
            </button>
        `;

        // Клики по быстрым сегментам
        wrap.querySelectorAll('.fxn-cur-seg-btn[data-cur-code]').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.getAttribute('data-cur-code') || 'ORIG';
                Cur.setDisplayCurrency(code);
                closeMoreMenu();
                syncTargetSelect(code);
            });
        });

        // Кнопка "Ещё валюты"
        const moreBtn = wrap.querySelector('#fxn-cur-more-btn');
        moreBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (_moreMenu && _moreMenu.classList.contains('is-open')) {
                closeMoreMenu();
            } else {
                openMoreMenu(moreBtn);
            }
        });

        // Кнопка открытия/скрытия встроенной полосы конвертера
        const calcBtn = wrap.querySelector('#fxn-cur-calc-toggle');
        calcBtn.addEventListener('click', () => {
            if (isBarOpen()) closeConverter();
            else openConverter(calcBtn);
        });

        _controls = wrap;
        updateControlsUI();
        return wrap;
    }

    function syncTargetSelect(code) {
        if (!_inlineBar || code === 'ORIG') return;
        const selFrom = _inlineBar.querySelector('#fxn-cur-sel-from');
        const selTo = _inlineBar.querySelector('#fxn-cur-sel-to');
        if (!selTo || !Cur.CONVERTER_CODES.includes(code)) return;
        if (selFrom && selFrom.value === code) {
            selFrom.value = code === 'RUB' ? 'USD' : 'RUB';
        }
        selTo.value = code;
        recalc('from');
    }

    function updateControlsUI() {
        if (!_controls) return;
        const activeCur = Cur.getDisplayCurrency();
        const isExtra = EXTRA_CODES.includes(activeCur);

        _controls.querySelectorAll('.fxn-cur-seg-btn[data-cur-code]').forEach(btn => {
            const act = btn.getAttribute('data-cur-code') === activeCur;
            btn.classList.toggle('active', act);
            btn.setAttribute('aria-pressed', act ? 'true' : 'false');
        });

        const moreBtn = _controls.querySelector('#fxn-cur-more-btn');
        const moreLabel = _controls.querySelector('.fxn-cur-more-label');
        if (moreBtn) {
            moreBtn.classList.toggle('active', isExtra);
            moreBtn.setAttribute('aria-pressed', isExtra ? 'true' : 'false');
            if (moreLabel) moreLabel.textContent = isExtra ? Cur.getSymbol(activeCur) : '';
        }

        const calcBtn = _controls.querySelector('#fxn-cur-calc-toggle');
        if (calcBtn) {
            const open = isBarOpen();
            calcBtn.classList.toggle('active', open);
            calcBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }

        if (_moreMenu) {
            _moreMenu.querySelectorAll('.fxn-cur-more-item').forEach(item => {
                item.classList.toggle('active', item.getAttribute('data-cur-code') === activeCur);
            });
        }
    }

    // ── Компактное меню дополнительных валют (не перекрывает данные) ─────────
    function ensureMoreMenu() {
        if (_moreMenu && document.body.contains(_moreMenu)) return _moreMenu;
        const menu = document.createElement('div');
        menu.id = 'fxn-cur-more-menu';
        menu.className = 'fxn-cur-more-menu';
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', 'Дополнительные валюты');

        menu.innerHTML = EXTRA_CODES.map(code => {
            const meta = Cur.getMeta(code);
            return `<button type="button" class="fxn-cur-more-item" role="menuitem" data-cur-code="${esc(code)}">
                <span class="fxn-cur-more-sym">${esc(meta.symbol)}</span>
                <span class="fxn-cur-more-code">${esc(code)}</span>
                <span class="fxn-cur-more-name">${esc(meta.label)}</span>
            </button>`;
        }).join('');

        menu.querySelectorAll('.fxn-cur-more-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const code = item.getAttribute('data-cur-code');
                Cur.setDisplayCurrency(code);
                syncTargetSelect(code);
                closeMoreMenu();
            });
        });

        document.body.appendChild(menu);
        _moreMenu = menu;

        document.addEventListener('click', (e) => {
            if (!menu.classList.contains('is-open')) return;
            const btn = _controls?.querySelector('#fxn-cur-more-btn');
            if (menu.contains(e.target) || (btn && btn.contains(e.target))) return;
            closeMoreMenu();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && menu.classList.contains('is-open')) closeMoreMenu();
        });
        window.addEventListener('resize', () => {
            if (menu.classList.contains('is-open')) positionMoreMenu(_controls?.querySelector('#fxn-cur-more-btn'));
        }, { passive: true });
        window.addEventListener('scroll', () => {
            if (menu.classList.contains('is-open')) positionMoreMenu(_controls?.querySelector('#fxn-cur-more-btn'));
        }, { passive: true });

        return menu;
    }

    function positionMoreMenu(anchor) {
        if (!_moreMenu || !anchor) return;
        const r = anchor.getBoundingClientRect();
        const mw = _moreMenu.offsetWidth || 184;
        const mh = _moreMenu.offsetHeight || 220;
        const margin = 8;
        let top = r.bottom + 6;
        if (top + mh > window.innerHeight - margin && r.top - mh - 6 >= margin) {
            top = r.top - mh - 6;
        }
        let left = r.right - mw;
        if (left < margin) left = r.left;
        left = Math.max(margin, Math.min(left, window.innerWidth - mw - margin));
        _moreMenu.style.top = `${Math.round(top)}px`;
        _moreMenu.style.left = `${Math.round(left)}px`;
    }

    function openMoreMenu(anchor) {
        const menu = ensureMoreMenu();
        updateControlsUI();
        menu.classList.add('is-open');
        positionMoreMenu(anchor);
        anchor?.setAttribute('aria-expanded', 'true');
    }

    function closeMoreMenu() {
        if (!_moreMenu) return;
        _moreMenu.classList.remove('is-open');
        _controls?.querySelector('#fxn-cur-more-btn')?.setAttribute('aria-expanded', 'false');
    }

    // ── 2. Неблокирующая встроенная полоса быстрого конвертера ───────────────
    function findInlineBarMount() {
        if (isBalancePage) {
            const finHead = document.querySelector('.fxn-fin-head');
            if (finHead && finHead.parentElement) return { after: finHead };
            const balList = document.querySelector('.balances-list');
            if (balList && balList.parentElement) return { after: balList };
            const h1 = document.querySelector('.page-header h1, h1.page-header, h1');
            if (h1 && h1.parentElement) return { after: h1 };
            return null;
        }
        const toolbar = document.querySelector('.fp-stats-toolbar');
        if (toolbar && toolbar.parentElement) return { after: toolbar };
        return null;
    }

    function ensureInlineBar() {
        if (_inlineBar && document.body.contains(_inlineBar)) return _inlineBar;

        const bar = document.createElement('section');
        bar.id = 'fxn-cur-inline-bar';
        bar.className = 'fxn-cur-inline-bar';
        bar.setAttribute('aria-label', 'Быстрый конвертер валют');
        bar.hidden = true;

        const optsHtml = Cur.CONVERTER_CODES.map(code => {
            const meta = Cur.getMeta(code);
            return `<option value="${esc(code)}">${esc(code)}${meta.symbol && meta.symbol !== code ? ' ' + esc(meta.symbol) : ''}</option>`;
        }).join('');

        bar.innerHTML = `
            <div class="fxn-cur-inline-main">
                <div class="fxn-cur-field">
                    <input type="text" inputmode="decimal" class="fxn-cur-input" id="fxn-cur-in-from" placeholder="0" aria-label="Сумма в исходной валюте" autocomplete="off">
                    <select class="fxn-cur-select" id="fxn-cur-sel-from" aria-label="Исходная валюта">${optsHtml}</select>
                </div>
                <button type="button" class="fxn-cur-round-btn" id="fxn-cur-swap" aria-label="Поменять валюты местами" title="Поменять валюты местами">${SWAP_ICON_SVG}</button>
                <div class="fxn-cur-field">
                    <input type="text" inputmode="decimal" class="fxn-cur-input" id="fxn-cur-in-to" placeholder="0" aria-label="Сумма в целевой валюте" autocomplete="off">
                    <select class="fxn-cur-select" id="fxn-cur-sel-to" aria-label="Целевая валюта">${optsHtml}</select>
                </div>
                <button type="button" class="fxn-cur-round-btn fxn-cur-copy-btn" id="fxn-cur-copy" aria-label="Скопировать результат" title="Скопировать результат">${COPY_ICON_SVG}</button>
                <div class="fxn-cur-inline-meta">
                    <span class="fxn-cur-rate" id="fxn-cur-rate">—</span>
                    <span class="fxn-cur-age" id="fxn-cur-meta"></span>
                </div>
                <div class="fxn-cur-inline-actions">
                    <button type="button" class="fxn-cur-icon-btn" id="fxn-cur-refresh" aria-label="Обновить курсы валют" title="Обновить курсы валют">${REFRESH_ICON_SVG}</button>
                    <button type="button" class="fxn-cur-icon-btn" id="fxn-cur-close" aria-label="Скрыть конвертер" title="Скрыть конвертер">${CLOSE_ICON_SVG}</button>
                </div>
            </div>
            <div class="fxn-cur-also-row" id="fxn-cur-also" aria-label="Быстрые эквиваленты"></div>
            <span class="fxn-cur-sr-only" id="fxn-cur-status" role="status" aria-live="polite"></span>
        `;

        const mount = findInlineBarMount();
        if (mount && mount.after) mount.after.after(bar);
        else document.body.prepend(bar);

        const inFrom = bar.querySelector('#fxn-cur-in-from');
        const inTo = bar.querySelector('#fxn-cur-in-to');
        const selFrom = bar.querySelector('#fxn-cur-sel-from');
        const selTo = bar.querySelector('#fxn-cur-sel-to');
        const swapBtn = bar.querySelector('#fxn-cur-swap');
        const copyBtn = bar.querySelector('#fxn-cur-copy');
        const refreshBtn = bar.querySelector('#fxn-cur-refresh');
        const closeBtn = bar.querySelector('#fxn-cur-close');
        const statusEl = bar.querySelector('#fxn-cur-status');

        inFrom.addEventListener('input', () => { _lastEdited = 'from'; recalc('from'); });
        inTo.addEventListener('input', () => { _lastEdited = 'to'; recalc('to'); });
        selFrom.addEventListener('change', () => recalc(_lastEdited));
        selTo.addEventListener('change', () => recalc(_lastEdited));

        swapBtn.addEventListener('click', () => {
            const tmp = selFrom.value;
            selFrom.value = selTo.value;
            selTo.value = tmp;
            recalc('from');
        });

        copyBtn.addEventListener('click', async () => {
            const val = inTo.value.trim();
            if (!val) return;
            const text = `${val} ${Cur.getSymbol(selTo.value) || selTo.value}`.trim();
            try {
                await navigator.clipboard.writeText(text);
                copyBtn.innerHTML = CHECK_ICON_SVG;
                copyBtn.classList.add('is-copied');
                if (statusEl) statusEl.textContent = `Скопировано: ${text}`;
            } catch (_) {
                if (statusEl) statusEl.textContent = 'Не удалось скопировать';
            }
            if (_copyTimer) clearTimeout(_copyTimer);
            _copyTimer = setTimeout(() => {
                copyBtn.innerHTML = COPY_ICON_SVG;
                copyBtn.classList.remove('is-copied');
            }, 1200);
        });

        refreshBtn.addEventListener('click', async () => {
            refreshBtn.classList.add('is-spinning');
            refreshBtn.disabled = true;
            try {
                await Cur.ensureRates(true);
                syncInlineBarState();
            } finally {
                refreshBtn.classList.remove('is-spinning');
                refreshBtn.disabled = false;
            }
        });

        closeBtn.addEventListener('click', () => closeConverter());

        _inlineBar = bar;
        return bar;
    }

    function renderAlsoChips(baseAmount, baseCur, excludeCur) {
        const host = _inlineBar?.querySelector('#fxn-cur-also');
        if (!host) return;
        if (!Number.isFinite(baseAmount) || baseAmount <= 0) {
            host.innerHTML = '';
            return;
        }
        const codes = ALSO_PRIORITY.filter(c => c !== baseCur && c !== excludeCur).slice(0, 4);
        host.innerHTML = codes.map(code => {
            const conv = Cur.convert(baseAmount, baseCur, code);
            const txt = Cur.format(conv, code, { compact: true });
            return `<button type="button" class="fxn-cur-also-chip" data-copy-val="${esc(txt)}" title="Нажмите, чтобы скопировать">${esc(txt)}</button>`;
        }).join('');

        host.querySelectorAll('.fxn-cur-also-chip').forEach(chip => {
            chip.addEventListener('click', async () => {
                const txt = chip.getAttribute('data-copy-val') || '';
                if (!txt) return;
                try {
                    await navigator.clipboard.writeText(txt);
                    const prev = chip.textContent;
                    chip.textContent = `✓ ${prev}`;
                    chip.classList.add('is-copied');
                    setTimeout(() => {
                        chip.textContent = prev;
                        chip.classList.remove('is-copied');
                    }, 950);
                } catch (_) {}
            });
        });
    }

    function recalc(dir) {
        if (!_inlineBar) return;
        const inFrom = _inlineBar.querySelector('#fxn-cur-in-from');
        const inTo = _inlineBar.querySelector('#fxn-cur-in-to');
        const selFrom = _inlineBar.querySelector('#fxn-cur-sel-from');
        const selTo = _inlineBar.querySelector('#fxn-cur-sel-to');
        const rateEl = _inlineBar.querySelector('#fxn-cur-rate');
        if (!inFrom || !inTo || !selFrom || !selTo) return;

        const fromCur = selFrom.value || 'USD';
        const toCur = selTo.value || 'RUB';
        if (rateEl) rateEl.textContent = Cur.formatRateText(fromCur, toCur);

        if (dir === 'to') {
            const val = parseInputNumber(inTo.value);
            if (!Number.isFinite(val)) {
                inFrom.value = '';
                renderAlsoChips(NaN, fromCur, toCur);
                return;
            }
            const conv = Cur.convert(val, toCur, fromCur);
            inFrom.value = formatInputValue(conv);
            renderAlsoChips(val, toCur, fromCur);
        } else {
            const val = parseInputNumber(inFrom.value);
            if (!Number.isFinite(val)) {
                inTo.value = '';
                renderAlsoChips(NaN, fromCur, toCur);
                return;
            }
            const conv = Cur.convert(val, fromCur, toCur);
            inTo.value = formatInputValue(conv);
            renderAlsoChips(val, fromCur, toCur);
        }
    }

    function syncInlineBarState() {
        if (!_inlineBar) return;
        const st = Cur.getState();
        const metaEl = _inlineBar.querySelector('#fxn-cur-meta');
        if (metaEl) metaEl.textContent = formatAgeShort(st.updatedAt, st.apiDate, st.isLive);
        recalc(_lastEdited);
    }

    function isBarOpen() {
        return !!(_inlineBar && !_inlineBar.hidden && _inlineBar.classList.contains('is-open'));
    }

    function openConverter(anchorEl, prefill) {
        const bar = ensureInlineBar();
        const mount = findInlineBarMount();
        if (mount && mount.after && bar.previousElementSibling !== mount.after) {
            mount.after.after(bar);
        }

        const inFrom = bar.querySelector('#fxn-cur-in-from');
        const selFrom = bar.querySelector('#fxn-cur-sel-from');
        const selTo = bar.querySelector('#fxn-cur-sel-to');

        if (prefill && Number.isFinite(prefill.amount)) {
            selFrom.value = Cur.CONVERTER_CODES.includes(prefill.fromCur) ? prefill.fromCur : 'RUB';
            const target = prefill.toCur && prefill.toCur !== 'ORIG'
                ? prefill.toCur
                : (selFrom.value === 'RUB' ? 'USD' : 'RUB');
            selTo.value = Cur.CONVERTER_CODES.includes(target) ? target : 'RUB';
            if (selTo.value === selFrom.value) selTo.value = selFrom.value === 'RUB' ? 'USD' : 'RUB';
            inFrom.value = formatInputValue(prefill.amount);
            _lastEdited = 'from';
            _calcInitialized = true;
        } else if (!_calcInitialized) {
            const sample = isBalancePage ? detectPageBalanceSample() : null;
            const displayCur = Cur.getDisplayCurrency();
            if (sample) {
                selFrom.value = Cur.CONVERTER_CODES.includes(sample.currency) ? sample.currency : 'RUB';
                inFrom.value = formatInputValue(sample.amount);
            } else {
                selFrom.value = displayCur === 'USD' ? 'RUB' : 'USD';
                inFrom.value = '100';
            }
            const defaultTo = displayCur !== 'ORIG' && displayCur !== selFrom.value
                ? displayCur
                : (selFrom.value === 'RUB' ? 'USD' : 'RUB');
            selTo.value = Cur.CONVERTER_CODES.includes(defaultTo) ? defaultTo : 'RUB';
            _lastEdited = 'from';
            _calcInitialized = true;
        }

        bar.hidden = false;
        bar.classList.remove('is-open');
        void bar.offsetWidth; // перезапускаем анимацию при повторном открытии
        bar.classList.add('is-open');

        syncInlineBarState();
        updateControlsUI();
        Cur.ensureRates(false);

        if (prefill && anchorEl && anchorEl !== _controls?.querySelector('#fxn-cur-calc-toggle')) {
            try {
                const r = bar.getBoundingClientRect();
                if (r.top < 0 || r.bottom > window.innerHeight) {
                    bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            } catch (_) {}
        }
    }

    function closeConverter() {
        if (!_inlineBar) return;
        _inlineBar.classList.remove('is-open');
        _inlineBar.hidden = true;
        updateControlsUI();
    }

    // ── Монтирование переключателя ───────────────────────────────────────────
    function mountTrigger() {
        if (isSalesPage || isPurchasesPage) {
            const header = document.querySelector('.fp-stats-header');
            const modebar = document.getElementById('fpTools-stats-modebar');
            if (header && modebar) {
                const el = ensureControls();
                el.classList.remove('fxn-cur-controls-standalone');
                if (el.parentElement !== header || el.nextElementSibling !== modebar) {
                    header.insertBefore(el, modebar);
                }
                return true;
            }
            const leftBar = document.querySelector('.fp-stats-toolbar-left');
            if (!leftBar) return false;
            const el = ensureControls();
            el.classList.remove('fxn-cur-controls-standalone');
            if (el.parentElement !== leftBar) {
                const lotWrap = leftBar.querySelector('#fpTools-lot-combobox-wrap');
                if (lotWrap) lotWrap.after(el);
                else leftBar.appendChild(el);
            }
            return true;
        }

        if (isBalancePage) {
            const slot = document.getElementById('fxn-fin-cur-slot');
            if (slot) {
                const el = ensureControls();
                el.classList.remove('fxn-cur-controls-standalone');
                if (el.parentElement !== slot) slot.appendChild(el);
                return true;
            }
            const finPeriod = document.getElementById('fxn-fin-period');
            if (finPeriod && finPeriod.parentElement) {
                const el = ensureControls();
                el.classList.remove('fxn-cur-controls-standalone');
                if (el.parentElement !== finPeriod.parentElement) {
                    finPeriod.parentElement.insertBefore(el, finPeriod);
                }
                return true;
            }
        }
        return false;
    }

    function mountBalanceFallbackTrigger() {
        if (!isBalancePage || document.getElementById('fxn-cur-bar-wrap')) return;
        const host = document.querySelector('.balances-list')
            || document.querySelector('.page-header h1, h1.page-header, h1');
        if (!host) return;
        const el = ensureControls();
        el.classList.add('fxn-cur-controls-standalone');
        if (host.classList.contains('balances-list')) {
            host.appendChild(el);
        } else if (host.parentElement) {
            host.parentElement.insertBefore(el, host.nextSibling);
        }
    }

    // ── Аннотации таблиц и баланса (без изменения оригинального текста FunPay) ──
    function getRawTextWithoutFoxen(el) {
        if (!el) return '';
        if (el.dataset?.fxnOrigBalance !== undefined) return el.dataset.fxnOrigBalance;
        let text = '';
        el.childNodes.forEach(node => {
            if (node.nodeType === Node.TEXT_NODE) {
                text += node.nodeValue || '';
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const child = node;
                if (child.classList.contains('fxn-cur-row-sub') || child.classList.contains('fxn-cur-balance-badge')) return;
                text += ' ' + (child.textContent || '');
            }
        });
        return text.trim();
    }

    function bindQuickOpen(badge, parsed) {
        badge.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            openConverter(badge, {
                amount: parsed.amount,
                fromCur: parsed.currency,
                toCur: Cur.getDisplayCurrency()
            });
        };
        badge.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                openConverter(badge, {
                    amount: parsed.amount,
                    fromCur: parsed.currency,
                    toCur: Cur.getDisplayCurrency()
                });
            }
        };
    }

    function annotateBalanceHeader() {
        if (!isBalancePage) return;
        const displayCur = Cur.getDisplayCurrency();
        document.querySelectorAll('.balances-value').forEach(el => {
            const next = el.nextElementSibling;
            const existing = (next && next.classList.contains('fxn-cur-balance-badge')) ? next : null;
            const isMasked = /\?/.test(el.textContent || '');
            if (displayCur === 'ORIG' || isMasked) {
                if (existing) existing.remove();
                return;
            }

            const parsed = Cur.parseMoney(getRawTextWithoutFoxen(el));
            if (!parsed || parsed.currency === displayCur) {
                if (existing) existing.remove();
                return;
            }

            const converted = Cur.convert(parsed.amount, parsed.currency, displayCur) * parsed.sign;
            const formatted = `≈ ${Cur.format(converted, displayCur, { compact: true })}`;
            const badge = existing || document.createElement('button');
            if (!existing) {
                badge.type = 'button';
                badge.className = 'fxn-cur-balance-badge';
                badge.title = 'Нажмите, чтобы открыть в конвертере';
                el.after(badge);
            }
            if (badge.textContent !== formatted) badge.textContent = formatted;
            bindQuickOpen(badge, parsed);
        });
    }

    function annotateTablePrices() {
        const displayCur = Cur.getDisplayCurrency();
        const selector = isBalancePage
            ? '.tc-finance .tc-item .tc-price'
            : '.orders-table .tc-item .tc-price';
        document.querySelectorAll(selector).forEach(cell => {
            const existing = cell.querySelector('.fxn-cur-row-sub');
            if (displayCur === 'ORIG') {
                if (existing) existing.remove();
                return;
            }

            const raw = getRawTextWithoutFoxen(cell);
            const parsed = Cur.parseMoney(raw);
            if (!parsed || parsed.currency === displayCur) {
                if (existing) existing.remove();
                return;
            }

            const converted = Cur.convert(parsed.amount, parsed.currency, displayCur);
            const signPrefix = isBalancePage ? (parsed.sign < 0 ? '−' : (/\+/.test(raw) ? '+' : '')) : '';
            const label = `≈ ${signPrefix}${Cur.format(converted, displayCur, { compact: true })}`;

            const badge = existing || document.createElement('span');
            if (!existing) {
                badge.className = 'fxn-cur-row-sub';
                badge.setAttribute('role', 'button');
                badge.setAttribute('tabindex', '0');
                badge.title = 'Нажмите, чтобы открыть в конвертере';
                cell.appendChild(badge);
            }
            if (badge.textContent !== label) badge.textContent = label;
            bindQuickOpen(badge, parsed);
        });
    }

    function annotateAll() {
        annotateBalanceHeader();
        annotateTablePrices();
    }

    function scheduleAnnotate() {
        if (_annotTimer) return;
        _annotTimer = setTimeout(() => {
            _annotTimer = null;
            mountTrigger();
            annotateAll();
        }, 180);
    }

    function setupObserver() {
        if (_observer) return;
        const target = document.querySelector('.orders-table')
            || document.querySelector('.tc-finance')
            || document.getElementById('content')
            || document.body;
        if (!target) return;

        _observer = new MutationObserver((mutations) => {
            let relevant = false;
            for (const m of mutations) {
                const t = m.target;
                if (t && t.nodeType === Node.ELEMENT_NODE && (
                    t.classList?.contains('fxn-cur-row-sub') ||
                    t.classList?.contains('fxn-cur-balance-badge') ||
                    t.closest?.('#fxn-cur-inline-bar') ||
                    t.closest?.('#fxn-cur-more-menu')
                )) continue;
                relevant = true;
                break;
            }
            if (relevant) scheduleAnnotate();
        });
        _observer.observe(target, { childList: true, subtree: true });
    }

    function init() {
        Cur.onChange(() => {
            updateControlsUI();
            if (isBarOpen()) syncInlineBarState();
            annotateAll();
        });

        let tries = 0;
        const tryMount = () => {
            tries++;
            const mounted = mountTrigger();
            annotateAll();
            if (mounted) {
                setupObserver();
                return;
            }
            if (tries < 20) {
                setTimeout(tryMount, 200);
            } else {
                if (isBalancePage) mountBalanceFallbackTrigger();
                setupObserver();
            }
        };
        tryMount();

        if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
            chrome.storage.onChanged.addListener((changes, area) => {
                if (area === 'local' && changes.hideBalance) {
                    setTimeout(annotateBalanceHeader, 80);
                }
            });
        }
    }

    window.FoxenInlineCurrency = {
        openConverter,
        closeConverter,
        refreshAnnotations: annotateAll,
        mountTrigger
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
