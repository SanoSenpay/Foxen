// content/features/ui_enhancements.js

// Foxen: Выбранный лот для детальной фильтрации статистики
let _fxnSelectedLot = null;
let _fxnFilterTable = false;
let _fxnCachedLots = [];

window.fxnGetSelectedLot = function () { return _fxnSelectedLot; };
window.fxnSetSelectedLot = function (lot) {
    _fxnSelectedLot = lot && lot.trim() ? lot.trim() : null;
    if (typeof window.fxnOnLotChanged === 'function') {
        window.fxnOnLotChanged(_fxnSelectedLot);
    }
};
window.fxnGetFilterTable = function () { return _fxnFilterTable; };
window.fxnSetFilterTable = function (val) {
    _fxnFilterTable = !!val;
    if (typeof window.fxnApplyPageTableFilter === 'function') {
        window.fxnApplyPageTableFilter(_fxnSelectedLot, _fxnFilterTable);
    }
};

function _fxnEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
}

// Foxen: конфиг источника статистики. По умолчанию — продажи.
// На странице покупок (/orders/) purchases.js переопределяет window.fxnStatsCfg.
function _fxnCfg() {
    return window.fxnStatsCfg || {
        updateAction: 'updateSales',
        resetAction: 'resetSalesStorage',
        collectingKey: 'foxenSalesCollecting',
        lastUpdateKey: 'foxenSalesLastUpdate',
        pathMatch: '/orders/trade',
        title: 'Статистика продаж',
        totalMoneyLabel: 'Всего заработано',
        uniquePartyLabel: 'Уникальных покупателей',
        topPartyLabel: 'Самый активный покупатель:',
        dynamicsTitle: 'Динамика продаж',
        loadingTitle: 'Загружаем продажи…'
    };
}

function _setResetBtnState(btn, loading) {
    if (!btn) return;
    btn.disabled = !!loading;
    btn.classList.toggle('is-loading', !!loading);
    const label = btn.querySelector('.fp-reset-label');
    if (label) {
        label.textContent = loading ? 'Обновление...' : 'Обновить';
    } else {
        btn.textContent = loading ? 'Обновление...' : 'Обновить';
    }
    const ico = btn.querySelector('.material-symbols-rounded');
    if (ico) ico.classList.toggle('is-spinning', !!loading);
}

