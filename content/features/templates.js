let templateSettings = {
    enabled: true,
    buttonPosition: "bottom",
    sendTemplatesImmediately: true,
    // Minimalist look/feel of the chat template buttons. Mirrors what competitor
    // extensions expose so users switching over don't feel anything is missing.
    display: {
        shape: 'rounded',   // rounded | pill | square
        size: 'm',          // s | m | l
        fill: 'solid',      // solid | soft | outline | ghost
        align: 'center',    // left | center | right
        fullWidth: false,   // stretch each button to full row width
        showPreview: true,  // show the text preview tooltip on hover
        uppercase: false,   // UPPERCASE labels
        compact: false,     // tighter gaps between buttons
        sidebarDensity: 'normal', // cozy | normal | dense  (only for sidebar)
        sidebarLayout: 'flow'     // flow (auto-grid) | list (only for sidebar)
    },
    standard: {},
    custom: []
};

const DEFAULT_TEMPLATE_DISPLAY = {
    shape: 'rounded', size: 'm', fill: 'solid', align: 'center',
    fullWidth: false, showPreview: true, uppercase: false, compact: false,
    sidebarDensity: 'normal', sidebarLayout: 'flow'
};

const DEFAULT_STANDARD_TEMPLATES = {
    greeting: { enabled: true, label: 'Приветствие', color: '#C026D3', text: '{welcome}, {buyername}! Чем могу помочь?' },
    completed: { enabled: true, label: 'Заказ выполнен', color: '#C026D3', text: 'Заказ выполнен. Пожалуйста, зайдите в раздел «Покупки», выберите его в списке и нажмите кнопку «Подтвердить выполнение заказа».' },
    review: { enabled: true, label: 'Попросить отзыв', color: '#FF6B6B', text: 'Спасибо за покупку! Буду очень благодарен, если вы оставите отзыв о сделке.' },
    thanks: { enabled: true, label: 'Спасибо за заказ', color: '#FF6B6B', text: 'Спасибо за заказ, {buyername}! Обращайтесь еще. {date}' }
};

async function loadTemplateSettings() {
    const data = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(['foxenTemplateSettings']);
    const saved = data.foxenTemplateSettings || {};
    
    templateSettings.enabled = saved.enabled !== false;
    let pos = saved.buttonPosition || 'bottom';
    if (pos === 'sidebar') pos = 'sidebar_top'; // migrate old single sidebar option
    templateSettings.buttonPosition = pos;
    templateSettings.sendTemplatesImmediately = saved.sendTemplatesImmediately !== false;
    templateSettings.custom = saved.custom || [];
    templateSettings.display = { ...DEFAULT_TEMPLATE_DISPLAY, ...(saved.display || {}) };
    
    templateSettings.standard = {};
    for (const key in DEFAULT_STANDARD_TEMPLATES) {
        templateSettings.standard[key] = {
            ...DEFAULT_STANDARD_TEMPLATES[key],
            ...(saved.standard ? saved.standard[key] : {})
        };
    }
}

async function saveTemplateSettings() {
    if (!chrome.runtime?.id) return;
    await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenTemplateSettings: templateSettings });
}

function getWelcomeMessage() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Доброе утро!";
    if (hour >= 12 && hour < 18) return "Добрый день!";
    return "Добрый вечер!";
}

