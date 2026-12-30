// content/features/piggy_bank.js
'use strict';

const PB_CURRENCY_SYMBOLS = { RUB: '₽', USD: '$', EUR: '€' };
const PB_DEFAULT_RATES_TO_RUB = { RUB: 1, USD: 85, EUR: 92 };
const PB_RATES_CACHE_KEY = 'foxenPiggyCurrencyRates';
const PB_RATES_TTL_MS = 6 * 60 * 60 * 1000;
const PB_RATES_API_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json';

let piggyBanks = [];
let currentBalance = 0;
let currentBalanceInfo = { amount: 0, currency: 'RUB' };
let pbRatesToRub = { ...PB_DEFAULT_RATES_TO_RUB };
let pbRatesFetchInFlight = null;
let pbNavbarObserver = null;
let pbNavbarObserverTimer = null;

function normalizePbCurrency(cur) {
    const code = String(cur || '').trim().toUpperCase();
    if (code === 'USD' || code === '$') return 'USD';
    if (code === 'EUR' || code === '€') return 'EUR';
    return 'RUB';
}

function detectCurrencyFromText(rawText) {
    const s = String(rawText || '');
    if (/\$|\bUSD\b/i.test(s)) return 'USD';
    if (/€|\bEUR\b/i.test(s)) return 'EUR';
    if (/₽|\bRUB\b|руб/i.test(s)) return 'RUB';
    try {
        const appData = document.body?.dataset?.appData;
        if (appData) {
            const parsed = JSON.parse(appData);
            if (parsed?.currency) return normalizePbCurrency(parsed.currency);
        }
    } catch (_) {}
    return 'RUB';
}

function getCurrentBalanceInfo() {
    const balanceElement = document.querySelector('.badge-balance, .user-link-balance, .balances-value');
    if (!balanceElement) return { amount: 0, currency: 'RUB' };

    // Читаем исходный баланс из dataset, если hideBalance замаскировал textContent
    const rawText = balanceElement.dataset.fxnOrigBalance !== undefined
        ? balanceElement.dataset.fxnOrigBalance
        : (balanceElement.textContent || '');
    const currency = detectCurrencyFromText(rawText);
    const cleaned = String(rawText)
        .replace(/[\s\u00a0\u202f]+/g, '')
        .replace(/[^\d.,-]/g, '')
        .replace(',', '.');
    const balance = parseFloat(cleaned);

    return { amount: Number.isFinite(balance) ? balance : 0, currency };
}

function getCurrentBalance() {
    return getCurrentBalanceInfo().amount;
}

function convertPbAmount(amount, fromCur, toCur) {
    const val = Number(amount) || 0;
    const f = normalizePbCurrency(fromCur);
    const t = normalizePbCurrency(toCur);
    if (f === t) return val;
    const fromRate = Number(pbRatesToRub[f]) || 1;
    const toRate = Number(pbRatesToRub[t]) || 1;
    return (val * fromRate) / toRate;
}

function formatPbMoney(amount, currency) {
    const cur = normalizePbCurrency(currency);
    const sym = PB_CURRENCY_SYMBOLS[cur] || '₽';
    const raw = Number(amount) || 0;
    const rounded = (cur === 'RUB' && Math.abs(raw) >= 10)
        ? Math.round(raw)
        : Math.round(raw * 100) / 100;
    return `${rounded.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${sym}`;
}

function formatBalanceSummaryText(targetCurrency) {
    const baseText = formatPbMoney(currentBalanceInfo.amount, currentBalanceInfo.currency);
    if (!targetCurrency) return baseText;
    const target = normalizePbCurrency(targetCurrency);
    if (target === currentBalanceInfo.currency) return baseText;
    const converted = convertPbAmount(currentBalanceInfo.amount, currentBalanceInfo.currency, target);
    return `${baseText} (≈ ${formatPbMoney(converted, target)})`;
}

function syncPiggyBankCurrentAmounts() {
    piggyBanks.forEach(pb => {
        pb.currency = normalizePbCurrency(pb.currency);
        pb.currentAmount = convertPbAmount(currentBalanceInfo.amount, currentBalanceInfo.currency, pb.currency);
    });
}

