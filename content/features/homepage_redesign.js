function stringToHslColor(str, s = 60, l = 40) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return `hsl(${hash % 360}, ${s}%, ${l}%)`;
}

function isDefaultPlaceholderAvatar(url) {
    if (!url) return true;
    const clean = String(url).trim().replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
    if (!clean || clean === 'none') return true;
    return /(?:layout\/avatar\.png|default-avatar)/i.test(clean);
}

function formatBalanceString(raw) {
    if (!raw) return '0 ₽';
    let text = String(raw).replace(/<[^>]+>/g, ' ');
    text = text.replace(/^(?:Финансы|Finance|Баланс|Balance)\s*[·•–—:]?\s*/i, '').trim();
    text = text.replace(/\b(?:Финансы|Finance|Баланс|Balance)\b/gi, '').trim();

    const matches = text.match(/(?:[\d\s.,]+(?:\s*[$€₽]|(?:\s*(?:RUB|USD|EUR|руб))))|(?:(?:[$€₽]|(?:(?:RUB|USD|EUR))\s*)[\d\s.,]+)/gi);
    if (!matches || !matches.length) {
        const parts = text.split(/[·•|\n\r]+/).map(p => p.trim()).filter(Boolean);
        return parts.join(' · ') || '0 ₽';
    }

    const cleaned = matches.map(m => m.trim().replace(/\s+/g, ' ')).filter(Boolean);
    return cleaned.join(' · ');
}

function getNoun(number, one, two, five) {
    let n = Math.abs(number);
    n %= 100;
    if (n >= 5 && n <= 20) return five;
    n %= 10;
    if (n === 1) return one;
    if (n >= 2 && n <= 4) return two;
    return five;
}

function calculateSalesStats(financeTxns, salesOrders) {
    const sym = { RUB: '₽', USD: '$', EUR: '€' };

    // 1. Try finance transactions first (contains official verified FunPay financial flows)
    if (Array.isArray(financeTxns) && financeTxns.length > 0) {
        const salesTxns = financeTxns.filter(t => {
            if (t.type !== 'order') return false;
            if (t.status && t.status !== 'complete') return false;
            if (typeof t.signed === 'number' && !isNaN(t.signed)) return t.signed > 0;
            if (typeof t.amount === 'number' && !isNaN(t.amount)) return t.amount > 0 && !t.isNegative;
            return true;
        });

        if (salesTxns.length > 0) {
            const rev = {};
            for (const t of salesTxns) {
                let cur = String(t.currency || 'RUB').toUpperCase().trim();
                if (cur === 'РУБ' || cur === '₽' || cur === 'RUB') cur = 'RUB';
                else if (cur === '$') cur = 'USD';
                else if (cur === '€') cur = 'EUR';
                let val = 0;
                if (typeof t.signed === 'number' && !isNaN(t.signed)) {
                    val = Math.abs(t.signed);
                } else if (typeof t.amount === 'number' && !isNaN(t.amount)) {
                    val = Math.abs(t.amount);
                } else if (t.amount) {
                    val = Math.abs(parseFloat(String(t.amount).replace(/[^\d.,]/g, '').replace(',', '.')) || 0);
                }
                if (val > 0) {
                    rev[cur] = (rev[cur] || 0) + val;
                }
            }
            const revEntries = Object.entries(rev).filter(([_, v]) => v > 0);
            revEntries.sort((a, b) => (a[0] === 'RUB' ? -1 : b[0] === 'RUB' ? 1 : 0));
            const revStr = revEntries.map(([c, v]) => {
                const formatted = v % 1 === 0 ? v.toLocaleString('ru-RU') : (Math.round(v * 100) / 100).toLocaleString('ru-RU');
                return `${formatted} ${sym[c] || c}`;
            }).join(' · ');

            return {
                count: salesTxns.length,
                revenue: revStr || '0 ₽'
            };
        }
    }

    // 2. Fallback to sales orders database (FPTSalesDB / /orders/trade)
    if (Array.isArray(salesOrders) && salesOrders.length > 0) {
        const rev = {};
        let paidCount = 0;
        for (const o of salesOrders) {
            const st = String(o.orderStatus || o.status || '').toLowerCase();
            const isRefund = st.includes('refund') || st.includes('отмен') || st.includes('возврат');
            if (!isRefund) {
                paidCount++;
                let cur = String(o.currency || 'RUB').toUpperCase().trim();
                if (cur === 'РУБ' || cur === '₽' || cur === 'RUB') cur = 'RUB';
                else if (cur === '$') cur = 'USD';
                else if (cur === '€') cur = 'EUR';
                const priceNum = typeof o.price === 'number' ? o.price : (parseFloat(o.price) || 0);
                if (priceNum > 0) {
                    rev[cur] = (rev[cur] || 0) + priceNum;
                }
            }
        }
        const revEntries = Object.entries(rev).filter(([_, v]) => v > 0);
        revEntries.sort((a, b) => (a[0] === 'RUB' ? -1 : b[0] === 'RUB' ? 1 : 0));
        const revStr = revEntries.map(([c, v]) => {
            const formatted = v % 1 === 0 ? v.toLocaleString('ru-RU') : (Math.round(v * 100) / 100).toLocaleString('ru-RU');
            return `${formatted} ${sym[c] || c}`;
        }).join(' · ');

        const finalCount = paidCount || salesOrders.length;
        if (finalCount > 0 || revStr) {
            return {
                count: finalCount,
                revenue: revStr || '0 ₽'
            };
        }
    }

    return null;
}