function getStatsBlockHTML() {
    return `
    <div class="foxen-stats-container">
        <div class="fp-stats-header">
            <div class="fp-stats-title-group">
                <span class="fp-stats-title-icon" aria-hidden="true">
                    <span class="material-symbols-rounded">trending_up</span>
                </span>
                <h1>${_fxnCfg().title}</h1>
            </div>
            <div class="fp-stats-modebar" id="fpTools-stats-modebar" role="tablist" aria-label="Режимы статистики">
                <button type="button" role="tab" aria-selected="true" class="fp-stats-mode-btn active" data-mode="cards"><span class="material-symbols-rounded" aria-hidden="true">dashboard</span><span>Карточки</span></button>
                <button type="button" role="tab" aria-selected="false" class="fp-stats-mode-btn" data-mode="charts"><span class="material-symbols-rounded" aria-hidden="true">show_chart</span><span>Графики</span></button>
                <button type="button" role="tab" aria-selected="false" class="fp-stats-mode-btn" data-mode="diagrams"><span class="material-symbols-rounded" aria-hidden="true">pie_chart</span><span>Диаграммы</span></button>
                <button type="button" role="tab" aria-selected="false" class="fp-stats-mode-btn" data-mode="detailed"><span class="material-symbols-rounded" aria-hidden="true">table_rows</span><span>Детально</span></button>
                <button type="button" role="tab" aria-selected="false" class="fp-stats-mode-btn" data-mode="full"><span class="material-symbols-rounded" aria-hidden="true">apps</span><span>Полный</span></button>
            </div>
        </div>

        <div class="fp-stats-toolbar" role="toolbar" aria-label="Фильтры и действия статистики">
            <div class="fp-stats-toolbar-left" role="group" aria-label="Период и фильтры">
                <div class="fp-period-pills" role="group" aria-label="Быстрый выбор периода">
                    <button type="button" class="fp-pill-btn fp-period-pill" data-period="7d" aria-pressed="false">7 дней</button>
                    <button type="button" class="fp-pill-btn fp-period-pill" data-period="30d" aria-pressed="false">30 дней</button>
                    <button type="button" class="fp-pill-btn fp-period-pill" data-period="all" aria-pressed="false">Всё время</button>
                </div>

                <select class="fp-pill-select" id="fpTools-stats-period" aria-label="Выбор периода">
                    <option value="today">Сегодня</option>
                    <option value="yesterday">Вчера</option>
                    <option value="24h">24 часа</option>
                    <option value="7d">7 дней</option>
                    <option value="30d">30 дней</option>
                    <option value="90d">90 дней</option>
                    <option value="365d">За год</option>
                    <option value="all">Всё время</option>
                </select>

                <button type="button" class="fp-pill-btn fp-stats-filter-toggle" id="fpTools-stats-filter-toggle" aria-expanded="false" aria-controls="fpTools-stats-filterbar" title="Фильтры статусов и сортировка">
                    <span class="material-symbols-rounded" aria-hidden="true">tune</span>
                    <span>Статус</span>
                    <span class="material-symbols-rounded fp-pill-chev" aria-hidden="true">expand_more</span>
                </button>

                <div class="fp-lot-combobox-wrap" id="fpTools-lot-combobox-wrap">
                    <button type="button" class="fp-pill-btn fp-lot-combobox-trigger" id="fpTools-lot-trigger" aria-expanded="false" title="Фильтровать статистику по конкретному лоту">
                        <span class="material-symbols-rounded" aria-hidden="true">inventory_2</span>
                        <span class="fp-lot-trigger-text" id="fpTools-lot-trigger-text">Все лоты</span>
                        <span class="material-symbols-rounded fp-lot-trigger-arrow" aria-hidden="true">expand_more</span>
                    </button>
                    <div class="fp-lot-dropdown" id="fpTools-lot-dropdown" style="display:none;">
                        <div class="fp-lot-dropdown-search-wrap">
                            <span class="material-symbols-rounded" aria-hidden="true">search</span>
                            <input type="text" id="fpTools-lot-search" placeholder="Поиск лота..." autocomplete="off">
                            <button type="button" id="fpTools-lot-search-clear" style="display:none;" aria-label="Очистить">×</button>
                        </div>
                        <div class="fp-lot-dropdown-list" id="fpTools-lot-list">
                            <div class="fp-lot-dropdown-empty">Загрузка лотов…</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="fp-stats-controls" role="group" aria-label="Действия">
                <button type="button" class="fp-pill-btn fp-pill-icon fp-stats-search-toggle" id="fpTools-stats-search-toggle" aria-pressed="false" aria-label="Поиск по заказам" title="Поиск по заказам">
                    <span class="material-symbols-rounded" aria-hidden="true">search</span>
                </button>
                <button type="button" class="fp-pill-btn" id="fpTools-stats-reset" title="Пересобрать историю заказов">
                    <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
                    <span class="fp-reset-label">Обновить</span>
                </button>
                <button type="button" class="fp-pill-btn fp-pill-icon" id="fpTools-stats-accuracy" aria-label="Почему цифры могут отличаться от FunPay" title="Почему цифры могут отличаться от FunPay">
                    <span class="material-symbols-rounded" aria-hidden="true">info</span>
                </button>
            </div>
        </div>

        <div class="fp-stats-searchbar" id="fpTools-stats-searchbar" style="display:none;">
            <span class="material-symbols-rounded fp-stats-search-ico" aria-hidden="true">search</span>
            <input type="text" id="fpTools-stats-search" placeholder="Поиск по заказам: покупатель, товар, категория…" autocomplete="off">
            <button type="button" id="fpTools-stats-search-btn">Найти</button>
            <button type="button" id="fpTools-stats-search-clear" title="Сбросить" aria-label="Сбросить поиск">×</button>
        </div>

        <div class="fp-stats-filterbar" id="fpTools-stats-filterbar" style="display:none;">
            <div class="fp-stats-filter-row">
                <span class="fp-stats-filter-cap">Показывать статусы:</span>
                <button type="button" class="fp-stats-status-btn active" id="fpFilt-st-closed" data-status="closed">Закрытые</button>
                <button type="button" class="fp-stats-status-btn active" id="fpFilt-st-paid" data-status="paid">Оплаченные</button>
                <button type="button" class="fp-stats-status-btn active" id="fpFilt-st-refunded" data-status="refunded">Возвраты</button>
            </div>
            <div class="fp-stats-filter-row">
                <span class="fp-stats-filter-cap">Сортировка:</span>
                <select class="form-control fp-stats-sort-select" id="fpFilt-sort">
                    <option value="date-desc">Сначала новые</option>
                    <option value="date-asc">Сначала старые</option>
                    <option value="price-desc">Дороже сверху</option>
                    <option value="price-asc">Дешевле сверху</option>
                </select>
                <button type="button" class="fp-stats-filter-reset" id="fpFilt-reset">Сбросить фильтры</button>
            </div>
        </div>

        <div id="fpTools-stats-lot-focus-banner" style="display:none;"></div>

        <div id="fpTools-stats-modeview"></div>

        <div id="fpTools-stats-cards">
            <div class="fp-stats-grid fp-stats-kpi-grid">
                <div class="fp-stat-card stat-card-revenue">
                    <div class="stat-card-icon fp-ico-accent" aria-hidden="true">
                        <span class="material-symbols-rounded">account_balance_wallet</span>
                    </div>
                    <div class="stat-card-content">
                        <div class="stat-card-label">${_fxnCfg().totalMoneyLabel}</div>
                        <div class="stat-card-value-row">
                            <div class="stat-card-value" id="fpTools-stats-total-revenue">0 ₽</div>
                            <span class="fp-stat-trend" id="fpTools-trend-revenue"></span>
                        </div>
                    </div>
                    <div class="fp-kpi-spark" id="fpTools-spark-revenue" aria-hidden="true"></div>
                </div>
                <div class="fp-stat-card">
                    <div class="stat-card-icon" aria-hidden="true">
                        <span class="material-symbols-rounded">inventory_2</span>
                    </div>
                    <div class="stat-card-content">
                        <div class="stat-card-label">${_fxnCfg().totalOrdersLabel || "Всего заказов"}</div>
                        <div class="stat-card-value-row">
                            <div class="stat-card-value" id="fpTools-stats-total-orders">0</div>
                            <span class="fp-stat-trend" id="fpTools-trend-orders"></span>
                        </div>
                    </div>
                    <div class="fp-kpi-spark" id="fpTools-spark-orders" aria-hidden="true"></div>
                </div>
                <div class="fp-stat-card">
                    <div class="stat-card-icon fp-ico-accent" aria-hidden="true">
                        <span class="material-symbols-rounded">monitoring</span>
                    </div>
                    <div class="stat-card-content">
                        <div class="stat-card-label">Средний чек</div>
                        <div class="stat-card-value-row">
                            <div class="stat-card-value" id="fpTools-stats-average-sale-price">0 ₽</div>
                            <span class="fp-stat-trend" id="fpTools-trend-avg"></span>
                        </div>
                    </div>
                    <div class="fp-kpi-spark" id="fpTools-spark-avg" aria-hidden="true"></div>
                </div>
                <div class="fp-stat-card">
                    <div class="stat-card-icon fp-ico-accent" aria-hidden="true">
                        <span class="material-symbols-rounded">group</span>
                    </div>
                    <div class="stat-card-content">
                        <div class="stat-card-label">${_fxnCfg().uniquePartyLabel}</div>
                        <div class="stat-card-value-row">
                            <div class="stat-card-value" id="fpTools-stats-unique-customers">0</div>
                            <span class="fp-stat-trend" id="fpTools-trend-buyers"></span>
                        </div>
                    </div>
                    <div class="fp-kpi-spark" id="fpTools-spark-buyers" aria-hidden="true"></div>
                </div>
            </div>

            <div class="fp-stats-status-strip${window.fxnStatsCfg ? ' fp-status-cols-3' : ''}">
                <div class="fp-status-pill fp-status-closed">
                    <span class="fp-status-pill-ico" aria-hidden="true"><span class="material-symbols-rounded">check_circle</span></span>
                    <span class="fp-status-pill-label">Закрыто</span>
                    <span class="fp-status-pill-value" id="fpTools-stats-orders-closed">0</span>
                </div>
                <div class="fp-status-pill fp-status-pending">
                    <span class="fp-status-pill-ico" aria-hidden="true"><span class="material-symbols-rounded">schedule</span></span>
                    <span class="fp-status-pill-label">В ожидании</span>
                    <span class="fp-status-pill-value" id="fpTools-stats-orders-pending">0</span>
                </div>
                <div class="fp-status-pill fp-status-refund">
                    <span class="fp-status-pill-ico" aria-hidden="true"><span class="material-symbols-rounded">assignment_return</span></span>
                    <span class="fp-status-pill-label">${_fxnCfg().refundLabel || 'Возвраты'}</span>
                    <span class="fp-status-pill-value" id="fpTools-stats-orders-refund">0</span>
                </div>
                ${window.fxnStatsCfg ? '' : `
                <div class="fp-status-pill fp-status-unconf" title="Оплаченные, но ещё не подтверждённые заказы (в реальном времени)">
                    <span class="fp-status-pill-ico" aria-hidden="true"><span class="material-symbols-rounded">lock</span></span>
                    <span class="fp-status-pill-label">Неподтверждённые</span>
                    <span class="fp-status-pill-value" id="fpTools-stats-unconfirmed">-</span>
                </div>`}
            </div>

            <div class="fp-stats-dynamics-card" id="fpTools-stats-dynamics">
                <div class="fp-dyn-head">
                    <div class="fp-dyn-title-group">
                        <span class="fp-dyn-icon" aria-hidden="true"><span class="material-symbols-rounded">bar_chart</span></span>
                        <span class="fp-dyn-title">${_fxnCfg().dynamicsTitle || 'Динамика продаж'}</span>
                    </div>
                    <div class="fp-dyn-range-pills" role="group" aria-label="Интервал графика">
                        <button type="button" class="fp-dyn-pill" data-dyn-days="7" aria-pressed="false">7 дней</button>
                        <button type="button" class="fp-dyn-pill active" data-dyn-days="30" aria-pressed="true">30 дней</button>
                        <button type="button" class="fp-dyn-pill" data-dyn-days="90" aria-pressed="false">90 дней</button>
                    </div>
                </div>
                <div class="fp-dyn-chart-wrap" id="fpTools-dyn-chart"></div>
            </div>

            <div class="fp-stats-details">
                <div class="fp-stats-details-grid">
                    <div class="fp-stat-detail-item">
                        <span class="material-symbols-rounded fp-detail-ico" aria-hidden="true">star</span>
                        <span class="detail-label">${_fxnCfg().topPartyLabel}</span>
                        <span class="detail-value" id="fpTools-stats-top-customer">-</span>
                    </div>
                    <div class="fp-stat-detail-item">
                        <span class="material-symbols-rounded fp-detail-ico" aria-hidden="true">diamond</span>
                        <span class="detail-label">${_fxnCfg().topDealLabel || "Самая дорогая продажа:"}</span>
                        <span class="detail-value" id="fpTools-stats-top-sale">-</span>
                    </div>
                    <div class="fp-stat-detail-item">
                        <span class="material-symbols-rounded fp-detail-ico" id="fpTools-stats-popular-product-ico" aria-hidden="true">local_fire_department</span>
                        <span class="detail-label">Самый популярный товар:</span>
                        <span class="detail-value" id="fpTools-stats-popular-product">-</span>
                    </div>
                    <div class="fp-stat-detail-item">
                        <span class="material-symbols-rounded fp-detail-ico" aria-hidden="true">sports_esports</span>
                        <span class="detail-label">Самая популярная категория:</span>
                        <span class="detail-value" id="fpTools-stats-popular-category">-</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
}

function _normalizeLotTitle(raw) {
    if (!raw) return '';
    let str = String(raw)
        .replace(/[\u200B-\u200D\uFEFF]/g, '') // удаление zero-width символов
        .replace(/[\u00A0\s]+/g, ' ')           // нормализация неразрывных пробелов и отступов
        .trim();

    // Отрезаем ТОЛЬКО хвостовое количество, добавляемое FunPay в конце строки заказа:
    // 1. В круглых или квадратных скобках на конце: "(1 шт.)", "[1 шт]", "(2 шт.)", "(x1)"
    str = str.replace(/\s*\(\s*\d+[\s\u00A0]*(?:шт|ед|x|pcs|k|к|руб|₽|\$|€)?\.?\s*\)\s*$/i, '');
    str = str.replace(/\s*\[\s*\d+[\s\u00A0]*(?:шт|ед|x|pcs|k|к|руб|₽|\$|€)?\.?\s*\]\s*$/i, '');

    // 2. После запятой / точки с запятой на конце: ", 1 шт.", ", 2 шт.", ", 1", " 1 шт", " x1"
    str = str.replace(/[,;]\s*\d+[\s\u00A0]*(?:шт|ед|x|pcs|k|к|руб|₽|\$|€)?\.?\s*$/i, '');
    str = str.replace(/\s+x\s*\d+\.?\s*$/i, '');
    str = str.replace(/\s+\d+[\s\u00A0]*(?:шт|ед)\.?\s*$/i, '');

    // 3. Очищаем висячие запятые/точки с запятой/пробелы, оставшиеся на конце после отрезания количества
    str = str.replace(/[,;:\s]+$/, '').trim();

    return str || raw.trim();
}

function _matchesLot(orderDesc, targetLot) {
    if (!targetLot) return true;
    if (!orderDesc) return false;
    const cleanOrder = _normalizeLotTitle(orderDesc).toLowerCase();
    const cleanTarget = _normalizeLotTitle(targetLot).toLowerCase();
    if (cleanOrder === cleanTarget) return true;
    const rawClean = String(orderDesc).replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[\u00A0\s]+/g, ' ').trim().toLowerCase();
    if (rawClean === cleanTarget) return true;
    return false;
}
window.fxnNormalizeLotTitle = _normalizeLotTitle;
window.fxnMatchesLot = _matchesLot;

function _updateLotDropdown(allOrders) {
    const lotMap = new Map();
    let totalAllOrders = 0;
    for (const id in allOrders) {
        const o = allOrders[id];
        const rawDesc = (o.description || '').trim();
        if (!rawDesc) continue;
        const normTitle = _normalizeLotTitle(rawDesc);
        if (!normTitle) continue;
        const key = normTitle.toLowerCase();
        totalAllOrders++;
        if (!lotMap.has(key)) {
            lotMap.set(key, {
                key: key,
                title: normTitle,
                subcategory: o.subcategoryName || '',
                count: 0,
                revenueRUB: 0
            });
        }
        const item = lotMap.get(key);
        item.count++;
        if (normTitle.length < item.title.length && normTitle.length >= 3) {
            item.title = normTitle;
        }
        if (!item.subcategory && o.subcategoryName) {
            item.subcategory = o.subcategoryName;
        }
        if (o.orderStatus === 'closed' || o.orderStatus === 'paid') {
            const targetCur = _fxnEffectiveChartCurrency();
            item.revenueRUB += _fxnConvertMoney(o.price || 0, o.currency || 'RUB', targetCur);
        }
    }
    _fxnCachedLots = Array.from(lotMap.values()).sort((a, b) => b.count - a.count);
    _renderLotDropdownList('', totalAllOrders);
}

function _renderLotDropdownList(query = '') {
    const listEl = document.getElementById('fpTools-lot-list');
    if (!listEl) return;
    const q = (query || '').toLowerCase().trim();
    let lots = _fxnCachedLots;
    if (q) {
        lots = lots.filter(l => l.title.toLowerCase().includes(q) || (l.subcategory && l.subcategory.toLowerCase().includes(q)));
    }

    const curLot = window.fxnGetSelectedLot();
    let html = '';

    // Пункт "Все лоты"
    if (!q) {
        const allActive = !curLot ? 'active' : '';
        html += `
        <div class="fp-lot-item ${allActive}" data-lot-val="__ALL__">
            <div class="fp-lot-item-main">
                <div class="fp-lot-item-title"><span class="material-symbols-rounded fp-lot-all-ico" aria-hidden="true">apps</span> Все лоты / товары</div>
                <div class="fp-lot-item-sub">Сводная статистика по всему магазину</div>
            </div>
            <div class="fp-lot-item-stats">
                <span class="fp-lot-item-count">${_fxnCachedLots.length} лотов</span>
            </div>
        </div>`;
    }

    if (!lots.length) {
        html += `<div class="fp-lot-dropdown-empty">Лоты не найдены</div>`;
    } else {
        const targetCur = _fxnEffectiveChartCurrency();
        const curApi = _fxnCur();
        lots.forEach(lot => {
            const isActive = curLot && (curLot.toLowerCase() === lot.title.toLowerCase() || curLot.toLowerCase() === lot.key || _matchesLot(lot.title, curLot)) ? 'active' : '';
            const revFormatted = curApi
                ? curApi.format(lot.revenueRUB, targetCur, { compact: true })
                : (Math.round(lot.revenueRUB).toLocaleString('ru-RU') + ' ₽');
            html += `
            <div class="fp-lot-item ${isActive}" data-lot-val="${_fxnEsc(lot.title)}">
                <div class="fp-lot-item-main">
                    <div class="fp-lot-item-title" title="${_fxnEsc(lot.title)}">${_fxnEsc(lot.title)}</div>
                    ${lot.subcategory ? `<div class="fp-lot-item-sub">${_fxnEsc(lot.subcategory)}</div>` : ''}
                </div>
                <div class="fp-lot-item-stats">
                    <span class="fp-lot-item-count">${lot.count} шт.</span>
                    <span class="fp-lot-item-revenue">${revFormatted}</span>
                </div>
            </div>`;
        });
    }

    listEl.innerHTML = html;

    listEl.querySelectorAll('.fp-lot-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            const val = item.getAttribute('data-lot-val');
            if (val === '__ALL__') {
                window.fxnSetSelectedLot(null);
            } else {
                window.fxnSetSelectedLot(val);
            }
            _closeLotDropdown();
        });
    });
}

function _closeLotDropdown() {
    const wrap = document.getElementById('fpTools-lot-combobox-wrap');
    const dd = document.getElementById('fpTools-lot-dropdown');
    const trig = document.getElementById('fpTools-lot-trigger');
    if (wrap) wrap.classList.remove('open');
    if (dd) dd.style.display = 'none';
    if (trig) trig.setAttribute('aria-expanded', 'false');
}

function _toggleLotDropdown() {
    const wrap = document.getElementById('fpTools-lot-combobox-wrap');
    const dd = document.getElementById('fpTools-lot-dropdown');
    const trig = document.getElementById('fpTools-lot-trigger');
    if (!wrap || !dd) return;
    const isOpen = dd.style.display !== 'none';
    if (isOpen) {
        _closeLotDropdown();
    } else {
        wrap.classList.add('open');
        dd.style.display = 'block';
        if (trig) trig.setAttribute('aria-expanded', 'true');
        const searchInput = document.getElementById('fpTools-lot-search');
        if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
            _renderLotDropdownList('');
        }
    }
}

function applyPageTableFilter(targetLot, isEnabled) {
    const rows = document.querySelectorAll('a.tc-item[href*="/orders/"], .tc-item[href*="/orders/"], .orders-table a.tc-item, .orders-table .tc-item');
    if (!rows.length) return;
    let matchCount = 0;
    const ordersMap = window._fxnOrdersMap || {};

    rows.forEach(row => {
        if (!isEnabled || !targetLot) {
            row.style.display = '';
            return;
        }

        let isMatch = false;

        // 1. Поиск по ID заказа в закэшированных данных
        const href = row.getAttribute('href') || '';
        const idMatch = href.match(/\/orders\/([A-Za-z0-9]+)/);
        const orderId = idMatch ? idMatch[1] : (row.querySelector('.tc-order')?.textContent?.replace('#', '') || '').trim();
        
        if (orderId && ordersMap[orderId]) {
            const desc = ordersMap[orderId].description || '';
            if (_matchesLot(desc, targetLot)) {
                isMatch = true;
            }
        }

        // 2. Запасной вариант: матчинг по тексту DOM строки
        if (!isMatch) {
            const descEl = row.querySelector('.order-desc div, .order-desc, .tc-desc-text, .tc-desc');
            const rawText = descEl ? descEl.textContent : '';
            if (rawText && _matchesLot(rawText, targetLot)) {
                isMatch = true;
            }
        }

        if (isMatch) {
            row.style.display = '';
            matchCount++;
        } else {
            row.style.display = 'none';
        }
    });

    const cntEl = document.getElementById('fpTools-lot-table-count');
    if (cntEl) cntEl.textContent = String(matchCount);
}
window.fxnApplyPageTableFilter = applyPageTableFilter;

function parseFunPayDateInContent(dateString) {
    if (!dateString) return 0;
    const now = new Date();
    const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
    const mskNowDate = new Date(now.getTime() + MSK_OFFSET_MS);
    const currentYear = mskNowDate.getUTCFullYear();
    const currentMonth = mskNowDate.getUTCMonth();
    const normalized = String(dateString).trim().toLowerCase().replace(/\s+/g, ' ');

    const RU_MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    const RU_SHORT = ["янв", "фев", "мар", "апр", "май", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
    const EN_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const EN_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

    function findMIdx(s) {
        if (!s) return -1;
        const clean = s.toLowerCase().replace(/[^a-zа-яё]/gi, '');
        let idx = RU_MONTHS.indexOf(clean);
        if (idx !== -1) return idx;
        idx = EN_MONTHS.indexOf(clean);
        if (idx !== -1) return idx;
        idx = RU_SHORT.findIndex(p => clean.startsWith(p));
        if (idx !== -1) return idx;
        idx = EN_SHORT.findIndex(p => clean.startsWith(p));
        if (idx !== -1) return idx;
        return -1;
    }

    // 1. Формат даты с текстом: "20 сентября, 21:28", "14 июля 2025, 19:14", "15 мая 2025 г., 14:30"
    const textDateMatch = normalized.match(/(\d{1,2})\s+([a-zа-яё.]+?)(?:\s+(\d{4}))?(?:\s*г\.?)?(?:[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2}))?(?:\s|$)/i);
    if (textDateMatch) {
        const day = parseInt(textDateMatch[1], 10);
        const mi = findMIdx(textDateMatch[2]);
        if (mi !== -1) {
            let y = textDateMatch[3] ? parseInt(textDateMatch[3], 10) : (mi > currentMonth ? currentYear - 1 : currentYear);
            const hours = textDateMatch[4] ? parseInt(textDateMatch[4], 10) : 0;
            const minutes = textDateMatch[5] ? parseInt(textDateMatch[5], 10) : 0;
            return Date.UTC(y, mi, day, hours, minutes) - MSK_OFFSET_MS;
        }
    }

    // 2. Сегодня / Вчера
    if (normalized.includes("сегодня") || normalized.includes("today")) {
        const match = normalized.match(/(?:сегодня|today)[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2})/i);
        const hours = match ? parseInt(match[1], 10) : 0;
        const minutes = match ? parseInt(match[2], 10) : 0;
        return Date.UTC(currentYear, currentMonth, mskNowDate.getUTCDate(), hours, minutes) - MSK_OFFSET_MS;
    }

    if (normalized.includes("вчера") || normalized.includes("yesterday")) {
        const match = normalized.match(/(?:вчера|yesterday)[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2})/i);
        const mskYesterday = new Date(mskNowDate.getTime() - 24 * 60 * 60 * 1000);
        const hours = match ? parseInt(match[1], 10) : 0;
        const minutes = match ? parseInt(match[2], 10) : 0;
        return Date.UTC(mskYesterday.getUTCFullYear(), mskYesterday.getUTCMonth(), mskYesterday.getUTCDate(), hours, minutes) - MSK_OFFSET_MS;
    }

    // 3. Цифровой формат: "15.05.2025, 14:30", "15.05.2025", "15.05.25"
    const numDateMatch = normalized.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?:[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2}))?/);
    if (numDateMatch) {
        const day = parseInt(numDateMatch[1], 10);
        const monthIdx = parseInt(numDateMatch[2], 10) - 1;
        if (monthIdx >= 0 && monthIdx <= 11) {
            let y = currentYear;
            if (numDateMatch[3]) {
                const rawY = parseInt(numDateMatch[3], 10);
                y = rawY < 100 ? (rawY > 50 ? 1900 + rawY : 2000 + rawY) : rawY;
            } else if (monthIdx > currentMonth) {
                y = currentYear - 1;
            }
            const hours = numDateMatch[4] ? parseInt(numDateMatch[4], 10) : 0;
            const minutes = numDateMatch[5] ? parseInt(numDateMatch[5], 10) : 0;
            return Date.UTC(y, monthIdx, day, hours, minutes) - MSK_OFFSET_MS;
        }
    }

    // 4. Относительные даты (только если нет двоеточия/точного времени)
    if (!normalized.includes(':')) {
        const relMinMatch = normalized.match(/(\d+)\s*(?:мин|минут\w*)\s*назад/i);
        if (relMinMatch) return now.getTime() - parseInt(relMinMatch[1], 10) * 60 * 1000;

        const relHourMatch = normalized.match(/(\d+)\s*(?:ч|час\w*)\s*назад/i);
        if (relHourMatch) return now.getTime() - parseInt(relHourMatch[1], 10) * 3600 * 1000;

        const relDayMatch = normalized.match(/(\d+)\s*(?:дн\w*|день|дня)\s*назад/i);
        if (relDayMatch) return now.getTime() - parseInt(relDayMatch[1], 10) * 86400 * 1000;

        const relWeekMatch = normalized.match(/(\d+)\s*(?:нед\w*|недел\w*)\s*назад/i);
        if (relWeekMatch) return now.getTime() - parseInt(relWeekMatch[1], 10) * 7 * 86400 * 1000;

        const relMonthMatch = normalized.match(/(?:(\d+)\s*)?(?:мес\w*|месяц\w*)\s*назад/i);
        if (relMonthMatch) {
            const count = relMonthMatch[1] ? parseInt(relMonthMatch[1], 10) : 1;
            return now.getTime() - count * 30 * 86400 * 1000;
        }

        const relYearMatch = normalized.match(/(?:(\d+)\s*)?(?:год\w*|лет)\s*назад/i);
        if (relYearMatch) {
            const count = relYearMatch[1] ? parseInt(relYearMatch[1], 10) : 1;
            return now.getTime() - count * 365 * 86400 * 1000;
        }
    }

    return 0;
}

function normalizeOrderTimestamp(order) {
    if (!order) return 0;
    const rawVal = (order.orderDate !== undefined && order.orderDate !== null) ? order.orderDate
                 : ((order.orderDateText !== undefined && order.orderDateText !== null) ? order.orderDateText
                 : ((order.date !== undefined && order.date !== null) ? order.date
                 : ((order.dateText !== undefined && order.dateText !== null) ? order.dateText
                 : ((order.timestamp !== undefined && order.timestamp !== null) ? order.timestamp : 0))));

    let ts = 0;
    if (typeof rawVal === 'number' && !isNaN(rawVal) && isFinite(rawVal) && rawVal > 0) {
        ts = rawVal < 1e11 ? rawVal * 1000 : rawVal;
    } else if (rawVal instanceof Date) {
        ts = rawVal.getTime();
    } else if (typeof rawVal === 'string') {
        const trimmed = rawVal.trim();
        const num = Number(trimmed);
        if (!isNaN(num) && num > 0) {
            ts = num < 1e11 ? num * 1000 : num;
        } else {
            const parsed = Date.parse(trimmed);
            if (!isNaN(parsed) && parsed > 0) {
                ts = parsed;
            } else {
                ts = parseFunPayDateInContent(trimmed);
            }
        }
    }

    if (!ts && (order.orderDateText || order.dateText || order.orderDate)) {
        const fallbackStr = String(order.orderDateText || order.dateText || order.orderDate || '').trim();
        if (fallbackStr) {
            try {
                ts = parseFunPayDateInContent(fallbackStr);
            } catch (_) {}
        }
    }

    return ts || 0;
}
window.fxnNormalizeOrderTimestamp = normalizeOrderTimestamp;

function parseOrdersFromDocument() {
    const rows = document.querySelectorAll('a.tc-item[href*="/orders/"], .tc-item[href*="/orders/"], .orders-table a.tc-item, .orders-table .tc-item');
    if (!rows || rows.length === 0) return [];
    const orders = [];
    rows.forEach(row => {
        try {
            const href = row.getAttribute('href') || '';
            const idMatch = href.match(/\/orders\/([A-Za-z0-9]+)/);
            const orderId = idMatch ? idMatch[1] : (row.querySelector('.tc-order')?.textContent?.replace(/^[#\s]+/, '').trim() || '');
            if (!orderId) return;

            const dtEl = row.querySelector('.tc-date-time');
            let orderDateText = '';
            if (dtEl) {
                orderDateText = dtEl.textContent.trim();
            } else {
                const dateContainer = row.querySelector('.tc-date');
                if (dateContainer) {
                    const clone = dateContainer.cloneNode(true);
                    clone.querySelectorAll('.tc-date-left, .tc-date-ago, .tc-date-passed').forEach(el => el.remove());
                    orderDateText = clone.textContent.trim();
                }
            }
            const orderDate = parseFunPayDateInContent(orderDateText);

            const priceEl = row.querySelector('.tc-price');
            const priceText = priceEl?.textContent || '';
            let currency = 'RUB';
            if (priceText.includes('$') || /usd/i.test(priceText)) currency = 'USD';
            else if (priceText.includes('€') || /eur/i.test(priceText)) currency = 'EUR';
            else if (priceText.includes('₽') || /rub|руб/i.test(priceText)) currency = 'RUB';

            const cleanPrice = priceText.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.');
            const pMatch = cleanPrice.match(/-?\d+(?:\.\d+)?/);
            const price = pMatch ? parseFloat(pMatch[0]) : 0;

            const classList = row.classList;
            const statusEl = row.querySelector('.tc-status');
            const statusText = (statusEl ? statusEl.textContent : row.textContent) || '';
            let orderStatus = 'closed';
            if (classList.contains('warning') || statusText.includes('Возврат') || statusText.includes('Отменен') || /refund/i.test(statusText)) {
                orderStatus = 'refunded';
            } else if (classList.contains('info') || statusText.includes('Оплачен') || /paid/i.test(statusText)) {
                orderStatus = 'paid';
            }

            let description = row.querySelector('.order-desc div:not(.text-muted), .tc-desc-text')?.textContent.trim() || '';
            if (!description) {
                const descContainer = row.querySelector('.order-desc, .tc-desc');
                if (descContainer) {
                    const clone = descContainer.cloneNode(true);
                    clone.querySelectorAll('.text-muted').forEach(el => el.remove());
                    description = clone.textContent.trim();
                }
            }
            const subcategoryName = row.querySelector('.text-muted')?.textContent.trim() || '';
            // Извлечение данных покупателя/продавца: строго приоритизируем .media-user-name,
            // чтобы не захватывать статус-индикатор (.media-user-status) и аватарку из .tc-user span
            const nameContainer = row.querySelector('.media-user-name');
            let buyerEl = null;
            if (nameContainer) {
                buyerEl = nameContainer.querySelector('span[data-href], a, .pseudo-a, span') || nameContainer;
            }
            if (!buyerEl) {
                const userCol = row.querySelector('.tc-user');
                if (userCol) {
                    buyerEl = userCol.querySelector('a[href*="/users/"], [data-href*="/users/"], .pseudo-a, a');
                }
            }
            if (!buyerEl) {
                buyerEl = row.querySelector('a[href*="/users/"], [data-href*="/users/"]');
            }

            let buyerUsername = buyerEl ? buyerEl.textContent.trim() : '';
            if (!buyerUsername && nameContainer) {
                buyerUsername = nameContainer.textContent.trim();
            }
            buyerUsername = buyerUsername.replace(/\s+/g, ' ').trim();

            const rawBuyerHref = buyerEl?.getAttribute('data-href') || 
                                 buyerEl?.getAttribute('href') || 
                                 nameContainer?.querySelector('[data-href]')?.getAttribute('data-href') ||
                                 nameContainer?.querySelector('[href]')?.getAttribute('href') ||
                                 row.querySelector('.tc-user [data-href]')?.getAttribute('data-href') ||
                                 row.querySelector('.tc-user [href]')?.getAttribute('href') || '';

            const buyerIdMatch = rawBuyerHref.match(/\/users\/(\d+)/);
            const buyerId = buyerIdMatch ? buyerIdMatch[1] : (rawBuyerHref.split('/').filter(Boolean).pop() || '');

            orders.push({
                orderId,
                description,
                subcategoryName,
                price,
                currency,
                buyerUsername,
                buyerId,
                orderStatus,
                orderDate,
                orderDateText,
                paymentType: (classList.contains('deal') || !!row.querySelector('.deal-icon, .tc-deal')) ? 'deal' : 'regular'
            });
        } catch (_) {}
    });
    return orders;
}
window.fxnParseOrdersFromDocument = parseOrdersFromDocument;

function _fxnCur() {
    return (typeof window !== 'undefined' && window.FoxenCurrency) ? window.FoxenCurrency : null;
}
function _fxnDisplayCur() {
    const c = _fxnCur();
    return c ? c.getDisplayCurrency() : 'ORIG';
}
function _fxnEffectiveChartCurrency() {
    const d = _fxnDisplayCur();
    return d !== 'ORIG' ? d : 'RUB';
}
function _fxnConvertMoney(amount, fromCur, toCur) {
    const c = _fxnCur();
    if (c) return c.convert(amount, fromCur, toCur);
    const f = String(fromCur || 'RUB').toUpperCase();
    const t = String(toCur || 'RUB').toUpperCase();
    if (f === t) return Number(amount) || 0;
    const toRub = { RUB: 1, USD: 85, EUR: 92 };
    return ((Number(amount) || 0) * (toRub[f] || 1)) / (toRub[t] || 1);
}

async function calculateSalesStats(allOrders, startDate, endDate, targetLot = null) {
    const stats = {
        totalOrders: 0, totalClosed: 0, totalPending: 0, totalRefunded: 0,
        totalRevenue: { RUB: 0, USD: 0, EUR: 0 },
        refundedRevenue: { RUB: 0, USD: 0, EUR: 0 },
        averageCheck: { RUB: 0, USD: 0, EUR: 0 },
        paidAndClosedCount: 0,
        uniqueBuyers: new Set(), mostPopularProduct: "", mostPopularCategory: "",
        mostActiveBuyer: { username: "", id: 0, count: 0 },
        mostExpensiveSale: { price: 0, currency: "RUB", orderId: "" },
        targetLot: targetLot || null,
        lotShareRevenuePercent: 0,
        lotShareOrdersPercent: 0,
        successRate: 100,
        storeTotalOrders: 0,
        storeTotalRevenueRUB: 0
    };
    const productCount = new Map(), categoryCount = new Map(), buyerCount = new Map();
    const validCurrencies = new Set(["RUB", "USD", "EUR"]);
    const targetCur = _fxnEffectiveChartCurrency();

    // Учитываем глобальные фильтры статусов (общие со статистикой/диаграммами).
    // Дефолт зависит от режима: на покупках возвраты по умолчанию выключены.
    const _purchases = !!(window.fxnStatsCfg);
    let flt = { stClosed: true, stPaid: true, stRefunded: !_purchases };
    try { if (typeof window.fxnGetStatsFilters === 'function') flt = window.fxnGetStatsFilters(); } catch (_) {}
    const statusOk = (st) => {
        if (st === 'refunded') return flt.stRefunded !== false;
        if (st === 'paid') return flt.stPaid !== false;
        if (st === 'closed') return flt.stClosed !== false;
        return true;
    };

    let storeOrdersCount = 0;
    let storeRevenueRUB = 0;
    let lotRevenueRUB = 0;
    const paidAndClosedByCurrency = { RUB: 0, USD: 0, EUR: 0 };

    for (const orderId in allOrders) {
        const order = allOrders[orderId];
        if (!order) continue;
        const orderTimestamp = normalizeOrderTimestamp(order);
        if (startDate && (!orderTimestamp || orderTimestamp < startDate)) continue;
        if (endDate && (!orderTimestamp || orderTimestamp > endDate)) continue;

        const rawSt = String(order.orderStatus || order.status || '').toLowerCase().trim();
        const orderStatus = (rawSt === 'paid' || rawSt === 'info' || rawSt.includes('оплач') || rawSt.includes('в работе') || rawSt.includes('pending')) ? 'paid'
            : (rawSt === 'refunded' || rawSt === 'warning' || rawSt.includes('возврат') || rawSt.includes('отмен') || rawSt.includes('refund') || rawSt.includes('cancel')) ? 'refunded'
            : 'closed';

        const rawCur = String(order.currency || 'RUB').toUpperCase().trim();
        const currency = (rawCur.includes('USD') || rawCur.includes('$')) ? 'USD'
            : ((rawCur.includes('EUR') || rawCur.includes('€')) ? 'EUR' : 'RUB');

        const price = typeof order.price === 'number' ? (isNaN(order.price) ? 0 : order.price)
            : (parseFloat(String(order.price || '0').replace(/[\s\u00A0\u202F]/g, '').replace(',', '.')) || 0);

        if (statusOk(orderStatus)) {
            storeOrdersCount++;
            if (orderStatus === "paid" || orderStatus === "closed") {
                storeRevenueRUB += _fxnConvertMoney(price, currency, targetCur);
            }
        }

        // Если задан фокус на конкретный лот — считаем только его заказы
        if (targetLot && !_matchesLot(order.description, targetLot)) {
            continue;
        }

        // Сумму возвратов считаем ВСЕГДА (даже если возвраты скрыты фильтром)
        if (orderStatus === "refunded") {
            stats.refundedRevenue[currency] = (stats.refundedRevenue[currency] || 0) + price;
        }

        if (!statusOk(orderStatus)) continue;

        stats.totalOrders++;
        if (order.buyerId) stats.uniqueBuyers.add(order.buyerId);
        
        if (orderStatus === "paid" || orderStatus === "closed") {
            stats.totalRevenue[currency] += price;
            paidAndClosedByCurrency[currency] = (paidAndClosedByCurrency[currency] || 0) + 1;
            stats.paidAndClosedCount++;
            lotRevenueRUB += _fxnConvertMoney(price, currency, targetCur);
        }

        if (order.description) {
            productCount.set(order.description, (productCount.get(order.description) || 0) + 1);
        }
        if (order.subcategoryName) {
            categoryCount.set(order.subcategoryName, (categoryCount.get(order.subcategoryName) || 0) + 1);
        }
        
        const buyerUser = (order.buyerUsername || order.buyer || order.buyerName || '').trim();
        const buyerId = order.buyerId || order.buyerUserId || '';
        const buyerKey = `${buyerUser}|${buyerId}`;
        if (buyerUser || buyerId) {
            buyerCount.set(buyerKey, (buyerCount.get(buyerKey) || 0) + 1);
        }

        if (orderStatus === "paid") stats.totalPending++;
        else if (orderStatus === "closed") stats.totalClosed++;
        else if (orderStatus === "refunded") stats.totalRefunded++;
        
        if (orderStatus === "paid" || orderStatus === "closed") {
             const saleValueUSD = _fxnConvertMoney(price, currency, 'USD');
             const topSaleValueUSD = _fxnConvertMoney(stats.mostExpensiveSale.price, stats.mostExpensiveSale.currency, 'USD');
             if (saleValueUSD > topSaleValueUSD) {
                 stats.mostExpensiveSale = { price: price, currency: currency, orderId: order.orderId || orderId };
             }
        }
    }
    
    for (const currency of validCurrencies) {
        const curCount = paidAndClosedByCurrency[currency] || 0;
        stats.averageCheck[currency] = curCount > 0 ? stats.totalRevenue[currency] / curCount : 0;
    }

    stats.uniqueBuyers = stats.uniqueBuyers.size;
    stats.mostPopularProduct = targetLot || ([...productCount.entries()].reduce((a, b) => b[1] > a[1] ? b : a, ["-", 0])[0] || "-");
    stats.mostPopularCategory = [...categoryCount.entries()].reduce((a, b) => b[1] > a[1] ? b : a, ["-", 0])[0] || "-";
    
    const topBuyer = [...buyerCount.entries()].reduce((a, b) => b[1] > a[1] ? b : a, ["-", 0]);
    if (topBuyer[1] > 0) {
        const [username, id] = topBuyer[0].split('|');
        stats.mostActiveBuyer = { username, id: Number(id), count: topBuyer[1] };
    }

    stats.storeTotalOrders = storeOrdersCount;
    stats.storeTotalRevenueRUB = storeRevenueRUB;
    stats.lotShareOrdersPercent = storeOrdersCount > 0 ? (stats.totalOrders / storeOrdersCount) * 100 : 0;
    stats.lotShareRevenuePercent = storeRevenueRUB > 0 ? (lotRevenueRUB / storeRevenueRUB) * 100 : 0;
    const completedCount = stats.totalClosed + stats.totalRefunded;
    stats.successRate = completedCount > 0 ? (stats.totalClosed / completedCount) * 100 : (stats.totalOrders > 0 ? 100 : 0);

    return stats;
}

function formatCurrency(value, currency) {
    if (!value || value === 0) return "";
    const curApi = _fxnCur();
    if (curApi) return curApi.format(value, currency);
    const symbolMap = { "RUB": "₽", "USD": "$", "EUR": "€" };
    const roundedValue = Math.round(value * 100) / 100;
    return `${roundedValue} ${symbolMap[currency] || currency}`;
}

function formatRevenue(revenue, opts) {
    const displayCur = _fxnDisplayCur();
    const curApi = _fxnCur();
    const origParts = [formatCurrency(revenue.RUB, 'RUB'), formatCurrency(revenue.USD, 'USD'), formatCurrency(revenue.EUR, 'EUR')].filter(Boolean);
    const origText = origParts.join(' · ');

    if (displayCur !== 'ORIG' && curApi) {
        const total = curApi.sumToCurrency(revenue, displayCur);
        if (!origParts.length || Math.abs(total) < 1e-6) {
            return `<span class="fp-cur-part">${_fxnEsc(curApi.format(0, displayCur))}</span>`;
        }
        const mainText = curApi.format(total, displayCur, { compact: true });
        const showOrig = !(opts && opts.hideOrigHint) && curApi.hasForeignCurrency(revenue, displayCur);
        const hintHtml = showOrig
            ? `<span class="fp-cur-orig-hint" title="Оригинал: ${_fxnEsc(origText)}">≈ ${_fxnEsc(origText)}</span>`
            : '';
        return `<span class="fp-cur-part" title="${_fxnEsc(showOrig ? 'Оригинал: ' + origText : '')}">${_fxnEsc(mainText)}</span>${hintHtml}`;
    }

    const parts = origParts.map(p => `<span class="fp-cur-part">${p}</span>`);
    return parts.length ? parts.join('<span class="balances-delimiter"> · </span>') : '<span class="fp-cur-part">0 ₽</span>';
}

// ===== Foxen: красивый оверлей загрузки статистики =====
function _fxnStatsHost() {
    // Контейнер, поверх которого показываем загрузку (блок карточек).
    return document.getElementById('fpTools-stats-cards');
}

function showStatsLoading(opts) {
    opts = opts || {};
    const host = _fxnStatsHost();
    if (!host) return;
    // Затеняем карточки и кладём оверлей сверху (внутри контейнера статистики).
    const container = document.querySelector('.foxen-stats-container');
    if (!container) return;

    let overlay = document.getElementById('fpTools-stats-loading');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'fpTools-stats-loading';
        overlay.className = 'fp-stats-loading';
        overlay.innerHTML = `
            <div class="fp-stats-spinner"></div>
            <div class="fp-stats-loading-title">${_fxnCfg().loadingTitle}</div>
            <div class="fp-stats-loading-sub">Собираем историю заказов с FunPay. Это может занять несколько секунд — не закрывайте вкладку.</div>
            <div class="fp-stats-loading-bar"></div>
            <div class="fp-stats-loading-count" id="fpTools-stats-loading-count"></div>
        `;
        // Прячем сетку карточек на время загрузки, показываем оверлей вместо неё.
        host.style.display = 'none';
        host.parentElement.insertBefore(overlay, host);
    }
    const sub = overlay.querySelector('.fp-stats-loading-sub');
    if (sub && opts.sub) sub.textContent = opts.sub;
    updateStatsLoadingCount(opts.count);
}

function updateStatsLoadingCount(count) {
    const el = document.getElementById('fpTools-stats-loading-count');
    if (!el) return;
    if (typeof count === 'number' && count > 0) {
        el.textContent = `Загружено заказов: ${count.toLocaleString('ru-RU')}`;
    } else {
        el.textContent = 'Подключаемся к FunPay…';
    }
}

function hideStatsLoading() {
    const overlay = document.getElementById('fpTools-stats-loading');
    if (overlay) overlay.remove();
    const host = _fxnStatsHost();
    if (host) host.style.display = '';
}

// Показывает ошибку сбора данных прямо в блоке статистики вместо молчаливых нулей.
function _showStatsCollectError(errorMsg) {
    const ordersEl = document.getElementById('fpTools-stats-total-orders');
    if (!ordersEl) return;
    ordersEl.innerHTML = `<span style="color:#f87171;font-size:12px;">Ошибка сбора: ${String(errorMsg).slice(0, 120)}</span>`;
    // Также показываем уведомление в заголовке контейнера если он есть
    const container = document.querySelector('.foxen-stats-container');
    if (container && !container.querySelector('.fp-stats-error-banner')) {
        const banner = document.createElement('div');
        banner.className = 'fp-stats-error-banner';
        banner.style.cssText = 'display:flex;align-items:center;gap:10px;background:rgba(248,113,113,0.1);border:1px solid rgba(248,113,113,0.3);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:13px;color:#f87171;';
        banner.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true" style="font-size:20px;flex-shrink:0;">error</span><div><strong>Ошибка сбора данных</strong><br><span style="opacity:0.85;font-size:12px;">${String(errorMsg).slice(0, 200)}</span></div>`;
        const modebar = document.querySelector('.fp-stats-toolbar') || document.getElementById('fpTools-stats-modebar');
        if (modebar) modebar.before(banner);
    }
}

