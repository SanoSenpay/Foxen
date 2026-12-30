// content/features/chat_enhancements.js
// Chat quality-of-life improvements:
// 1. Unread total badge on the "Сообщения" nav link
// 2. Timestamp relative refresh ("только что", "2 мин назад", etc.) 
// 3. Ctrl+Enter to send
// 4. Draft saving per chat (survives page navigation)

(function () {
    'use strict';

    // --- 1. Ctrl+Enter to send ---
    function initCtrlEnterSend() {
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                const input = document.querySelector('.chat-form-input .form-control');
                if (input && document.activeElement === input) {
                    const form = input.closest('form');
                    const submitBtn = form?.querySelector('button[type="submit"]');
                    if (submitBtn && !submitBtn.disabled) {
                        e.preventDefault();
                        submitBtn.click();
                    }
                }
            }
        });
    }

    // --- 2. Draft saving per chat ---
    const DRAFT_KEY = 'foxenChatDrafts';
    let _drafts = {};

    async function loadDrafts() {
        const d = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(DRAFT_KEY);
        _drafts = d[DRAFT_KEY] || {};
    }

    async function saveDraft(chatId, text) {
        if (!chatId) return;
        _drafts[chatId] = text;
        // Trim to last 200 chats
        const keys = Object.keys(_drafts);
        if (keys.length > 200) {
            keys.slice(0, keys.length - 200).forEach(k => delete _drafts[k]);
        }
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ [DRAFT_KEY]: _drafts });
    }

    function getChatIdFromUrl() {
        const m = window.location.search.match(/[?&]node=(\d+)/);
        return m ? m[1] : null;
    }

    // Tracks which chat the listener is currently bound to. On SPA chat switches the
    // node= changes but the same <textarea> stays in the DOM, so we must re-read the
    // chatId instead of capturing it once.
    let _draftBoundInput = null;
    let _draftTimer = null;

    function initDraftSaving() {
        loadDrafts().then(() => {
            const input = document.querySelector('.chat-form-input .form-control');
            if (!input) return;

            const currentChatId = getChatIdFromUrl();

            // Restore draft for the chat we're actually looking at right now.
            // Only restore into a genuinely empty field, and never overwrite text the
            // user already has. We mark the restore as programmatic so it isn't re-saved.
            if (currentChatId && _drafts[currentChatId] && !input.value) {
                window.__fptProgrammaticInput = true;
                input.value = _drafts[currentChatId];
                input.dispatchEvent(new Event('input', { bubbles: true }));
                window.__fptProgrammaticInput = false;
            }

            // Attach the input listener only once per textarea element.
            if (_draftBoundInput !== input) {
                _draftBoundInput = input;

                input.addEventListener('input', () => {
                    // Ignore input events that WE triggered (templates, autoresponder,
                    // AI rewrite, draft restore). Those must never be persisted as drafts,
                    // which was causing drafts to appear "out of nowhere".
                    if (window.__fptProgrammaticInput) return;

                    // Always resolve the chatId live - the bound textarea is reused across
                    // chats in FunPay's SPA, so a captured id would be stale.
                    const chatId = getChatIdFromUrl();
                    if (!chatId) return;

                    clearTimeout(_draftTimer);
                    _draftTimer = setTimeout(() => {
                        const text = input.value.trim();
                        if (text) saveDraft(chatId, text);
                        else {
                            delete _drafts[chatId];
                            chrome.storage.local.set({ [DRAFT_KEY]: _drafts });
                        }
                    }, 800);
                });

                // Clear the draft for the chat that is active at submit time.
                const form = input.closest('form');
                form?.addEventListener('submit', () => {
                    const chatId = getChatIdFromUrl();
                    if (!chatId) return;
                    delete _drafts[chatId];
                    chrome.storage.local.set({ [DRAFT_KEY]: _drafts });
                });

                // FIX 2.8.2 (№4): FunPay отправляет сообщения через AJAX (runner),
                // настоящего submit формы НЕ происходит → черновик не очищался и
                // последнее отправленное сообщение «спавнилось» обратно в поле.
                // Дополнительно ловим момент отправки: клик по кнопке отправки и
                // нажатие Enter. После него поле очищается самим FunPay - как только
                // оно стало пустым, удаляем черновик этого чата.
                const clearDraftForActiveChat = () => {
                    const chatId = getChatIdFromUrl();
                    if (!chatId) return;
                    clearTimeout(_draftTimer);   // отменяем отложенное сохранение
                    delete _drafts[chatId];
                    chrome.storage.local.set({ [DRAFT_KEY]: _drafts });
                };

                // ждём, пока FunPay очистит поле после отправки, затем чистим черновик
                const scheduleClearAfterSend = () => {
                    const chatId = getChatIdFromUrl();
                    if (!chatId) return;
                    let tries = 0;
                    const iv = setInterval(() => {
                        tries++;
                        if (input.value.trim() === '') { clearTimeout(_draftTimer); delete _drafts[chatId]; chrome.storage.local.set({ [DRAFT_KEY]: _drafts }); clearInterval(iv); }
                        else if (tries > 20) clearInterval(iv); // ~2с максимум
                    }, 100);
                };

                const sendBtn = form?.querySelector('button[type="submit"], .chat-form-btn, .btn-chat-send');
                sendBtn?.addEventListener('click', scheduleClearAfterSend, true);

                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) scheduleClearAfterSend();
                });
            }
        });
    }

    // --- 3. Character counter on chat input ---
    function initCharCounter() {
        const input = document.querySelector('.chat-form-input .form-control');
        if (!input || document.getElementById('fp-chat-char-count')) return;

        const counter = document.createElement('span');
        counter.id = 'fp-chat-char-count';
        counter.className = 'fp-chat-char-count';
        counter.textContent = '';

        const formGroup = document.querySelector('#comments');
        if (formGroup) {
            formGroup.style.position = 'relative';
            formGroup.appendChild(counter);
        }

        input.addEventListener('input', () => {
            const len = input.value.length;
            if (len > 0) {
                counter.textContent = len;
                counter.style.display = 'block';
                counter.style.color = len > 900 ? '#ff5c5c' : len > 700 ? '#ffa500' : '#4a5070';
            } else {
                counter.style.display = 'none';
            }
        });
    }

    // --- Init ---
    // FIX 2.8.2 (№11): при открытии чата прокручиваем ленту сообщений к низу
    // (к самым свежим), чтобы не приходилось скроллить вручную. Ждём появления
    // сообщений и докручиваем несколько раз - FunPay подгружает их асинхронно.
    function scrollChatToBottom() {
        const list = document.querySelector('.chat-message-list, .chat-detail .chat-message-list, .chat-full .chat-message-list');
        if (!list) return;
        let tries = 0;
        let lastH = -1;
        const iv = setInterval(() => {
            tries++;
            const list2 = document.querySelector('.chat-message-list, .chat-detail .chat-message-list, .chat-full .chat-message-list');
            if (!list2) { clearInterval(iv); return; }
            // докручиваем, пока высота растёт (подгружаются сообщения)
            if (list2.scrollHeight !== lastH) {
                lastH = list2.scrollHeight;
                list2.scrollTop = list2.scrollHeight;
            }
            if (tries > 12) clearInterval(iv); // ~1.8с
        }, 150);
    }

    
    // --- 4. Hidden Dialogs (Client-side privacy) ---
    const HIDDEN_DIALOGS_KEY = 'foxenHiddenDialogs';
    let _hiddenDialogs = []; // string[]

    async function loadClearedState() {
        try {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            const data = await extApi.storage.local.get([HIDDEN_DIALOGS_KEY]);
            _hiddenDialogs = Array.isArray(data[HIDDEN_DIALOGS_KEY]) ? data[HIDDEN_DIALOGS_KEY] : [];
            extApi.storage.local.remove(['foxenClearedChats']);
        } catch (_) {}
    }

    function getActiveChatKey() {
        const urlMatch = window.location.search.match(/[?&]node=(\d+)/);
        if (urlMatch) return String(urlMatch[1]);
        const activeContact = document.querySelector('.contact-list .contact-item.active, .contact-item.active');
        if (activeContact?.dataset?.id) return String(activeContact.dataset.id);
        const chatEl = document.querySelector('.chat, .chat-detail .chat');
        if (chatEl?.dataset?.user) return String(chatEl.dataset.user);
        return null;
    }

    window.fxnGetActiveChatKey = getActiveChatKey;

    window.fxnHideDialog = async function (userId) {
        if (!userId) return;
        const sId = String(userId);
        if (!_hiddenDialogs.includes(sId)) {
            _hiddenDialogs.push(sId);
            try {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                await extApi.storage.local.set({ [HIDDEN_DIALOGS_KEY]: _hiddenDialogs });
            } catch (_) {}
        }
        applyHiddenDialogs();
        if (typeof showNotification === 'function') {
            showNotification('Диалог скрыт из списка ✓', false);
        }
    };

    window.fxnRestoreHiddenDialogs = async function () {
        _hiddenDialogs = [];
        try {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            await extApi.storage.local.set({ [HIDDEN_DIALOGS_KEY]: [] });
        } catch (_) {}
        applyHiddenDialogs();
        if (typeof showNotification === 'function') {
            showNotification('Все скрытые диалоги восстановлены ✓', false);
        }
    };



    function applyHiddenDialogs() {
        document.querySelectorAll('.contact-list .contact-item').forEach(item => {
            const id = item.dataset.id;
            if (id && _hiddenDialogs.includes(String(id))) {
                item.style.display = 'none';
            } else if (!document.getElementById('filter-marked-checkbox')?.checked) {
                item.style.display = '';
            }
        });

        const restoreBtn = document.getElementById('foxen-restore-hidden-dialogs-btn');
        if (restoreBtn) {
            if (_hiddenDialogs.length > 0) {
                restoreBtn.style.display = 'flex';
                const countEl = restoreBtn.querySelector('.fxn-hidden-count');
                if (countEl) countEl.textContent = `(${_hiddenDialogs.length})`;
            } else {
                restoreBtn.style.display = 'none';
            }
        }
    }

    window.fxnApplyHiddenDialogs = applyHiddenDialogs;

    
    function initAffixChatPositionSync() {
        if (!window.location.pathname.includes('/users/')) return;

        function syncAffix() {
            const chat = document.querySelector('.chat.affix, .chat.chat-float.affix');
            if (chat && chat.parentElement) {
                const colW = chat.parentElement.clientWidth;
                if (colW > 150) {
                    chat.style.setProperty('width', colW + 'px', 'important');
                }
                const isBottom = document.documentElement.classList.contains('fxn-header-bottom') ||
                                 document.body.classList.contains('fxn-header-bottom');
                if (isBottom) {
                    chat.style.setProperty('top', '16px', 'important');
                } else {
                    const header = document.querySelector('#header, .navbar-default');
                    const hHeight = header ? Math.round(header.getBoundingClientRect().height) : 54;
                    chat.style.setProperty('top', (hHeight + 12) + 'px', 'important');
                }
            } else {
                const staticChat = document.querySelector('.chat:not(.affix)');
                if (staticChat && staticChat.style.width && !staticChat.classList.contains('chat-full')) {
                    staticChat.style.removeProperty('width');
                    staticChat.style.removeProperty('top');
                }
            }
        }

        window.addEventListener('scroll', syncAffix, { passive: true });
        window.addEventListener('resize', syncAffix, { passive: true });
        const chatEl = document.querySelector('.chat');
        if (chatEl) {
            const mo = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    if (m.type === 'attributes' && m.attributeName === 'class') {
                        syncAffix();
                        break;
                    }
                }
            });
            mo.observe(chatEl, { attributes: true, attributeFilter: ['class'] });
        }
    }

    function initMobileChatUX() {
        const chatFull = document.querySelector('.chat-full');
        if (!chatFull) return;
        if (chatFull.dataset.fxnMobChatInit === '1') {
            if (typeof window.__fxnSyncMobileChatUI === 'function') window.__fxnSyncMobileChatUI();
            return;
        }
        chatFull.dataset.fxnMobChatInit = '1';

        const isMobile = () => (window.matchMedia ? window.matchMedia('(max-width: 767px)').matches : (window.innerWidth || document.documentElement.clientWidth || 1280) <= 767);
        const isTabletOrMobile = () => (window.matchMedia ? window.matchMedia('(max-width: 991px)').matches : (window.innerWidth || document.documentElement.clientWidth || 1280) <= 991);

        let popupThemeListenerBound = false;
        function applyPopupThemeAttrs(res) {
            const root = document.documentElement;
            if (!root) return;
            const theme = res?.foxenPopupTheme || (res?.foxenTheme?.menuTransparent ? 'transparent' : 'dark');
            root.setAttribute('data-fxn-popup-theme', theme);
            root.classList.toggle('fxn-popup-theme-light', theme === 'light');
            root.classList.toggle('fxn-popup-theme-dark', theme === 'dark');
            root.classList.toggle('fxn-popup-theme-transparent', theme === 'transparent');
            if (res?.foxenGlassBlur) {
                root.style.setProperty('--fxn-glass-blur', `${parseInt(res.foxenGlassBlur, 10) || 16}px`);
            }
            if (res?.foxenAccentColor) {
                root.style.setProperty('--fxn-accent', res.foxenAccentColor);
                root.style.setProperty('--fxn-active', res.foxenAccentColor);
            }
        }

        function syncPopupThemeToRoot() {
            try {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                if (!storage?.local) return;
                storage.local.get(['foxenPopupTheme', 'foxenGlassBlur', 'foxenTheme', 'foxenAccentColor'], (res) => {
                    applyPopupThemeAttrs(res || {});
                });
                if (!popupThemeListenerBound && storage.onChanged?.addListener) {
                    popupThemeListenerBound = true;
                    storage.onChanged.addListener((changes, area) => {
                        if (area !== 'local') return;
                        if (changes.foxenPopupTheme || changes.foxenGlassBlur || changes.foxenTheme || changes.foxenAccentColor) {
                            storage.local.get(['foxenPopupTheme', 'foxenGlassBlur', 'foxenTheme', 'foxenAccentColor'], (res) => {
                                applyPopupThemeAttrs(res || {});
                            });
                        }
                    });
                }
            } catch (_) {}
        }
        syncPopupThemeToRoot();

        function hasSelectedDialog() {
            const emptyInfo = chatFull.querySelector('.chat-empty .chat-not-selected-info, .chat-not-selected');
            const emptyVisible = emptyInfo && emptyInfo.offsetParent !== null && getComputedStyle(emptyInfo).display !== 'none';
            const urlHasNode = /[?&]node=\d+/.test(window.location.search);
            if (urlHasNode && !emptyVisible) return true;
            const msgCount = chatFull.querySelectorAll('.chat-message-list .chat-msg-item').length;
            if (msgCount > 0 && !emptyVisible) return true;
            const activeItem = chatFull.querySelector('.chat-contacts .contact-item.active');
            if (activeItem && !emptyVisible) return true;
            return false;
        }

        let observedDetail = null;
        let mo = null;

        function getChatDetail() {
            return chatFull.querySelector('.chat-detail') ||
                document.querySelector('body > .chat-detail[data-fxn-mob-portal="1"]') ||
                document.querySelector('.chat-detail');
        }

        function ensureDetailObserved(chatDetail) {
            if (!mo || !chatDetail || chatDetail === observedDetail) return;
            observedDetail = chatDetail;
            try {
                mo.observe(chatDetail, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            } catch (_) {}
        }

        function getBackdrop() {
            let bd = document.querySelector('body > .fxn-chat-detail-backdrop');
            if (!bd && document.body) {
                bd = document.createElement('div');
                bd.className = 'fxn-chat-detail-backdrop';
                bd.addEventListener('click', () => closeMobileDetail());
                document.body.appendChild(bd);
            }
            return bd;
        }

        function ensureDetailHeader(chatDetail) {
            if (!chatDetail) return;
            let head = chatDetail.querySelector('.fxn-mob-detail-head');
            if (head && head.querySelector('.fxn-mob-detail-tabs, .fxn-mob-tab')) {
                head.remove();
                head = null;
            }
            if (head) return;
            head = document.createElement('div');
            head.className = 'fxn-mob-detail-head';
            head.innerHTML = `
                <div class="fxn-mob-detail-grab" aria-hidden="true"></div>
                <div class="fxn-mob-detail-bar">
                    <span class="fxn-mob-detail-title">Информация</span>
                    <button type="button" id="fxnMobDetailClose" aria-label="Закрыть панель">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>
                    </button>
                </div>
            `;
            chatDetail.insertBefore(head, chatDetail.firstChild);

            head.querySelector('#fxnMobDetailClose')?.addEventListener('click', (e) => {
                e.preventDefault();
                closeMobileDetail();
            });
        }

        function openMobileDetail(section = 'all') {
            if (!isTabletOrMobile()) return;
            const chatDetail = getChatDetail();
            if (!chatDetail) return;
            const bd = getBackdrop();
            if (bd) bd.classList.add('is-open');
            if (document.body && chatDetail.parentNode !== document.body) {
                chatDetail.dataset.fxnMobPortal = '1';
                document.body.appendChild(chatDetail);
            }
            ensureDetailObserved(chatDetail);
            ensureDetailHeader(chatDetail);
            if (chatDetail.dataset.fxnMobTab) {
                delete chatDetail.dataset.fxnMobTab;
            }
            chatDetail.classList.add('fxn-mob-open');
            const toggleBtn = document.getElementById('fxnMobDetailToggleBtn');
            if (toggleBtn) {
                toggleBtn.classList.add('is-active');
                toggleBtn.setAttribute('aria-expanded', 'true');
            }
            const list = chatDetail.querySelector('.chat-detail-list');
            if (list) list.scrollTop = 0;
            if (section === 'notes') {
                const ta = chatDetail.querySelector('.fxn-sb-notes-input');
                if (ta) setTimeout(() => ta.focus(), 100);
            }
        }

        function closeMobileDetail() {
            const chatDetail = getChatDetail();
            if (chatDetail) {
                chatDetail.classList.remove('fxn-mob-open');
                if (chatDetail.dataset.fxnMobPortal === '1') {
                    delete chatDetail.dataset.fxnMobPortal;
                    if (chatFull.isConnected) {
                        chatFull.appendChild(chatDetail);
                    }
                }
            }
            document.querySelector('body > .fxn-chat-detail-backdrop')?.classList.remove('is-open');
            const toggleBtn = document.getElementById('fxnMobDetailToggleBtn');
            if (toggleBtn) {
                toggleBtn.classList.remove('is-active');
                toggleBtn.setAttribute('aria-expanded', 'false');
            }
        }

        function ensureHeaderToggle() {
            const controls = chatFull.querySelector('.chat-header .chat-header-controls');
            if (!controls) return;
            if (!isTabletOrMobile()) {
                controls.querySelector('#fxnMobDetailToggleBtn')?.remove();
                return;
            }
            let btn = controls.querySelector('#fxnMobDetailToggleBtn');
            if (!btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'fxnMobDetailToggleBtn';
                btn.title = 'Инфо, заказ и заметка';
                btn.setAttribute('aria-label', 'Открыть панель чата');
                btn.setAttribute('aria-expanded', 'false');
                btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"></rect><line x1="15" y1="3" x2="15" y2="21"></line></svg>';
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const cd = getChatDetail();
                    if (cd && cd.classList.contains('fxn-mob-open')) closeMobileDetail();
                    else openMobileDetail('all');
                });
                controls.appendChild(btn);
            } else {
                btn.title = 'Инфо, заказ и заметка';
                btn.querySelector('#fxnMobDetailDot')?.remove();
            }
        }

        function ensureMobileTemplateStrip() {
            const chatEl = chatFull.querySelector(':scope > .chat');
            const chatForm = chatEl?.querySelector('.chat-form');
            if (!chatEl || !chatForm) return null;
            let strip = chatEl.querySelector('.fxn-mob-tpl-strip');
            if (!strip) {
                strip = document.createElement('div');
                strip.className = 'fxn-mob-tpl-strip is-hidden';
                strip.setAttribute('role', 'toolbar');
                strip.setAttribute('aria-label', 'Шаблоны ответов');
                strip.addEventListener('click', (e) => {
                    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
                    if (!target) return;
                    const instantBtn = target.closest('.fxn-mob-tpl-instant');
                    if (instantBtn) {
                        e.preventDefault();
                        e.stopPropagation();
                        strip._fxnInstantSw?.click();
                        setTimeout(syncMobileTemplateStrip, 30);
                        return;
                    }
                    const tplBtn = target.closest('.fxn-mob-tpl-btn');
                    if (tplBtn) {
                        e.preventDefault();
                        e.stopPropagation();
                        const idx = parseInt(tplBtn.dataset.fxnTplIdx, 10);
                        if (!Number.isNaN(idx)) {
                            strip._fxnSrcBtns?.[idx]?.click();
                        }
                    }
                });
                chatForm.insertAdjacentElement('beforebegin', strip);
            }
            return strip;
        }

        function syncMobileTemplateStrip() {
            const strip = ensureMobileTemplateStrip();
            if (!strip) return;
            const chatEl = chatFull.querySelector(':scope > .chat');
            const chatDetail = getChatDetail();
            const inlineButtonsContainer = chatEl?.querySelector('.chat-buttons-container');
            const inlineButtonsVisible = Boolean(
                inlineButtonsContainer &&
                inlineButtonsContainer.offsetParent !== null &&
                getComputedStyle(inlineButtonsContainer).display !== 'none'
            );
            const sourceBtns = chatDetail
                ? Array.from(chatDetail.querySelectorAll('.foxen-template-sidebar > button, .foxen-template-sidebar > .foxen-template-button, .foxen-template-sidebar > .template-button'))
                : [];
            const instantSw = chatDetail?.querySelector('#fxnSbInstantSendSwitch') || null;
            strip._fxnSrcBtns = sourceBtns;
            strip._fxnInstantSw = instantSw;

            if (!hasSelectedDialog() || sourceBtns.length === 0 || inlineButtonsVisible) {
                strip.classList.add('is-hidden');
                return;
            }
            strip.classList.remove('is-hidden');

            const isInstantOn = Boolean(instantSw && instantSw.classList.contains('on'));
            const items = sourceBtns.map((btn) => {
                const label = (btn.querySelector('.fxn-btn-label')?.textContent || btn.textContent || '').trim();
                let bg = (btn.style && (btn.style.getPropertyValue('--template-color').trim() || btn.style.getPropertyValue('--btn-color').trim() || btn.style.backgroundColor)) || '';
                if (!bg) {
                    const compBg = getComputedStyle(btn).backgroundColor;
                    if (compBg && compBg !== 'rgba(0, 0, 0, 0)' && compBg !== 'transparent' && compBg !== 'rgba(255, 255, 255, 0.05)') {
                        bg = compBg;
                    }
                }
                return { label, bg };
            });

            const sig = `${instantSw ? (isInstantOn ? '1' : '0') : 'n'}|${items.map(it => `${it.label}@${it.bg}`).join('|')}`;
            if (strip.dataset.fxnSig === sig) return;
            strip.dataset.fxnSig = sig;

            strip.textContent = '';
            if (instantSw) {
                const iBtn = document.createElement('button');
                iBtn.type = 'button';
                iBtn.className = `fxn-mob-tpl-instant${isInstantOn ? ' on' : ''}`;
                iBtn.dataset.fxnInstant = '1';
                iBtn.title = 'Мгновенная отправка';
                iBtn.setAttribute('aria-label', 'Мгновенная отправка');
                iBtn.setAttribute('aria-pressed', isInstantOn ? 'true' : 'false');
                iBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"></path></svg>';
                strip.appendChild(iBtn);
            }

            items.forEach((it, idx) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'fxn-mob-tpl-btn';
                b.dataset.fxnTplIdx = String(idx);
                b.textContent = it.label;
                if (it.bg) {
                    b.style.backgroundColor = it.bg;
                }
                strip.appendChild(b);
            });
        }

        function syncMobileState() {
            ensureHeaderToggle();
            chatFull.querySelectorAll('.fxn-mob-chat-quickbar').forEach(el => el.remove());
            const chatDetail = getChatDetail();
            if (chatDetail) {
                ensureDetailObserved(chatDetail);
                ensureDetailHeader(chatDetail);
            }
            syncMobileTemplateStrip();
            if (isMobile() && !hasSelectedDialog() && chatFull.classList.contains('moved')) {
                chatFull.classList.remove('moved');
            }
            if (!isTabletOrMobile()) {
                closeMobileDetail();
            }
        }

        // Reliable mobile contact -> dialog and back -> list navigation
        chatFull.addEventListener('click', (e) => {
            const target = e.target instanceof Element ? e.target : e.target?.parentElement;
            if (!target) return;

            if (target.closest('.chat-back')) {
                closeMobileDetail();
                chatFull.classList.remove('moved');
                return;
            }

            const contact = target.closest('.chat-contacts .contact-item');
            if (contact && isMobile()) {
                if (target.closest('button, input, label, .dropdown-menu, .fxn-contact-actions')) return;
                closeMobileDetail();
                chatFull.classList.add('moved');
                setTimeout(syncMobileState, 120);
                return;
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeMobileDetail();
        });

        window.addEventListener('resize', () => {
            syncMobileState();
        }, { passive: true });

        let syncTimer = null;
        mo = new MutationObserver(() => {
            if (syncTimer) clearTimeout(syncTimer);
            syncTimer = setTimeout(() => {
                syncTimer = null;
                syncMobileState();
            }, 120);
        });
        mo.observe(chatFull, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        const initialDetail = getChatDetail();
        if (initialDetail) ensureDetailObserved(initialDetail);

        window.__fxnSyncMobileChatUI = syncMobileState;
        window.__fxnOpenMobileChatDetail = openMobileDetail;
        window.__fxnCloseMobileChatDetail = closeMobileDetail;
        syncMobileState();
    }

    function init() {
        initCtrlEnterSend();
        loadClearedState().then(() => { applyHiddenDialogs(); });
        initMobileChatUX();

        // For chat pages, init draft + char counter
        const isChatPage = window.location.pathname.includes('/chat/') ||
            window.location.pathname.includes('/users/') && document.querySelector('.chat-form-input');

        if (document.querySelector('.chat-form-input')) {
            initDraftSaving();
            initCharCounter();
            scrollChatToBottom();
            applyHiddenDialogs();
        }
        initAffixChatPositionSync();

        // Watch for chat form appearing (SPA routing)
        const root = document.getElementById('content') || document.body;
        let _initDone = !!document.querySelector('.chat-form-input');
        let _lastUrl = window.location.href;
        let _ceObsTimer = null;
        new MutationObserver(() => {
            if (_ceObsTimer) return;
            _ceObsTimer = setTimeout(() => {
                _ceObsTimer = null;
                if (document.querySelector('.chat-full:not([data-fxn-mob-chat-init="1"])')) {
                    initMobileChatUX();
                }
                if (!_initDone && document.querySelector('.chat-form-input')) {
                    _initDone = true;
                    initDraftSaving();
                    initCharCounter();
                    scrollChatToBottom();
                }
                if (_initDone && !document.querySelector('.chat-form-input')) {
                    _initDone = false;
                }
                // SPA navigation between chats keeps the form mounted but changes node=.
                // Re-run draft init so the correct chat's draft is restored and the live
                // chatId is used for saving.
                if (window.location.href !== _lastUrl) {
                    _lastUrl = window.location.href;
                    if (document.querySelector('.chat-form-input')) { initDraftSaving(); scrollChatToBottom(); applyHiddenDialogs(); }
                    if (typeof window.__fxnSyncMobileChatUI === 'function') window.__fxnSyncMobileChatUI();
                }
            }, 200);
        }).observe(root, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();