function resolveUserAvatar() {
    try {
        const raw = document.body?.dataset?.appData;
        if (raw) {
            const parsed = JSON.parse(raw);
            const d = Array.isArray(parsed) ? parsed[0] : parsed;
            if (d && d.avatar && !isDefaultPlaceholderAvatar(d.avatar)) {
                return d.avatar.startsWith('/') ? 'https://funpay.com' + d.avatar : d.avatar;
            }
        }
    } catch (_) {}

    const candidates = document.querySelectorAll(
        '.user-link-dropdown .user-link-photo, .navbar-right .user-link-photo, .user-link-photo, ' +
        '.avatar-photo, .navbar-right .avatar-photo, a.user-link .avatar-photo, a.user-link-dropdown .avatar-photo'
    );
    for (const el of candidates) {
        if (!el) continue;
        const bg = el.style?.backgroundImage || (typeof window.getComputedStyle === 'function' ? window.getComputedStyle(el).backgroundImage : '');
        if (bg && bg !== 'none') {
            const m = bg.match(/url\(["']?([^"']+)["']?\)/);
            if (m && m[1] && !isDefaultPlaceholderAvatar(m[1])) {
                let av = m[1];
                if (av.startsWith('/')) av = 'https://funpay.com' + av;
                return av;
            }
        }
        const src = el.getAttribute('src');
        if (src && !isDefaultPlaceholderAvatar(src)) {
            let av = src;
            if (av.startsWith('/')) av = 'https://funpay.com' + av;
            return av;
        }
    }

    return null;
}

async function enrichAvatarAsync(avatarContainer, userName) {
    if (!avatarContainer) return;
    const currentBg = avatarContainer.style.backgroundImage || '';
    if (currentBg && !isDefaultPlaceholderAvatar(currentBg)) {
        avatarContainer.classList.add('has-avatar');
        avatarContainer.classList.remove('fxn-monogram-avatar');
        avatarContainer.textContent = '';
        return;
    }

    const domAv = resolveUserAvatar();
    if (domAv) {
        avatarContainer.style.backgroundImage = `url('${domAv}')`;
        avatarContainer.classList.add('has-avatar');
        avatarContainer.classList.remove('fxn-monogram-avatar');
        avatarContainer.textContent = '';
        return;
    }

    try {
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
        if (storage) {
            const res = await storage.get(['foxenAccounts', 'foxen_user_profile', 'foxenUserProfileCache', 'cached_avatar', 'foxenUserProfile', 'fpCurrentUserInfo']);
            if (Array.isArray(res?.foxenAccounts)) {
                const acc = res.foxenAccounts.find(a => a.name === userName && a.avatar && !isDefaultPlaceholderAvatar(a.avatar))
                    || res.foxenAccounts.find(a => a.avatar && !isDefaultPlaceholderAvatar(a.avatar));
                if (acc && acc.avatar) {
                    let avUrl = acc.avatar.startsWith('/') ? 'https://funpay.com' + acc.avatar : acc.avatar;
                    avatarContainer.style.backgroundImage = `url('${avUrl}')`;
                    avatarContainer.classList.add('has-avatar');
                    avatarContainer.classList.remove('fxn-monogram-avatar');
                    avatarContainer.textContent = '';
                    return;
                }
            }
            const prof = res?.foxen_user_profile || res?.foxenUserProfile || res?.foxenUserProfileCache?.data || res?.cached_avatar || res?.fpCurrentUserInfo;
            const rawAv = prof?.avatarUrl || prof?.avatar || (typeof prof === 'string' ? prof : null);
            if (rawAv && !isDefaultPlaceholderAvatar(rawAv)) {
                let avUrl = rawAv.startsWith('/') ? 'https://funpay.com' + rawAv : rawAv;
                avatarContainer.style.backgroundImage = `url('${avUrl}')`;
                avatarContainer.classList.add('has-avatar');
                avatarContainer.classList.remove('fxn-monogram-avatar');
                avatarContainer.textContent = '';
                return;
            }
        }
    } catch (_) {}

    if (!avatarContainer.style.backgroundImage || isDefaultPlaceholderAvatar(avatarContainer.style.backgroundImage)) {
        const initial = (userName || 'F').charAt(0).toUpperCase();
        avatarContainer.style.backgroundImage = 'none';
        avatarContainer.classList.add('fxn-monogram-avatar');
        avatarContainer.textContent = initial;
    }
}