async function replaceTemplateVariables(template) {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    
    // Buyer Name (the other party in chat)
    const buyerNameElement = document.querySelector('.media-user-name a, .chat-header .user-link-name, .contact-item.active .media-user-name, .chat-header a[href*="/users/"]');
    let buyerName = buyerNameElement ? buyerNameElement.textContent.trim() : 'покупатель';

    // Seller Name (the logged in account)
    let sellerName = '';
    const popupName = document.querySelector('#fxnSidebarUsername')?.textContent?.trim();
    if (popupName && popupName !== 'Загрузка...' && popupName !== 'Foxen User') {
        sellerName = popupName;
    }
    if (!sellerName) {
        const navName = document.querySelector('.navbar .user-link-dropdown .user-link-name, .navbar-right .user-link-name, .nav-profile .user-link-name, a.user-link-dropdown .user-link-name, .navbar a[href*="/users/"] .user-link-name');
        if (navName?.textContent?.trim()) sellerName = navName.textContent.trim();
    }
    if (!sellerName) {
        try {
            const d = JSON.parse(document.body.dataset.appData || '{}');
            const un = (Array.isArray(d) ? d[0] : d)?.userName;
            if (un) sellerName = un;
        } catch (_) {}
    }
    if (!sellerName && typeof window !== 'undefined' && window.FunPayUser?.name) {
        sellerName = window.FunPayUser.name;
    }
    if (!sellerName) sellerName = 'продавец';

    // Balance & Active sells
    const balElement = document.querySelector('.badge-balance');
    const activeSellsElement = document.querySelector('.badge-trade');

    // Lot Name & Category
    let lotName = '';
    let category = '';

    const isGarbageText = (s) => {
        if (!s || typeof s !== 'string') return true;
        const t = s.trim();
        if (t.length < 2) return true;
        return /управление метками|был\s+\d+|онлайн|online|open_in_new|открыть заказ|заказ\s*#|foxen|написать|сообщение/i.test(t);
    };

    if (window.location.pathname.includes('/orders/')) {
        const paramItems = document.querySelectorAll('.param-item');
        paramItems.forEach(item => {
            const h = item.querySelector('h5, .name, .param-title')?.textContent?.toLowerCase() || '';
            const valEl = item.querySelector('div.text-bold, div:not(h5), .text-nowrap');
            const val = valEl ? valEl.textContent.trim() : '';
            if (/игра|категория|game|category/i.test(h) && val && !isGarbageText(val)) {
                category = val;
            } else if (/краткое описание|описание|название|лот|title|desc/i.test(h) && val && !isGarbageText(val)) {
                lotName = val;
            }
        });
        if (!lotName) {
            const descEl = document.querySelector('.param-item-value, .order-desc, .order-title, .table-orders-desc');
            if (descEl && !isGarbageText(descEl.textContent)) lotName = descEl.textContent.trim();
        }
        if (!category) {
            const catEl = document.querySelector('.breadcrumb a:nth-last-child(2), .breadcrumb a:last-child');
            if (catEl && !isGarbageText(catEl.textContent)) category = catEl.textContent.trim();
        }
    }

    if (!lotName || !category) {
        // 1. Panel "Покупатель смотрит" or lot offer link in chat sidebar
        const lotOfferLink = document.querySelector('a[href*="lots/offer?id="], .chat-panel[data-type="c-p-u"] a[href*="lots/"], .chat-detail a[href*="lots/"], .chat-detail-list a[href*="lots/"]');
        if (lotOfferLink && !isGarbageText(lotOfferLink.textContent)) {
            lotName = lotOfferLink.textContent.trim();
        }

        // 2. Chat detail list items
        const chatParams = document.querySelectorAll('.chat-detail-list .param-item, .chat-detail .param-item');
        chatParams.forEach(item => {
            const h = item.querySelector('h5')?.textContent?.toLowerCase() || '';
            const val = item.querySelector('div:not(h5), a')?.textContent?.trim() || '';
            if (/игра|категория|раздел/i.test(h) && val && !isGarbageText(val)) {
                category = val;
            } else if (/лот|товар|предложение/i.test(h) && val && !lotName && !isGarbageText(val)) {
                lotName = val;
            }
        });

        // 3. Category / Game links in chat detail
        if (!category) {
            const gameLink = document.querySelector('.chat-detail a[href*="/chips/"], .chat-detail a[href*="/lots/"], .chat-detail-list a[href*="/chips/"], .chat-detail-list a[href*="/lots/"]');
            if (gameLink && !isGarbageText(gameLink.textContent)) {
                category = gameLink.textContent.trim();
            }
        }
    }

    if (isGarbageText(lotName)) lotName = '';
    if (isGarbageText(category)) category = '';

    lotName = (lotName || 'лот').replace(/\s*open_in_new\s*/g, '').replace(/Открыть заказ/g, '').trim() || 'лот';
    category = (category || 'категория').replace(/\s*open_in_new\s*/g, '').replace(/Открыть заказ/g, '').trim() || 'категория';

    // Order ID & Order Link
    let orderLink = '';
    let orderId = '';
    if (window.location.pathname.match(/\/orders\/[A-Z0-9]{8}\//i)) {
        orderLink = window.location.href;
        const idMatch = window.location.pathname.match(/\/orders\/([A-Z0-9]+)/i);
        if (idMatch) orderId = idMatch[1];
    } else {
        let orderLinkEl = document.querySelector('.deal-desc a[href*="/orders/"], .deal-header a[href*="/orders/"], .deal-desc-status a[href*="/orders/"]');
        if (!orderLinkEl) {
            const orderLinkElements = Array.from(document.querySelectorAll('a[href*="/orders/"]'));
            orderLinkEl = orderLinkElements.find(el => {
                const href = el.getAttribute('href') || '';
                return /\/orders\/[A-Z0-9]{8}\//i.test(href) || (href.includes('/orders/') && !href.endsWith('/orders/') && !href.includes('/orders/trade'));
            });
        }
        if (orderLinkEl) {
            orderLink = orderLinkEl.getAttribute('href') || '';
            if (orderLink.startsWith('/')) orderLink = 'https://funpay.com' + orderLink;
            const idMatch = orderLink.match(/\/orders\/([A-Z0-9]+)/i);
            if (idMatch) orderId = idMatch[1];
        }
    }
    if (!orderId) {
        const dealHeaderText = document.querySelector('.deal-header, .deal-desc, .chat-header')?.textContent || '';
        const m = dealHeaderText.match(/#([A-Z0-9]{8})/i);
        if (m) {
            orderId = m[1];
            if (!orderLink) orderLink = `https://funpay.com/orders/${orderId}/`;
        }
    }

    // Rating
    let ratingStr = '⭐⭐⭐⭐⭐';
    const ratingEl = document.querySelector('.rating .rating-value, .stars, .review-rating');
    if (ratingEl) ratingStr = ratingEl.textContent.trim();

    let result = template;
    result = result.replace(/\{welcome\}/gi, getWelcomeMessage());
    result = result.replace(/\{date\}/gi, dateStr);
    result = result.replace(/\{time\}/gi, timeStr);
    result = result.replace(/\{buyername\}|\{buyer_name\}|\{username\}/gi, buyerName);
    result = result.replace(/\{sellername\}|\{seller_name\}/gi, sellerName);
    result = result.replace(/\{lotname\}|\{lot_name\}/gi, lotName);
    result = result.replace(/\{category\}|\{game\}/gi, category);
    result = result.replace(/\{orderid\}|\{order_id\}/gi, orderId || '#00000000');
    result = result.replace(/\{orderlink\}|\{order_link\}/gi, orderLink);
    result = result.replace(/\{rating\}|\{stars\}/gi, ratingStr);
    result = result.replace(/\{bal\}/gi, balElement ? balElement.textContent.trim() : 'N/A');
    result = result.replace(/\{activesells\}/gi, activeSellsElement ? activeSellsElement.textContent.trim() : 'N/A');

    const aiRegex = /\{ai:([^}]+)\}/g;
    let match;
    const aiPromises = [];
    const aiPlaceholders = [];

    let tempResult = result;
    let placeholderIndex = 0;
    while ((match = aiRegex.exec(result)) !== null) {
        const aiPrompt = match[1];
        const placeholder = `__AI_PLACEHOLDER_${placeholderIndex++}__`;
        aiPlaceholders.push({ placeholder: placeholder, originalMatch: match[0] });
        aiPromises.push(getAIProcessedText(aiPrompt, "generate"));
        tempResult = tempResult.replace(match[0], placeholder);
    }

    result = tempResult;

    if (aiPromises.length > 0) {
        const chatInputForLoading = document.querySelector('.chat-form-input .form-control');
        if (chatInputForLoading) {
             chatInputForLoading.classList.add('ai-loading-textarea');
             chatInputForLoading.disabled = true;
        }
        try {
            const aiResults = await Promise.all(aiPromises);
            aiPlaceholders.forEach((ph, index) => {
                result = result.replace(ph.placeholder, aiResults[index] || "");
            });
        } catch (error) {
            console.error("Error processing one or more AI variables:", error);
            showNotification("Ошибка при обработке одной или нескольких AI переменных.", true);
            aiPlaceholders.forEach(ph => {
                result = result.replace(ph.placeholder, ph.originalMatch);
            });
        } finally {
             if (chatInputForLoading) {
                chatInputForLoading.classList.remove('ai-loading-textarea');
                chatInputForLoading.disabled = false;
             }
        }
    }
    // Parse Spintax {option1|option2|...}
    const spintaxRegex = /{([^{}]+)}/g;
    let prevResult = '';
    let iterations = 0;
    while (result !== prevResult && iterations < 5) {
        prevResult = result;
        iterations++;
        result = result.replace(spintaxRegex, (match, optionsText) => {
            if (optionsText.includes('|')) {
                const options = optionsText.split('|');
                const randomIndex = Math.floor(Math.random() * options.length);
                return options[randomIndex];
            }
            return match;
        });
    }
    return result;
}

async function applyTemplateToInput(chatInput, templateContent, images, sendOrder) {
    if (!chatInput || templateContent === undefined) return { handledInBackground: false };

    let processedText = await replaceTemplateVariables(templateContent);
    const imgs = Array.isArray(images) ? images.filter(Boolean) : [];
    const order = (sendOrder === 'image_first') ? 'image_first' : 'text_first';

    // If there are attached images, send everything in the background in the chosen
    // order (text→image OR image→text) so nothing is dumped into the visible input
    // and FunPay's submit isn't triggered.
    if (imgs.length > 0) {
        const nodeInput = document.querySelector('input[name="node"]');
        let chatId = nodeInput && nodeInput.value ? nodeInput.value : null;
        if (!chatId) { const dn = document.querySelector('[data-node]'); if (dn) chatId = dn.getAttribute('data-node'); }
        if (!chatId) { const mm = window.location.href.match(/[?&]node=([^&#\s]+)/); if (mm) chatId = decodeURIComponent(mm[1]); }
        if (!chatId) { const fc = document.querySelector('.chat[data-id]'); if (fc) chatId = fc.getAttribute('data-id'); }
        const chatNameEl = document.querySelector('.chat-header .media-user-name, .chat-full-header .media-user-name');
        const chatName = chatNameEl ? chatNameEl.textContent.trim() : '';

        if (!chatId) {
            showNotification('Не удалось определить чат для отправки изображения.', true);
            return { handledInBackground: false };
        }

        const getPageCsrf = () => {
            try {
                const raw = document.body && document.body.dataset && document.body.dataset.appData;
                if (raw) {
                    const p = JSON.parse(raw);
                    const d = Array.isArray(p) ? p[0] : p;
                    return d && d['csrf-token'] ? d['csrf-token'] : null;
                }
            } catch (_) {}
            return null;
        };
        const pageCsrfToken = getPageCsrf();

        const sendText = async () => {
            if (processedText && processedText.trim()) {
                await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'fxnSendChatText', chatId, text: processedText.trim(), csrfToken: pageCsrfToken });
                await new Promise(r => setTimeout(r, 300));
            }
        };
        const sendImages = async () => {
            for (const dataUrl of imgs) {
                const resp = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'fxnSendImage', chatId, dataUrl, chatName, csrfToken: pageCsrfToken });
                if (!resp || !resp.ok) showNotification('Не удалось отправить изображение: ' + (resp && resp.error || 'ошибка'), true);
                await new Promise(r => setTimeout(r, 300));
            }
        };

        try {
            if (order === 'image_first') {
                await sendImages();
                await sendText();
            } else {
                await sendText();
                await sendImages();
            }
        } catch (e) {
            console.error('Foxen: ошибка отправки шаблона с картинкой', e);
        }
        chatInput.value = '';
        return { handledInBackground: true };
    }

    // no images → normal text flow
    // Flag this as a programmatic edit so the draft-saver (chat_enhancements.js)
    // doesn't persist a template paste as a "draft" that reappears later.
    window.__fptProgrammaticInput = true;
    chatInput.value = processedText.trim();
    chatInput.focus();
    chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    chatInput.selectionStart = chatInput.selectionEnd = chatInput.value.length;
    window.__fptProgrammaticInput = false;
    return { handledInBackground: false };
}


function showEmptyTemplateModal(templateKey, isCustom) {
    const existingOverlay = document.querySelector('.foxen-empty-template-overlay');
    if (existingOverlay) existingOverlay.remove();

    const overlay = createElement('div', { class: 'foxen-empty-template-overlay' });
    const modal = createElement('div', { class: 'foxen-empty-template-modal' });
    
    modal.innerHTML = `
        <h4>Шаблон пуст</h4>
        <p>Хотите добавить текст для этой кнопки прямо сейчас?</p>
        <div class="textarea-with-controls">
            <textarea class="template-input" placeholder="Введите текст шаблона..."></textarea>
            <button class="btn add-image-btn fxn-img-btn" title="Добавить изображение"><span class="material-symbols-rounded">image</span></button>
        </div>
        <div class="modal-actions">
            <button class="btn" id="empty-template-save">Сохранить</button>
            <button class="btn btn-default" id="empty-template-close">Закрыть</button>
        </div>
    `;
    
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const textarea = modal.querySelector('textarea');
    modal.querySelector('.add-image-btn').addEventListener('click', () => handleImageAddClick(textarea));

    const closeModal = () => overlay.remove();
    
    overlay.querySelector('#empty-template-close').addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    overlay.querySelector('#empty-template-save').addEventListener('click', async () => {
        const newText = textarea.value;
        if (newText.trim()) {
            if (isCustom) {
                const template = templateSettings.custom.find(t => t.id === templateKey);
                if (template) template.text = newText;
            } else {
                if (templateSettings.standard[templateKey]) {
                    templateSettings.standard[templateKey].text = newText;
                }
            }
            await saveTemplateSettings();
            await addChatTemplateButtons();
            showNotification('Шаблон обновлен!', false);
            closeModal();
        } else {
            showNotification('Текст не может быть пустым', true);
        }
    });
}

async function useTemplate(templateConfig) {
    const imgs = Array.isArray(templateConfig.images) ? templateConfig.images : [];
    if ((!templateConfig.text || templateConfig.text.trim() === '') && imgs.length === 0) {
        showEmptyTemplateModal(templateConfig.isCustom ? templateConfig.id : templateConfig.key, templateConfig.isCustom);
        return;
    }
    
    const data = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenTemplateSettings');
    const sendTemplatesImmediately = data.foxenTemplateSettings?.sendTemplatesImmediately !== false;

    const chatInput = document.querySelector('.chat-form-input .form-control');
    if (!chatInput) return;

    const applyResult = await applyTemplateToInput(chatInput, templateConfig.text, imgs, templateConfig.sendOrder);

    if (!sendTemplatesImmediately) return;
    if (applyResult && applyResult.handledInBackground) return;

    const hasContent = chatInput.value.trim() !== '';
    if (!hasContent) return;

    const chatForm = chatInput.closest('form');
    if (!chatForm) return;
    const submitButton = chatForm.querySelector('button[type="submit"]');
    if (!submitButton) return;

    await waitForElementToBeEnabled(submitButton);

    if (!submitButton.disabled) {
        submitButton.click();
    }
}

function createTemplateButton(config) {
    const pos = templateSettings.buttonPosition;
    const isSidebar = pos === 'sidebar_top' || pos === 'sidebar_bottom';
    const d = { ...DEFAULT_TEMPLATE_DISPLAY, ...(templateSettings.display || {}) };
    const btn = createElement('button', {
        type: 'button',
        class: isSidebar ? 'sidebar-template-btn' : (config.isCustom ? 'custom-chat-template-btn' : 'chat-template-btn')
    });

    btn.style.setProperty('--btn-color', config.color || '#94a3b8');
    if (isSidebar) {
        btn.style.setProperty('--template-color', config.color || '#94a3b8');
    } else {
        const dotEl = createElement('span', { class: 'fxn-btn-dot', 'aria-hidden': 'true' });
        btn.appendChild(dotEl);
    }

    const labelEl = createElement('span', { class: 'fxn-btn-label' });
    labelEl.textContent = config.label;
    btn.appendChild(labelEl);

    btn.addEventListener('click', () => useTemplate(config));

    // Preview tooltip on hover - can be turned off entirely in display settings.
    if (d.showPreview !== false) {
        const cleanText = (config.text || '')
            .replace(/\[image:data:image\/[^;]+;base64,[^\]]+\]/g, '[фото]')
            .replace(/\{img:[a-z0-9]+\}/gi, '[фото]')
            .trim() || '(Пусто)';

        // Both the sidebar (inside the scrollable .chat-detail-list) and the in-chat
        // strip (inside .chat-buttons-container / the composer) sit in containers that
        // clip an absolutely-positioned tooltip - that's what cut off the preview's
        // rounded background. So for EVERY layout we render the preview as a FIXED
        // element on <body> on hover: it escapes all clipping and always sits on top.
        // Render the preview as a free-floating fixed box. We set the critical
        // styles INLINE so no site/theme CSS can clip the background or skew the
        // text, append to <html> (never has a transform that would trap `fixed`),
        // and measure AFTER layout so the box wraps the full text before we place it.
        let tip = null;
        const show = () => {
            if (tip) return;
            const isLight = document.documentElement.classList.contains('fxn-custom-theme-off');
            tip = document.createElement('div');
            tip.className = 'foxen-template-preview fxn-preview-fixed';
            tip.textContent = cleanText;
            tip.style.cssText = [
                'position:fixed', 'left:-9999px', 'top:-9999px', 'margin:0',
                'z-index:2147483647', 'box-sizing:border-box',
                'display:block', 'width:max-content', 'max-width:300px',
                'height:auto', 'max-height:none', 'min-height:0',
                'padding:10px 13px',
                isLight ? 'border:1px solid rgba(15,23,42,0.12)' : 'border:1px solid rgba(255,255,255,0.16)',
                'border-radius:12px',
                isLight ? 'background:rgba(255,255,255,0.88)' : 'background:rgba(16,20,28,0.84)',
                'backdrop-filter:blur(18px) saturate(160%)',
                '-webkit-backdrop-filter:blur(18px) saturate(160%)',
                isLight ? 'color:#0f172a' : 'color:rgba(241,245,249,0.96)',
                'font-size:12.5px', 'line-height:1.45', 'text-align:left',
                'white-space:pre-wrap', 'word-break:break-word', 'overflow:visible',
                isLight
                    ? 'box-shadow:inset 0 1px 0 rgba(255,255,255,0.95),0 10px 28px rgba(15,23,42,0.14)'
                    : 'box-shadow:inset 0 1px 0 rgba(255,255,255,0.18),0 12px 32px rgba(0,0,0,0.42)',
                'pointer-events:none !important',
                'opacity:0', 'transition:opacity .12s ease'
            ].join(';') + ';';
            document.documentElement.appendChild(tip);

            // Measure on the NEXT frame, once the box has laid out and wrapped text.
            requestAnimationFrame(() => {
                if (!tip) return;
                const r = btn.getBoundingClientRect();
                const tr = tip.getBoundingClientRect();
                const isSidebarBtn = isSidebar || !!btn.closest('.chat-detail-list, .fxn-sb-templates-card, .foxen-template-sidebar');
                let left;
                let top;
                if (isSidebarBtn) {
                    left = r.left - tr.width - 12;
                    if (left < 8) {
                        left = Math.min(window.innerWidth - tr.width - 8, r.right + 12);
                    }
                    top = Math.max(8, Math.min(r.top, window.innerHeight - tr.height - 8));
                } else if (pos === 'sidebar_bottom') {
                    top = r.bottom + 8;
                    if (top + tr.height > window.innerHeight - 8) top = r.top - tr.height - 8;
                    left = Math.max(8, Math.min(r.left, window.innerWidth - tr.width - 8));
                } else {
                    top = r.top - tr.height - 8;
                    if (top < 8) top = r.bottom + 8;
                    left = Math.max(8, Math.min(r.left, window.innerWidth - tr.width - 8));
                }
                tip.style.left = `${Math.round(left)}px`;
                tip.style.top = `${Math.round(top)}px`;
                tip.style.opacity = '1';
            });
        };
        const hide = () => { if (tip) { tip.remove(); tip = null; } };
        btn.addEventListener('mouseenter', show);
        btn.addEventListener('mouseleave', hide);
        btn.addEventListener('click', hide);
    }

    return btn;
}

