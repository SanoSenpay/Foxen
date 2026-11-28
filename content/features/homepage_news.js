// content/features/homepage_news.js
// =============================================================================
// Foxen - Раздел «Новости» в окне расширения с синхронизацией из Telegram (@FoxenFF)
//
// Возможности:
//   • Располагается в главном окне Foxen сверху всех категорий (без дропдауна).
//   • Полная живая синхронизация с Telegram-каналом @FoxenFF (посты, фото, даты,
//     форматирование, просмотры, реакции, ссылки на посты в Telegram).
//   • Мгновенный рендер из локального кэша + кнопка «Обновить» + автопроверка новых постов.
//   • Индикатор непрочитанных новостей в боковом меню.
// =============================================================================

(function () {
    'use strict';

    const DEFAULT_TG_CHANNEL = 'FoxenFF';
    let isFetching = false;
    let _cachedPosts = [];

    function getStorageApi() {
        return (typeof browser !== 'undefined' && browser.storage)
            ? browser.storage.local
            : (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.local : null);
    }

    async function storageGet(keys) {
        try {
            const api = getStorageApi();
            if (!api) return {};
            const p = api.get(keys);
            if (p && typeof p.then === 'function') return await p;
            return await new Promise((res) => api.get(keys, (r) => res(r || {})));
        } catch { return {}; }
    }

    async function storageSet(obj) {
        try {
            const api = getStorageApi();
            if (!api) return;
            const p = api.set(obj);
            if (p && typeof p.then === 'function') { await p; return; }
            await new Promise((res) => api.set(obj, () => res()));
        } catch {}
    }

    // Очистка старых инъекций со страниц сайта FunPay (если остались)
    function cleanupSiteInjections() {
        try {
            const oldSection = document.getElementById('fxnHomepageNewsSection');
            if (oldSection) oldSection.remove();

            const oldNavItem = document.getElementById('fxnNavNewsItem');
            if (oldNavItem) oldNavItem.remove();
        } catch (_) {}
    }

    // ─── Рендер карточек новостей ───
    function renderNewsCardsHtml(posts) {
        if (!posts || posts.length === 0) {
            return `
                <div class="fxn-news-empty-state">
                    <div class="fxn-news-empty-icon">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                        </svg>
                    </div>
                    <div class="fxn-news-empty-title">В канале пока нет опубликованных постов</div>
                    <div class="fxn-news-empty-desc">Новые записи из Telegram-канала @${DEFAULT_TG_CHANNEL} сразу появятся здесь.</div>
                </div>
            `;
        }

        return posts.slice(0, 5).map(post => {
            const hasImg = !!post.image;
            const imgHtml = hasImg ? `
                <div class="fxn-news-card-media" title="Нажмите, чтобы увеличить">
                    <img src="${post.image}" alt="" loading="lazy" class="fxn-news-card-img" referrerpolicy="no-referrer" crossorigin="anonymous" onerror="this.closest('.fxn-news-card-media').style.display='none'">
                    <div class="fxn-news-img-zoom-badge">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            <line x1="11" y1="8" x2="11" y2="14"></line>
                            <line x1="8" y1="11" x2="14" y2="11"></line>
                        </svg>
                        <span>Увеличить</span>
                    </div>
                </div>
            ` : '';

            // Реакции
            let reactionsHtml = '';
            if (Array.isArray(post.reactions) && post.reactions.length > 0) {
                const pills = post.reactions.slice(0, 5).map(r => `
                    <span class="fxn-news-reaction-pill">
                        <span class="fxn-news-reaction-emoji">${r.emoji}</span>
                        <span class="fxn-news-reaction-count">${r.count}</span>
                    </span>
                `).join('');
                reactionsHtml = `<div class="fxn-news-reactions-row">${pills}</div>`;
            }

            // Бейдж типа публикации (Статья / Опрос)
            let typeBadgeHtml = '';
            if (post.isArticle) {
                typeBadgeHtml = `
                    <span class="fxn-news-article-badge" title="Статья Telegram">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                        </svg>
                        <span>Статья</span>
                    </span>
                `;
            } else if (post.isPoll) {
                typeBadgeHtml = `
                    <span class="fxn-news-poll-badge" title="Опрос в Telegram">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="18" y1="20" x2="18" y2="10"></line>
                            <line x1="12" y1="20" x2="12" y2="4"></line>
                            <line x1="6" y1="20" x2="6" y2="14"></line>
                        </svg>
                        <span>Опрос</span>
                    </span>
                `;
            }
            // Просмотры
            const viewsHtml = post.views ? `
                <span class="fxn-news-views-badge" title="Просмотры в Telegram">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    <span>${post.views}</span>
                </span>
            ` : '';

            // Текст: если действительно длинный (> 650 символов), делаем инлайн-раскрытие
            const plain = post.plainText || post.content || (post.textHtml ? post.textHtml.replace(/<[^>]+>/g, '') : '');
            const plainLen = plain.trim().length;
            const isLong = plainLen > 650;
            const textContent = post.textHtml || post.plainText || post.content || '';

            return `
                <article class="fxn-news-card ${isLong ? 'is-collapsible' : ''}" data-post-id="${post.id}">
                    <div class="fxn-news-card-top">
                        <div class="fxn-news-card-date">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="fxn-news-clock-icon">
                                <circle cx="12" cy="12" r="10"></circle>
                                <polyline points="12 6 12 12 16 14"></polyline>
                            </svg>
                            <span>${post.dateFormatted || 'Недавно'}</span>
                        </div>
                        <div class="fxn-news-card-badges">
                            ${typeBadgeHtml}
                            ${viewsHtml}
                        </div>
                    </div>

                    ${imgHtml}

                    <div class="fxn-news-card-content ${isLong ? 'is-collapsed' : ''}">
                        <div class="fxn-news-card-text">${textContent}</div>
                        ${isLong ? '<div class="fxn-news-fade-gradient"></div>' : ''}
                    </div>

                    ${isLong ? `
                        <button type="button" class="fxn-news-expand-btn">
                            <span class="fxn-expand-label">Читать полностью</span>
                            <svg class="fxn-expand-arrow-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </button>
                    ` : ''}

                    <div class="fxn-news-card-bottom">
                        ${reactionsHtml}
                        <a href="${post.postLink}" target="_blank" rel="noopener noreferrer" class="fxn-news-tg-btn" title="Открыть запись в Telegram">
                            <span>В Telegram</span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                <polyline points="15 3 21 3 21 9"></polyline>
                                <line x1="10" y1="14" x2="21" y2="3"></line>
                            </svg>
                        </a>
                    </div>
                </article>
            `;
        }).join('');
    }

    function renderSkeletonsHtml() {
        return Array(2).fill(0).map(() => `
            <div class="fxn-news-card fxn-news-skeleton-card">
                <div class="fxn-skeleton-line short"></div>
                <div class="fxn-skeleton-rect"></div>
                <div class="fxn-skeleton-line"></div>
                <div class="fxn-skeleton-line medium"></div>
            </div>
        `).join('');
    }

    function getGridElement() {
        return document.querySelector('#fxnPopupNewsContainer #fxnNewsGrid') ||
               document.querySelector('#news #fxnNewsGrid') ||
               document.getElementById('fxnNewsGrid');
    }

    function updateNewsGrid(posts) {
        const grid = getGridElement();
        if (!grid) return;
        grid.innerHTML = renderNewsCardsHtml(posts);
    }

    // ─── Загрузка и синхронизация новостей ───
    async function syncNews(forceRefresh = false) {
        if (isFetching) return;
        isFetching = true;

        const refreshBtn = document.getElementById('fxnNewsTabRefreshBtn') || document.getElementById('fxnNewsRefreshBtn');
        if (refreshBtn) {
            refreshBtn.classList.add('is-spinning');
            const lbl = refreshBtn.querySelector('.fxn-refresh-label');
            if (lbl && forceRefresh) lbl.textContent = 'Синхронизация...';
        }

        try {
            let posts = null;

            // 1. Попытка запроса через фоновый скрипт
            const res = await new Promise((resolve) => {
                const runtime = (typeof browser !== 'undefined' && browser.runtime)
                    ? browser.runtime
                    : (typeof chrome !== 'undefined' && chrome.runtime ? chrome.runtime : null);

                if (runtime && typeof runtime.sendMessage === 'function') {
                    runtime.sendMessage({ action: 'fxnFetchTelegramNews', channel: DEFAULT_TG_CHANNEL, forceRefresh }, (resp) => {
                        resolve(resp || { ok: false });
                    });
                } else {
                    resolve({ ok: false });
                }
            });

            if (res && res.ok && res.data && Array.isArray(res.data.posts) && res.data.posts.length > 0) {
                posts = res.data.posts;
            }

            // 2. Если фоновый скрипт не вернул посты, пробуем прямой запрос
            if (!posts || posts.length === 0) {
                posts = await directFetchTelegram();
            }

            if (posts && posts.length > 0) {
                posts.sort((a, b) => {
                    const numA = parseInt(String(a.id || '').split('/')[1] || String(a.id || '').replace(/^[^\d]+/, '') || '0', 10);
                    const numB = parseInt(String(b.id || '').split('/')[1] || String(b.id || '').replace(/^[^\d]+/, '') || '0', 10);
                    return numB - numA;
                });
                _cachedPosts = posts;
                updateNewsGrid(posts);
                await storageSet({
                    [`fxn_tg_news_${DEFAULT_TG_CHANNEL}`]: posts,
                    fxnTelegramNewsLatestPosts: posts
                });
                await checkUnreadNews();

                if (refreshBtn && forceRefresh) {
                    const lbl = refreshBtn.querySelector('.fxn-refresh-label');
                    if (lbl) lbl.textContent = 'Обновлено!';
                    setTimeout(() => { if (lbl) lbl.textContent = 'Обновить'; }, 1500);
                }
            } else if (_cachedPosts.length === 0) {
                await fallbackToLocalNews();
            }
        } catch (e) {
            console.warn('[Foxen News] Sync error:', e);
            if (_cachedPosts.length === 0) {
                const direct = await directFetchTelegram();
                if (direct && direct.length > 0) {
                    _cachedPosts = direct;
                    updateNewsGrid(direct);
                } else {
                    await fallbackToLocalNews();
                }
            }
        } finally {
            isFetching = false;
            if (refreshBtn) {
                setTimeout(() => refreshBtn.classList.remove('is-spinning'), 400);
            }
        }
    }

    
    // Прямой резервный запрос в Telegram превью при сбое runtime сообщений
    async function directFetchTelegram() {
        try {
            const resp = await fetch(`https://t.me/s/${DEFAULT_TG_CHANNEL}`, { cache: 'no-store' });
            if (!resp.ok) return null;
            const html = await resp.text();
            const messageBlocks = html.split(/<div class="tgme_widget_message\b/);
            const posts = [];

            for (let i = 1; i < messageBlocks.length; i++) {
                const block = messageBlocks[i];
                const postIdMatch = block.match(/data-post="([^"]+)"/);
                if (!postIdMatch) continue;
                const postId = postIdMatch[1];
                const numId = parseInt(postId.split('/')[1] || postId.replace(/^[^\d]+/, '') || '0', 10);

                const timeMatch = block.match(/<time\s+datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/);
                const rawDate = timeMatch ? timeMatch[1] : '';
                let dateFormatted = '';
                if (rawDate) {
                    try {
                        const d = new Date(rawDate);
                        const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
                        const hours = String(d.getHours()).padStart(2, '0');
                        const mins = String(d.getMinutes()).padStart(2, '0');
                        dateFormatted = `${d.getDate()} ${months[d.getMonth()]}, ${hours}:${mins}`;
                    } catch (_) {}
                }

                // 1. Text
                let textMatch = block.match(/<div class="tgme_widget_message_text\b[^"]*js-message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
                if (!textMatch) {
                    textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
                }
                let textHtml = '';
                let plainText = '';
                if (textMatch) {
                    textHtml = textMatch[1]
                        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
                        .replace(/<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '<a href="$1" target="_blank" rel="noopener noreferrer" class="fxn-tg-link">$2</a>');
                    plainText = (textMatch[1] || '')
                        .replace(/<br\s*\/?>/gi, '\n')
                        .replace(/<[^>]+>/g, '')
                        .replace(/&amp;/g, '&')
                        .replace(/&lt;/g, '<')
                        .replace(/&gt;/g, '>')
                        .replace(/&quot;/g, '"')
                        .replace(/&#33;/g, '!')
                        .replace(/&#39;/g, "'")
                        .replace(/&mdash;/g, '—')
                        .replace(/&ndash;/g, '–')
                        .replace(/&laquo;/g, '«')
                        .replace(/&raquo;/g, '»')
                        .trim();
                }

                // 2. Poll
                let isPoll = false;
                const pollMatch = block.match(/<div class="tgme_widget_message_poll_question"[^>]*>([\s\S]*?)<\/div>/);
                if (pollMatch) {
                    isPoll = true;
                    const question = (pollMatch[1] || '').replace(/<[^>]+>/g, '').trim();
                    const options = [];
                    const optMatches = block.matchAll(/<div class="tgme_widget_message_poll_option_percent">([^<]+)<\/div>[\s\S]*?<div class="tgme_widget_message_poll_option_text">([\s\S]*?)<\/div>/g);
                    for (const opt of optMatches) {
                        options.push(`• ${opt[1].trim()} — ${(opt[2] || '').replace(/<[^>]+>/g, '').trim()}`);
                    }
                    const pollText = `📊 Опрос: ${question}\n${options.join('\n')}`;
                    if (!plainText) {
                        plainText = pollText;
                        textHtml = `<strong>📊 Опрос: ${question}</strong><ul style="margin: 8px 0 0 16px; padding: 0; line-height: 1.6;">${options.map(o => `<li>${o}</li>`).join('')}</ul>`;
                    }
                }

                // 3. Link preview
                let linkPreview = null;
                const linkPreviewMatch = block.match(/<a class="tgme_widget_message_link_preview"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
                if (linkPreviewMatch) {
                    const lpUrl = linkPreviewMatch[1];
                    const lpBody = linkPreviewMatch[2];
                    const lpSite = (lpBody.match(/<div class="link_preview_site_name[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1];
                    const lpTitle = (lpBody.match(/<div class="link_preview_title[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1];
                    const lpDesc = (lpBody.match(/<div class="link_preview_description[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1];
                    const lpImg = (lpBody.match(/class="link_preview_image"[^>]*style="[^"]*background-image:url\('([^']+)'\)/) || [])[1];

                    linkPreview = {
                        url: lpUrl,
                        siteName: (lpSite || '').replace(/<[^>]+>/g, '').trim(),
                        title: (lpTitle || '').replace(/<[^>]+>/g, '').trim(),
                        description: (lpDesc || '').replace(/<[^>]+>/g, '').trim(),
                        image: lpImg || ''
                    };

                    if (!plainText) {
                        plainText = linkPreview.title ? `${linkPreview.title}\n\n${linkPreview.description}` : (linkPreview.description || linkPreview.siteName || '');
                        textHtml = `<strong><a href="${lpUrl}" target="_blank" rel="noopener noreferrer">${linkPreview.title || linkPreview.siteName || 'Статья'}</a></strong><p style="margin: 6px 0 0 0;">${linkPreview.description || ''}</p>`;
                    }
                }

                let image = '';
                const photoMatch = block.match(/class="tgme_widget_message_photo_wrap[^"]*"[^>]*style="[^"]*background-image:url\('([^']+)'\)/);
                if (photoMatch) {
                    image = photoMatch[1];
                } else if (linkPreview && linkPreview.image) {
                    image = linkPreview.image;
                }

                const isUnsupportedMedia = block.includes('message_media_not_supported');

                const viewsMatch = block.match(/<span class="tgme_widget_message_views">([^<]+)<\/span>/);
                const views = viewsMatch ? viewsMatch[1].trim() : '';

                const reactions = [];
                const reactionMatches = block.matchAll(/<span class="tgme_reaction">([\s\S]*?)<\/span>/g);
                for (const rm of reactionMatches) {
                    const rBody = rm[1];
                    const emojiMatch = rBody.match(/<b>([^<]+)<\/b>/);
                    const countMatch = rBody.match(/<\/i>(\d+)/);
                    if (emojiMatch && countMatch) {
                        reactions.push({ emoji: emojiMatch[1], count: parseInt(countMatch[1], 10) || 0 });
                    }
                }

                if (!plainText && !image && !isUnsupportedMedia) continue;

                posts.push({
                    id: postId,
                    numId,
                    channel: DEFAULT_TG_CHANNEL,
                    author: 'Foxen',
                    rawDate,
                    dateFormatted,
                    postLink: `https://t.me/${postId}`,
                    textHtml,
                    plainText,
                    image,
                    linkPreview,
                    isPoll,
                    isUnsupportedMedia,
                    views,
                    reactions
                });
            }

            posts.sort((a, b) => (b.numId || 0) - (a.numId || 0));

            const topCandidates = posts.slice(0, 6);
            for (const p of topCandidates) {
                if (p.isUnsupportedMedia || (!p.plainText && !p.image)) {
                    try {
                        const postRes = await fetch(`https://t.me/${p.id}`, { cache: 'no-store' });
                        if (postRes.ok) {
                            const postHtml = await postRes.text();
                            const descMatch = postHtml.match(/<meta property="og:description" content="([\s\S]*?)"/i) 
                                           || postHtml.match(/<meta name="twitter:description" content="([\s\S]*?)"/i);
                            const imgMatch = postHtml.match(/<meta property="og:image" content="([^"]+)"/i) 
                                          || postHtml.match(/<meta property="twitter:image" content="([^"]+)"/i);
                            
                            if (descMatch && descMatch[1]) {
                                const cleanDesc = (descMatch[1] || '')
                                    .replace(/&amp;/g, '&')
                                    .replace(/&lt;/g, '<')
                                    .replace(/&gt;/g, '>')
                                    .replace(/&quot;/g, '"')
                                    .replace(/&#33;/g, '!')
                                    .replace(/&#39;/g, "'")
                                    .replace(/&mdash;/g, '—')
                                    .replace(/&ndash;/g, '–')
                                    .replace(/&laquo;/g, '«')
                                    .replace(/&raquo;/g, '»')
                                    .trim();
                                p.plainText = cleanDesc;
                                p.textHtml = cleanDesc.replace(/\n/g, '<br/>');
                                p.isArticle = true;
                            }
                            if (!p.image && imgMatch && imgMatch[1] && !imgMatch[1].includes('telegram-logo')) {
                                p.image = imgMatch[1];
                            }
                        }
                    } catch (_) {}
                }
            }

            return topCandidates.slice(0, 5);
        } catch {
            return null;
        }
    }

    async function fallbackToLocalNews() {
        try {
            const getUrl = (typeof browser !== 'undefined' && browser.runtime && browser.runtime.getURL)
                ? browser.runtime.getURL
                : (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL ? chrome.runtime.getURL : null);
            if (!getUrl) return;

            const res = await fetch(getUrl('content/news.json'));
            if (res.ok) {
                const data = await res.json();
                if (data && Array.isArray(data.posts) && data.posts.length > 0) {
                    const formatted = data.posts.slice(0, 5).map(p => ({
                        id: p.id,
                        channel: DEFAULT_TG_CHANNEL,
                        author: 'Foxen',
                        dateFormatted: p.date,
                        postLink: p.link || `https://t.me/${p.id}`,
                        textHtml: p.textHtml || (p.content ? p.content.replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>') : ''),
                        plainText: p.content || '',
                        image: p.image || '',
                        views: p.views || '',
                        reactions: p.reactions || []
                    }));
                    _cachedPosts = formatted;
                    updateNewsGrid(formatted);
                }
            }
        } catch (_) {}
    }

    async function checkUnreadNews() {
        try {
            const cached = await storageGet([`fxn_tg_news_${DEFAULT_TG_CHANNEL}`, 'fxnTelegramNewsLatestPosts', 'fxnLastReadNewsId']);
            const posts = cached[`fxn_tg_news_${DEFAULT_TG_CHANNEL}`] || cached.fxnTelegramNewsLatestPosts || _cachedPosts;
            if (Array.isArray(posts) && posts.length > 0) {
                const latestId = String(posts[0].id);
                const lastReadId = String(cached.fxnLastReadNewsId || '');
                const hasUnread = lastReadId !== latestId;

                const badge = document.getElementById('fxnSidebarNewsBadge');
                if (badge) {
                    badge.style.display = hasUnread ? 'inline-block' : 'none';
                }
            }
        } catch (_) {}
    }

    async function markNewsRead() {
        try {
            const posts = _cachedPosts;
            if (Array.isArray(posts) && posts.length > 0 && posts[0].id) {
                await storageSet({ fxnLastReadNewsId: String(posts[0].id) });
                const badge = document.getElementById('fxnSidebarNewsBadge');
                if (badge) badge.style.display = 'none';
            }
        } catch (_) {}
    }

    function openLightbox(imgSrc) {
        if (!imgSrc) return;
        let modal = document.getElementById('fxnNewsLightbox');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'fxnNewsLightbox';
            modal.className = 'fxn-news-lightbox';
            modal.innerHTML = `
                <div class="fxn-news-lightbox-backdrop"></div>
                <div class="fxn-news-lightbox-box">
                    <button type="button" class="fxn-news-lightbox-close" title="Закрыть (Esc)">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                    <img src="" class="fxn-news-lightbox-img" alt="Foxen News Image">
                </div>
            `;
            document.body.appendChild(modal);

            const closeBtn = modal.querySelector('.fxn-news-lightbox-close');
            const backdrop = modal.querySelector('.fxn-news-lightbox-backdrop');
            const closeLightbox = () => {
                modal.classList.remove('is-open');
                setTimeout(() => { modal.style.display = 'none'; }, 200);
            };

            if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
            if (backdrop) backdrop.addEventListener('click', closeLightbox);
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && modal.classList.contains('is-open')) {
                    closeLightbox();
                }
            });
        }

        const img = modal.querySelector('.fxn-news-lightbox-img');
        if (img) img.src = imgSrc;
        modal.style.display = 'flex';
        void modal.offsetWidth;
        modal.classList.add('is-open');
    }

    // ─── Инициализация вкладки новостей в окне Foxen ───
    async function initializeNewsTab() {
        cleanupSiteInjections();

        const grid = getGridElement();
        if (grid && !grid.dataset.fxnBound) {
            grid.dataset.fxnBound = 'true';
            grid.addEventListener('click', (e) => {
                // Lightbox on image click
                const media = e.target.closest('.fxn-news-card-media');
                if (media) {
                    const img = media.querySelector('.fxn-news-card-img');
                    if (img && img.src) {
                        openLightbox(img.src);
                        return;
                    }
                }

                // Expand / Collapse button click
                const expandBtn = e.target.closest('.fxn-news-expand-btn');
                if (!expandBtn) return;
                const card = expandBtn.closest('.fxn-news-card');
                if (!card) return;

                const content = card.querySelector('.fxn-news-card-content');
                if (!content) return;
                const fade = content.querySelector('.fxn-news-fade-gradient');
                const label = expandBtn.querySelector('.fxn-expand-label');
                const arrowSvg = expandBtn.querySelector('.fxn-expand-arrow-svg');

                const isCollapsed = content.classList.contains('is-collapsed');
                if (isCollapsed) {
                    content.classList.remove('is-collapsed');
                    if (fade) fade.style.display = 'none';
                    if (label) label.textContent = 'Свернуть';
                    if (arrowSvg) arrowSvg.style.transform = 'rotate(180deg)';
                } else {
                    content.classList.add('is-collapsed');
                    if (fade) fade.style.display = '';
                    if (label) label.textContent = 'Читать полностью';
                    if (arrowSvg) arrowSvg.style.transform = 'rotate(0deg)';
                }
            });
        }

        const refreshBtn = document.getElementById('fxnNewsTabRefreshBtn');
        if (refreshBtn && !refreshBtn.dataset.fxnBound) {
            refreshBtn.dataset.fxnBound = 'true';
            refreshBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await syncNews(true);
            });
        }

        // 1. Показать кэш моментально (с очисткой устаревшего кэша релиза v4.0)
        const cached = await storageGet([`fxn_tg_news_${DEFAULT_TG_CHANNEL}`, 'fxnTelegramNewsLatestPosts']);
        let localPosts = cached[`fxn_tg_news_${DEFAULT_TG_CHANNEL}`] || cached.fxnTelegramNewsLatestPosts;
        if (Array.isArray(localPosts) && localPosts.some(p => p && p.id === 'post-2026-10-04-01')) {
            localPosts = null; // Сбрасываем устаревший кэш октябрьского релиза
        }
        if (Array.isArray(localPosts) && localPosts.length > 0) {
            localPosts.sort((a, b) => {
                const numA = parseInt(String(a.id || '').split('/')[1] || String(a.id || '').replace(/^[^\d]+/, '') || '0', 10);
                const numB = parseInt(String(b.id || '').split('/')[1] || String(b.id || '').replace(/^[^\d]+/, '') || '0', 10);
                return numB - numA;
            });
            _cachedPosts = localPosts;
            updateNewsGrid(localPosts);
        } else if (grid && grid.children.length === 0) {
            grid.innerHTML = renderSkeletonsHtml();
        }

        // 2. Фоновая синхронизация свежих записей
        await syncNews(false);

        // 3. Отметка о прочтении
        await markNewsRead();
    }

    // Авто-очистка и проверка непрочитанного при старте
    function init() {
        cleanupSiteInjections();
        setTimeout(checkUnreadNews, 800);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Наблюдатель на случай удаления инъекций со страниц
    const obs = new MutationObserver(() => {
        cleanupSiteInjections();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });

    if (typeof window !== 'undefined') {
        window.initializeNewsTab = initializeNewsTab;
        window.checkUnreadNews = checkUnreadNews;
        window.fxnSyncTelegramNews = syncNews;
    }
})();