function extractGamesFromContainer(container) {
    if (!container) return [];
    const gameItems = container.querySelectorAll('.promo-game-item');
    const data = [];
    gameItems.forEach(item => {
        const titleElement = item.querySelector('.game-title a');
        if (titleElement) {
            const gameName = titleElement.textContent.trim();
            if (data.some(g => g.name === gameName)) return;
            const game = { name: gameName, url: titleElement.href, categories: [] };
            const categoryList = item.querySelector('.list-inline:not(.hidden)');
            if (categoryList) {
                categoryList.querySelectorAll('li a').forEach(cat => {
                    game.categories.push({ name: cat.textContent.trim(), url: cat.href });
                });
            }
            data.push(game);
        }
    });
    return data;
}

function createGameIcon(game) {
    const link = document.createElement('a');
    link.href = game.url;
    link.className = 'hero-game-icon';
    link.title = game.name;
    link.style.animationDelay = `-${(Math.random() * 8).toFixed(2)}s`;
    link.style.animationDuration = `${(Math.random() * 5 + 8).toFixed(2)}s`;
    const firstLetter = game.name.charAt(0).toUpperCase();
    const avatarColor = stringToHslColor(game.name, 70, 60);
    let domain;
    if (game.name.toLowerCase() === 'telegram') {
        domain = 'web.telegram.org';
    } else {
        const cleanGameName = game.name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9-]/g, '');
        domain = `${cleanGameName}.com`;
    }
    const iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;
    link.innerHTML = `
        <div class="fp-fallback-icon" style="background-color: ${avatarColor};">${firstLetter}</div>
        <img class="fp-game-icon" data-src="${iconUrl}" alt="${game.name}" style="display: none;">
    `;
    return link;
}