function applyTemplateDisplayAttrs(container) {
    const d = { ...DEFAULT_TEMPLATE_DISPLAY, ...(templateSettings.display || {}) };
    container.setAttribute('data-fxn-shape', d.shape);
    container.setAttribute('data-fxn-size', d.size);
    container.setAttribute('data-fxn-fill', d.fill);
    container.setAttribute('data-fxn-fullwidth', d.fullWidth ? '1' : '0');
    container.setAttribute('data-fxn-uppercase', d.uppercase ? '1' : '0');
    container.setAttribute('data-fxn-compact', d.compact ? '1' : '0');
    const isSidebar = container.classList.contains('foxen-template-sidebar');
    if (isSidebar) {
        container.setAttribute('data-fxn-density', d.sidebarDensity || 'normal');
        container.setAttribute('data-fxn-layout', d.sidebarLayout || 'flow');
    }
    // Alignment only has a visible effect on full-width buttons (otherwise buttons are
    // content-sized). The sidebar "list" layout is full-width so it always gets it.
    if (d.fullWidth || (isSidebar && (d.sidebarLayout || 'flow') === 'list')) {
        container.setAttribute('data-fxn-align', d.align);
    } else {
        container.removeAttribute('data-fxn-align');
    }
}

function fillTemplateContainer(container) {
    for (const key in templateSettings.standard) {
        const config = templateSettings.standard[key];
        if (config.enabled) {
            container.appendChild(createTemplateButton({ ...config, key, isCustom: false }));
        }
    }
    templateSettings.custom.forEach(config => {
        if (config.enabled) {
            container.appendChild(createTemplateButton({ ...config, isCustom: true }));
        }
    });
}

