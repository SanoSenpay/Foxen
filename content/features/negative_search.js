// content/features/negative_search.js
// Универсальный классификатор панели фильтров FunPay + отрицательный поиск
// с поддержкой фраз в кавычках, списков через запятую и параллельной работы с основным поиском.

(function () {
    'use strict';

    const EXCLUDE_ICON_SVG = '<svg class="fxn-neg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';
    const EYE_OFF_ICON_SVG = '<svg class="fxn-neg-badge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

    let _negativeInput = null;
    let _negativeGroup = null;
    let _negativeBadgeWrap = null;
    let _negativeBadge = null;
    let _negativeBadgeNum = null;
    let _negativeBadgeTooltip = null;
    let _filterTimer = null;
    let _classifyTimer = null;
    let _tableObserver = null;
    let _filtersObserver = null;

    function formatHiddenLotsLabel(count) {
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

    function normalizeSearchText(str) {
        return String(str ?? '')
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function parseNegativeTerms(raw) {
        const input = String(raw ?? '').trim();
        if (!input) return [];

        const terms = [];
        const seen = new Set();
        const pushTerm = (val) => {
            const norm = normalizeSearchText(val);
            if (norm && !seen.has(norm)) {
                seen.add(norm);
                terms.push(norm);
            }
        };

        const hasQuotes = /["'«»„“”]/.test(input);
        const hasDelim = /[,;]/.test(input);

        if (!hasQuotes && !hasDelim) {
            // Single word or unquoted phrase (e.g. "awp" or "гамбит королевы")
            pushTerm(input);
            return terms;
        }

        // Extract quoted phrases first
        const quoteRe = /"([^"]+)"|'([^']+)'|«([^»]+)»|“([^”]+)”|„([^“”]+)[“”]/g;
        const remainder = input.replace(quoteRe, (_match, g1, g2, g3, g4, g5) => {
            pushTerm(g1 ?? g2 ?? g3 ?? g4 ?? g5 ?? '');
            return ' , ';
        });

        // Parse remaining unquoted parts
        const chunks = remainder.split(/[,;]+/);
        chunks.forEach(chunk => {
            const trimmed = chunk.trim();
            if (!trimmed) return;
            if (hasQuotes) {
                // Mixed quotes + loose words: split unquoted tokens by whitespace
                trimmed.split(/\s+/).forEach(pushTerm);
            } else {
                // Comma/semicolon separated phrases: keep internal spaces intact
                pushTerm(trimmed);
            }
        });

        return terms;
    }

    function matchesNegativeTerms(itemText, terms) {
        if (!Array.isArray(terms) || terms.length === 0) return false;
        const norm = normalizeSearchText(itemText);
        if (!norm) return false;
        return terms.some(term => norm.includes(term));
    }

    if (typeof window !== 'undefined') {
        window.__fxnParseNegativeTerms = parseNegativeTerms;
        window.__fxnMatchesNegativeTerms = matchesNegativeTerms;
        window.__fxnFormatHiddenLotsLabel = formatHiddenLotsLabel;
    }

    function getRowSearchText(item) {
        if (!item) return '';
        const parts = [];
        const nodes = item.querySelectorAll('.tc-desc-text, .tc-desc, .tc-server, .tc-side, .media-user-name');
        if (nodes && nodes.length) {
            nodes.forEach(n => {
                const t = n.textContent;
                if (t) parts.push(t);
            });
        }
        return parts.length ? parts.join(' ') : (item.textContent || '');
    }

    function isHiddenByFunPay(item) {
        if (!item) return false;
        if (item.classList?.contains('hidden')) return true;
        if (item.style && item.style.display === 'none') return true;
        return false;
    }

    function classifyShowcaseFilters(root) {
        const container = root || document.querySelector('.showcase-filters');
        if (!container) return 0;

        const form = container.querySelector('form') || container;
        const candidates = form.querySelectorAll('.form-group, .lot-field');
        let classified = 0;

        candidates.forEach(el => {
            if (el.classList?.contains('lot-fields')) return;
            let kind = 'other';
            if (el.id === 'fp-negative-search-group' || el.querySelector?.('#fp-negative-search-input')) {
                kind = 'negative';
            } else if (el.querySelector?.('.lot-field-radio-box')) {
                kind = 'radio';
            } else if (el.querySelector?.('.lot-field-range-box, .lot-field-range') || (el.querySelectorAll?.('input[type="text"], input[type="number"], input:not([type])')?.length >= 2 && !el.querySelector?.('#fp-negative-search-input'))) {
                kind = 'range';
            } else if (el.querySelector?.('.form-control-box.switch, input[type="checkbox"]')) {
                kind = 'switch';
            } else if (el.classList?.contains('has-feedback') || el.querySelector?.('input[name="desc"], .showcase-filter-input.showcase-filter-text, input[name="query"], .form-group.has-feedback input[type="text"], .form-group.has-feedback input:not([type])')) {
                kind = 'search';
            } else if (el.querySelector?.('select, .bootstrap-select')) {
                kind = 'select';
            }

            if (el.dataset) {
                if (el.dataset.fxnFilterKind !== kind) {
                    el.dataset.fxnFilterKind = kind;
                }
            } else if (el.setAttribute) {
                el.setAttribute('data-fxn-filter-kind', kind);
            }
            classified++;
        });

        return classified;
    }

    if (typeof window !== 'undefined') {
        window.__fxnClassifyShowcaseFilters = classifyShowcaseFilters;
    }

    function runNegativeFilter() {
        const raw = _negativeInput ? _negativeInput.value : '';
        const terms = parseNegativeTerms(raw);
        let hiddenEligible = 0;

        const scope = document.querySelectorAll('.tc .tc-item, .showcase-table .tc-item, a.tc-item');
        scope.forEach(item => {
            const shouldHide = terms.length > 0 && matchesNegativeTerms(getRowSearchText(item), terms);
            item.classList.toggle('fxn-neg-hidden', shouldHide);
            if (shouldHide && !isHiddenByFunPay(item)) {
                hiddenEligible++;
            }
        });

        if (_negativeGroup) {
            _negativeGroup.classList.toggle('has-value', raw.trim().length > 0);
        }
        const showBadge = terms.length > 0 && hiddenEligible > 0;
        const hiddenLabel = showBadge ? formatHiddenLotsLabel(hiddenEligible) : '';
        if (_negativeBadgeWrap) {
            _negativeBadgeWrap.classList.toggle('is-visible', showBadge);
        }
        if (_negativeBadgeNum) {
            _negativeBadgeNum.textContent = showBadge ? String(hiddenEligible) : '';
        }
        if (_negativeBadge) {
            _negativeBadge.classList.toggle('is-visible', showBadge);
            if (showBadge) {
                _negativeBadge.setAttribute('aria-label', hiddenLabel);
                _negativeBadge.title = hiddenLabel;
            } else {
                _negativeBadge.removeAttribute('aria-label');
                _negativeBadge.removeAttribute('title');
            }
        }
        if (_negativeBadgeTooltip) {
            _negativeBadgeTooltip.textContent = hiddenLabel;
        }

        return { terms, hiddenEligible };
    }

    function scheduleNegativeFilter(delay = 80) {
        clearTimeout(_filterTimer);
        _filterTimer = setTimeout(runNegativeFilter, delay);
    }

    function attachTableObserver() {
        if (_tableObserver) return;
        const table = document.querySelector('.showcase-table, .tc');
        if (!table) return;
        _tableObserver = new MutationObserver(() => {
            if (_negativeInput && _negativeInput.value.trim()) {
                scheduleNegativeFilter(60);
            }
        });
        _tableObserver.observe(table, { childList: true });
    }

    function attachFiltersListeners(filtersRoot) {
        if (!filtersRoot || filtersRoot.dataset.fxnNegWired === 'true') return;
        filtersRoot.dataset.fxnNegWired = 'true';

        // Re-evaluate hidden count right after FunPay's own filters run
        const onNativeFilter = (e) => {
            if (e.target && e.target.id === 'fp-negative-search-input') return;
            if (_negativeInput && _negativeInput.value.trim()) {
                scheduleNegativeFilter(120);
            }
        };
        filtersRoot.addEventListener('input', onNativeFilter, true);
        filtersRoot.addEventListener('change', onNativeFilter, true);
        filtersRoot.addEventListener('click', (e) => {
            if (e.target?.closest?.('.lot-field-radio-box button, .form-control-box.switch')) {
                onNativeFilter(e);
            }
        }, true);

        if (!_filtersObserver) {
            _filtersObserver = new MutationObserver(() => {
                clearTimeout(_classifyTimer);
                _classifyTimer = setTimeout(() => {
                    classifyShowcaseFilters(filtersRoot);
                    if (!document.getElementById('fp-negative-search-group')) {
                        buildNegativeSearchBar();
                    }
                }, 60);
            });
            _filtersObserver.observe(filtersRoot, { childList: true, subtree: true });
        }
    }

    function buildNegativeSearchBar() {
        const filtersRoot = document.querySelector('.showcase-filters');
        if (!filtersRoot) return;

        classifyShowcaseFilters(filtersRoot);
        attachFiltersListeners(filtersRoot);
        attachTableObserver();

        if (document.getElementById('fp-negative-search-group')) return;

        const targetInput = filtersRoot.querySelector('input[name="desc"]')
            || filtersRoot.querySelector('.showcase-filter-input.showcase-filter-text')
            || filtersRoot.querySelector('input[name="query"]')
            || filtersRoot.querySelector('.form-group.has-feedback input[type="text"]')
            || filtersRoot.querySelector('.form-group.has-feedback input:not([type])');
        const form = filtersRoot.querySelector('form') || filtersRoot;
        if (!targetInput && !form) return;

        const group = document.createElement('div');
        group.id = 'fp-negative-search-group';
        group.className = 'form-group fxn-neg-group';
        group.dataset.fxnFilterKind = 'negative';
        group.innerHTML = `
            ${EXCLUDE_ICON_SVG}
            <input type="text" id="fp-negative-search-input" class="form-control fxn-neg-input" placeholder="Исключить слова…" autocomplete="off" spellcheck="false" aria-label="Исключить слова из списка лотов">
            <div class="fxn-neg-controls">
                <span class="fxn-neg-badge-wrap">
                    <span class="fxn-neg-badge" aria-live="polite" tabindex="0">${EYE_OFF_ICON_SVG}<span class="fxn-neg-badge-num"></span></span>
                    <span class="fxn-neg-badge-tooltip" role="tooltip"></span>
                </span>
                <button type="button" class="fxn-neg-clear" title="Очистить (Esc)" aria-label="Очистить исключения">×</button>
                <span class="fxn-neg-help-wrap">
                    <button type="button" class="fxn-neg-help" aria-label="Подсказка по отрицательному поиску">?</button>
                    <span class="fxn-neg-tooltip" role="tooltip">Работает параллельно с основным поиском. Скрывает лоты с указанными словами или фразами.<br><br>Разделяй разные фильтры запятой, а фразы можно брать в кавычки:<br><b>"гамбит королевы", азимов</b></span>
                </span>
            </div>
        `;

        const searchGroup = targetInput?.closest?.('.form-group');
        if (searchGroup && searchGroup.parentElement) {
            searchGroup.insertAdjacentElement('afterend', group);
        } else {
            form.appendChild(group);
        }

        _negativeGroup = group;
        _negativeInput = group.querySelector('#fp-negative-search-input');
        _negativeBadgeWrap = group.querySelector('.fxn-neg-badge-wrap');
        _negativeBadge = group.querySelector('.fxn-neg-badge');
        _negativeBadgeNum = group.querySelector('.fxn-neg-badge-num');
        _negativeBadgeTooltip = group.querySelector('.fxn-neg-badge-tooltip');
        const clearBtn = group.querySelector('.fxn-neg-clear');

        _negativeInput.addEventListener('input', () => {
            group.classList.toggle('has-value', _negativeInput.value.trim().length > 0);
            scheduleNegativeFilter(100);
        });

        _negativeInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && _negativeInput.value) {
                e.preventDefault();
                e.stopPropagation();
                _negativeInput.value = '';
                runNegativeFilter();
            }
        });

        clearBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            _negativeInput.value = '';
            runNegativeFilter();
            _negativeInput.focus();
        });
    }

    function init() {
        buildNegativeSearchBar();

        let initTimer = null;
        const initObserver = new MutationObserver(() => {
            if (document.querySelector('.showcase-filters')) {
                clearTimeout(initTimer);
                initTimer = setTimeout(buildNegativeSearchBar, 80);
            }
        });
        initObserver.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