function buildDashboardElement(yourGamesData, initialCachedBalance = '') {
    const dash = document.createElement('div');
    dash.className = 'fxn-home-dashboard';

    // Extract live user information from FunPay DOM
    const profileLinkEl = document.querySelector('.user-link-dropdown[href*="/users/"], .navbar-right a[href*="/users/"], a.user-link[href*="/users/"]');
    const profileUrl = profileLinkEl ? profileLinkEl.getAttribute('href') : '/account/settings';

    const nameEl = document.querySelector('.user-link-name, .navbar-right .user-link-name, a.user-link-dropdown .user-link-name');
    const userName = nameEl ? nameEl.textContent.trim() : 'Пользователь';

    // Resolve avatar using comprehensive detector
    let avatarUrl = resolveUserAvatar();

    const balEl = document.querySelector('.badge-balance, .user-link-balance, .balances-value, .menu-item-balance');
    let balance = initialCachedBalance
        ? formatBalanceString(initialCachedBalance)
        : ((balEl && balEl.textContent.trim()) ? formatBalanceString(balEl.textContent.trim()) : '0 ₽');

    const salesLink = document.querySelector('a[href*="/orders/trade"]');
    const salesBadge = salesLink ? salesLink.querySelector('.badge') : null;
    const activeSales = salesBadge ? parseInt(salesBadge.textContent.trim(), 10) || 0 : 0;

    const buyerLink = document.querySelector('a[href="/orders/"], a[href*="/orders/"]:not([href*="trade"])');
    const buyerBadge = buyerLink ? buyerLink.querySelector('.badge') : null;
    const activeBuyer = buyerBadge ? parseInt(buyerBadge.textContent.trim(), 10) || 0 : 0;

    const chatLink = document.querySelector('a[href*="/chat/"]');
    const chatBadge = chatLink ? chatLink.querySelector('.badge') : null;
    const unreadChat = chatBadge ? parseInt(chatBadge.textContent.trim(), 10) || 0 : 0;

    // SVG icons (Apple-style clean vectors)
    const svgWallet = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/><path d="M4 7V5a2 2 0 0 1 2-2h12"/></svg>`;
    const svgBox = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`;
    const svgCart = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`;
    const svgChat = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
    const svgGear = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
    const svgList = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`;
    const svgCompass = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;

    // Redesigned "Часто посещаемые разделы" (Clean Apple-style squircle cards)
    let yourGamesHtml = '';
    if (yourGamesData && yourGamesData.length > 0) {
        const gameCards = yourGamesData.map(game => {
            const firstLetter = game.name.charAt(0).toUpperCase();
            const avatarColor = stringToHslColor(game.name, 70, 60);
            const cleanGameName = game.name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9-]/g, '');
            const domain = game.name.toLowerCase() === 'telegram' ? 'web.telegram.org' : `${cleanGameName}.com`;
            const iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;
            const catChips = (game.categories || []).slice(0, 4).map(c => 
                `<a href="${c.url}" class="fxn-fav-cat-pill">${c.name}</a>`
            ).join('');

            return `
                <article class="fxn-fav-game-card">
                    <div class="fxn-fav-card-header">
                        <div class="fxn-fav-game-icon">
                            <div class="fp-fallback-icon" style="background-color: ${avatarColor};">${firstLetter}</div>
                            <img class="fp-game-icon" data-src="${iconUrl}" alt="${game.name}" style="display: none; opacity: 0;">
                        </div>
                        <div class="fxn-fav-card-meta">
                            <h3 class="fxn-fav-card-title">
                                <a href="${game.url}" class="fxn-fav-card-link">${game.name}</a>
                            </h3>
                        </div>
                        <span class="fxn-fav-card-arrow" aria-hidden="true">&rarr;</span>
                    </div>
                    <div class="fxn-fav-cat-list">${catChips}</div>
                </article>
            `;
        }).join('');

        yourGamesHtml = `
            <section class="fxn-dash-your-games">
                <div class="fxn-fav-section-header">
                    <div class="fxn-fav-section-title">
                        ${svgCompass}
                        <span>Часто посещаемые разделы</span>
                    </div>
                    <span class="fxn-fav-section-count">${yourGamesData.length}</span>
                </div>
                <div class="fxn-fav-cards-grid">${gameCards}</div>
            </section>
        `;
    }

    dash.innerHTML = `
        <div class="fxn-dash-top-bar">
            <div class="fxn-dash-user-chip">
                <div class="fxn-dash-avatar-wrap">
                    <div class="fxn-dash-avatar${avatarUrl ? ' has-avatar' : ''}" id="fxnDashAvatar"${avatarUrl ? ` style="background-image: url('${avatarUrl}');"` : ''}></div>
                    <span class="fxn-dash-status-dot" title="Онлайн"></span>
                </div>
                <div class="fxn-dash-user-meta">
                    <div class="fxn-dash-greeting">Добро пожаловать,</div>
                    <div class="fxn-dash-user-headline">
                        <a href="${profileUrl}" class="fxn-dash-name user-link-name">${userName}</a>
                    </div>
                    <a href="${profileUrl}" class="fxn-dash-profile-link" data-no-nickname-fx="true">Мой профиль &rarr;</a>
                </div>
            </div>

            <div class="fxn-dash-nav-pills">
                <a href="/orders/trade" class="fxn-dash-pill-btn" data-no-nickname-fx="true">${svgList}<span>Мои заказы</span></a>
                <a href="/account/balance" class="fxn-dash-pill-btn" data-no-nickname-fx="true">${svgWallet}<span>Финансы</span></a>
                <a href="/account/settings" class="fxn-dash-pill-btn" data-no-nickname-fx="true">${svgGear}<span>Настройки</span></a>
                <a href="${profileUrl}" class="fxn-dash-pill-btn" data-no-nickname-fx="true">${svgBox}<span>Мои лоты</span></a>
                <button type="button" class="fxn-dash-pill-btn fxn-dash-chat-pill" id="fxnToggleMainChat" data-no-nickname-fx="true">
                    ${svgChat}
                    <span class="fxn-toggle-text">Общий чат</span>
                    <span class="fxn-toggle-arrow">&darr;</span>
                </button>
            </div>
        </div>

        <div class="fxn-dash-stats-grid">
            <a href="/account/balance" class="fxn-dash-stat-card fxn-stat-balance" title="Управление балансом и вывод средств">
                <div class="fxn-stat-card-head">
                    <div class="fxn-stat-icon">${svgWallet}</div>
                    <span class="fxn-stat-action">Вывод &rarr;</span>
                </div>
                <div class="fxn-stat-card-body">
                    <span class="fxn-stat-label">Баланс</span>
                    <span class="fxn-stat-value" id="fxnDashBalance" title="${balance}">${balance}</span>
                </div>
            </a>

            <a href="/orders/trade" class="fxn-dash-stat-card fxn-stat-sales" title="Мои продажи" data-no-nickname-fx="true">
                <div class="fxn-stat-card-head">
                    <div class="fxn-stat-icon">${svgBox}</div>
                    <span class="fxn-stat-action" id="fxnDashSalesAction">Перейти &rarr;</span>
                </div>
                <div class="fxn-stat-card-body">
                    <span class="fxn-stat-label">Продажи</span>
                    <span class="fxn-stat-value" id="fxnDashSales">
                        ${activeSales > 0 ? `<span class="fxn-badge-highlight">${activeSales} нов.</span>` : 'Заказы'}
                    </span>
                </div>
            </a>

            <a href="/orders/" class="fxn-dash-stat-card fxn-stat-purchases" title="Мои покупки">
                <div class="fxn-stat-card-head">
                    <div class="fxn-stat-icon">${svgCart}</div>
                    <span class="fxn-stat-action">Перейти &rarr;</span>
                </div>
                <div class="fxn-stat-card-body">
                    <span class="fxn-stat-label">Покупки</span>
                    <span class="fxn-stat-value">
                        ${activeBuyer > 0 ? `<span class="fxn-badge-highlight">${activeBuyer} акт.</span>` : 'История'}
                    </span>
                </div>
            </a>

            <a href="/chat/" class="fxn-dash-stat-card fxn-stat-chats" title="Диалоги и сообщения">
                <div class="fxn-stat-card-head">
                    <div class="fxn-stat-icon">${svgChat}</div>
                    <span class="fxn-stat-action">Открыть &rarr;</span>
                </div>
                <div class="fxn-stat-card-body">
                    <span class="fxn-stat-label">Сообщения</span>
                    <span class="fxn-stat-value">
                        ${unreadChat > 0 ? `<span class="fxn-badge-highlight">${unreadChat} нов.</span>` : 'Диалоги'}
                    </span>
                </div>
            </a>
        </div>

        ${yourGamesHtml}
    `;

    // Asynchronously enrich with real avatar, accurate balance and multi-currency sales
    enrichDashboardAsync(dash, activeSales, userName);

    // Live update observer for balance from navbar
    try {
        const nav = document.querySelector('.navbar-right, #header');
        if (nav && window.MutationObserver) {
            let lastLiveBalText = '';
            const obs = new MutationObserver(() => {
                const liveBal = document.querySelector('.badge-balance, .user-link-balance, .balances-value');
                const dashBal = dash.querySelector('#fxnDashBalance');
                if (!liveBal || !dashBal) return;
                const currentText = liveBal.textContent.trim();
                if (!currentText || currentText === lastLiveBalText) return;
                lastLiveBalText = currentText;

                // If dashBal already displays multi-currency balance (contains '·'),
                // do not downgrade to single currency. Instead re-fetch /account/balance
                if (dashBal.textContent && dashBal.textContent.includes('·')) {
                    fetch('/account/balance', { credentials: 'include' })
                        .then(r => r.text())
                        .then(html => {
                            const doc = new DOMParser().parseFromString(html, 'text/html');
                            const h1 = doc.querySelector('.page-header small, h1 small, .balances-value, h1.page-header, h1');
                            if (h1 && h1.textContent) {
                                const formatted = formatBalanceString(h1.textContent);
                                if (formatted) {
                                    dashBal.textContent = formatted;
                                    dashBal.setAttribute('title', formatted);
                                    const stApi = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
                                    if (stApi) stApi.set({ foxen_cached_balance: formatted });
                                }
                            }
                        }).catch(() => {});
                } else {
                    const formatted = formatBalanceString(currentText);
                    dashBal.textContent = formatted;
                    dashBal.setAttribute('title', formatted);
                }
            });
            obs.observe(nav, { childList: true, subtree: true, characterData: true });
        }
    } catch (_) {}

    return dash;
}