function ensurePbRates() {
    if (pbRatesFetchInFlight) return pbRatesFetchInFlight;
    pbRatesFetchInFlight = fetch(PB_RATES_API_URL)
        .then(res => (res && res.ok ? res.json() : null))
        .then(data => {
            const usdToRub = Number(data?.usd?.rub);
            const usdToEur = Number(data?.usd?.eur);
            if (!Number.isFinite(usdToRub) || usdToRub <= 1 || !Number.isFinite(usdToEur) || usdToEur <= 0) return;
            pbRatesToRub = { RUB: 1, USD: usdToRub, EUR: usdToRub / usdToEur };
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            extApi?.storage?.local?.set({ [PB_RATES_CACHE_KEY]: { toRub: pbRatesToRub, updatedAt: Date.now() } });
            syncPiggyBankCurrentAmounts();
            renderNavbarIcon();
            renderPiggyBankSettings();
        })
        .catch(() => {})
        .finally(() => {
            pbRatesFetchInFlight = null;
        });
    return pbRatesFetchInFlight;
}

function escapePbHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function pluralizeRu(n, one, few, many) {
    const abs = Math.abs(Math.trunc(n)) % 100;
    const last = abs % 10;
    if (abs >= 11 && abs <= 14) return many;
    if (last === 1) return one;
    if (last >= 2 && last <= 4) return few;
    return many;
}

async function loadPiggyBanks() {
    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    const data = await extApi.storage.local.get(['foxenPiggyBanks', PB_RATES_CACHE_KEY]);
    const cachedRates = data?.[PB_RATES_CACHE_KEY];
    if (cachedRates?.toRub && Number(cachedRates.toRub.USD) > 1 && Number(cachedRates.toRub.EUR) > 1) {
        pbRatesToRub = {
            RUB: 1,
            USD: Number(cachedRates.toRub.USD),
            EUR: Number(cachedRates.toRub.EUR)
        };
    }

    piggyBanks = (data.foxenPiggyBanks || []).map(pb => ({
        ...pb,
        currency: normalizePbCurrency(pb.currency)
    }));
    currentBalanceInfo = getCurrentBalanceInfo();
    currentBalance = currentBalanceInfo.amount;
    syncPiggyBankCurrentAmounts();

    const isCacheStale = !cachedRates?.updatedAt || (Date.now() - Number(cachedRates.updatedAt)) > PB_RATES_TTL_MS;
    if (isCacheStale) {
        ensurePbRates();
    }
}

async function savePiggyBanks() {
    // Сохраняем только структуру, а не текущий баланс
    const banksToSave = piggyBanks.map(({ id, name, goalAmount, currency, isMain }) => ({
        id,
        name,
        goalAmount,
        currency: normalizePbCurrency(currency),
        isMain
    }));
    await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenPiggyBanks: banksToSave });
    
    // Перезагружаем и рендерим все заново, чтобы обеспечить консистентность
    await loadPiggyBanks();
    renderNavbarIcon();
    renderPiggyBankSettings();
}

function openPiggyBanksPanel() {
    if (typeof window.fxnCloseAllDropdowns === 'function') {
        try { window.fxnCloseAllDropdowns(); } catch (_) {}
    }
    let popup = document.querySelector('.foxen-popup') || document.getElementById('foxenMainPopup');
    if (!popup && typeof window.__fpEnsurePopup === 'function') {
        popup = window.__fpEnsurePopup();
    }
    if (popup) {
        popup.classList.add('active');
        document.body.classList.add('fxn-popup-open');
    }
    if (typeof window.switchFoxenPanel === 'function') {
        window.switchFoxenPanel('piggy_banks');
        return;
    }
    let tries = 0;
    const maxTries = 15;
    const timer = setInterval(() => {
        tries += 1;
        if (typeof window.switchFoxenPanel === 'function') {
            clearInterval(timer);
            window.switchFoxenPanel('piggy_banks');
        } else if (tries >= maxTries) {
            clearInterval(timer);
        }
    }, 60);
}