async function displaySalesStats() {
    if (!document.getElementById("fpTools-stats-period")) return;
    
    let foxenSalesData = await (window.fxnOrdersDB || FPTSalesDB).getAllAsMap();
    if (!foxenSalesData || Object.keys(foxenSalesData).length === 0) {
        foxenSalesData = {};
    }

    // Собираем заказы прямо со страницы FunPay, чтобы юзер мгновенно видел статистику
    const domOrders = parseOrdersFromDocument();
    if (domOrders.length > 0) {
        let hasNew = false;
        const toSave = [];
        for (const o of domOrders) {
            const existing = foxenSalesData[o.orderId];
            if (!existing) {
                foxenSalesData[o.orderId] = o;
                toSave.push(o);
                hasNew = true;
            } else {
                let changed = false;
                const merged = { ...existing };
                if (o.orderStatus && o.orderStatus !== existing.orderStatus) {
                    merged.orderStatus = o.orderStatus;
                    changed = true;
                }
                if (typeof o.price === 'number' && !Number.isNaN(o.price) && o.price !== existing.price) {
                    merged.price = o.price;
                    changed = true;
                }
                if (o.currency && o.currency !== existing.currency) {
                    merged.currency = o.currency;
                    changed = true;
                }
                if (o.orderDate && o.orderDate > 0 && o.orderDate !== existing.orderDate) {
                    merged.orderDate = o.orderDate;
                    changed = true;
                }
                if (o.orderDateText && o.orderDateText !== existing.orderDateText) {
                    merged.orderDateText = o.orderDateText;
                    changed = true;
                }
                if (o.description && o.description !== existing.description) {
                    merged.description = o.description;
                    changed = true;
                }
                if (o.subcategoryName && o.subcategoryName !== existing.subcategoryName) {
                    merged.subcategoryName = o.subcategoryName;
                    changed = true;
                }
                if (o.buyerUsername && o.buyerUsername !== '-' && o.buyerUsername !== existing.buyerUsername) {
                    merged.buyerUsername = o.buyerUsername;
                    changed = true;
                }
                if (o.buyerId && o.buyerId !== existing.buyerId) {
                    merged.buyerId = o.buyerId;
                    changed = true;
                }
                if (changed) {
                    foxenSalesData[o.orderId] = merged;
                    toSave.push(merged);
                    hasNew = true;
                }
            }
        }
        if (hasNew && toSave.length > 0) {
            try { (window.fxnOrdersDB || FPTSalesDB).putOrders(toSave); } catch (_) {}
        }
    }

    if (!foxenSalesData || Object.keys(foxenSalesData).length === 0) {
        // База пуста и на странице нет заказов. Если прямо сейчас идёт сбор — показываем красивую загрузку
        let collecting = false;
        let lastError = null;
        try {
            const _ck = _fxnCfg().collectingKey;
            const errKey = _fxnCfg().collectingKey === 'foxenSalesCollecting'
                ? 'foxenSalesError' : 'foxenPurchasesError';
            const st = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get([_ck, errKey]);
            collecting = !!st[_ck];
            lastError = st[errKey] || null;
        } catch (_) {}
        if (collecting) {
            showStatsLoading();
        } else {
            hideStatsLoading();
            if (lastError) {
                _showStatsCollectError(lastError);
            } else {
                document.getElementById("fpTools-stats-total-orders").textContent = "Нет данных (Нажмите 'Обновить')";
            }
        }
        return;
    };

    // Данные есть — убираем оверлей и рисуем как обычно.
    hideStatsLoading();

    const period = document.getElementById("fpTools-stats-period").value;
    let startDate = null, endDate = null;
    const oneDay = 24 * 3600 * 1000;

    // FIX 2.8.5: "сегодня"/"вчера" считаем по московскому дню (MSK, UTC+3),
    // как день определяет сам FunPay, иначе границы суток у пользователя в другом
    // часовом поясе не совпадали с датами заказов и в "сегодня" попадали вчерашние.
    const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
    const nowMs = Date.now();
    // полночь текущего МSK-дня, выраженная в обычном (UTC-эпоха) таймстампе
    const mskNow = nowMs + MSK_OFFSET_MS;
    const mskMidnight = Math.floor(mskNow / oneDay) * oneDay;       // 00:00 MSK в "MSK-шкале"
    const todayStart = mskMidnight - MSK_OFFSET_MS;                  // тот же момент в реальном таймстампе

    switch(period) {
        case "today": startDate = todayStart; break;
        case "yesterday": endDate = todayStart; startDate = endDate - oneDay; break;
        case "24h": startDate = nowMs - oneDay; break;
        case "7d": startDate = nowMs - 7 * oneDay; break;
        case "30d": startDate = nowMs - 30 * oneDay; break;
        case "90d": startDate = nowMs - 90 * oneDay; break;
        case "365d": startDate = nowMs - 365 * oneDay; break;
        case "all": default: startDate = null; endDate = null; break;
    }

    _syncPeriodPills(period);

    window._fxnOrdersMap = foxenSalesData;
    _updateLotDropdown(foxenSalesData);

    const selectedLot = window.fxnGetSelectedLot();
    const stats = await calculateSalesStats(foxenSalesData, startDate, endDate, selectedLot);

    // Обновляем кнопку триггера комбобокса
    const triggerBtn = document.getElementById("fpTools-lot-trigger");
    const triggerText = document.getElementById("fpTools-lot-trigger-text");
    if (triggerBtn && triggerText) {
        if (selectedLot) {
            triggerBtn.classList.add("active");
            triggerText.textContent = selectedLot.length > 20 ? selectedLot.slice(0, 18) + "…" : selectedLot;
            triggerBtn.title = `Выбран лот: ${selectedLot} (нажмите для смены)`;
        } else {
            triggerBtn.classList.remove("active");
            triggerText.textContent = "Все лоты";
            triggerBtn.title = "Фильтровать статистику по конкретному лоту";
        }
    }

    // Рендер Фокус-баннера по выбранному лоту (стиль Foxen Toolbar)
    const bannerEl = document.getElementById("fpTools-stats-lot-focus-banner");
    if (bannerEl) {
        if (selectedLot) {
            bannerEl.style.display = "block";
            const isTableFiltered = window.fxnGetFilterTable();
            bannerEl.innerHTML = `
            <div class="fp-lot-focus-banner">
                <div class="fp-lot-focus-left">
                    <div class="fp-focus-pill">
                        <span class="material-symbols-rounded">filter_alt</span>
                        <span>ФОКУС</span>
                    </div>
                    <span class="fp-focus-title" title="${_fxnEsc(selectedLot)}">${_fxnEsc(selectedLot)}</span>
                    <span class="fp-focus-orders-badge">${stats.totalOrders} шт.</span>
                </div>
                <div class="fp-lot-focus-actions">
                    <button type="button" class="fp-focus-action-btn fp-focus-table-toggle ${isTableFiltered ? 'active' : ''}" id="fpTools-filter-page-table" title="Показывать в таблице заказов FunPay только этот лот">
                        <span class="material-symbols-rounded">table_rows</span>
                        <span>Только в таблице</span>
                    </button>
                    <button type="button" class="fp-focus-action-btn fp-focus-clear-btn" id="fpTools-stats-lot-clear" title="Сбросить фильтр по лоту">
                        <span class="material-symbols-rounded">close</span>
                        <span>Сбросить</span>
                    </button>
                </div>
            </div>`;

            bannerEl.querySelector("#fpTools-stats-lot-clear")?.addEventListener("click", () => {
                window.fxnSetSelectedLot(null);
            });
            bannerEl.querySelector("#fpTools-filter-page-table")?.addEventListener("click", () => {
                const current = window.fxnGetFilterTable();
                window.fxnSetFilterTable(!current);
            });
        } else {
            bannerEl.style.display = "none";
            bannerEl.innerHTML = "";
        }
    }

    // Применяем фильтрацию таблицы на самой странице FunPay
    window.fxnApplyPageTableFilter?.(selectedLot, window.fxnGetFilterTable());

    // Обновляем подписи на карточках под режим лота
    const revCardLabel = document.querySelector(".stat-card-revenue .stat-card-label");
    const ordCardLabel = document.querySelector(".fp-stat-card:nth-child(2) .stat-card-label");
    const avgCardLabel = document.querySelector(".fp-stat-card:nth-child(3) .stat-card-label");
    if (revCardLabel) {
        revCardLabel.innerHTML = selectedLot
            ? `${_fxnCfg().totalMoneyLabel} <span class="fp-stat-pill fp-stat-pill-accent">${stats.lotShareRevenuePercent.toFixed(1)}% выручки</span>`
            : _fxnCfg().totalMoneyLabel;
    }
    if (ordCardLabel) {
        ordCardLabel.innerHTML = selectedLot
            ? `Штук за период <span class="fp-stat-pill">${stats.lotShareOrdersPercent.toFixed(1)}% заказов</span>`
            : (_fxnCfg().totalOrdersLabel || "Всего заказов");
    }
    if (avgCardLabel) {
        avgCardLabel.textContent = selectedLot ? "Ср. цена лота" : "Средний чек";
    }

    document.getElementById("fpTools-stats-total-orders").textContent = stats.totalOrders || 0;
    // Подсказка: данные есть, но за выбранный период нет заказов.
    if (stats.totalOrders === 0) {
        const totalOrdersEl = document.getElementById("fpTools-stats-total-orders");
        const totalKeys = Object.keys(foxenSalesData).length;
        if (totalKeys > 0) {
            totalOrdersEl.innerHTML = `0 <span style="font-size:11px;opacity:0.55;font-weight:400;">(в базе ${totalKeys.toLocaleString('ru-RU')} — смените период)</span>`;
        }
    }
    const displayCur = _fxnDisplayCur();
    const curApi = _fxnCur();
    document.getElementById("fpTools-stats-total-revenue").innerHTML = formatRevenue(stats.totalRevenue);
    const avgEl = document.getElementById("fpTools-stats-average-sale-price");
    if (avgEl) {
        if (displayCur !== 'ORIG' && curApi) {
            const totalConv = curApi.sumToCurrency(stats.totalRevenue, displayCur);
            const avgConv = stats.paidAndClosedCount > 0 ? totalConv / stats.paidAndClosedCount : 0;
            avgEl.innerHTML = `<span class="fp-cur-part">${_fxnEsc(curApi.format(avgConv, displayCur, { compact: true }))}</span>`;
        } else {
            avgEl.innerHTML = formatRevenue(stats.averageCheck);
        }
    }
    document.getElementById("fpTools-stats-orders-closed").textContent = stats.totalClosed;
    document.getElementById("fpTools-stats-orders-pending").textContent = stats.totalPending;
    if (window.fxnStatsCfg) {
        // Покупки: в карточке возвратов показываем СУММУ вернувшихся денег
        // (она не входит в «Всего потрачено»), а не просто число заказов.
        document.getElementById("fpTools-stats-orders-refund").innerHTML = formatRevenue(stats.refundedRevenue, { hideOrigHint: true });
    } else {
        document.getElementById("fpTools-stats-orders-refund").textContent = stats.totalRefunded;
    }
    document.getElementById("fpTools-stats-unique-customers").textContent = stats.uniqueBuyers;
    document.getElementById("fpTools-stats-top-customer").textContent = stats.mostActiveBuyer.username || "-";
    document.getElementById("fpTools-stats-top-customer").onclick = () => { if(stats.mostActiveBuyer.id) window.open(`https://funpay.com/users/${stats.mostActiveBuyer.id}/`); };
    const topSaleEl = document.getElementById("fpTools-stats-top-sale");
    if (topSaleEl) {
        const origTopSale = formatCurrency(stats.mostExpensiveSale.price, stats.mostExpensiveSale.currency) || "-";
        if (stats.mostExpensiveSale.price > 0 && displayCur !== 'ORIG' && curApi && curApi.normalize(stats.mostExpensiveSale.currency) !== displayCur) {
            const convTop = curApi.convert(stats.mostExpensiveSale.price, stats.mostExpensiveSale.currency, displayCur);
            topSaleEl.textContent = curApi.format(convTop, displayCur, { compact: true });
            topSaleEl.title = `Оригинал: ${origTopSale}`;
        } else {
            topSaleEl.textContent = origTopSale;
            topSaleEl.title = '';
        }
        topSaleEl.onclick = () => { if(stats.mostExpensiveSale.orderId) window.open(`https://funpay.com/orders/${stats.mostExpensiveSale.orderId}/`); };
    }

    // Популярный товар / успешность лота
    const popProdEl = document.getElementById("fpTools-stats-popular-product");
    const popProdItem = popProdEl?.closest('.fp-stat-detail-item');
    const popProdLabel = popProdItem?.querySelector('.detail-label');
    const popProdIco = document.getElementById("fpTools-stats-popular-product-ico");
    if (popProdEl) {
        if (selectedLot) {
            if (popProdIco) popProdIco.textContent = "verified_user";
            if (popProdLabel) popProdLabel.textContent = "Успешность сделок лота:";
            popProdEl.innerHTML = `<span style="color:#10b981;font-weight:700;">${stats.successRate.toFixed(1)}% успешно</span> (${stats.totalClosed} из ${stats.totalClosed + stats.totalRefunded})`;
            popProdEl.onclick = null;
            popProdEl.style.cursor = 'default';
            popProdEl.style.color = '';
        } else {
            if (popProdIco) popProdIco.textContent = "local_fire_department";
            if (popProdLabel) popProdLabel.textContent = "Самый популярный товар:";
            popProdEl.textContent = stats.mostPopularProduct || "-";
            if (stats.mostPopularProduct && stats.mostPopularProduct !== '-') {
                popProdEl.title = `Кликните, чтобы посмотреть аналитику только по лоту «${stats.mostPopularProduct}»`;
                popProdEl.style.cursor = 'pointer';
                popProdEl.style.color = 'var(--fxn-accent, #c026d3)';
                popProdEl.onclick = () => window.fxnSetSelectedLot(stats.mostPopularProduct);
            } else {
                popProdEl.onclick = null;
                popProdEl.style.cursor = 'default';
                popProdEl.style.color = '';
            }
        }
    }
    document.getElementById("fpTools-stats-popular-category").textContent = stats.mostPopularCategory || "-";

    // Тренды относительно предыдущего аналогичного периода
    let prevStart = null, prevEnd = null;
    if (startDate != null) {
        const winEnd = endDate != null ? endDate : nowMs;
        const span = Math.max(oneDay, winEnd - startDate);
        prevEnd = startDate;
        prevStart = startDate - span;
    }
    if (prevStart != null && prevEnd != null) {
        const prevStats = await calculateSalesStats(foxenSalesData, prevStart, prevEnd, selectedLot);
        const curRev = _fxnConvertMoney(stats.totalRevenue.RUB, 'RUB', 'USD') + _fxnConvertMoney(stats.totalRevenue.USD, 'USD', 'USD') + _fxnConvertMoney(stats.totalRevenue.EUR, 'EUR', 'USD');
        const prvRev = _fxnConvertMoney(prevStats.totalRevenue.RUB, 'RUB', 'USD') + _fxnConvertMoney(prevStats.totalRevenue.USD, 'USD', 'USD') + _fxnConvertMoney(prevStats.totalRevenue.EUR, 'EUR', 'USD');
        const curPaidCnt = stats.totalClosed + stats.totalPending;
        const prvPaidCnt = prevStats.totalClosed + prevStats.totalPending;
        const curAvg = curPaidCnt > 0 ? curRev / curPaidCnt : 0;
        const prvAvg = prvPaidCnt > 0 ? prvRev / prvPaidCnt : 0;
        _renderTrendBadge(document.getElementById("fpTools-trend-revenue"), curRev, prvRev);
        _renderTrendBadge(document.getElementById("fpTools-trend-orders"), stats.totalOrders, prevStats.totalOrders);
        _renderTrendBadge(document.getElementById("fpTools-trend-avg"), curAvg, prvAvg);
        _renderTrendBadge(document.getElementById("fpTools-trend-buyers"), stats.uniqueBuyers, prevStats.uniqueBuyers);
    } else {
        ["fpTools-trend-revenue", "fpTools-trend-orders", "fpTools-trend-avg", "fpTools-trend-buyers"].forEach(id => {
            const el = document.getElementById(id);
            if (el) { el.textContent = ''; el.className = 'fp-stat-trend'; }
        });
    }

    // Мини-спарклайны и встроенный график «Динамика продаж»
    const dynDays = _getDynDays(period);
    const sparkSeries = _buildDailySeries(foxenSalesData, Math.min(dynDays, 30), selectedLot);
    _renderMiniSparkline(document.getElementById("fpTools-spark-revenue"), sparkSeries.map(d => d.revenueRUB), "rev");
    _renderMiniSparkline(document.getElementById("fpTools-spark-orders"), sparkSeries.map(d => d.ordersCount), "ord");
    _renderMiniSparkline(document.getElementById("fpTools-spark-avg"), sparkSeries.map(d => d.avgRUB), "avg");
    _renderMiniSparkline(document.getElementById("fpTools-spark-buyers"), sparkSeries.map(d => d.buyersCount), "buy");
    _renderDynamicsChart(foxenSalesData, dynDays, selectedLot);

    // Fetch unconfirmed (pending) balance from live trade page
    // FIX: Always fetch status=paid specifically (ignores the period filter - unconfirmed is always real-time)
    const unconfEl = document.getElementById("fpTools-stats-unconfirmed");
    if (unconfEl) {
        unconfEl.textContent = "…";
        try {
            const resp = await fetch('https://funpay.com/orders/trade?status=paid', { credentials: 'include' });
            if (resp.ok) {
                const html = await resp.text();
                const result = await new Promise(r =>
                    chrome.runtime.sendMessage({ target: 'offscreen', action: 'parseUnconfirmedBalance', html }, d => r(d))
                );
                if (result) {
                    const sym = result.currency === 'USD' ? '$' : result.currency === 'EUR' ? '€' : '₽';
                    const origText = `${result.total.toLocaleString('ru')} ${sym}`;
                    if (result.count > 0) {
                        if (displayCur !== 'ORIG' && curApi && curApi.normalize(result.currency) !== displayCur) {
                            const convUnconf = curApi.convert(result.total, result.currency, displayCur);
                            unconfEl.textContent = `${curApi.format(convUnconf, displayCur, { compact: true })} (${result.count} шт.)`;
                            unconfEl.title = `Оплаченные, но ещё не подтверждённые (оригинал: ${origText})`;
                        } else {
                            unconfEl.textContent = `${origText} (${result.count} шт.)`;
                            unconfEl.title = '';
                        }
                        unconfEl.style.color = '#ffa000';
                        unconfEl.style.fontWeight = '700';
                    } else {
                        const zeroCur = displayCur !== 'ORIG' && curApi ? curApi.getSymbol(displayCur) : sym;
                        unconfEl.textContent = '0 ' + zeroCur;
                        unconfEl.title = '';
                    }
                }
            }
        } catch(_) { unconfEl.textContent = "-"; }
    }

    // FIX 2.8.6: авто-детектор неполной/неточной статистики
    try { await _maybeShowInaccuracyBanner(foxenSalesData); } catch (_) {}
}