async function enrichDashboardAsync(dash, activeSales, userName) {
    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;

    // 1. Avatar Enrichment
    try {
        const avEl = dash.querySelector('#fxnDashAvatar');
        if (avEl) {
            enrichAvatarAsync(avEl, userName);
        }
    } catch (_) {}

    // 2. Balance Enrichment
    try {
        const balEl = dash.querySelector('#fxnDashBalance');
        if (balEl && storage) {
            const st = await storage.get(['foxen_cached_balance', 'foxenAccounts']);
            if (st && st.foxen_cached_balance) {
                const formatted = formatBalanceString(st.foxen_cached_balance);
                balEl.textContent = formatted;
                balEl.setAttribute('title', formatted);
            } else if (Array.isArray(st?.foxenAccounts)) {
                const acc = st.foxenAccounts.find(a => a.name === userName && a.balance) || st.foxenAccounts.find(a => a.balance);
                if (acc && acc.balance) {
                    const formatted = formatBalanceString(acc.balance);
                    balEl.textContent = formatted;
                    balEl.setAttribute('title', formatted);
                }
            }

            fetch('/account/balance', { credentials: 'include' })
                .then(r => r.text())
                .then(html => {
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    const balCandidates = [
                        doc.querySelector('.page-header small'),
                        doc.querySelector('h1 small'),
                        doc.querySelector('.balances-value'),
                        doc.querySelector('.page-header h1'),
                        doc.querySelector('h1.page-header'),
                        doc.querySelector('h1')
                    ];
                    let raw = '';
                    for (const el of balCandidates) {
                        if (el && el.textContent) {
                            const txt = el.textContent.replace(/^(?:Финансы|Finance|Баланс|Balance)\s*[·•–—:]?\s*/i, '').trim();
                            if (/[\d]+.*(?:[$€₽]|RUB|USD|EUR)/i.test(txt) || /(?:[$€₽]|RUB|USD|EUR).*[\d]+/i.test(txt)) {
                                raw = txt;
                                break;
                            }
                        }
                    }
                    if (!raw) {
                        const m = html.match(/<h1[^>]*>[\s\S]*?(?:<small[^>]*>)?([\s\S]*?)(?:<\/small>)?<\/h1>/i);
                        if (m && m[1]) {
                            const txt = m[1].replace(/<[^>]+>/g, '').replace(/^(?:Финансы|Finance|Баланс|Balance)\s*[·•–—:]?\s*/i, '').trim();
                            if (/[\d]+.*(?:[$€₽]|RUB|USD|EUR)/i.test(txt)) raw = txt;
                        }
                    }
                    if (raw) {
                        const formatted = formatBalanceString(raw);
                        if (formatted) {
                            balEl.textContent = formatted;
                            balEl.setAttribute('title', formatted);
                            storage.set({ foxen_cached_balance: formatted });
                        }
                    }
                }).catch(() => {});
        }
    } catch (_) {}

    // 3. Sales & Orders Enrichment
    try {
        const salesVal = dash.querySelector('#fxnDashSales');
        const salesAct = dash.querySelector('#fxnDashSalesAction');

        const applyStats = (stats) => {
            if (!stats) return;
            const { count = 0, revenue = '' } = stats;
            if (salesVal && activeSales === 0 && count > 0) {
                salesVal.textContent = `${count} ${getNoun(count, 'заказ', 'заказа', 'заказов')}`;
            }
            if (salesAct && revenue && revenue !== '0 ₽') {
                salesAct.textContent = revenue;
            }
        };

        // A. Load from cache immediately
        if (storage) {
            const stSales = await storage.get(['foxen_cached_sales_stat']);
            if (stSales?.foxen_cached_sales_stat) {
                applyStats(stSales.foxen_cached_sales_stat);
            }
        }

        // B. Query Finance and Sales DBs
        let financeTxns = [];
        const finDB = (typeof FPTFinanceDB !== 'undefined' ? FPTFinanceDB : window.FPTFinanceDB);
        if (finDB && typeof finDB.getAllAsArray === 'function') {
            try {
                financeTxns = await finDB.getAllAsArray();
            } catch (_) {}
        }

        let salesOrders = [];
        const salesDB = (typeof FPTSalesDB !== 'undefined' ? FPTSalesDB : window.FPTSalesDB);
        if (salesDB && typeof salesDB.getAllAsArray === 'function') {
            try {
                salesOrders = await salesDB.getAllAsArray();
            } catch (_) {}
        }

        let stats = calculateSalesStats(financeTxns, salesOrders);

        // C. Fallback: check storage.local directly for foxenSalesData
        if ((!stats || stats.count === 0) && storage) {
            try {
                const stored = await storage.get(['foxenSalesData', 'foxenSalesCount']);
                if (stored?.foxenSalesData && typeof stored.foxenSalesData === 'object') {
                    const fromStorage = Object.values(stored.foxenSalesData);
                    if (fromStorage.length > 0) {
                        stats = calculateSalesStats(null, fromStorage);
                    }
                }
            } catch (_) {}
        }

        // D. Fallback: fetch /orders/trade live if still missing
        if (!stats || stats.count === 0) {
            try {
                const resp = await fetch('/orders/trade', { credentials: 'include' });
                if (resp && resp.ok) {
                    const html = await resp.text();
                    const doc = new DOMParser().parseFromString(html, 'text/html');
                    const rows = doc.querySelectorAll('.tc-item');
                    if (rows && rows.length > 0) {
                        const liveOrders = [];
                        rows.forEach(r => {
                            const isRef = r.classList.contains('warning') || /отмен|возврат|refund/i.test(r.textContent || '');
                            const priceText = r.querySelector('.tc-price')?.textContent || '';
                            const cleanPrice = priceText.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.');
                            const pMatch = cleanPrice.match(/-?\d+(?:\.\d+)?/);
                            const price = pMatch ? parseFloat(pMatch[0]) : 0;
                            let currency = 'RUB';
                            if (priceText.includes('$') || /usd/i.test(priceText)) currency = 'USD';
                            else if (priceText.includes('€') || /eur/i.test(priceText)) currency = 'EUR';
                            liveOrders.push({ orderStatus: isRef ? 'refunded' : 'closed', price, currency });
                        });
                        stats = calculateSalesStats(null, liveOrders);
                    }
                }
            } catch (_) {}
        }

        if (stats && (stats.count > 0 || (stats.revenue && stats.revenue !== '0 ₽'))) {
            applyStats(stats);
            if (storage) {
                storage.set({ foxen_cached_sales_stat: stats });
            }
        }
    } catch (_) {}
}