async function addChatTemplateButtons() {
    await loadTemplateSettings();
    const chatInput = document.querySelector('.chat-form-input .form-control');
    if (!chatInput) return;
    // Don't show seller order templates in public category chats, promo ads, or when no conversation is selected
    const isCategoryPage = window.location.pathname.startsWith('/lots/') ||
        window.location.pathname.startsWith('/chips/') ||
        !!chatInput.closest('.page-content:has(.showcase-filters), #content:has(.showcase-filters), .showcase, .showcase-filters') ||
        (chatInput.placeholder && chatInput.placeholder.includes('запрещена'));
    if (isCategoryPage ||
        chatInput.closest('.chat-promo') ||
        document.querySelector('.chat-not-selected') ||
        document.querySelector('.chat-empty-message') ||
        !document.querySelector('.chat-header, .chat-full-header, .chat-message-list')) {
        document.querySelectorAll('.chat-buttons-container, .foxen-template-sidebar').forEach(el => {
        if (el._fxnDockObserver) {
            try { el._fxnDockObserver.disconnect(); } catch (_) {}
        }
        el.remove();
    });
        return;
    }

    document.querySelectorAll('.chat-buttons-container, .foxen-template-sidebar').forEach(el => {
        if (el._fxnDockObserver) {
            try { el._fxnDockObserver.disconnect(); } catch (_) {}
        }
        el.remove();
    });
    // Remove any orphaned fixed preview tooltips left over from a previous render.
    document.querySelectorAll('.foxen-template-preview.fxn-preview-fixed').forEach(el => el.remove());
    // Clean up any popover trigger/panel/cell from a previous render or position.
    document.querySelectorAll('.fxn-tpl-popover-cell').forEach(el => el.remove());
    document.getElementById('fxn-tpl-popover-btn')?.remove();
    document.getElementById('fxn-tpl-popover')?.remove();
    // Reset any bottom-pin padding we previously added to the right panel.
    document.querySelectorAll('.chat-detail-list.fxn-has-bottom-binds').forEach(el => {
        el.classList.remove('fxn-has-bottom-binds');
        el.style.paddingBottom = '';
    });

    // Master switch: templates fully off → leave the chat untouched.
    if (templateSettings.enabled === false) return;

    const position = templateSettings.buttonPosition;

    // ── 4th layout: popover button to the LEFT of the attach (paperclip) button ──
    if (position === 'popover') {
        setupTemplatePopover();
        return;
    }

    let buttonsContainer;

    let chatDetail = document.querySelector('.chat-detail-list');
    if (chatDetail && position !== 'popover') {
        let card = chatDetail.querySelector('.fxn-sb-templates-card');
        if (!card) {
            card = createElement('div', { class: 'fxn-sb-templates-card' });
            chatDetail.appendChild(card);
        }
        let existingSidebar = card.querySelector('.foxen-template-sidebar');
        if (!existingSidebar) {
            card.innerHTML = `
                <div class="fxn-sb-card-head">
                    <div class="fxn-sb-card-title">
                        <span class="material-symbols-rounded">chat</span>
                        <span>Шаблоны ответов</span>
                    </div>
                </div>
            `;
            buttonsContainer = createElement('div', { class: 'foxen-template-sidebar' });
            applyTemplateDisplayAttrs(buttonsContainer);
            fillTemplateContainer(buttonsContainer);
            card.appendChild(buttonsContainer);
        } else if (existingSidebar.children.length === 0) {
            buttonsContainer = existingSidebar;
            applyTemplateDisplayAttrs(buttonsContainer);
            fillTemplateContainer(buttonsContainer);
        }

        // Разделитель и тумблер мгновенной отправки внизу блока шаблонов
        let footer = card.querySelector('.fxn-sb-templates-footer');
        if (!footer) {
            footer = createElement('div', { class: 'fxn-sb-templates-footer' });
            footer.innerHTML = `
                <div class="fxn-sb-divider"></div>
                <div class="fxn-sb-instant-row">
                    <span class="fxn-sb-instant-label">Мгновенная отправка</span>
                    <button type="button" class="switch fxn-sb-instant-switch" id="fxnSbInstantSendSwitch" data-toggle title="Мгновенная отправка сообщения по клику на шаблон"></button>
                </div>
            `;
            card.appendChild(footer);
        }

        const instantSwitch = footer.querySelector('#fxnSbInstantSendSwitch');
        if (instantSwitch && !instantSwitch.dataset.wired) {
            instantSwitch.dataset.wired = 'true';

            const syncInstantUI = (isOn) => {
                instantSwitch.classList.toggle('on', isOn);
            };

            const currentOn = templateSettings.sendTemplatesImmediately !== false;
            syncInstantUI(currentOn);

            instantSwitch.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                const nextVal = !(templateSettings.sendTemplatesImmediately !== false);
                templateSettings.sendTemplatesImmediately = nextVal;
                syncInstantUI(nextVal);

                try {
                    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
                    Promise.resolve(storage.get(['foxenTemplateSettings']))
                        .then((res) => {
                            const cur = res?.foxenTemplateSettings || {};
                            cur.sendTemplatesImmediately = nextVal;
                            Promise.resolve(storage.set({
                                foxenTemplateSettings: cur,
                                sendTemplatesImmediately: nextVal
                            })).catch(() => {});
                        })
                        .catch(() => {});
                } catch (_) {}

                // Sync main settings popup toggle if open
                const mainSw = document.getElementById('sendTemplatesImmediately');
                if (mainSw) {
                    mainSw.classList.toggle('on', nextVal);
                    if (mainSw.type === 'checkbox') mainSw.checked = nextVal;
                }

                if (typeof showNotification === 'function') {
                    showNotification(nextVal ? '⚡ Мгновенная отправка шаблонов включена' : '📝 Мгновенная отправка отключена (шаблон только вставляется)', false);
                }
            });
        }

        // Apply sidebar visibility settings
        try {
            const sbStorage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
            if (sbStorage) {
                Promise.resolve(sbStorage.get(['foxenChatSidebarSettings']))
                    .then((res) => {
                        const sbCfg = res?.foxenChatSidebarSettings || {};
                        const isHidden = sbCfg.showTemplates === false;
                        card.classList.toggle('fxn-hidden', isHidden);
                        if (isHidden) {
                            card.style.setProperty('display', 'none', 'important');
                        } else {
                            card.style.removeProperty('display');
                        }
                    })
                    .catch(() => {});
            }
        } catch (_) {}

        document.querySelectorAll('.chat-buttons-container').forEach(el => el.remove());
        return;
    }

    buttonsContainer = createElement('div', { class: 'chat-buttons-container fxn-tpl-dock' });
    applyTemplateDisplayAttrs(buttonsContainer);

    const prevBtn = createElement('button', {
        type: 'button',
        class: 'fxn-tpl-nav fxn-tpl-nav-prev is-hidden',
        'aria-label': 'Прокрутить влево',
        title: 'Прокрутить влево'
    });
    prevBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';

    const rail = createElement('div', { class: 'fxn-tpl-rail' });

    const nextBtn = createElement('button', {
        type: 'button',
        class: 'fxn-tpl-nav fxn-tpl-nav-next is-hidden',
        'aria-label': 'Прокрутить вправо',
        title: 'Прокрутить вправо'
    });
    nextBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

    const actions = createElement('div', { class: 'fxn-tpl-dock-actions' });

    const instantBtn = createElement('button', {
        type: 'button',
        class: 'fxn-tpl-dock-btn fxn-tpl-instant-btn',
        'aria-label': 'Мгновенная отправка шаблонов'
    });
    instantBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';

    const syncDockInstantUI = (isOn) => {
        instantBtn.classList.toggle('is-active', isOn);
        instantBtn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        instantBtn.title = isOn
            ? 'Мгновенная отправка: ВКЛ (клик — только вставка)'
            : 'Мгновенная отправка: ВЫКЛ (клик — отправлять сразу)';
    };
    syncDockInstantUI(templateSettings.sendTemplatesImmediately !== false);

    instantBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const nextVal = !(templateSettings.sendTemplatesImmediately !== false);
        templateSettings.sendTemplatesImmediately = nextVal;
        syncDockInstantUI(nextVal);
        try {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
            Promise.resolve(storage.get(['foxenTemplateSettings']))
                .then((res) => {
                    const cur = res?.foxenTemplateSettings || {};
                    cur.sendTemplatesImmediately = nextVal;
                    Promise.resolve(storage.set({
                        foxenTemplateSettings: cur,
                        sendTemplatesImmediately: nextVal
                    })).catch(() => {});
                })
                .catch(() => {});
        } catch (_) {}
        const mainSw = document.getElementById('sendTemplatesImmediately');
        if (mainSw) {
            mainSw.classList.toggle('on', nextVal);
            if (mainSw.type === 'checkbox') mainSw.checked = nextVal;
        }
        const sbSw = document.getElementById('fxnSbInstantSendSwitch');
        if (sbSw) sbSw.classList.toggle('on', nextVal);
        if (typeof showNotification === 'function') {
            showNotification(nextVal ? 'Мгновенная отправка шаблонов включена' : 'Мгновенная отправка отключена (только вставка)', false);
        }
    });

    const allBtn = createElement('button', {
        type: 'button',
        class: 'fxn-tpl-dock-btn fxn-tpl-all-btn',
        title: 'Все шаблоны списком',
        'aria-label': 'Все шаблоны списком'
    });
    allBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>';
    allBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleTemplatePopover(allBtn);
    });

    actions.appendChild(instantBtn);
    actions.appendChild(allBtn);

    buttonsContainer.appendChild(prevBtn);
    buttonsContainer.appendChild(rail);
    buttonsContainer.appendChild(nextBtn);
    buttonsContainer.appendChild(actions);

    const updateScrollState = () => {
        if (buttonsContainer.getAttribute('data-fxn-fullwidth') === '1') {
            prevBtn.classList.add('is-hidden');
            nextBtn.classList.add('is-hidden');
            rail.classList.remove('has-fade-left', 'has-fade-right');
            return;
        }
        const canLeft = rail.scrollLeft > 2;
        const canRight = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2;
        prevBtn.classList.toggle('is-hidden', !canLeft);
        nextBtn.classList.toggle('is-hidden', !canRight);
        rail.classList.toggle('has-fade-left', canLeft);
        rail.classList.toggle('has-fade-right', canRight);
    };

    const scrollByStep = (dir) => {
        const step = Math.max(140, Math.round(rail.clientWidth * 0.65));
        rail.scrollBy({ left: dir * step, behavior: 'smooth' });
    };
    prevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        scrollByStep(-1);
    });
    nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        scrollByStep(1);
    });

    // FunPay chat form structure:
    //   .chat-form > form > (.chat-form-input, .chat-form-attach, .chat-form-btn)
    const formEl   = chatInput.closest('form');
    const chatForm = chatInput.closest('.chat-form') || formEl;
    if (!chatForm || !chatForm.parentNode) {
        chatInput.parentElement.insertBefore(buttonsContainer, chatInput);
    } else if (position === 'above') {
        buttonsContainer.setAttribute('data-fxn-pos', 'above');
        chatForm.parentNode.insertBefore(buttonsContainer, chatForm);
    } else {
        buttonsContainer.setAttribute('data-fxn-pos', 'bottom');
        chatForm.parentNode.insertBefore(buttonsContainer, chatForm.nextSibling);
    }

    fillTemplateContainer(rail);

    rail.addEventListener('scroll', updateScrollState, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(updateScrollState);
        ro.observe(rail);
        ro.observe(buttonsContainer);
        buttonsContainer._fxnDockObserver = ro;
    } else {
        window.addEventListener('resize', updateScrollState);
    }
    requestAnimationFrame(updateScrollState);
    setTimeout(updateScrollState, 120);

    // Let the mouse wheel scroll the horizontal rail smoothly when overflowing.
    buttonsContainer.addEventListener('wheel', (e) => {
        if (buttonsContainer.getAttribute('data-fxn-fullwidth') === '1') return;
        if (rail.scrollWidth <= rail.clientWidth) return;
        if (e.deltaY === 0) return;
        e.preventDefault();
        rail.scrollLeft += e.deltaY;
    }, { passive: false });
}
function setupTemplatePopover() {
    document.querySelectorAll('.fxn-tpl-popover-cell').forEach(el => el.remove());
    document.getElementById('fxn-tpl-popover-btn')?.remove();
    document.getElementById('fxn-tpl-popover')?.remove();

    const attachBtn = document.querySelector(
        '.chat-form .chat-form-attach:not(.fxn-chat-translate-cell):not(.fxn-ai-toggle-cell):not(.fxn-tpl-popover-cell) .chat-btn-image:not(.fxn-tpl-popover-btn):not(.fxn-chat-translate-btn):not(.fxn-ai-toggle-btn):not(#aiModeToggleBtn)'
    );
    const attachWrap = attachBtn ? (attachBtn.closest('.chat-form-attach') || attachBtn.parentElement) : null;
    if (!attachWrap || !attachBtn) return;

    const trigger = createElement('button', {
        type: 'button',
        id: 'fxn-tpl-popover-btn',
        class: 'btn btn-default chat-btn-image fxn-tpl-popover-btn',
        title: 'Шаблоны ответов'
    });
    trigger.innerHTML = '<span class="material-symbols-rounded">description</span>';

    // Place the trigger to the LEFT of the paperclip. If the attach button sits in its
    // own .chat-form-attach cell, insert our trigger as a sibling right before that cell
    // so it visually appears to the left; otherwise insert before the attach button.
    if (attachBtn.closest('.chat-form-attach') === attachWrap && attachWrap.parentNode) {
        // make a tiny wrapper cell so flex layout keeps it inline to the left
        const cell = createElement('div', { class: 'chat-form-attach fxn-tpl-popover-cell' });
        cell.appendChild(trigger);
        attachWrap.parentNode.insertBefore(cell, attachWrap);
    } else {
        attachWrap.insertBefore(trigger, attachBtn);
    }

    trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleTemplatePopover(trigger);
    });
}