// Показывает баннер "данные могут быть неполными", если обнаружены признаки:
//  1) сумма "за месяц" совпадает с "за всё время" (история не докачана), ИЛИ
//  2) самый старый заказ в кэше новее ~31 дня (а значит "за всё время" урезано).
async function _maybeShowInaccuracyBanner(allOrders) {
    const host = document.querySelector('.fp-stats-cards-wrap, #fpTools-stats-cards, .fp-stats-body') 
        || document.getElementById('fpTools-stats-total-orders')?.closest('.fp-stats-section')
        || document.querySelector('.fp-stats-header')?.parentElement;
    if (!host || !allOrders) return;

    // если пользователь скрыл баннер в этой сессии - не мешаем
    if (sessionStorage.getItem('fxnStatsBannerDismissed') === '1') return;

    const ids = Object.keys(allOrders);
    if (ids.length === 0) return;

    const oneDay = 24 * 3600 * 1000;
    const now = Date.now();

    // суммы за 30 дней и за всё время (closed+paid, по всем валютам в рублёвом эквиваленте)
    let sum30 = 0, sumAll = 0, oldest = Infinity;
    for (const id of ids) {
        const o = allOrders[id];
        if (!o) continue;
        const ts = normalizeOrderTimestamp(o);
        if (ts > 0) oldest = Math.min(oldest, ts);
        if (o.orderStatus === 'closed' || o.orderStatus === 'paid') {
            const rawCur = String(o.currency || 'RUB').toUpperCase().trim();
            const cur = (rawCur.includes('USD') || rawCur.includes('$')) ? 'USD'
                : ((rawCur.includes('EUR') || rawCur.includes('€')) ? 'EUR' : 'RUB');
            const v = _fxnConvertMoney(o.price || 0, cur, 'RUB');
            sumAll += v;
            if (ts >= now - 30 * oneDay) sum30 += v;
        }
    }

    const monthEqualsAll = sumAll > 0 && Math.abs(sumAll - sum30) < 1;     // месяц == всё время
    const historyShallow = oldest !== Infinity && oldest > now - 31 * oneDay; // старее 31д нет

    if (!monthEqualsAll && !historyShallow) {
        const ex = document.getElementById('fxn-stats-inaccuracy-banner');
        if (ex) ex.remove();
        return;
    }

    if (document.getElementById('fxn-stats-inaccuracy-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'fxn-stats-inaccuracy-banner';
    // Парсинговые цвета: непрозрачный фон карточки + янтарная рамка/иконка как
    // акцент предупреждения. Текст основной - читается и на светлой, и на тёмной теме.
    banner.style.cssText = 'display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 16px;background:var(--fp-bg-card, #1e1e1e);border:1px solid #f0a040;border-left:4px solid #f0a040;border-radius:10px;color:var(--fp-text-primary, #e0e0e0);font-size:13px;line-height:1.45;';
    banner.innerHTML = `
        <span class="material-symbols-rounded" style="color:#f0a040;font-size:22px;flex-shrink:0;">warning</span>
        <div style="flex:1;">
            <b style="color:#f0a040;">Похоже, данные неполные.</b>
            ${historyShallow ? 'Расширение ещё не докачало старые заказы - "за всё время" сейчас показывает только часть истории. ' : ''}
            ${monthEqualsAll ? '"За месяц" и "за всё время" совпадают, хотя вы торгуете дольше - значит старые заказы не загружены. ' : ''}
            Нажмите "Пересобрать", чтобы дотянуть всю доступную историю.
        </div>
        <button id="fxn-stats-banner-rebuild" class="btn btn-default" style="padding:6px 12px;flex-shrink:0;">Пересобрать</button>
        <button id="fxn-stats-banner-x" title="Скрыть" style="background:none;border:none;color:var(--fp-text-secondary, #a0a0a0);font-size:20px;cursor:pointer;flex-shrink:0;line-height:1;">×</button>
    `;
    host.prepend(banner);

    banner.querySelector('#fxn-stats-banner-x').addEventListener('click', () => {
        sessionStorage.setItem('fxnStatsBannerDismissed', '1');
        banner.remove();
    });
    banner.querySelector('#fxn-stats-banner-rebuild').addEventListener('click', async () => {
        banner.querySelector('#fxn-stats-banner-rebuild').textContent = 'Сбор...';
        showStatsLoading({ sub: 'Пересобираем историю заказов с FunPay…' });
        try { await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: _fxnCfg().resetAction }); } catch (_) {}
        try { chrome.runtime.sendMessage({ action: _fxnCfg().updateAction }); } catch (_) {}
    });
}