function createRedesignedUI(allGamesData, yourGamesData, chatElement, initialCachedBalance = '') {
    const uiWrapper = document.createElement('div');
    uiWrapper.className = 'redesign-container';

    // 1. Dashboard Hub (replaces static welcome banner & unclutters the page)
    const dashboardBlock = buildDashboardElement(yourGamesData, initialCachedBalance);
    uiWrapper.appendChild(dashboardBlock);

    // 2. Collapsible Secret Chat Section
    if (chatElement) {
        const chatWrapper = document.createElement('div');
        chatWrapper.className = 'fxn-home-chat-wrapper';
        chatWrapper.id = 'fxnHomeChatWrapper';
        chatWrapper.style.display = 'none'; // collapsed by default

        chatWrapper.innerHTML = `
            <div class="fxn-home-chat-header">
                <div class="fxn-home-chat-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    <span>Секретный общий чат FunPay</span>
                </div>
                <button type="button" class="fxn-home-chat-close-btn" id="fxnCloseHomeChat">&times; Скрыть</button>
            </div>
        `;
        chatWrapper.appendChild(chatElement);
        uiWrapper.appendChild(chatWrapper);

        // Connect chat toggle buttons
        const toggleBtn = dashboardBlock.querySelector('#fxnToggleMainChat');
        const closeBtn = chatWrapper.querySelector('#fxnCloseHomeChat');

        const toggleChat = (show) => {
            const isVisible = chatWrapper.style.display !== 'none';
            const willShow = show !== undefined ? show : !isVisible;
            chatWrapper.style.display = willShow ? 'block' : 'none';
            if (toggleBtn) {
                toggleBtn.classList.toggle('active', willShow);
                const txt = toggleBtn.querySelector('.fxn-toggle-text');
                const arr = toggleBtn.querySelector('.fxn-toggle-arrow');
                if (txt) txt.textContent = willShow ? 'Скрыть чат' : 'Общий чат';
                if (arr) arr.innerHTML = willShow ? '&uarr;' : '&darr;';
            }
        };

        if (toggleBtn) toggleBtn.addEventListener('click', () => toggleChat());
        if (closeBtn) closeBtn.addEventListener('click', () => toggleChat(false));
    }

    // 3. Search Bar with glassmorphism
    const searchHTML = `
        <div class="redesign-search-container">
            <div class="redesign-search-inner">
                <span class="redesign-search-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </span>
                <input type="text" id="redesignGameSearchInput" class="redesign-search-input" placeholder="Поиск по каталогу игр и категориям (напр., Steam, CS2, Ключи)..." autocomplete="off">
                <button type="button" class="redesign-search-clear" id="redesignSearchClear" style="display: none;" title="Очистить">&times;</button>
            </div>
        </div>`;
    uiWrapper.insertAdjacentHTML('beforeend', searchHTML);

    // 4. Catalog Section Header with live counter
    const catalogHeader = document.createElement('div');
    catalogHeader.className = 'fxn-catalog-header';
    catalogHeader.innerHTML = `
        <h2 class="section-title">Каталог игр</h2>
        <span class="fxn-games-count">${allGamesData.length} игр</span>
    `;
    uiWrapper.appendChild(catalogHeader);

    // 5. Games Grid
    const gameGrid = document.createElement('div');
    gameGrid.className = 'game-grid';
    allGamesData.forEach(game => {
        const card = document.createElement('div');
        card.className = 'game-card';
        const firstLetter = game.name.charAt(0).toUpperCase();
        const avatarColor = stringToHslColor(game.name);
        let domain;
        if (game.name.toLowerCase() === 'telegram') {
            domain = 'web.telegram.org';
        } else {
            const cleanGameName = game.name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9-]/g, '');
            domain = `${cleanGameName}.com`;
        }
        const iconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;
        const categoriesHTML = game.categories.map(cat => `<a href="${cat.url}" class="category-tag">${cat.name}</a>`).join('');
        card.innerHTML = `
            <a href="${game.url}" class="game-card-main-link"></a>
            <div class="game-card-header">
                <div class="game-card-avatar">
                    <div class="fp-fallback-icon" style="background-color: ${avatarColor};">${firstLetter}</div>
                    <img class="fp-game-icon" data-src="${iconUrl}" alt="${game.name}" style="display: none;">
                </div>
                <h3 class="game-card-title">${game.name}</h3>
            </div>
            <div class="game-card-categories">${categoriesHTML}</div>
        `;
        gameGrid.appendChild(card);
    });
    uiWrapper.appendChild(gameGrid);

    return uiWrapper;
}