function toggleTemplatePopover(trigger) {
    const existing = document.getElementById('fxn-tpl-popover');
    if (existing) { existing.remove(); return; }

    const pop = createElement('div', { id: 'fxn-tpl-popover', class: 'fxn-tpl-popover' });

    const header = createElement('div', { class: 'fxn-tpl-popover-head' });
    const title = createElement('span', {});
    title.textContent = 'Шаблоны';
    const gear = createElement('button', { type: 'button', class: 'fxn-tpl-popover-gear', title: 'Настройки шаблонов' });
    gear.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
    gear.addEventListener('click', (e) => {
        e.stopPropagation();
        pop.remove();
        openTemplateSettings();
    });
    header.appendChild(title);
    header.appendChild(gear);
    pop.appendChild(header);

    const list = createElement('div', { class: 'fxn-tpl-popover-list custom-scroll' });
    const addItem = (config) => {
        const item = createElement('button', { type: 'button', class: 'fxn-tpl-popover-item' });
        const dot = createElement('span', { class: 'fxn-tpl-popover-dot' });
        dot.style.backgroundColor = config.color;
        const lbl = createElement('span', { class: 'fxn-tpl-popover-label' });
        lbl.textContent = config.label;
        item.appendChild(dot);
        item.appendChild(lbl);
        item.addEventListener('click', () => {
            pop.remove();
            useTemplate(config);
        });
        list.appendChild(item);
    };

    let any = false;
    for (const key in templateSettings.standard) {
        const c = templateSettings.standard[key];
        if (c.enabled) { addItem({ ...c, key, isCustom: false }); any = true; }
    }
    templateSettings.custom.forEach(c => {
        if (c.enabled) { addItem({ ...c, isCustom: true }); any = true; }
    });
    if (!any) {
        const empty = createElement('div', { class: 'fxn-tpl-popover-empty' });
        empty.textContent = 'Нет активных шаблонов';
        list.appendChild(empty);
    }
    pop.appendChild(list);

    document.body.appendChild(pop);

    // Position the popover anchored to the trigger, opening upward.
    const r = trigger.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let left = r.left + r.width / 2 - popRect.width / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - popRect.width - 8));
    let top = r.top - popRect.height - 10;
    if (top < 8) top = r.bottom + 10; // not enough room above → open below
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pop.classList.add('open');

    // Close on outside click / escape
    const onDoc = (ev) => {
        if (!pop.contains(ev.target) && ev.target !== trigger && !trigger.contains(ev.target)) {
            pop.remove();
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
        }
    };
    const onKey = (ev) => { if (ev.key === 'Escape') { pop.remove(); document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); } };
    setTimeout(() => {
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
    }, 0);
}

// Opens the Foxen popup straight on the Templates page.
async function openTemplateSettings() {
    try {
        if (typeof window.__fpEnsurePopup === 'function') await window.__fpEnsurePopup();
    } catch (_) {}
    const popup = document.querySelector('.foxen-popup');
    if (!popup) return;
    popup.classList.add('active');
    const navItem = popup.querySelector('.foxen-nav li[data-page="templates"]');
    if (navItem) navItem.click();
}

window.addChatTemplateButtons = addChatTemplateButtons;
window.fillTemplateContainer = fillTemplateContainer;
window.useTemplate = useTemplate;