function stopWatchingForNavbarBalance() {
    if (pbNavbarObserver) {
        try { pbNavbarObserver.disconnect(); } catch (_) {}
        pbNavbarObserver = null;
    }
    if (pbNavbarObserverTimer) {
        clearTimeout(pbNavbarObserverTimer);
        pbNavbarObserverTimer = null;
    }
}

function watchForNavbarBalance() {
    if (pbNavbarObserver || typeof MutationObserver === 'undefined') return;
    pbNavbarObserver = new MutationObserver(() => {
        if (!document.querySelector('.menu-item-balance')) return;
        stopWatchingForNavbarBalance();
        loadPiggyBanks().then(() => {
            renderNavbarIcon();
        });
    });
    pbNavbarObserver.observe(document.documentElement, { childList: true, subtree: true });
    pbNavbarObserverTimer = setTimeout(stopWatchingForNavbarBalance, 6000);
}

function renderNavbarIcon() {
    const financeLink = document.querySelector('.menu-item-balance');
    if (!financeLink || !financeLink.parentElement) return false;

    const prevLi = document.getElementById('foxen-piggy-bank-icon-li');
    if (prevLi) prevLi.remove();

    if (piggyBanks.length === 0) return true;

    const mainPb = piggyBanks.find(p => p.isMain) || piggyBanks[0];
    const mainGoal = Number(mainPb.goalAmount) || 0;
    const mainCur = Number(mainPb.currentAmount) || 0;
    const mainPct = mainGoal > 0 ? (mainCur / mainGoal) * 100 : 0;
    const mainClamped = Math.min(100, Math.max(0, mainPct));
    const mainComplete = mainGoal > 0 && mainCur >= mainGoal;

    const radius = 7.5;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - mainClamped / 100);
    const centerGlyph = mainComplete
        ? '<path d="M7.2 10.2l1.8 1.9 3.8-4.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="fxn-pb-ring-check"></path>'
        : '<circle cx="10" cy="10" r="1.9" class="fxn-pb-ring-dot"></circle>';

    const piggyBankLi = createElement('li', { id: 'foxen-piggy-bank-icon-li', class: 'dropdown' });

    let dropdownContent = '';
    piggyBanks.forEach(pb => {
        const safeName = escapePbHtml(pb.name);
        const cur = normalizePbCurrency(pb.currency);
        const goal = Number(pb.goalAmount) || 0;
        const current = Number(pb.currentAmount) || 0;
        const remaining = Math.max(0, goal - current);
        const overflow = goal > 0 ? Math.max(0, current - goal) : 0;
        const percentage = goal > 0 ? (current / goal) * 100 : 0;
        const clamped = Math.min(100, Math.max(0, percentage));
        const isComplete = goal > 0 && current >= goal;

        const infoRight = goal <= 0
            ? 'Цель не задана'
            : (isComplete
                ? (overflow > 0 ? `+${formatPbMoney(overflow, cur)}` : 'Готово')
                : `Осталось ${formatPbMoney(remaining, cur)}`);

        const doneBadge = isComplete
            ? '<span class="pb-dd-done-badge"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.4l3 3.1 6.6-6.9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>Достигнута</span>'
            : '';

        dropdownContent += `
            <div class="pb-dropdown-item${pb.isMain ? ' main' : ''}${isComplete ? ' is-complete' : ''}">
                <div class="pb-dropdown-header">
                    <div class="pb-dropdown-title-wrap">
                        <span class="pb-dropdown-title">${safeName}</span>
                        ${pb.isMain ? '<span class="pb-dd-badge">Основная</span>' : ''}
                        ${doneBadge}
                    </div>
                    <span class="pb-dropdown-percentage">${percentage.toFixed(1)}%</span>
                </div>
                <progress class="pb-dd-progress" value="${clamped.toFixed(2)}" max="100" aria-label="Прогресс цели ${safeName}"></progress>
                <div class="pb-dropdown-info">
                    <span>${formatPbMoney(current, cur)} / ${formatPbMoney(goal, cur)}</span>
                    <span>${infoRight}</span>
                </div>
            </div>
        `;
    });

    const mainSafeName = escapePbHtml(mainPb.name);
    const navBalanceText = formatBalanceSummaryText(mainPb.currency);
    piggyBankLi.innerHTML = `
        <a href="#" class="fxn-pb-nav-trigger${mainComplete ? ' is-complete' : ''}" role="button" aria-haspopup="true" aria-expanded="false" title="${mainSafeName}: ${mainPct.toFixed(1)}%">
            <span class="fxn-pb-nav-pill">
                <svg class="fxn-pb-ring" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                    <circle class="fxn-pb-ring-track" cx="10" cy="10" r="${radius}" fill="none" stroke-width="2.2"></circle>
                    <circle class="fxn-pb-ring-fill" cx="10" cy="10" r="${radius}" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(3)}" stroke-dashoffset="${dashOffset.toFixed(3)}" transform="rotate(-90 10 10)"></circle>
                    ${centerGlyph}
                </svg>
                <span class="fxn-pb-nav-pct">${Math.round(mainPct)}%</span>
            </span>
        </a>
        <div class="fxn-pb-dd-wrap">
            <div class="foxen-piggy-bank-dropdown">
                <div class="pb-dd-head">
                    <span class="pb-dd-title">Копилки целей</span>
                    <span class="pb-dd-balance">${navBalanceText}</span>
                </div>
                <div class="pb-dd-list">
                    ${dropdownContent}
                </div>
                <div class="pb-dropdown-footer">
                    <button type="button" class="pb-dd-action-btn" id="fxn-pb-quick-add-btn">+ Новая копилка</button>
                    <a href="#" class="pb-dd-manage-link" id="manage-piggy-banks-link">Управлять →</a>
                </div>
            </div>
        </div>
    `;

    financeLink.parentElement.insertAdjacentElement('afterend', piggyBankLi);

    const trigger = piggyBankLi.querySelector('.fxn-pb-nav-trigger');
    trigger?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = piggyBankLi.classList.toggle('is-open');
        trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    piggyBankLi.querySelector('#fxn-pb-quick-add-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        piggyBankLi.classList.remove('is-open');
        trigger?.setAttribute('aria-expanded', 'false');
        showPiggyBankModal();
    });

    piggyBankLi.querySelector('#manage-piggy-banks-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        piggyBankLi.classList.remove('is-open');
        trigger?.setAttribute('aria-expanded', 'false');
        openPiggyBanksPanel();
    });

    return true;
}

