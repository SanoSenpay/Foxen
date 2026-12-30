// content/features/quick_lot_search.js
// Quick parallel positive + negative search over lots on profile & trade pages - no page reload needed

(function () {
    'use strict';

    const SEARCH_ICON_SVG = '<svg class="fxn-qls-pos-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const EXCLUDE_ICON_SVG = '<svg class="fxn-neg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';
    const EYE_OFF_ICON_SVG = '<svg class="fxn-neg-badge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

    function formatHiddenLotsLabel(count) {
        if (typeof window.__fxnFormatHiddenLotsLabel === 'function') {
            return window.__fxnFormatHiddenLotsLabel(count);
        }
        const n = Math.max(0, Math.floor(Number(count) || 0));
        const mod100 = n % 100;
        const mod10 = n % 10;
        let word = 'лотов';
        if (mod100 < 11 || mod100 > 14) {
            if (mod10 === 1) word = 'лот';
            else if (mod10 >= 2 && mod10 <= 4) word = 'лота';
        }
        return `Скрыто ${n} ${word}`;
    }

    let _searchInput = null;
    let _negInput = null;

    function normalizeText(str) {
        return String(str ?? '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
    }

    function fallbackParseNegativeTerms(raw) {
        const input = String(raw ?? '').trim();
        if (!input) return [];
        const terms = [];
        const seen = new Set();
        const pushTerm = (v) => {
            const norm = normalizeText(v);
            if (norm && !seen.has(norm)) {
                seen.add(norm);
                terms.push(norm);
            }
        };
        const hasQuotes = /["'«»„“”]/.test(input);
        const hasDelim = /[,;]/.test(input);
        if (!hasQuotes && !hasDelim) {
            pushTerm(input);
            return terms;
        }
        const quoteRe = /"([^"]+)"|'([^']+)'|«([^»]+)»|“([^”]+)”|„([^“”]+)[“”]/g;
        const remainder = input.replace(quoteRe, (_m, g1, g2, g3, g4, g5) => {
            pushTerm(g1 ?? g2 ?? g3 ?? g4 ?? g5 ?? '');
            return ' , ';
        });
        remainder.split(/[,;]+/).forEach(chunk => {
            const trimmed = chunk.trim();
            if (!trimmed) return;
            if (hasQuotes) trimmed.split(/\s+/).forEach(pushTerm);
            else pushTerm(trimmed);
        });
        return terms;
    }

    function parseNegativeTerms(raw) {
        if (typeof window.__fxnParseNegativeTerms === 'function') {
            return window.__fxnParseNegativeTerms(raw);
        }
        return fallbackParseNegativeTerms(raw);
    }

    function buildSearchBar(container) {
        if (container.querySelector('#fp-lot-search-bar')) return;

        const bar = document.createElement('div');
        bar.id = 'fp-lot-search-bar';
        bar.innerHTML = `
            <div class="fxn-qls-pos-wrap">
                ${SEARCH_ICON_SVG}
                <input type="text" id="fp-lot-search-input"
                    class="form-control fxn-qls-pos-input"
                    placeholder="Поиск по лотам…"
                    autocomplete="off"
                    spellcheck="false">
                <button type="button" class="fxn-qls-clear" id="fp-lot-search-clear" title="Очистить (Esc)" aria-label="Очистить поиск">×</button>
            </div>
            <div class="fxn-qls-neg-wrap">
                ${EXCLUDE_ICON_SVG}
                <input type="text" id="fp-lot-neg-input"
                    class="form-control fxn-qls-neg-input"
                    placeholder="Исключить слова…"
                    autocomplete="off"
                    spellcheck="false"
                    aria-label="Исключить слова из списка лотов">
                <div class="fxn-neg-controls">
                    <span class="fxn-neg-badge-wrap" id="fp-lot-neg-badge-wrap">
                        <span class="fxn-neg-badge" id="fp-lot-neg-badge" aria-live="polite" tabindex="0">${EYE_OFF_ICON_SVG}<span class="fxn-neg-badge-num" id="fp-lot-neg-badge-num"></span></span>
                        <span class="fxn-neg-badge-tooltip" id="fp-lot-neg-badge-tooltip" role="tooltip"></span>
                    </span>
                    <button type="button" class="fxn-neg-clear" id="fp-lot-neg-clear" title="Очистить (Esc)" aria-label="Очистить исключения">×</button>
                </div>
            </div>
            <span id="fp-lot-search-count"></span>
        `;
        container.prepend(bar);

        // Если есть заголовок "Предложения" с кнопками Выбрать/Поднять - ставим панель после него
        // (и после панели выбора #foxen-selection-controls, чтобы она открывалась между заголовком и поиском).
        const selControls = container.querySelector('#foxen-selection-controls.foxen-selection-controls-profile');
        const offersHeader = Array.from(container.querySelectorAll('h5.mb10.text-bold'))
            .find(h => h.textContent.trim() === 'Предложения' || h.textContent.trim() === 'Отзывы');
        if (selControls) selControls.insertAdjacentElement('afterend', bar);
        else if (offersHeader) offersHeader.insertAdjacentElement('afterend', bar);

        const countEl = bar.querySelector('#fp-lot-search-count');
        const existingOfferFilter = document.getElementById('fp-offer-filter');
        if (existingOfferFilter && existingOfferFilter.parentElement !== bar) {
            bar.insertBefore(existingOfferFilter, countEl);
        }

        _searchInput = bar.querySelector('#fp-lot-search-input');
        _negInput = bar.querySelector('#fp-lot-neg-input');
        const posWrap = bar.querySelector('.fxn-qls-pos-wrap');
        const posClear = bar.querySelector('#fp-lot-search-clear');
        const negWrap = bar.querySelector('.fxn-qls-neg-wrap');
        const negBadgeWrap = bar.querySelector('#fp-lot-neg-badge-wrap');
        const negBadge = bar.querySelector('#fp-lot-neg-badge');
        const negBadgeNum = bar.querySelector('#fp-lot-neg-badge-num');
        const negBadgeTooltip = bar.querySelector('#fp-lot-neg-badge-tooltip');
        const negClear = bar.querySelector('#fp-lot-neg-clear');

        const applyFilters = () => {
            const q = normalizeText(_searchInput.value);
            const negTerms = parseNegativeTerms(_negInput.value);
            let visible = 0;
            let negHidden = 0;
            const items = document.querySelectorAll('a.tc-item');
            const total = items.length;

            items.forEach(item => {
                const descEl = item.querySelector('.tc-desc-text, .tc-desc');
                const text = normalizeText((descEl?.textContent || item.textContent || ''));
                const passPos = !q || text.includes(q);
                const passNeg = negTerms.length === 0 || !negTerms.some(t => text.includes(t));

                item.style.display = passPos ? '' : 'none';
                item.classList.toggle('fxn-neg-hidden', !passNeg);

                if (passPos && !passNeg) negHidden++;
                if (passPos && passNeg) visible++;
            });

            // Hide entire .offer blocks if ALL their lots are hidden (dedicated class so autodlv filter composes cleanly)
            document.querySelectorAll('.offer').forEach(offerBlock => {
                if (!offerBlock.id) {
                    const lots = offerBlock.querySelectorAll('a.tc-item');
                    if (!lots.length) return;
                    const anyVisible = [...lots].some(l => l.style.display !== 'none' && !l.classList.contains('fxn-neg-hidden'));
                    offerBlock.classList.toggle('fxn-offer-search-hidden', !anyVisible);
                }
            });

            posWrap?.classList.toggle('has-value', _searchInput.value.trim().length > 0);
            negWrap.classList.toggle('has-value', _negInput.value.trim().length > 0);
            const showBadge = negTerms.length > 0 && negHidden > 0;
            const hiddenLabel = showBadge ? formatHiddenLotsLabel(negHidden) : '';
            negBadgeWrap?.classList.toggle('is-visible', showBadge);
            negBadge?.classList.toggle('is-visible', showBadge);
            if (negBadgeNum) negBadgeNum.textContent = showBadge ? String(negHidden) : '';
            if (negBadgeTooltip) negBadgeTooltip.textContent = hiddenLabel;
            if (negBadge) {
                if (showBadge) {
                    negBadge.setAttribute('aria-label', hiddenLabel);
                    negBadge.title = hiddenLabel;
                } else {
                    negBadge.removeAttribute('aria-label');
                    negBadge.removeAttribute('title');
                }
            }

            countEl.textContent = (q || negTerms.length > 0) ? `${visible} из ${total}` : '';
        };

        posClear?.addEventListener('click', (e) => {
            e.preventDefault();
            _searchInput.value = '';
            applyFilters();
            _searchInput.focus();
        });

        _searchInput.addEventListener('input', applyFilters);
        _negInput.addEventListener('input', applyFilters);

        _searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                _searchInput.value = '';
                applyFilters();
                _searchInput.blur();
            }
        });
        _negInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                _negInput.value = '';
                applyFilters();
                _negInput.blur();
            }
        });
        negClear?.addEventListener('click', (e) => {
            e.preventDefault();
            _negInput.value = '';
            applyFilters();
            _negInput.focus();
        });
    }

    function initQuickLotSearch() {
        const isOffersPage = window.location.pathname.includes('/users/') ||
            (window.location.pathname.includes('/lots/') && window.location.pathname.includes('/trade'));
        if (!isOffersPage) return;

        const attach = () => {
            const offerBlocks = document.querySelectorAll('.offer');
            if (offerBlocks.length) {
                const profileData = document.querySelector('.profile-data-container, #content .row');
                if (profileData) buildSearchBar(profileData);
            }
        };

        attach();
        new MutationObserver(attach)
            .observe(document.getElementById('content') || document.body, { childList: true, subtree: false });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initQuickLotSearch);
    } else {
        initQuickLotSearch();
    }
})();