// Позволяет другим модулям (панель фильтров) пересчитать карточки.
if (typeof window !== 'undefined') {
    window.fxnRefreshStatsCards = function () { try { displaySalesStats(); } catch (_) {} };
}

// Попап "Стойте, это не точные данные!" - честно объясняет, почему сумма в Foxen
// может отличаться от того, что пользователь видит/ожидает, и как это исправить.
function _showStatsAccuracyPopup(lastUpd, ordersCount, updateBtn) {
    document.getElementById('fxn-stats-accuracy-overlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'fxn-stats-accuracy-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;';

    const box = document.createElement('div');
    box.id = 'fxn-stats-accuracy-box';
    // Парсинговые цвета (как окно копирования лота): свой непрозрачный фон + тёмный
    // скрим оверлея, поэтому окно нормально читается и на светлой, и на тёмной теме
    // FunPay, не сливаясь с фоном. Переменные --fp-* адаптируются к теме страницы.
    box.style.cssText = 'max-width:440px;width:100%;background:var(--fp-bg-card, #1e1e1e);border:1px solid var(--fp-border-color, #333);border-radius:14px;padding:18px 20px;color:var(--fp-text-primary, #e0e0e0);font-size:13px;line-height:1.5;box-shadow:0 12px 48px rgba(0,0,0,.45);max-height:88vh;overflow:auto;scrollbar-width:none;-ms-overflow-style:none;';

    const infoLine = (lastUpd || ordersCount)
        ? `<div style="margin:12px 0;padding:10px 12px;background:var(--fp-bg-main, rgba(0,0,0,.15));border:1px solid var(--fp-border-color, #333);border-radius:8px;font-size:13px;color:var(--fp-text-secondary, #a0a0a0);">
                Загружено заказов в кэше: <b style="color:var(--fp-text-primary,#e0e0e0);">${ordersCount}</b>${lastUpd ? `<br>Последнее обновление: <b style="color:var(--fp-text-primary,#e0e0e0);">${lastUpd}</b>` : ''}
           </div>`
        : '';

    box.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
            <span class="material-symbols-rounded" style="color:#f0a040;font-size:26px;">warning</span>
            <h3 style="margin:0;font-size:18px;color:var(--fp-text-primary, #e0e0e0);">Стойте, это не точные данные?</h3>
        </div>
        <p style="margin:10px 0;color:var(--fp-text-secondary, #a0a0a0);">
            Статистика собирается из вашей истории заказов на FunPay и считается на стороне расширения.
            Поэтому цифры могут немного отличаться от того, что вы ожидаете. Основные причины:
        </p>
        <ul style="margin:10px 0;padding-left:18px;color:var(--fp-text-primary, #c2c5db);">
            <li style="margin-bottom:7px;"><b>"Оплаченные" (в ожидании) входят в сумму.</b> Заказы со статусом "оплачен, но не подтверждён" учитываются в "Всего заработано". Деньги по ним ещё не получены и могут уйти в возврат. Чтобы увидеть только реально завершённое - в фильтрах оставьте лишь "Закрытые".</li>
            <li style="margin-bottom:7px;"><b>Часовой пояс.</b> День заказа определяется по Москве (как на FunPay). "За сегодня/вчера" теперь считается по МSK - если ваш пояс другой, границы суток всё равно совпадут с FunPay.</li>
            <li style="margin-bottom:7px;"><b>Глубина истории.</b> Если "За месяц" и "За всё время" совпадают - значит расширение ещё не докачало старые заказы (или FunPay отдаёт ограниченную историю). Нажмите "Пересобрать", чтобы дотянуть всю доступную историю.</li>
            <li style="margin-bottom:7px;"><b>Возвраты и валюты.</b> Возвраты и заказы в разных валютах считаются по своим правилам - переключайте фильтры статусов, чтобы сверить.</li>
        </ul>
        ${infoLine}
        <div style="display:flex;gap:10px;margin-top:16px;justify-content:flex-end;">
            <button id="fxn-acc-rebuild" class="btn btn-default" style="padding:7px 14px;">Пересобрать данные</button>
            <button id="fxn-acc-close" class="btn" style="padding:7px 14px;background:var(--fp-accent, #1b75bb);border-color:var(--fp-accent, #1b75bb);color:#fff;">Понятно</button>
        </div>
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    box.querySelector('#fxn-acc-close').addEventListener('click', close);
    box.querySelector('#fxn-acc-rebuild').addEventListener('click', async () => {
        close();
        if (updateBtn && chrome.runtime?.id) {
            _setResetBtnState(updateBtn, true);
            showStatsLoading({ sub: 'Пересобираем историю заказов с FunPay…' });
            await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: _fxnCfg().resetAction });
            await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: _fxnCfg().updateAction });
        }
    });
}