function renderPiggyBankSettings() {
    const mainPb = piggyBanks.find(p => p.isMain) || piggyBanks[0];
    const balanceEl = document.getElementById('fxnPbBalanceVal');
    if (balanceEl) {
        balanceEl.textContent = formatBalanceSummaryText(mainPb?.currency);
    }

    const countEl = document.getElementById('fxnPbCountVal');
    if (countEl) {
        const total = piggyBanks.length;
        if (total === 0) {
            countEl.textContent = '0 целей';
        } else {
            const done = piggyBanks.filter(pb => {
                const g = Number(pb.goalAmount) || 0;
                const c = Number(pb.currentAmount) || 0;
                return g > 0 && c >= g;
            }).length;
            const totalLabel = `${total} ${pluralizeRu(total, 'цель', 'цели', 'целей')}`;
            const doneLabel = `${done} ${pluralizeRu(done, 'достигнута', 'достигнуты', 'достигнуто')}`;
            countEl.textContent = `${totalLabel} · ${doneLabel}`;
        }
    }

    const container = document.getElementById('piggy-banks-list-container');
    if (!container) return;

    container.innerHTML = '';

    if (piggyBanks.length === 0) {
        container.innerHTML = `
            <div class="fxn-pb-empty">
                <span class="material-symbols-rounded fxn-pb-empty-icon" aria-hidden="true">savings</span>
                <div class="fxn-pb-empty-title">Копилок пока нет</div>
                <p class="fxn-pb-empty-desc">Создайте финансовую цель, чтобы видеть прогресс накоплений от баланса FunPay</p>
            </div>
        `;
        return;
    }

    piggyBanks.forEach(pb => {
        const safeName = escapePbHtml(pb.name);
        const cur = normalizePbCurrency(pb.currency);
        const goal = Number(pb.goalAmount) || 0;
        const current = Number(pb.currentAmount) || 0;
        const remaining = Math.max(0, goal - current);
        const overflow = goal > 0 ? Math.max(0, current - goal) : 0;
        const percentage = goal > 0 ? (current / goal) * 100 : 0;
        const clampedPercentage = Math.min(100, Math.max(0, percentage));
        const isComplete = goal > 0 && current >= goal;

        let remainingText = '';
        if (goal <= 0) {
            remainingText = 'Сумма цели не задана';
        } else if (isComplete) {
            remainingText = overflow > 0
                ? `Цель достигнута · +${formatPbMoney(overflow, cur)} сверх цели`
                : 'Цель достигнута';
        } else {
            remainingText = `Осталось накопить ${formatPbMoney(remaining, cur)}`;
        }

        const itemClasses = [
            'piggy-bank-item',
            'fxn-pb-card',
            pb.isMain ? 'main-piggy-bank' : '',
            isComplete ? 'is-complete' : ''
        ].filter(Boolean).join(' ');

        const item = createElement('div', { class: itemClasses, 'data-id': pb.id });
        item.innerHTML = `
            <div class="piggy-bank-item-header fxn-pb-card-top">
                <div class="fxn-pb-card-title-wrap">
                    <span class="piggy-bank-item-name">${safeName}</span>
                    ${pb.isMain ? '<span class="piggy-bank-item-main-badge">Основная</span>' : ''}
                    ${isComplete ? '<span class="fxn-pb-done-badge"><span class="material-symbols-rounded" aria-hidden="true">check_circle</span>Достигнута</span>' : ''}
                </div>
                <div class="piggy-bank-item-actions">
                    ${!pb.isMain ? '<button type="button" class="fxn-pb-icon-btn set-main-btn" title="Сделать основной" aria-label="Сделать основной"><span class="material-symbols-rounded" aria-hidden="true">star</span></button>' : ''}
                    <button type="button" class="fxn-pb-icon-btn edit-btn" title="Редактировать" aria-label="Редактировать"><span class="material-symbols-rounded" aria-hidden="true">edit</span></button>
                    <button type="button" class="fxn-pb-icon-btn delete-btn" title="Удалить" aria-label="Удалить"><span class="material-symbols-rounded" aria-hidden="true">delete</span></button>
                </div>
            </div>
            <div class="fxn-pb-metrics">
                <div class="fxn-pb-amounts">
                    <span class="fxn-pb-current">${formatPbMoney(current, cur)}</span>
                    <span class="fxn-pb-goal">/ ${formatPbMoney(goal, cur)}</span>
                </div>
                <span class="fxn-pb-percent">${percentage.toFixed(1)}%</span>
            </div>
            <progress class="fxn-pb-progress" value="${clampedPercentage.toFixed(2)}" max="100" aria-label="Прогресс цели ${safeName}"></progress>
            <div class="fxn-pb-footer">
                <span class="fxn-pb-remaining">${remainingText}</span>
                ${pb.isMain ? '<span class="fxn-pb-hint">Основная цель</span>' : ''}
            </div>
        `;
        container.appendChild(item);
    });
}