function setupLazyLoadObserver() {
    const itemsToLoad = document.querySelectorAll('.game-card, .fxn-fav-game-card');
    if (!itemsToLoad.length) return;
    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const item = entry.target;
                const img = item.querySelector('.fp-game-icon');
                const fallback = item.querySelector('.fp-fallback-icon');
                if (img) {
                    const dataSrc = img.getAttribute('data-src');
                    if (dataSrc) {
                        img.src = dataSrc;
                        img.removeAttribute('data-src');
                        img.onload = () => {
                            if (img.naturalWidth > 16 && img.naturalHeight > 16) {
                                if (fallback) fallback.style.display = 'none';
                                img.style.display = 'block';
                                requestAnimationFrame(() => {
                                    img.style.opacity = '1';
                                });
                            }
                        };
                    }
                }
                observer.unobserve(item);
            }
        });
    }, {
        root: null,
        rootMargin: '0px 0px 200px 0px'
    });
    itemsToLoad.forEach(item => {
        observer.observe(item);
    });
}

function setupSearchFilter() {
    const searchInput = document.getElementById('redesignGameSearchInput');
    const clearBtn = document.getElementById('redesignSearchClear');
    if (!searchInput) return;

    // 1. Cache game cards and their text
    const gameCards = Array.from(document.querySelectorAll('.game-grid .game-card')).map(card => {
        const titleEl = card.querySelector('.game-card-title');
        const title = titleEl ? titleEl.textContent.toLowerCase() : '';
        const tags = Array.from(card.querySelectorAll('.category-tag')).map(tag => tag.textContent.toLowerCase());
        return {
            element: card,
            title: title,
            tags: tags,
            fullText: [title, ...tags].join(' ')
        };
    });

    // 2. Debounce function
    let debounceTimer;
    const debounce = (func, delay) => {
        return function(...args) {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => func.apply(this, args), delay);
        };
    };

    const filterGames = () => {
        const searchTerm = searchInput.value.toLowerCase().trim();
        if (clearBtn) {
            clearBtn.style.display = searchTerm ? 'flex' : 'none';
        }

        let matchCount = 0;
        gameCards.forEach(cardData => {
            const isMatch = searchTerm === '' || cardData.fullText.includes(searchTerm);
            cardData.element.style.display = isMatch ? 'flex' : 'none';
            if (isMatch) matchCount++;

            // Highlight tags
            cardData.element.querySelectorAll('.category-tag').forEach((tag, index) => {
                const isTagMatch = searchTerm && cardData.tags[index].includes(searchTerm);
                tag.classList.toggle('category-tag--highlighted', isTagMatch);
            });
        });

        const countEl = document.querySelector('.fxn-games-count');
        if (countEl) {
            countEl.textContent = searchTerm ? `${matchCount} из ${gameCards.length}` : `${gameCards.length} игр`;
        }
    };

    searchInput.addEventListener('input', debounce(filterGames, 150));

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            filterGames();
            searchInput.focus();
        });
    }
}