let _fxnDynDaysOverride = null;
const _FXN_MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const _FXN_CUR_SYM = { RUB: '₽', USD: '$', EUR: '€' };

function _getDynDays(period) {
    if (_fxnDynDaysOverride) return _fxnDynDaysOverride;
    if (period === 'today' || period === 'yesterday' || period === '24h' || period === '7d') return 7;
    if (period === '90d' || period === '365d' || period === 'all') return 90;
    return 30;
}

function _syncPeriodPills(activePeriod) {
    const quick = new Set(['7d', '30d', 'all']);
    document.querySelectorAll('.fp-period-pill').forEach(btn => {
        const isActive = btn.dataset.period === activePeriod;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    const sel = document.getElementById('fpTools-stats-period');
    if (sel) sel.classList.toggle('has-custom', !quick.has(activePeriod));
}

function _syncDynPills(days) {
    document.querySelectorAll('.fp-dyn-pill').forEach(btn => {
        const isActive = Number(btn.dataset.dynDays) === Number(days);
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
}

function _buildDailySeries(allOrders, daysCount, targetLot) {
    const ONE_DAY = 24 * 3600 * 1000;
    const MSK_OFFSET = 3 * 3600 * 1000;
    const chartCur = _fxnEffectiveChartCurrency();
    const _purchases = !!(window.fxnStatsCfg);
    let flt = { stClosed: true, stPaid: true, stRefunded: !_purchases };
    try { if (typeof window.fxnGetStatsFilters === 'function') flt = window.fxnGetStatsFilters(); } catch (_) {}

    const mskNow = Date.now() + MSK_OFFSET;
    const mskToday = Math.floor(mskNow / ONE_DAY) * ONE_DAY;
    const buckets = [];
    const byKey = new Map();

    for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(mskToday - i * ONE_DAY);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
        const label = `${d.getUTCDate()} ${_FXN_MONTHS_SHORT[d.getUTCMonth()]}`;
        const item = {
            dayKey: key,
            label,
            revenueRUB: 0,
            revenueByCur: { RUB: 0, USD: 0, EUR: 0 },
            ordersCount: 0,
            paidCount: 0,
            avgRUB: 0,
            buyersSet: new Set(),
            buyersCount: 0
        };
        buckets.push(item);
        byKey.set(key, item);
    }

    for (const orderId in allOrders) {
        const o = allOrders[orderId];
        if (!o) continue;
        if (targetLot && !_matchesLot(o.description, targetLot)) continue;
        const ts = normalizeOrderTimestamp(o);
        if (!ts) continue;
        const md = new Date(ts + MSK_OFFSET);
        const key = `${md.getUTCFullYear()}-${String(md.getUTCMonth() + 1).padStart(2, '0')}-${String(md.getUTCDate()).padStart(2, '0')}`;
        const bucket = byKey.get(key);
        if (!bucket) continue;

        const rawSt = String(o.orderStatus || o.status || '').toLowerCase().trim();
        const st = (rawSt === 'paid' || rawSt === 'info' || rawSt.includes('оплач') || rawSt.includes('в работе') || rawSt.includes('pending')) ? 'paid'
            : (rawSt === 'refunded' || rawSt === 'warning' || rawSt.includes('возврат') || rawSt.includes('отмен') || rawSt.includes('refund') || rawSt.includes('cancel')) ? 'refunded'
            : 'closed';
        if (st === 'refunded' && flt.stRefunded === false) continue;
        if (st === 'paid' && flt.stPaid === false) continue;
        if (st === 'closed' && flt.stClosed === false) continue;

        const rawCur = String(o.currency || 'RUB').toUpperCase().trim();
        const cur = (rawCur.includes('USD') || rawCur.includes('$')) ? 'USD'
            : ((rawCur.includes('EUR') || rawCur.includes('€')) ? 'EUR' : 'RUB');
        const price = typeof o.price === 'number' ? (isNaN(o.price) ? 0 : o.price)
            : (parseFloat(String(o.price || '0').replace(/[\s\u00A0\u202F]/g, '').replace(',', '.')) || 0);

        bucket.ordersCount++;
        if (o.buyerId || o.buyerUsername) bucket.buyersSet.add(o.buyerId || o.buyerUsername);
        if (st === 'closed' || st === 'paid') {
            bucket.paidCount++;
            bucket.revenueByCur[cur] += price;
            bucket.revenueRUB += _fxnConvertMoney(price, cur, chartCur);
        }
    }

    for (const b of buckets) {
        b.avgRUB = b.paidCount > 0 ? b.revenueRUB / b.paidCount : 0;
        b.buyersCount = b.buyersSet.size;
        delete b.buyersSet;
    }
    return buckets;
}

function _smoothSvgPath(pts, minY = -Infinity, maxY = Infinity) {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    const clampY = (y) => Math.max(minY, Math.min(maxY, y));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
        d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
}

function _renderTrendBadge(el, cur, prev) {
    if (!el) return;
    if (!prev || prev <= 0) {
        el.textContent = '';
        el.className = 'fp-stat-trend';
        return;
    }
    const pct = ((cur - prev) / prev) * 100;
    const rounded = Math.round(pct);
    if (Math.abs(rounded) === 0 && cur === prev) {
        el.textContent = '';
        el.className = 'fp-stat-trend';
        return;
    }
    const up = pct >= 0;
    el.className = `fp-stat-trend ${up ? 'is-up' : 'is-down'}`;
    el.textContent = `${up ? '↑ +' : '↓ '}${rounded}%`;
}

function _renderMiniSparkline(container, values, idSuffix) {
    if (!container) return;
    const arr = (values && values.length >= 2) ? values : [0, 0];
    const maxV = Math.max(...arr, 1);
    const W = 90, H = 30, PAD = 2;
    const pts = arr.map((v, i) => ({
        x: PAD + (i / (arr.length - 1)) * (W - PAD * 2),
        y: (H - PAD) - (Math.max(0, v) / maxV) * (H - PAD * 2)
    }));
    const lineD = _smoothSvgPath(pts, PAD, H - PAD);
    const areaD = `${lineD} L ${(W - PAD).toFixed(1)} ${H} L ${PAD} ${H} Z`;
    const gid = `fxnSparkGrad_${idSuffix}`;
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style="stop-color:var(--fxn-accent,#c026d3);stop-opacity:0.26"/>
                <stop offset="100%" style="stop-color:var(--fxn-accent,#c026d3);stop-opacity:0"/>
            </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#${gid})"/>
        <path d="${lineD}" fill="none" style="stroke:var(--fxn-accent,#c026d3)" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
}

function _formatShortAxis(val) {
    const chartCur = _fxnEffectiveChartCurrency();
    const curApi = _fxnCur();
    if (curApi) return curApi.formatShortAxis(val, chartCur);
    if (val >= 1000) {
        const k = val / 1000;
        return (k >= 10 || Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)) + 'k ₽';
    }
    return Math.round(val) + ' ₽';
}

function _formatDayCallout(bucket) {
    const displayCur = _fxnDisplayCur();
    const curApi = _fxnCur();
    if (displayCur !== 'ORIG' && curApi) {
        const total = curApi.sumToCurrency(bucket.revenueByCur, displayCur);
        return curApi.format(total, displayCur, { compact: true });
    }
    const parts = [];
    for (const cur of ['RUB', 'USD', 'EUR']) {
        const v = bucket.revenueByCur[cur] || 0;
        if (v > 0) {
            const digits = Number.isInteger(v) ? 0 : 2;
            parts.push(`${v.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: 2 })} ${_FXN_CUR_SYM[cur]}`);
        }
    }
    return parts.length ? parts.join(' · ') : '0 ₽';
}

function _renderDynamicsChart(allOrders, daysCount, targetLot) {
    const wrap = document.getElementById('fpTools-dyn-chart');
    if (!wrap) return;
    _syncDynPills(daysCount);

    const series = _buildDailySeries(allOrders, daysCount, targetLot);
    const W = Math.max(520, Math.round(wrap.clientWidth || 820));
    const H = 200;
    const PAD = { t: 28, r: 22, b: 30, l: 58 };
    const cw = W - PAD.l - PAD.r;
    const ch = H - PAD.t - PAD.b;

    const rawMax = Math.max(...series.map(d => d.revenueRUB), 0);
    const ticks = 3;
    const _niceStep = (raw) => {
        if (raw <= 0) return 50;
        const pow = Math.pow(10, Math.floor(Math.log10(raw)));
        const frac = raw / pow;
        const nice = frac <= 1 ? 1 : (frac <= 2 ? 2 : (frac <= 2.5 ? 2.5 : (frac <= 5 ? 5 : 10)));
        return nice * pow;
    };
    const tickStep = rawMax > 0 ? _niceStep((rawMax * 1.15) / ticks) : 50;
    const maxV = tickStep * ticks;

    const baseY = PAD.t + ch;
    const pts = series.map((b, i) => ({
        x: PAD.l + (series.length > 1 ? (i / (series.length - 1)) * cw : cw / 2),
        y: baseY - (Math.max(0, b.revenueRUB) / maxV) * ch,
        bucket: b
    }));

    const lineD = _smoothSvgPath(pts, PAD.t, baseY);
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`;

    let gridSvg = '';
    for (let i = 0; i <= ticks; i++) {
        const val = tickStep * i;
        const y = baseY - (val / maxV) * ch;
        gridSvg += `<line x1="${PAD.l}" y1="${y.toFixed(1)}" x2="${W - PAD.r}" y2="${y.toFixed(1)}" class="fp-dyn-gridline"/>`;
        gridSvg += `<text x="${PAD.l - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="fp-dyn-axis-label">${_formatShortAxis(val)}</text>`;
    }

    const step = daysCount <= 7 ? 1 : (daysCount <= 30 ? 4 : 12);
    let xLabelsSvg = '';
    pts.forEach((p, idx) => {
        if (idx === 0 || idx === pts.length - 1 || idx % step === 0) {
            if (idx !== pts.length - 1 && (pts.length - 1 - idx) < step * 0.55) return;
            const anchor = idx === 0 ? 'start' : (idx === pts.length - 1 ? 'end' : 'middle');
            xLabelsSvg += `<text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="${anchor}" class="fp-dyn-axis-label">${_fxnEsc(p.bucket.label)}</text>`;
        }
    });

    let activeIdx = pts.length - 1;
    for (let i = pts.length - 1; i >= 0; i--) {
        if (pts[i].bucket.revenueRUB > 0) { activeIdx = i; break; }
    }
    const ap = pts[activeIdx];
    const hasAnyData = rawMax > 0;

    wrap.classList.remove('is-hovering');
    wrap.innerHTML = `
        <svg class="fp-dyn-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="График динамики продаж">
            <defs>
                <linearGradient id="fxnDynAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style="stop-color:var(--fxn-accent,#c026d3);stop-opacity:0.28"/>
                    <stop offset="100%" style="stop-color:var(--fxn-accent,#c026d3);stop-opacity:0.01"/>
                </linearGradient>
            </defs>
            ${gridSvg}
            <path d="${areaD}" fill="url(#fxnDynAreaGrad)"/>
            <path d="${lineD}" fill="none" class="fp-dyn-line"/>
            ${xLabelsSvg}
            <line id="fxnDynCross" x1="${ap.x.toFixed(1)}" y1="${PAD.t}" x2="${ap.x.toFixed(1)}" y2="${baseY}" class="fp-dyn-cross"/>
            <circle id="fxnDynDotGlow" cx="${ap.x.toFixed(1)}" cy="${ap.y.toFixed(1)}" r="9" class="fp-dyn-dot-glow"/>
            <circle id="fxnDynDot" cx="${ap.x.toFixed(1)}" cy="${ap.y.toFixed(1)}" r="4.5" class="fp-dyn-dot"/>
        </svg>
        <div class="fp-dyn-callout" id="fxnDynCallout">
            <div class="fp-dyn-callout-val">${_fxnEsc(_formatDayCallout(ap.bucket))}</div>
            <div class="fp-dyn-callout-sub">${_fxnEsc(ap.bucket.label)} · ${ap.bucket.ordersCount} зак.</div>
        </div>
        ${hasAnyData ? '' : '<div class="fp-dyn-empty">За этот интервал продаж нет</div>'}
    `;

    const svg = wrap.querySelector('.fp-dyn-svg');
    const cross = wrap.querySelector('#fxnDynCross');
    const dot = wrap.querySelector('#fxnDynDot');
    const dotGlow = wrap.querySelector('#fxnDynDotGlow');
    const callout = wrap.querySelector('#fxnDynCallout');

    const svgToWrapPx = (sx, sy) => {
        const wrapRect = wrap.getBoundingClientRect();
        if (svg && typeof svg.getScreenCTM === 'function' && typeof DOMPoint === 'function') {
            const ctm = svg.getScreenCTM();
            if (ctm) {
                const screenPt = new DOMPoint(sx, sy).matrixTransform(ctm);
                return { x: screenPt.x - wrapRect.left, y: screenPt.y - wrapRect.top, w: wrapRect.width };
            }
        }
        const rect = svg ? svg.getBoundingClientRect() : wrapRect;
        return {
            x: (rect.left - wrapRect.left) + (sx / W) * rect.width,
            y: (rect.top - wrapRect.top) + (sy / H) * rect.height,
            w: wrapRect.width
        };
    };

    const clientToSvgX = (clientX, clientY) => {
        if (svg && typeof svg.getScreenCTM === 'function' && typeof DOMPoint === 'function') {
            const ctm = svg.getScreenCTM();
            if (ctm) {
                return new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse()).x;
            }
        }
        const rect = svg.getBoundingClientRect();
        return rect.width ? ((clientX - rect.left) / rect.width) * W : 0;
    };

    const placeAt = (idx) => {
        const p = pts[idx];
        if (!p || !svg || !callout) return;
        activeIdx = idx;
        cross.setAttribute('x1', p.x.toFixed(1));
        cross.setAttribute('x2', p.x.toFixed(1));
        dot.setAttribute('cx', p.x.toFixed(1));
        dot.setAttribute('cy', p.y.toFixed(1));
        dotGlow.setAttribute('cx', p.x.toFixed(1));
        dotGlow.setAttribute('cy', p.y.toFixed(1));
        callout.querySelector('.fp-dyn-callout-val').textContent = _formatDayCallout(p.bucket);
        callout.querySelector('.fp-dyn-callout-sub').textContent = `${p.bucket.label} · ${p.bucket.ordersCount} зак.`;

        const pos = svgToWrapPx(p.x, p.y);
        const halfW = (callout.offsetWidth || 96) / 2 + 6;
        const clampedX = Math.max(halfW, Math.min(Math.max(halfW, pos.w - halfW), pos.x));
        callout.style.left = `${clampedX.toFixed(1)}px`;
        callout.style.top = `${Math.max(4, pos.y - 12).toFixed(1)}px`;
    };
    placeAt(activeIdx);

    if (svg) {
        svg.addEventListener('pointerenter', () => {
            wrap.classList.add('is-hovering');
        });
        svg.addEventListener('pointermove', (e) => {
            wrap.classList.add('is-hovering');
            const svgX = clientToSvgX(e.clientX, e.clientY);
            let best = 0, bestDist = Infinity;
            for (let i = 0; i < pts.length; i++) {
                const dist = Math.abs(pts[i].x - svgX);
                if (dist < bestDist) { bestDist = dist; best = i; }
            }
            placeAt(best);
        });
        svg.addEventListener('pointerleave', () => {
            wrap.classList.remove('is-hovering');
        });
        svg.style.cursor = 'pointer';
        svg.addEventListener('click', () => {
            const p = pts[activeIdx];
            if (p && p.bucket && p.bucket.ordersCount > 0 && typeof window.fxnShowDayOrders === 'function') {
                window.fxnShowDayOrders(p.bucket.dayKey);
            }
        });
    }
}