function showPiggyBankModal(piggyBank = null) {
    if (document.querySelector('dialog.fxn-pb-dialog')) return;

    currentBalanceInfo = getCurrentBalanceInfo();
    currentBalance = currentBalanceInfo.amount;
    const isEditing = !!piggyBank;
    let selectedCurrency = piggyBank ? normalizePbCurrency(piggyBank.currency) : currentBalanceInfo.currency;
    const initialGoal = piggyBank && Number(piggyBank.goalAmount) > 0 ? Number(piggyBank.goalAmount) : '';
    const showMakeMain = piggyBanks.length > 0 && !piggyBank?.isMain;
    const getPresetsForCur = (cur) => (cur === 'RUB' ? [1000, 5000, 10000, 25000, 50000] : [10, 25, 50, 100, 500]);
    const buildPresetsHtml = (cur) => getPresetsForCur(cur)
        .map(v => `<button type="button" class="fxn-pb-preset-btn" data-amount="${v}">${formatPbMoney(v, cur)}</button>`)
        .join('');

    const dialog = createElement('dialog', {
        class: 'fxn-pb-dialog',
        closedby: 'any',
        'aria-labelledby': 'fxn-pb-dialog-title'
    });

    const docTheme = document.documentElement.getAttribute('data-fxn-popup-theme') || '';
    const isLight = docTheme === 'light' || Boolean(document.querySelector('.fxn-popup.light-theme, .window.light-theme'));
    const isGlass = docTheme === 'transparent' || document.documentElement.classList.contains('fxn-popup-theme-transparent') || Boolean(document.querySelector('.fxn-popup.glass-theme, .fxn-popup.transparent-theme, .fxn-popup.fxn-menu-transparent'));
    if (isLight) dialog.classList.add('is-light');
    else if (isGlass) dialog.classList.add('is-glass');

    const curBtnsHtml = ['RUB', 'USD', 'EUR'].map(code =>
        `<button type="button" class="fxn-pb-cur-btn${code === selectedCurrency ? ' active' : ''}" data-currency="${code}">${PB_CURRENCY_SYMBOLS[code]}</button>`
    ).join('');

    dialog.innerHTML = `
        <form class="fxn-pb-dlg-form" novalidate>
            <div class="fxn-pb-dlg-head">
                <div class="fxn-pb-dlg-head-main">
                    <div class="fxn-pb-dlg-icon" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"></path>
                            <path d="M2 9v1c0 1.1.9 2 2 2h1"></path>
                            <path d="M16 11h.01"></path>
                        </svg>
                    </div>
                    <div class="fxn-pb-dlg-heading">
                        <h1 id="fxn-pb-dialog-title" class="fxn-pb-dlg-title">${isEditing ? 'Редактировать копилку' : 'Новая копилка'}</h1>
                        <p class="fxn-pb-dlg-sub">Баланс FunPay сейчас: <strong id="fxnPbDlgBalText">${formatBalanceSummaryText(selectedCurrency)}</strong></p>
                    </div>
                </div>
                <button type="button" class="fxn-pb-dlg-close" aria-label="Закрыть">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"></path>
                    </svg>
                </button>
            </div>

            <div class="fxn-pb-dlg-body">
                <div class="fxn-pb-field">
                    <label for="pb-name" class="fxn-pb-label">Название цели</label>
                    <input type="text" id="pb-name" class="fxn-pb-input" maxlength="48" placeholder="Например, новый микрофон" value="${escapePbHtml(piggyBank?.name || '')}" autocomplete="off" autofocus>
                    <div id="fxn-pb-name-err" class="fxn-pb-err" aria-live="polite"></div>
                </div>

                <div class="fxn-pb-field">
                    <div class="fxn-pb-label-row">
                        <label for="pb-goal" class="fxn-pb-label">Целевая сумма</label>
                        <div class="fxn-pb-currency-switch" role="group" aria-label="Валюта цели">${curBtnsHtml}</div>
                    </div>
                    <div class="fxn-pb-amount-wrap">
                        <input type="number" id="pb-goal" class="fxn-pb-input fxn-pb-input-amount" min="0" step="any" inputmode="decimal" placeholder="${selectedCurrency === 'RUB' ? '5 000' : '100'}" value="${initialGoal}">
                        <span class="fxn-pb-currency" id="fxnPbCurSym" aria-hidden="true">${PB_CURRENCY_SYMBOLS[selectedCurrency]}</span>
                    </div>
                    <div class="fxn-pb-presets" id="fxnPbPresets">${buildPresetsHtml(selectedCurrency)}</div>
                </div>

                <div class="fxn-pb-dlg-preview" id="fxnPbDlgPreview">
                    <div class="fxn-pb-dlg-pv-top">
                        <span class="fxn-pb-dlg-pv-label">Прогресс от текущего баланса</span>
                        <span class="fxn-pb-dlg-pv-pct" id="fxnPbDlgPvPct">0%</span>
                    </div>
                    <progress class="fxn-pb-dlg-pv-bar" id="fxnPbDlgPvBar" value="0" max="100" aria-label="Предпросмотр прогресса цели"></progress>
                    <span class="fxn-pb-dlg-pv-meta" id="fxnPbDlgPvMeta">Укажите целевую сумму</span>
                </div>

                ${showMakeMain ? `
                <label class="fxn-pb-check-row">
                    <input type="checkbox" id="pb-make-main">
                    <span>Сделать основной целью в навбаре</span>
                </label>` : ''}
            </div>

            <div class="fxn-pb-dlg-foot">
                <button type="button" class="fxn-pb-btn-secondary cancel-btn">Отмена</button>
                <button type="submit" class="fxn-pb-btn-primary save-btn">${isEditing ? 'Сохранить' : 'Создать копилку'}</button>
            </div>
        </form>
    `;

    document.body.appendChild(dialog);
    if (typeof dialog.showModal === 'function') {
        dialog.showModal();
    } else {
        dialog.setAttribute('open', '');
    }

    const form = dialog.querySelector('.fxn-pb-dlg-form');
    const nameInput = dialog.querySelector('#pb-name');
    const goalInput = dialog.querySelector('#pb-goal');
    const nameErr = dialog.querySelector('#fxn-pb-name-err');
    const pvBox = dialog.querySelector('#fxnPbDlgPreview');
    const pvPct = dialog.querySelector('#fxnPbDlgPvPct');
    const pvBar = dialog.querySelector('#fxnPbDlgPvBar');
    const pvMeta = dialog.querySelector('#fxnPbDlgPvMeta');
    const balTextEl = dialog.querySelector('#fxnPbDlgBalText');
    const curSymEl = dialog.querySelector('#fxnPbCurSym');
    const presetsWrap = dialog.querySelector('#fxnPbPresets');
    const curBtns = Array.from(dialog.querySelectorAll('.fxn-pb-cur-btn'));
    const makeMainCb = dialog.querySelector('#pb-make-main');

    const closeModal = () => {
        if (typeof dialog.close === 'function' && dialog.open) {
            dialog.close();
        } else {
            dialog.remove();
        }
    };

    dialog.addEventListener('close', () => dialog.remove());

    // Fallback light dismiss when closedby is unsupported
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        const isOutside = (e) => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
        dialog.addEventListener('pointerup', (e) => {
            if (pressedOutside && isOutside(e)) closeModal();
        });
    }

    const updatePreview = () => {
        const val = Math.max(0, parseFloat(goalInput.value) || 0);
        const convertedBal = convertPbAmount(currentBalanceInfo.amount, currentBalanceInfo.currency, selectedCurrency);
        if (balTextEl) balTextEl.textContent = formatBalanceSummaryText(selectedCurrency);
        if (curSymEl) curSymEl.textContent = PB_CURRENCY_SYMBOLS[selectedCurrency];
        if (goalInput) goalInput.placeholder = selectedCurrency === 'RUB' ? '5 000' : '100';
        dialog.querySelectorAll('.fxn-pb-preset-btn').forEach(btn => {
            btn.classList.toggle('active', val > 0 && Number(btn.dataset.amount) === val);
        });
        if (val <= 0) {
            pvPct.textContent = '0%';
            pvBar.value = 0;
            pvMeta.textContent = 'Укажите целевую сумму';
            pvBox.classList.remove('is-complete');
            return;
        }
        const pct = (convertedBal / val) * 100;
        const clamped = Math.min(100, Math.max(0, pct));
        const remaining = Math.max(0, val - convertedBal);
        const overflow = Math.max(0, convertedBal - val);
        const isComplete = convertedBal >= val;
        pvPct.textContent = `${pct.toFixed(1)}%`;
        pvBar.value = clamped;
        pvBox.classList.toggle('is-complete', isComplete);
        pvMeta.textContent = isComplete
            ? (overflow > 0
                ? `Цель уже достигнута · +${formatPbMoney(overflow, selectedCurrency)} сверх цели`
                : 'Цель уже достигнута')
            : `Осталось накопить ${formatPbMoney(remaining, selectedCurrency)}`;
    };

    const bindPresetButtons = () => {
        dialog.querySelectorAll('.fxn-pb-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                goalInput.value = btn.dataset.amount;
                updatePreview();
            });
        });
    };

    updatePreview();
    bindPresetButtons();

    curBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            selectedCurrency = normalizePbCurrency(btn.dataset.currency);
            curBtns.forEach(b => b.classList.toggle('active', b === btn));
            if (presetsWrap) {
                presetsWrap.innerHTML = buildPresetsHtml(selectedCurrency);
                bindPresetButtons();
            }
            updatePreview();
        });
    });

    nameInput?.addEventListener('input', () => {
        if (nameErr) nameErr.textContent = '';
        nameInput.classList.remove('is-invalid');
    });

    goalInput?.addEventListener('input', updatePreview);

    dialog.querySelector('.fxn-pb-dlg-close')?.addEventListener('click', closeModal);
    dialog.querySelector('.cancel-btn')?.addEventListener('click', closeModal);

    form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        const goal = Math.max(0, parseFloat(goalInput.value) || 0);

        if (!name) {
            if (nameErr) nameErr.textContent = 'Введите название копилки';
            nameInput.classList.add('is-invalid');
            nameInput.focus();
            return;
        }

        const makeMain = Boolean(makeMainCb?.checked);
        if (makeMain) {
            piggyBanks.forEach(pb => { pb.isMain = false; });
        }

        if (isEditing) {
            const index = piggyBanks.findIndex(pb => pb.id === piggyBank.id);
            if (index !== -1) {
                piggyBanks[index].name = name;
                piggyBanks[index].goalAmount = goal;
                piggyBanks[index].currency = selectedCurrency;
                if (makeMain) piggyBanks[index].isMain = true;
            }
        } else {
            piggyBanks.push({
                id: Date.now(),
                name,
                goalAmount: goal,
                currency: selectedCurrency,
                currentAmount: convertPbAmount(currentBalanceInfo.amount, currentBalanceInfo.currency, selectedCurrency),
                isMain: makeMain || piggyBanks.length === 0
            });
        }
        savePiggyBanks();
        closeModal();
    });
}

