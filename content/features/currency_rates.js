// content/features/currency_rates.js
// Общий сервис живых курсов валют и пользовательской валюты отображения
// для страниц Продаж (/orders/trade), Покупок (/orders/) и Финансов (/account/balance).

(function () {
    'use strict';

    if (window.FoxenCurrency && window.FoxenCurrency.__initialized) return;

    const RATES_LS_KEY = 'fxnLiveCurrencyRates_v1';
    const RATES_STORAGE_KEY = 'foxenLiveCurrencyRates';
    const DISPLAY_CUR_LS_KEY = 'fxnDisplayCurrency';
    const DISPLAY_CUR_STORAGE_KEY = 'foxenDisplayCurrency';
    const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 часа

    const API_ENDPOINTS = [
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
        'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json'
    ];

    const CURRENCIES = [
        { code: 'ORIG', symbol: '', label: 'Оригинал', short: 'Ориг.' },
        { code: 'RUB', symbol: '₽', label: 'Российский рубль', short: 'RUB' },
        { code: 'USD', symbol: '$', label: 'Доллар США', short: 'USD' },
        { code: 'EUR', symbol: '€', label: 'Евро', short: 'EUR' },
        { code: 'UAH', symbol: '₴', label: 'Украинская гривна', short: 'UAH' },
        { code: 'KZT', symbol: '₸', label: 'Казахстанский тенге', short: 'KZT' },
        { code: 'BYN', symbol: 'Br', label: 'Белорусский рубль', short: 'BYN' },
        { code: 'TRY', symbol: '₺', label: 'Турецкая лира', short: 'TRY' },
        { code: 'GBP', symbol: '£', label: 'Фунт стерлингов', short: 'GBP' },
        { code: 'PLN', symbol: 'zł', label: 'Польский злотый', short: 'PLN' },
        { code: 'USDT', symbol: 'USDT', label: 'Tether (USDT)', short: 'USDT' }
    ];

    const META_BY_CODE = Object.create(null);
    CURRENCIES.forEach(c => { META_BY_CODE[c.code] = c; });

    const SELECTABLE_CODES = ['ORIG', 'RUB', 'USD', 'EUR', 'UAH', 'KZT', 'BYN', 'TRY', 'GBP', 'PLN'];
    const CONVERTER_CODES = ['RUB', 'USD', 'EUR', 'UAH', 'KZT', 'BYN', 'TRY', 'GBP', 'PLN', 'USDT'];
    const TRACKED_CODES = ['RUB', 'EUR', 'UAH', 'KZT', 'BYN', 'TRY', 'GBP', 'PLN'];

    const DEFAULT_RATES_USD = {
        USD: 1,
        USDT: 1,
        RUB: 85,
        EUR: 0.92,
        UAH: 41.5,
        KZT: 500,
        BYN: 3.25,
        TRY: 36.5,
        GBP: 0.79,
        PLN: 4.0
    };

    const ZERO_FRAC_COMPACT = new Set(['RUB', 'KZT', 'UAH', 'TRY']);

    const extApi = (typeof browser !== 'undefined' && browser?.storage)
        ? browser
        : (typeof chrome !== 'undefined' && chrome?.storage ? chrome : null);

    let _rates = { ...DEFAULT_RATES_USD };
    let _updatedAt = 0;
    let _apiDate = '';
    let _isLive = false;
    let _displayCurrency = 'ORIG';
    let _inFlight = null;
    const _listeners = new Set();

    function normalize(cur) {
        if (cur == null) return 'RUB';
        const raw = String(cur).trim().toUpperCase();
        if (!raw) return 'RUB';
        if (raw === 'USDT' || raw.includes('USDT')) return 'USDT';
        if (raw === 'USD' || raw === '$' || raw.includes('USD') || raw.includes('ДОЛЛ')) return 'USD';
        if (raw === 'EUR' || raw === '€' || raw.includes('EUR') || raw.includes('ЕВРО')) return 'EUR';
        if (raw === 'UAH' || raw === '₴' || raw.includes('UAH') || raw.includes('ГРН')) return 'UAH';
        if (raw === 'KZT' || raw === '₸' || raw.includes('KZT') || raw.includes('ТЕНГ')) return 'KZT';
        if (raw === 'BYN' || raw === 'BR' || raw === 'Б.Р.' || raw.includes('BYN')) return 'BYN';
        if (raw === 'TRY' || raw === '₺' || raw.includes('TRY') || raw.includes('ЛИР')) return 'TRY';
        if (raw === 'GBP' || raw === '£' || raw.includes('GBP') || raw.includes('ФУНТ')) return 'GBP';
        if (raw === 'PLN' || raw === 'ZŁ' || raw === 'ZL' || raw.includes('PLN') || raw.includes('ЗЛОТ')) return 'PLN';
        if (raw === 'RUB' || raw === '₽' || raw === '¤' || raw.includes('RUB') || raw.includes('РУБ')) return 'RUB';
        return META_BY_CODE[raw] && raw !== 'ORIG' ? raw : 'RUB';
    }

    function normalizeSelectable(code) {
        const raw = String(code || '').trim().toUpperCase();
        if (!raw || raw === 'ORIG') return 'ORIG';
        if (META_BY_CODE[raw]) return raw;
        return 'ORIG';
    }

    function getMeta(cur) {
        const raw = String(cur || '').trim().toUpperCase();
        if (raw === 'ORIG') return META_BY_CODE.ORIG;
        return META_BY_CODE[normalize(raw)] || META_BY_CODE.RUB;
    }

    function getSymbol(cur) {
        const meta = getMeta(cur);
        return meta ? meta.symbol : '';
    }

    function sanitizeRates(rawRates) {
        const out = { ...DEFAULT_RATES_USD };
        if (!rawRates || typeof rawRates !== 'object') return out;
        for (const code of TRACKED_CODES) {
            const v = Number(rawRates[code] ?? rawRates[code.toLowerCase()]);
            if (Number.isFinite(v) && v > 0) out[code] = v;
        }
        out.USD = 1;
        out.USDT = 1;
        return out;
    }

    function notify(reason) {
        const snapshot = getState();
        _listeners.forEach(fn => {
            try { fn(snapshot, reason); } catch (_) {}
        });
    }

    function getState() {
        return {
            displayCurrency: _displayCurrency,
            rates: { ..._rates },
            updatedAt: _updatedAt,
            apiDate: _apiDate,
            isLive: _isLive
        };
    }

    // Синхронная инициализация из localStorage, чтобы не было мигания при загрузке страницы
    function loadSyncFromLocalStorage() {
        try {
            const savedCur = localStorage.getItem(DISPLAY_CUR_LS_KEY);
            if (savedCur) _displayCurrency = normalizeSelectable(savedCur);
        } catch (_) {}

        try {
            const raw = localStorage.getItem(RATES_LS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.rates && typeof parsed.rates === 'object') {
                    _rates = sanitizeRates(parsed.rates);
                    _updatedAt = Number(parsed.updatedAt) || 0;
                    _apiDate = String(parsed.apiDate || '');
                    _isLive = _updatedAt > 0;
                }
            }
        } catch (_) {}
    }

    function persistRates(payload) {
        try {
            localStorage.setItem(RATES_LS_KEY, JSON.stringify(payload));
        } catch (_) {}
        try {
            extApi?.storage?.local?.set({ [RATES_STORAGE_KEY]: payload });
        } catch (_) {}
    }

    async function loadAsyncFromStorage() {
        if (!extApi?.storage?.local?.get) return;
        try {
            const data = await extApi.storage.local.get([DISPLAY_CUR_STORAGE_KEY, RATES_STORAGE_KEY]);
            let changed = false;

            if (data && data[DISPLAY_CUR_STORAGE_KEY]) {
                const norm = normalizeSelectable(data[DISPLAY_CUR_STORAGE_KEY]);
                if (norm !== _displayCurrency) {
                    _displayCurrency = norm;
                    try { localStorage.setItem(DISPLAY_CUR_LS_KEY, norm); } catch (_) {}
                    changed = true;
                }
            }

            const storedRates = data && data[RATES_STORAGE_KEY];
            if (storedRates && storedRates.rates && Number(storedRates.updatedAt) > _updatedAt) {
                _rates = sanitizeRates(storedRates.rates);
                _updatedAt = Number(storedRates.updatedAt) || 0;
                _apiDate = String(storedRates.apiDate || '');
                _isLive = true;
                try { localStorage.setItem(RATES_LS_KEY, JSON.stringify(storedRates)); } catch (_) {}
                changed = true;
            }

            if (changed) notify('storage');
        } catch (_) {}
    }

    async function fetchFromEndpoint(url) {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
        try {
            const res = await fetch(url, {
                cache: 'no-store',
                signal: controller ? controller.signal : undefined
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const usd = data && data.usd;
            if (!usd || typeof usd !== 'object' || !Number.isFinite(Number(usd.rub)) || Number(usd.rub) <= 0) {
                throw new Error('Invalid currency payload');
            }
            const nextRates = { USD: 1, USDT: 1 };
            for (const code of TRACKED_CODES) {
                const v = Number(usd[code.toLowerCase()]);
                nextRates[code] = (Number.isFinite(v) && v > 0) ? v : DEFAULT_RATES_USD[code];
            }
            return {
                rates: nextRates,
                updatedAt: Date.now(),
                apiDate: String(data.date || '')
            };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    async function ensureRates(force = false) {
        const isFresh = !force && _isLive && _updatedAt > 0 && (Date.now() - _updatedAt) < CACHE_TTL_MS;
        if (isFresh) {
            return { rates: { ..._rates }, updatedAt: _updatedAt, apiDate: _apiDate, isLive: _isLive };
        }
        if (_inFlight) return _inFlight;

        _inFlight = (async () => {
            for (const url of API_ENDPOINTS) {
                try {
                    const payload = await fetchFromEndpoint(url);
                    _rates = sanitizeRates(payload.rates);
                    _updatedAt = payload.updatedAt;
                    _apiDate = payload.apiDate;
                    _isLive = true;
                    persistRates(payload);
                    notify('rates');
                    return { rates: { ..._rates }, updatedAt: _updatedAt, apiDate: _apiDate, isLive: true };
                } catch (_) {
                    // пробуем запасной endpoint
                }
            }
            return { rates: { ..._rates }, updatedAt: _updatedAt, apiDate: _apiDate, isLive: _isLive };
        })().finally(() => {
            _inFlight = null;
        });

        return _inFlight;
    }

    function getDisplayCurrency() {
        return _displayCurrency || 'ORIG';
    }

    function setDisplayCurrency(code) {
        const norm = normalizeSelectable(code);
        if (norm === _displayCurrency) return norm;
        _displayCurrency = norm;
        try { localStorage.setItem(DISPLAY_CUR_LS_KEY, norm); } catch (_) {}
        try { extApi?.storage?.local?.set({ [DISPLAY_CUR_STORAGE_KEY]: norm }); } catch (_) {}
        notify('currency');
        return norm;
    }

    function convert(amount, fromCur, toCur) {
        const val = Number(amount);
        if (!Number.isFinite(val)) return 0;
        const from = normalize(fromCur);
        const to = normalize(toCur);
        if (from === to) return val;
        if ((from === 'USD' && to === 'USDT') || (from === 'USDT' && to === 'USD')) return val;
        const fromRate = Number(_rates[from]) || DEFAULT_RATES_USD[from] || 1;
        const toRate = Number(_rates[to]) || DEFAULT_RATES_USD[to] || 1;
        return (val / fromRate) * toRate;
    }

    function getRate(fromCur, toCur) {
        return convert(1, fromCur, toCur);
    }

    function sumToCurrency(byCurObj, targetCur) {
        if (!byCurObj || typeof byCurObj !== 'object') return 0;
        const target = normalize(targetCur);
        let total = 0;
        for (const [k, v] of Object.entries(byCurObj)) {
            if (k === 'UNKNOWN') continue;
            const num = Number(v) || 0;
            if (num === 0) continue;
            total += convert(num, k, target);
        }
        return total;
    }

    function parseMoney(rawText) {
        if (rawText == null) return null;
        const str = String(rawText).replace(/[\u00A0\u202F\u2009\u200B-\u200D\uFEFF]/g, ' ').trim();
        if (!str) return null;
        // Игнорируем замаскированные hideBalance значения ("???", "??? ₽")
        if (/\?/.test(str)) return null;

        let sign = 1;
        if (/^[−–—-]/.test(str) || /(?:^|\s)[−-]\s*\d/.test(str)) {
            sign = -1;
        }

        let currency = null;
        if (/USDT/i.test(str)) currency = 'USDT';
        else if (/\$|\bUSD\b/i.test(str)) currency = 'USD';
        else if (/€|\bEUR\b/i.test(str)) currency = 'EUR';
        else if (/₴|\bUAH\b|грн/i.test(str)) currency = 'UAH';
        else if (/₸|\bKZT\b/i.test(str)) currency = 'KZT';
        else if (/\bBYN\b|\bBr\b/i.test(str)) currency = 'BYN';
        else if (/₺|\bTRY\b/i.test(str)) currency = 'TRY';
        else if (/£|\bGBP\b/i.test(str)) currency = 'GBP';
        else if (/zł|\bPLN\b/i.test(str)) currency = 'PLN';
        else if (/₽|\bRUB\b|руб|¤/i.test(str)) currency = 'RUB';
        else return null;

        const numMatch = str.match(/\d[\d\s.,]*/);
        if (!numMatch) return null;
        let numStr = numMatch[0].replace(/\s+/g, '');
        const lastComma = numStr.lastIndexOf(',');
        const lastDot = numStr.lastIndexOf('.');
        if (lastComma > -1 && lastDot > -1) {
            if (lastComma > lastDot) {
                numStr = numStr.replace(/\./g, '').replace(',', '.');
            } else {
                numStr = numStr.replace(/,/g, '');
            }
        } else if (lastComma > -1) {
            numStr = numStr.replace(',', '.');
        }
        const amount = parseFloat(numStr);
        if (!Number.isFinite(amount)) return null;
        return { sign, amount, currency };
    }

    function format(amount, cur, opts) {
        const options = opts || {};
        const code = normalize(cur);
        const sym = getSymbol(code) || code;
        const raw = Number(amount);
        if (!Number.isFinite(raw)) return `0 ${sym}`;
        const neg = raw < -1e-9;
        const abs = Math.abs(raw);

        let maxFrac = 2;
        let minFrac = 0;
        if (typeof options.decimals === 'number') {
            maxFrac = options.decimals;
            minFrac = options.fixed ? options.decimals : 0;
        } else if (options.compact && ZERO_FRAC_COMPACT.has(code) && abs >= 100) {
            maxFrac = 0;
            minFrac = 0;
        } else if (Math.abs(abs - Math.round(abs)) < 0.005) {
            maxFrac = 0;
            minFrac = 0;
        } else {
            maxFrac = 2;
            minFrac = options.fixed ? 2 : 0;
        }

        const formatted = abs.toLocaleString('ru-RU', {
            minimumFractionDigits: minFrac,
            maximumFractionDigits: maxFrac
        });
        const signStr = neg ? '−' : (options.showPlus && abs > 0 ? '+' : '');
        return `${signStr}${formatted} ${sym}`.trim();
    }

    function formatShortAxis(amount, cur) {
        const code = normalize(cur);
        const sym = getSymbol(code) || code;
        const val = Number(amount) || 0;
        const abs = Math.abs(val);
        const neg = val < 0 ? '−' : '';
        if (abs >= 1000000) {
            const m = abs / 1000000;
            return `${neg}${m >= 10 || Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)}M ${sym}`;
        }
        if (abs >= 1000) {
            const k = abs / 1000;
            return `${neg}${k >= 10 || Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)}k ${sym}`;
        }
        if (abs > 0 && abs < 10 && !Number.isInteger(abs)) {
            return `${neg}${abs.toFixed(1)} ${sym}`;
        }
        return `${neg}${Math.round(abs)} ${sym}`;
    }

    function formatBreakdown(byCurObj) {
        if (!byCurObj || typeof byCurObj !== 'object') return '';
        const order = ['RUB', 'USD', 'EUR', 'UAH', 'KZT', 'BYN', 'TRY', 'GBP', 'PLN', 'USDT'];
        const seen = new Set();
        const parts = [];
        for (const c of order) {
            const v = Number(byCurObj[c]) || 0;
            if (Math.abs(v) > 0.004) {
                parts.push(format(v, c));
                seen.add(c);
            }
        }
        for (const [k, v] of Object.entries(byCurObj)) {
            if (k === 'UNKNOWN' || seen.has(k)) continue;
            const num = Number(v) || 0;
            if (Math.abs(num) > 0.004) {
                parts.push(format(num, k));
            }
        }
        return parts.join(' · ');
    }

    function formatRateText(fromCur, toCur) {
        const rate = getRate(fromCur, toCur);
        const fromSym = getSymbol(fromCur) || normalize(fromCur);
        const toSym = getSymbol(toCur) || normalize(toCur);
        const digits = rate >= 100 ? 2 : (rate >= 1 ? 2 : (rate >= 0.01 ? 4 : 6));
        const rStr = rate.toLocaleString('ru-RU', {
            minimumFractionDigits: Math.min(2, digits),
            maximumFractionDigits: digits
        });
        return `1 ${fromSym} = ${rStr} ${toSym}`;
    }

    function hasForeignCurrency(byCurObj, targetCur) {
        if (!byCurObj || typeof byCurObj !== 'object') return false;
        const t = normalize(targetCur);
        return Object.entries(byCurObj).some(([k, v]) => k !== 'UNKNOWN' && normalize(k) !== t && Math.abs(Number(v) || 0) > 0.004);
    }

    function onChange(fn) {
        if (typeof fn !== 'function') return () => {};
        _listeners.add(fn);
        return () => _listeners.delete(fn);
    }

    function isTargetPage() {
        const p = window.location.pathname;
        return /^\/orders\/trade\/?$/.test(p) || /^\/orders\/?$/.test(p) || /^\/account\/balance\/?$/.test(p);
    }

    loadSyncFromLocalStorage();
    loadAsyncFromStorage().then(() => {
        if (isTargetPage()) ensureRates(false);
    });

    if (extApi?.storage?.onChanged) {
        extApi.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;
            let changedReason = null;
            if (changes[DISPLAY_CUR_STORAGE_KEY]) {
                const next = normalizeSelectable(changes[DISPLAY_CUR_STORAGE_KEY].newValue);
                if (next !== _displayCurrency) {
                    _displayCurrency = next;
                    try { localStorage.setItem(DISPLAY_CUR_LS_KEY, next); } catch (_) {}
                    changedReason = 'currency';
                }
            }
            if (changes[RATES_STORAGE_KEY] && changes[RATES_STORAGE_KEY].newValue) {
                const nextObj = changes[RATES_STORAGE_KEY].newValue;
                if (nextObj.rates && Number(nextObj.updatedAt) > _updatedAt) {
                    _rates = sanitizeRates(nextObj.rates);
                    _updatedAt = Number(nextObj.updatedAt) || 0;
                    _apiDate = String(nextObj.apiDate || '');
                    _isLive = true;
                    try { localStorage.setItem(RATES_LS_KEY, JSON.stringify(nextObj)); } catch (_) {}
                    changedReason = changedReason || 'rates';
                }
            }
            if (changedReason) notify(changedReason);
        });
    }

    window.FoxenCurrency = {
        __initialized: true,
        CURRENCIES,
        SELECTABLE_CODES,
        CONVERTER_CODES,
        normalize,
        getMeta,
        getSymbol,
        getState,
        getDisplayCurrency,
        setDisplayCurrency,
        ensureRates,
        convert,
        getRate,
        sumToCurrency,
        parseMoney,
        format,
        formatShortAxis,
        formatBreakdown,
        formatRateText,
        hasForeignCurrency,
        onChange
    };
})();