function _enhanceFunPayOrdersFilterBar() {
    const contentRoot = document.getElementById('content') || document.querySelector('.wrapper-content') || document.body;
    if (!contentRoot) return;

    const forms = Array.from(contentRoot.querySelectorAll('form'));
    const filterForm = forms.find(f =>
        !f.closest('.foxen-stats-container') &&
        f.querySelector('input[name="id"], input[name="buyer"], input[name="seller"], select[name="state"], select[name="game"]')
    );
    if (!filterForm || filterForm.dataset.fxnFilterEnhanced) return;
    filterForm.dataset.fxnFilterEnhanced = '1';
    filterForm.classList.add('fxn-fp-order-filter');

    // Переносим нативную кнопку «Выгрузить» FunPay рядом с «Показать»
    const candidates = Array.from(contentRoot.querySelectorAll('a, button'));
    const exportLink = candidates.find(el => {
        if (el.closest('.foxen-stats-container') || el.closest('.orders-table') || el.closest('#fpTools-stats-modeview')) return false;
        if (el === filterForm || filterForm.contains(el)) return false;
        const href = (el.getAttribute('href') || '').toLowerCase();
        const txt = (el.textContent || '').trim().toLowerCase();
        return href.includes('tradeexport') || href.includes('ordersexport') || href.includes('/orders/export') ||
            el.classList.contains('btn-export') || txt === 'выгрузить' || txt === 'export';
    });

    if (exportLink) {
        exportLink.classList.remove('pull-right', 'float-right', 'btn-link');
        exportLink.style.float = '';
        exportLink.style.position = '';
        exportLink.classList.add('fxn-fp-export-inline');

        const showBtn = filterForm.querySelector('button[type="submit"], input[type="submit"]')
            || Array.from(filterForm.querySelectorAll('button, input[type="button"]')).find(b =>
                !b.classList.contains('dropdown-toggle') &&
                !b.closest('.bootstrap-select') &&
                /показать|show|apply|найти/i.test((b.textContent || b.value || '').trim())
            )
            || filterForm.querySelector('.btn-primary:not(.dropdown-toggle)');

        if (showBtn) {
            let anchor = showBtn;
            while (anchor && anchor.parentElement && anchor.parentElement !== filterForm) {
                anchor = anchor.parentElement;
            }
            anchor.after(exportLink);
        } else {
            filterForm.appendChild(exportLink);
        }
    }

    // Небольшая постоянная кнопка скрытия/показа нативной панели фильтров FunPay
    const STORAGE_KEY = 'foxenHideFunPayOrderFilter';
    const existingBtn = document.getElementById('fpTools-toggle-fp-filters');
    if (existingBtn) return;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'fpTools-toggle-fp-filters';
    toggleBtn.className = 'fxn-fp-filter-toggle-btn';

    const applyHiddenState = (hidden) => {
        filterForm.classList.toggle('fxn-fp-filter-hidden', hidden);
        toggleBtn.classList.toggle('is-collapsed', hidden);
        toggleBtn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
        toggleBtn.title = hidden ? 'Показать фильтры FunPay' : 'Скрыть фильтры FunPay';
        toggleBtn.setAttribute('aria-label', toggleBtn.title);
        toggleBtn.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">${hidden ? 'visibility' : 'visibility_off'}</span>`;
    };

    let isHidden = false;
    try { isHidden = localStorage.getItem(STORAGE_KEY) === '1'; } catch (_) {}
    applyHiddenState(isHidden);

    toggleBtn.addEventListener('click', () => {
        isHidden = !isHidden;
        try { localStorage.setItem(STORAGE_KEY, isHidden ? '1' : '0'); } catch (_) {}
        applyHiddenState(isHidden);
    });

    const pageH1 = Array.from(contentRoot.querySelectorAll('h1')).find(h => !h.closest('.foxen-stats-container'));
    if (pageH1 && pageH1.parentElement) {
        const titleBar = document.createElement('div');
        titleBar.className = 'fxn-fp-orders-titlebar';
        pageH1.parentElement.insertBefore(titleBar, pageH1);
        titleBar.appendChild(pageH1);
        titleBar.appendChild(toggleBtn);
    } else {
        filterForm.before(toggleBtn);
    }
}