function initializePiggyBank() {
    loadPiggyBanks().then(() => {
        const mounted = renderNavbarIcon();
        renderPiggyBankSettings();
        if (!mounted && piggyBanks.length > 0) {
            watchForNavbarBalance();
        }
    });

    if (document.body.dataset.piggyBankInitialized) return;
    document.body.dataset.piggyBankInitialized = 'true';

    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    if (extApi?.storage?.onChanged) {
        extApi.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;
            if (!changes.foxenPiggyBanks && !changes.hideBalance) return;
            loadPiggyBanks().then(() => {
                renderNavbarIcon();
                renderPiggyBankSettings();
            });
        });
    }

    document.addEventListener('click', e => {
        const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
        if (!targetEl) return;

        const openNav = document.getElementById('foxen-piggy-bank-icon-li');
        if (openNav?.classList.contains('is-open') && !targetEl.closest('#foxen-piggy-bank-icon-li')) {
            openNav.classList.remove('is-open');
            openNav.querySelector('.fxn-pb-nav-trigger')?.setAttribute('aria-expanded', 'false');
        }

        const createBtn = targetEl.closest('#create-piggy-bank-btn');
        if (createBtn) {
            showPiggyBankModal();
            return;
        }

        const item = targetEl.closest('.piggy-bank-item');
        if (!item) return;

        const id = parseInt(item.dataset.id, 10);
        const pb = piggyBanks.find(p => p.id === id);
        if (!pb) return;

        if (targetEl.closest('.edit-btn')) showPiggyBankModal(pb);
        
        if (targetEl.closest('.delete-btn')) {
            if (confirm(`Вы уверены, что хотите удалить копилку "${pb.name}"?`)) {
                piggyBanks = piggyBanks.filter(p => p.id !== id);
                if (pb.isMain && piggyBanks.length > 0) {
                    piggyBanks[0].isMain = true; // Назначаем новую основную, если удалили старую
                }
                savePiggyBanks();
            }
        }
        if (targetEl.closest('.set-main-btn')) {
            piggyBanks.forEach(p => p.isMain = false);
            const index = piggyBanks.findIndex(p => p.id === id);
            if (index !== -1) piggyBanks[index].isMain = true;
            savePiggyBanks();
        }
    });
}