function initializeRedesign(initialCachedBalance = '') {
    // Remove native promo games filter if present
    const promoFilterForm = document.querySelector('.promo-games-filter');
    if (promoFilterForm) {
        promoFilterForm.remove();
    }

    if (document.body.classList.contains('funpay-redesigned')) return;
    const originalContentContainer = document.querySelector('#content');
    if (!originalContentContainer) return;
    const chatElement = originalContentContainer.querySelector('.js-main-chat');
    const headers = Array.from(document.querySelectorAll('.title-mini'));
    const yourGamesHeader = headers.find(h => h.textContent.trim() === 'Ваши игры');
    const yourGamesContainer = yourGamesHeader ? yourGamesHeader.closest('.promo-game-list-header')?.nextElementSibling : null;
    const allGamesContainer = document.querySelector('.promo-games-all');
    const allGamesData = extractGamesFromContainer(allGamesContainer);
    const yourGamesData = extractGamesFromContainer(yourGamesContainer);

    if (allGamesData.length === 0) {
        document.body.style.visibility = 'visible';
        originalContentContainer.style.visibility = 'visible';
        return;
    }

    const newUI = createRedesignedUI(allGamesData, yourGamesData, chatElement, initialCachedBalance);
    originalContentContainer.innerHTML = '';
    originalContentContainer.appendChild(newUI);

    originalContentContainer.classList.add('redesigned-content-container');
    originalContentContainer.style.setProperty('background', 'transparent', 'important');
    originalContentContainer.style.setProperty('border', 'none', 'important');
    originalContentContainer.style.setProperty('box-shadow', 'none', 'important');
    document.body.classList.add('funpay-redesigned');
    document.body.style.setProperty('background', 'transparent', 'important');
    document.body.style.setProperty('background-color', 'transparent', 'important');
    setupSearchFilter();
    setupLazyLoadObserver();
}

async function handleHomepageRedesign() {
    const {
        enableRedesignedHomepage = true,
        enableCustomTheme = true,
        foxen_cached_balance = ''
    } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(['enableRedesignedHomepage', 'enableCustomTheme', 'foxen_cached_balance']);
    const path = window.location.pathname;
    const isHomepage = path === '/' || path === '/en' || path === '/en/';
    
    if (enableRedesignedHomepage && enableCustomTheme && isHomepage) {
        initializeRedesign(foxen_cached_balance);
    } else {
        const content = document.querySelector('#content');
        if (content) content.style.visibility = 'visible';
    }
}