function initializeSalesStatistics() {
    if (!window.location.pathname.includes(_fxnCfg().pathMatch)) return;
    const ordersTable = document.querySelector('.orders-table');
    if (!ordersTable || document.getElementById('fpTools-stats-period')) return;

    try { _enhanceFunPayOrdersFilterBar(); } catch (_) {}

    const statsContainer = document.createElement('div');
    statsContainer.innerHTML = getStatsBlockHTML();
    ordersTable.before(statsContainer);

    const periodSelect = document.getElementById("fpTools-stats-period");
    const savedPeriod = localStorage.getItem("foxenStatsPeriod") || localStorage.getItem("fpToolsStatsPeriod") || "30d";
    periodSelect.value = savedPeriod;
    _syncPeriodPills(savedPeriod);
    periodSelect.addEventListener('change', () => {
        localStorage.setItem("foxenStatsPeriod", periodSelect.value);
        _fxnDynDaysOverride = null;
        _syncPeriodPills(periodSelect.value);
        displaySalesStats();
        if (typeof window.fxnRefreshStatsModes === 'function') {
            window.fxnRefreshStatsModes();
        }
    });

    // Быстрые кнопки выбора периода (синхронизируются с select)
    statsContainer.querySelectorAll('.fp-period-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            const p = btn.dataset.period;
            if (!p || !periodSelect) return;
            periodSelect.value = p;
            periodSelect.dispatchEvent(new Event('change'));
        });
    });

    // Переключатели интервала встроенного графика «Динамика продаж»
    statsContainer.querySelectorAll('.fp-dyn-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            const days = Number(btn.dataset.dynDays);
            if (!days) return;
            _fxnDynDaysOverride = days;
            const map = window._fxnOrdersMap || {};
            const lot = typeof window.fxnGetSelectedLot === 'function' ? window.fxnGetSelectedLot() : null;
            _renderDynamicsChart(map, days, lot);
        });
    });

    // Roving-focus fallback для [role="toolbar"] при отсутствии нативного focusgroup
    if (!('focusGroup' in HTMLElement.prototype)) {
        const toolbar = statsContainer.querySelector('[role="toolbar"]');
        if (toolbar) {
            const items = Array.from(toolbar.querySelectorAll('button, select')).filter(el => !el.closest('.fp-lot-dropdown'));
            items.forEach((el, i) => { el.tabIndex = i === 0 ? 0 : -1; });
            toolbar.addEventListener('focusin', (e) => {
                if (items.includes(e.target)) {
                    items.forEach(el => { el.tabIndex = el === e.target ? 0 : -1; });
                }
            });
            toolbar.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
                const idx = items.indexOf(document.activeElement);
                if (idx === -1) return;
                let next = idx;
                if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
                else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
                else if (e.key === 'Home') next = 0;
                else if (e.key === 'End') next = items.length - 1;
                e.preventDefault();
                items[next].focus();
            });
        }
    }

    // Интерактивный комбобокс лотов
    const lotTrigger = document.getElementById('fpTools-lot-trigger');
    lotTrigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        _toggleLotDropdown();
    });

    const lotSearch = document.getElementById('fpTools-lot-search');
    const lotClear = document.getElementById('fpTools-lot-search-clear');
    lotSearch?.addEventListener('input', () => {
        const val = lotSearch.value.trim();
        if (lotClear) lotClear.style.display = val ? 'inline' : 'none';
        _renderLotDropdownList(val);
    });
    lotClear?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lotSearch) {
            lotSearch.value = '';
            lotSearch.focus();
        }
        if (lotClear) lotClear.style.display = 'none';
        _renderLotDropdownList('');
    });

    // Закрытие дропдауна при клике вне его
    document.addEventListener('click', (e) => {
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!targetEl?.closest?.('#fpTools-lot-combobox-wrap')) {
            _closeLotDropdown();
        }
    });

    window.fxnOnLotChanged = function (selectedLot) {
        displaySalesStats();
        if (typeof window.fxnRefreshStatsModes === 'function') {
            window.fxnRefreshStatsModes();
        }
    };

    if (window.FoxenCurrency && !window.__fxnStatsCurrencyBound) {
        window.__fxnStatsCurrencyBound = true;
        window.FoxenCurrency.onChange(() => {
            displaySalesStats();
            if (typeof window.fxnRefreshStatsModes === 'function') {
                window.fxnRefreshStatsModes();
            }
        });
    }

    const updateBtn = document.getElementById("fpTools-stats-reset");
    updateBtn.addEventListener('click', async () => {
        if (!chrome.runtime?.id) {
            alert("Пожалуйста, обновите страницу (F5) — расширение Foxen было перезагружено и связь со старой страницей разорвалась.");
            return;
        }
        _setResetBtnState(updateBtn, true);
        showStatsLoading({ sub: 'Обновляем историю заказов с FunPay…' });
        // Сначала сбрасываем базу (быстро), затем запускаем сбор.
        // Сбор НЕ ожидаем здесь — он занимает минуты. UI разблокируется
        // автоматически через chrome.storage.onChanged когда collectingKey → false.
        try { await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: _fxnCfg().resetAction }); } catch (_) {}
        try { chrome.runtime.sendMessage({ action: _fxnCfg().updateAction }); } catch (_) {}
    });

    // Кнопка "почему цифры могут отличаться" - объясняет расхождения и даёт пересобрать данные.
    const accuracyBtn = document.getElementById("fpTools-stats-accuracy");
    accuracyBtn?.addEventListener('click', async () => {
        let lastUpd = '';
        let ordersCount = 0;
        try {
            const _luk = _fxnCfg().lastUpdateKey;
            const foxenSalesLastUpdate = (await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(_luk))[_luk];
            ordersCount = await (window.fxnOrdersDB || FPTSalesDB).count();
            if (foxenSalesLastUpdate) lastUpd = new Date(foxenSalesLastUpdate).toLocaleString();
        } catch (_) {}
        _showStatsAccuracyPopup(lastUpd, ordersCount, updateBtn);
    });
    
    displaySalesStats();
    if (chrome.runtime?.id) {
        // При первом заходе, если база ещё пустая, сразу показываем красивую загрузку,
        // не дожидаясь первого commit'а — чтобы юзер не увидел «Нет данных».
        (async () => {
            try {
                const c = await (window.fxnOrdersDB || FPTSalesDB).count();
                if (!c) showStatsLoading();
            } catch (_) {}
        })();
        chrome.runtime.sendMessage({ action: _fxnCfg().updateAction });
    }

    // Несколько режимов отображения статистики (графики/диаграммы/детально/полный).
    if (typeof initSalesModes === 'function') initSalesModes();

    // Expand/collapse "Показать ещё"
    const expandBtn = document.getElementById('fpTools-stats-expand-btn');
    const extraBlock = document.getElementById('fpTools-stats-extra');
    if (expandBtn && extraBlock) {
        expandBtn.addEventListener('click', () => {
            const open = extraBlock.style.display !== 'none';
            extraBlock.style.display = open ? 'none' : 'block';
            expandBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
            const arrow = expandBtn.querySelector('.fp-stats-expand-arrow');
            if (arrow) arrow.classList.toggle('open', !open);
            expandBtn.querySelector('.fp-stats-expand-label').textContent = open ? 'Показать ещё' : 'Скрыть';
        });
    }

    // Слушаем изменения в хранилище, чтобы обновить UI
    chrome.storage.onChanged.addListener((changes, namespace) => {
        // Проверяем, существует ли еще расширение, чтобы избежать ошибки
        if (!chrome.runtime?.id) return;
        
        const statsBlock = document.getElementById('fpTools-stats-reset');
        if (!statsBlock) return; // И если блока статистики больше нет на странице

        // Пока идёт сбор — на каждом commit'е обновляем живой счётчик в оверлее.
        if (changes[_fxnCfg().lastUpdateKey]) {
            (async () => {
                try {
                    const _ck2 = _fxnCfg().collectingKey;
                    const collecting = (await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(_ck2))[_ck2];
                    if (collecting && document.getElementById('fpTools-stats-loading')) {
                        const c = await (window.fxnOrdersDB || FPTSalesDB).count();
                        updateStatsLoadingCount(c);
                    }
                } catch (_) {}
            })();
        }

        // Флаг сбора переключился в false → процесс завершён: прячем оверлей,
        // рисуем карточки и возвращаем кнопку в исходное состояние.
        if (changes[_fxnCfg().collectingKey] && changes[_fxnCfg().collectingKey].newValue === false) {
            console.log("Foxen: Сбор завершён, показываем статистику.");
            hideStatsLoading();
            displaySalesStats();
            const updateBtn = document.getElementById("fpTools-stats-reset");
            _setResetBtnState(updateBtn, false);
        }

        // Ошибка сбора — показываем причину прямо в блоке статистики.
        const errKey = _fxnCfg().collectingKey === 'foxenSalesCollecting'
            ? 'foxenSalesError' : 'foxenPurchasesError';
        if (changes[errKey] && changes[errKey].newValue) {
            hideStatsLoading();
            _showStatsCollectError(changes[errKey].newValue);
            const updateBtn = document.getElementById("fpTools-stats-reset");
            _setResetBtnState(updateBtn, false);
        }
    });
}

// --- Hide Balance ---
function initializeHideBalance() {
    const balanceElements = document.querySelectorAll('.badge-balance, .balances-value');
    balanceElements.forEach(el => {
        // stash original once so we can restore when toggled off
        if (el.dataset.fxnOrigBalance === undefined) el.dataset.fxnOrigBalance = el.textContent;
        el.textContent = el.textContent.replace(/[\d.,\s]/g, '?');
    });
    // 3.0.6.2: now that the text is masked, drop the document_start pre-hide CSS so the
    // "?" masked value is shown (instead of the transparent/•••• placeholder).
    const preHide = document.getElementById('foxen-balance-prehide');
    if (preHide) preHide.remove();
}

function restoreBalance() {
    document.querySelectorAll('.badge-balance, .balances-value').forEach(el => {
        if (el.dataset.fxnOrigBalance !== undefined) {
            el.textContent = el.dataset.fxnOrigBalance;
        }
    });
    // ensure the early mask is gone when balance hiding is turned off
    const preHide = document.getElementById('foxen-balance-prehide');
    if (preHide) preHide.remove();
}

// 3.0: react to the toggle instantly - no page reload needed.
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes.hideBalance) return;
        if (changes.hideBalance.newValue === true) initializeHideBalance();
        else restoreBalance();
    });
}

// --- View Promo Icons ---
function initializeViewPromoIcons() {
    const promoOffers = document.querySelectorAll('a.tc-item.offer-promo');
    promoOffers.forEach(offer => {
        const priceContainer = offer.querySelector('.tc-price');
        if (!priceContainer || priceContainer.querySelector('.foxen-promo-icon')) return;
        
        const iconContainer = priceContainer.querySelector('.sc-offer-icons') || document.createElement('div');
        if (!iconContainer.classList.contains('sc-offer-icons')) {
            iconContainer.className = 'sc-offer-icons';
            priceContainer.appendChild(iconContainer);
        }

        const promoIcon = createElement('div', { 
            class: 'promo-offer-icon fxn-promo-offer-highlight foxen-promo-icon',
            title: 'Промо-лот'
        }, { 
            marginLeft: '4px' 
        });
        iconContainer.appendChild(promoIcon);
    });
}