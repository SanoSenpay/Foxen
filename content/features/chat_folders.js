// content/features/chat_folders.js
// Telegram-inspired Foxen Chat Folders for /chat/
//  • Slim left rail with crisp monochrome typographic symbols (no Material font dependency)
//  • Direct Drag & Drop on folder tabs to reorder + Drag & Drop chat rows onto custom folders
//  • Right-click (ПКМ) on folder tabs to edit, refresh orders, hide, delete, or restore hidden folders
//  • Bottom "+" button to create a new folder with a curated symbol picker (or custom symbol)

(function () {
    'use strict';

    if (typeof window === 'undefined' || !window.location.pathname.startsWith('/chat')) return;

    const STORAGE_KEY = 'foxenChatFoldersConfig';
    const ACTIVE_FOLDER_KEY = 'foxenChatActiveFolderId';
    const ORDERS_CACHE_KEY = 'foxenUnconfirmedOrdersCache';
    const ORDERS_CACHE_TTL_MS = 60 * 1000;
    const ORDERS_REFRESH_INTERVAL_MS = 90 * 1000;

    const FOLDER_SYMBOLS = [
        '◈', '◉', '◎', '◇', '◆', '○', '●', '□',
        '■', '△', '▲', '▽', '▼', '⬡', '⬢', '❖',
        '✦', '✧', '★', '☆', '✴', '✳', '✿', '✽',
        '₽', '$', '€', '₿', '⚡', '◷', '⚑', '⚐',
        '≡', '⊞', '⌘', '∞', '§', '№', '♛', '✓',
        '♠', '♥', '♦', '♣', '☀', '☾', '❄', '⊕'
    ];

    const LEGACY_ICON_MAP = {
        forum: '≡',
        pending_actions: '◷',
        mark_chat_unread: '◉',
        push_pin: '★',
        label: '◈',
        folder: '❖',
        star: '★',
        shopping_bag: '◈',
        payments: '₽',
        bolt: '⚡',
        support_agent: '⌘',
        verified: '✓',
        favorite: '♥',
        work: '⊞',
        sports_esports: '⬢',
        diamond: '◆',
        shield: '⬡',
        schedule: '◷',
        bookmark: '⚑',
        group: '◎'
    };

    const FOLDER_COLORS = [
        { value: null, label: 'Акцент темы' },
        { value: '#f59e0b', label: 'Янтарный' },
        { value: '#38bdf8', label: 'Небесный' },
        { value: '#34d399', label: 'Изумрудный' },
        { value: '#f43f5e', label: 'Коралловый' },
        { value: '#a78bfa', label: 'Лавандовый' },
        { value: '#fb923c', label: 'Тёплый' }
    ];

    const DEFAULT_LAYOUT = {
        position: 'left',
        showCounters: true,
        showOrderDot: true
    };

    const DEFAULT_FOLDERS = [
        { id: 'all', kind: 'builtin', name: 'Все', icon: '≡', enabled: true, rule: 'all', chatIds: [], excludedChatIds: [], color: null, statusName: '', keyword: '', includeUnreadOnly: false },
        { id: 'unconfirmed', kind: 'builtin', name: 'Заказы', icon: '◷', enabled: true, rule: 'unconfirmed', chatIds: [], excludedChatIds: [], color: '#f59e0b', statusName: '', keyword: '', includeUnreadOnly: false },
        { id: 'unread', kind: 'builtin', name: 'Новые', icon: '◉', enabled: true, rule: 'unread', chatIds: [], excludedChatIds: [], color: null, statusName: '', keyword: '', includeUnreadOnly: false },
        { id: 'pinned', kind: 'builtin', name: 'Закреп', icon: '★', enabled: true, rule: 'pinned', chatIds: [], excludedChatIds: [], color: null, statusName: '', keyword: '', includeUnreadOnly: false },
        { id: 'marked', kind: 'builtin', name: 'Метки', icon: '◈', enabled: false, rule: 'marked', chatIds: [], excludedChatIds: [], color: null, statusName: '', keyword: '', includeUnreadOnly: false }
    ];

    const RULE_LABELS = {
        all: 'Все диалоги',
        unconfirmed: 'Неподтверждённые заказы',
        unconfirmed_sales: 'Неподтверждённые продажи',
        unconfirmed_purchases: 'Неподтверждённые покупки',
        unread: 'Непрочитанные сообщения',
        pinned: 'Закреплённые чаты',
        marked: 'Чаты с метками',
        status: 'По метке клиента',
        keyword: 'По ключевому слову',
        manual: 'Выбранные вручную'
    };

    // Tiny inline SVGs (1.6px stroke) for minimal UI chrome only
    const SVG_PLUS = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';
    const SVG_CLOSE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    const SVG_CHECK = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5"/></svg>';
    const SVG_REFRESH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2.5v3h-3"/></svg>';
    const SVG_EDIT = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z"/></svg>';
    const SVG_TRASH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.6 8.5h4.8L11 4.5"/></svg>';
    const SVG_HIDE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8s2.4-4 6-4 6 4 6 4-2.4 4-6 4-6-4-6-4z"/><path d="M2.5 2.5l11 11"/></svg>';
    const SVG_ORDER = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2.5h8v11l-2-1.2-2 1.2-2-1.2-2 1.2v-11z"/><path d="M6 6h4M6 8.5h3"/></svg>';
    const SVG_PIN = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.8 2.2l4 4-2.1 1.4-2.6 2.6.5 2.3-1.2 1.2-2.8-2.8-3.1 3.1-.5-.5 3.1-3.1-2.8-2.8 1.2-1.2 2.3.5 2.6-2.6L9.8 2.2z"/></svg>';
    const SVG_LABEL_OFF = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.4 2.5H3.5a1 1 0 0 0-1 1v4.9l5.6 5.6 5.4-5.4-5.1-6.1z"/><circle cx="5.6" cy="5.6" r="0.9"/><path d="M2.2 2.2l11.6 11.6"/></svg>';
    const SVG_SETTINGS = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="2.2"/><path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1"/></svg>';
    const SVG_ARROW_RIGHT = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9.5 4.5L13 8l-3.5 3.5"/></svg>';

    // ── State ────────────────────────────────────────────────────────────────
    let config = cloneDefaultConfig();
    let activeFolderId = 'all';
    let _pinnedChats = {};
    let _userStatuses = {};
    let _hiddenDialogs = [];
    let _customLabels = [];

    let unconfirmedByName = new Map();
    let ordersLoading = false;
    let ordersError = false;
    let ordersLastFetch = 0;
    let _refreshInFlight = null;
    let _ordersHeuristicTimer = null;
    let _ordersInterval = null;
    let _contactObserver = null;
    let _contactMutTimer = null;
    let _resizeTimer = null;
    let _ctxMenuEl = null;
    let _editorOverlayEl = null;
    let _railEl = null;
    let _draggedChatId = null;
    let _draggedFolderId = null;
    let _pointerDrag = null;
    let _dragGhostEl = null;
    let _suppressClickUntil = 0;
    let _lastPreviewSignature = '';
    let _isFeatureDisabled = false;
    let _globalEventsBound = false;

    // ── Storage / Utils ──────────────────────────────────────────────────────
    function getExtStorage() {
        const api = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        return api?.storage?.local || null;
    }

    function cloneDefaultConfig() {
        return {
            layout: { ...DEFAULT_LAYOUT },
            folders: DEFAULT_FOLDERS.map(f => ({ ...f, chatIds: [], excludedChatIds: [] }))
        };
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeName(name) {
        return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    }

    function normalizeSymbol(raw, fallback = '❖') {
        const s = String(raw || '').trim();
        if (!s) return fallback;
        if (Object.prototype.hasOwnProperty.call(LEGACY_ICON_MAP, s)) {
            return LEGACY_ICON_MAP[s];
        }
        if (/^[a-z0-9_]{3,}$/i.test(s)) {
            return fallback;
        }
        const chars = Array.from(s).slice(0, 2).join('');
        return chars || fallback;
    }

    function reorderFolders(folders, fromId, targetId, insertAfter = false) {
        if (!Array.isArray(folders) || !fromId || !targetId || fromId === targetId) {
            return Array.isArray(folders) ? folders : [];
        }
        const fromIdx = folders.findIndex(f => f && f.id === fromId);
        const targetIdx = folders.findIndex(f => f && f.id === targetId);
        if (fromIdx < 0 || targetIdx < 0) return folders;

        const next = folders.slice();
        const [moved] = next.splice(fromIdx, 1);
        let insertIdx = next.findIndex(f => f && f.id === targetId);
        if (insertAfter) insertIdx += 1;
        next.splice(insertIdx, 0, moved);
        return next;
    }

    function moveChatToFolder(folders, chatId, targetFolderId, sourceFolderIds = []) {
        const cid = String(chatId || '').trim();
        if (!Array.isArray(folders) || !cid || !targetFolderId) {
            return { ok: false, moved: false, alreadyInTarget: false, targetName: '', removedFromNames: [] };
        }
        const target = folders.find(f => f && f.id === targetFolderId && f.kind === 'custom');
        if (!target) {
            return { ok: false, moved: false, alreadyInTarget: false, targetName: '', removedFromNames: [] };
        }
        if (!Array.isArray(target.chatIds)) target.chatIds = [];
        if (!Array.isArray(target.excludedChatIds)) target.excludedChatIds = [];

        const alreadyInTarget = target.chatIds.includes(cid);
        if (!alreadyInTarget) target.chatIds.push(cid);
        target.excludedChatIds = target.excludedChatIds.filter(x => x !== cid);

        const srcIds = Array.isArray(sourceFolderIds)
            ? sourceFolderIds
            : (sourceFolderIds ? [sourceFolderIds] : []);
        const seenSrc = new Set();
        const removedFromNames = [];

        for (const sid of srcIds) {
            if (!sid || sid === targetFolderId || seenSrc.has(sid)) continue;
            seenSrc.add(sid);
            const src = folders.find(f => f && f.id === sid && f.kind === 'custom');
            if (!src) continue;
            if (!Array.isArray(src.chatIds)) src.chatIds = [];
            if (!Array.isArray(src.excludedChatIds)) src.excludedChatIds = [];

            const hadInChatIds = src.chatIds.includes(cid);
            if (hadInChatIds) {
                src.chatIds = src.chatIds.filter(x => x !== cid);
            }
            let addedExclude = false;
            if (src.rule !== 'manual' && !src.excludedChatIds.includes(cid)) {
                src.excludedChatIds.push(cid);
                addedExclude = true;
            }
            if (hadInChatIds || addedExclude) {
                removedFromNames.push(src.name);
            }
        }

        return {
            ok: true,
            moved: removedFromNames.length > 0,
            alreadyInTarget,
            targetName: target.name,
            removedFromNames
        };
    }

    function removeChatFromFolder(folders, chatId, folderId) {
        const cid = String(chatId || '').trim();
        if (!Array.isArray(folders) || !cid || !folderId) {
            return { ok: false, folderName: '' };
        }
        const src = folders.find(f => f && f.id === folderId && f.kind === 'custom');
        if (!src) return { ok: false, folderName: '' };
        if (!Array.isArray(src.chatIds)) src.chatIds = [];
        if (!Array.isArray(src.excludedChatIds)) src.excludedChatIds = [];

        src.chatIds = src.chatIds.filter(x => x !== cid);
        if (src.rule !== 'manual' && !src.excludedChatIds.includes(cid)) {
            src.excludedChatIds.push(cid);
        }
        return { ok: true, folderName: src.name };
    }

    function pulseDropSuccess(folderIdOrEl) {
        let targetEl = null;
        if (typeof folderIdOrEl === 'string') {
            targetEl = _railEl?.querySelector?.(`.fxn-cf-tab[data-folder-id="${CSS?.escape ? CSS.escape(folderIdOrEl) : folderIdOrEl}"]`) || null;
        } else if (folderIdOrEl && typeof folderIdOrEl === 'object') {
            targetEl = folderIdOrEl;
        }
        if (!targetEl) return;
        targetEl.classList.remove('is-drop-success');
        void targetEl.offsetWidth;
        targetEl.classList.add('is-drop-success');
        setTimeout(() => {
            targetEl.classList.remove('is-drop-success');
        }, 380);
    }

    function extractContactAvatarBg(contactItem) {
        if (!contactItem) return '';
        const av = contactItem.querySelector('.avatar-photo');
        if (av) {
            if (av.style?.backgroundImage && av.style.backgroundImage !== 'none') {
                return av.style.backgroundImage;
            }
            if (typeof getComputedStyle === 'function') {
                const bg = getComputedStyle(av).backgroundImage;
                if (bg && bg !== 'none') return bg;
            }
        }
        const img = contactItem.querySelector('.avatar img, img');
        const src = img?.getAttribute?.('src');
        if (src) return `url("${src.replace(/"/g, '\\"')}")`;
        return '';
    }

    function getDropTargetAtPoint(clientX, clientY) {
        if (!_railEl) return null;
        const pad = 4;
        const tabs = Array.from(_railEl.querySelectorAll('.fxn-cf-tab'));
        for (const el of tabs) {
            const rect = el.getBoundingClientRect();
            if (clientX >= rect.left - pad && clientX <= rect.right + pad && clientY >= rect.top - pad && clientY <= rect.bottom + pad) {
                const fid = el.dataset.folderId;
                const folder = config.folders.find(f => f.id === fid) || null;
                if (folder) return { el, type: 'folder', folder };
            }
        }
        const addBtn = _railEl.querySelector('.fxn-cf-add-btn');
        if (addBtn) {
            const rect = addBtn.getBoundingClientRect();
            if (clientX >= rect.left - pad && clientX <= rect.right + pad && clientY >= rect.top - pad && clientY <= rect.bottom + pad) {
                return { el: addBtn, type: 'add', folder: null };
            }
        }
        return null;
    }

    function evaluateChatDropAction(target, chatId) {
        if (!target) return { eligible: false };
        const activeFolder = config.folders.find(f => f.id === activeFolderId) || null;
        if (target.type === 'add') {
            return { eligible: true, action: 'create', label: '+ Новая папка', tone: 'ready' };
        }
        const folder = target.folder;
        if (!folder) return { eligible: false };
        if (folder.kind === 'custom') {
            if (activeFolder && activeFolder.kind === 'custom' && activeFolder.id === folder.id) {
                return { eligible: false };
            }
            if (activeFolder && activeFolder.kind === 'custom' && activeFolder.id !== folder.id) {
                return { eligible: true, action: 'move', label: `→ В «${folder.name}»`, tone: 'ready' };
            }
            if (Array.isArray(folder.chatIds) && folder.chatIds.includes(String(chatId))) {
                return { eligible: false, label: `Уже в «${folder.name}»` };
            }
            return { eligible: true, action: 'add', label: `+ В «${folder.name}»`, tone: 'ready' };
        }
        if (folder.rule === 'pinned') {
            const notesApi = window.__fxnChatNotesApi || null;
            const pinned = notesApi
                ? Boolean(notesApi.isPinned(chatId))
                : Boolean(Object.prototype.hasOwnProperty.call(_pinnedChats, chatId));
            return pinned
                ? { eligible: false }
                : { eligible: true, action: 'pin', label: '★ Закрепить', tone: 'ready' };
        }
        if (folder.id === 'all' && activeFolder && activeFolder.kind === 'custom') {
            return { eligible: true, action: 'remove-from-active', label: `✕ Убрать из «${activeFolder.name}»`, tone: 'remove' };
        }
        return { eligible: false };
    }

    function cleanupPointerDrag() {
        if (_dragGhostEl) {
            _dragGhostEl.remove();
            _dragGhostEl = null;
        }
        document.body?.classList?.remove('fxn-cf-chat-dragging');
        if (_pointerDrag?.item) {
            _pointerDrag.item.classList.remove('is-fxn-dragging');
        }
        if (_railEl) {
            _railEl.classList.remove('is-dragging-chat');
            _railEl.querySelectorAll('.fxn-cf-tab, .fxn-cf-add-btn').forEach(el => {
                el.classList.remove('is-dragover');
                el.removeAttribute('data-drop-eligible');
            });
        }
        _pointerDrag = null;
    }

    async function executeChatDrop(chatId, target, evalRes) {
        if (!target || !evalRes || !evalRes.eligible) return;
        const activeFolder = config.folders.find(f => f.id === activeFolderId) || null;
        if (evalRes.action === 'create') {
            openFolderModal({ createWithChatId: chatId });
            return;
        }
        if (evalRes.action === 'move' && target.folder && activeFolder) {
            const res = moveChatToFolder(config.folders, chatId, target.folder.id, [activeFolder.id]);
            if (res.ok) {
                saveConfig();
                syncRailAndFilter();
                pulseDropSuccess(target.folder.id);
                if (typeof showNotification === 'function') {
                    showNotification(`Чат перенесён: «${activeFolder.name}» → «${res.targetName}»`, false);
                }
            }
            return;
        }
        if (evalRes.action === 'add' && target.folder) {
            const res = moveChatToFolder(config.folders, chatId, target.folder.id, []);
            if (res.ok) {
                saveConfig();
                syncRailAndFilter();
                pulseDropSuccess(target.folder.id);
                if (typeof showNotification === 'function') {
                    showNotification(res.alreadyInTarget ? `Чат уже в «${res.targetName}»` : `Чат добавлен в «${res.targetName}»`, false);
                }
            }
            return;
        }
        if (evalRes.action === 'remove-from-active' && activeFolder) {
            const res = removeChatFromFolder(config.folders, chatId, activeFolder.id);
            if (res.ok) {
                saveConfig();
                syncRailAndFilter();
                pulseDropSuccess('all');
                if (typeof showNotification === 'function') {
                    showNotification(`Чат убран из «${res.folderName}»`, false);
                }
            }
            return;
        }
        if (evalRes.action === 'pin') {
            const notesApi = window.__fxnChatNotesApi || null;
            if (notesApi && typeof notesApi.togglePin === 'function') {
                notesApi.togglePin(chatId);
            } else {
                const nextPinned = { ..._pinnedChats, [chatId]: Date.now() };
                _pinnedChats = nextPinned;
                try {
                    const st = getExtStorage();
                    if (st) await Promise.resolve(st.set({ foxenPinnedChats: nextPinned }));
                } catch (_) {}
                syncRailAndFilter();
            }
            pulseDropSuccess(target.folder?.id || target.el);
            if (typeof showNotification === 'function') {
                showNotification('Чат закреплён', false);
            }
        }
    }

    function normalizeFolder(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const id = String(raw.id || '').trim();
        if (!id) return null;
        const kind = raw.kind === 'builtin' ? 'builtin' : 'custom';
        const validRules = Object.keys(RULE_LABELS);
        const rule = validRules.includes(raw.rule) ? raw.rule : 'manual';
        const name = String(raw.name || 'Папка').trim().slice(0, 20) || 'Папка';
        const defaultDef = DEFAULT_FOLDERS.find(d => d.id === id);
        const icon = normalizeSymbol(raw.icon, defaultDef ? defaultDef.icon : '❖');
        const color = (typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color.trim()))
            ? raw.color.trim()
            : null;
        return {
            id,
            kind,
            name,
            icon,
            enabled: id === 'all' ? true : (raw.enabled !== false),
            rule,
            chatIds: Array.isArray(raw.chatIds) ? [...new Set(raw.chatIds.map(String).filter(Boolean))] : [],
            excludedChatIds: Array.isArray(raw.excludedChatIds) ? [...new Set(raw.excludedChatIds.map(String).filter(Boolean))] : [],
            color,
            statusName: String(raw.statusName || '').trim(),
            keyword: String(raw.keyword || '').trim().slice(0, 48),
            includeUnreadOnly: Boolean(raw.includeUnreadOnly)
        };
    }

    function normalizeConfig(raw) {
        const base = cloneDefaultConfig();
        if (!raw || typeof raw !== 'object') return base;

        const rawLayout = raw.layout && typeof raw.layout === 'object' ? raw.layout : {};
        base.layout = {
            position: 'left',
            showCounters: rawLayout.showCounters !== false,
            showOrderDot: rawLayout.showOrderDot !== false
        };

        if (Array.isArray(raw.folders) && raw.folders.length > 0) {
            const seen = new Set();
            const normalized = [];
            for (const f of raw.folders) {
                const nf = normalizeFolder(f);
                if (!nf || seen.has(nf.id)) continue;
                seen.add(nf.id);
                normalized.push(nf);
            }
            for (const def of DEFAULT_FOLDERS) {
                if (!seen.has(def.id)) {
                    normalized.push({ ...def, chatIds: [], excludedChatIds: [] });
                }
            }
            if (normalized.length > 0) base.folders = normalized;
        }
        return base;
    }

    function readSavedActiveFolderId(storageRes) {
        try {
            const fromSession = typeof sessionStorage !== 'undefined'
                ? sessionStorage.getItem(ACTIVE_FOLDER_KEY)
                : null;
            if (fromSession && String(fromSession).trim()) {
                return String(fromSession).trim();
            }
        } catch (_) {}
        const fromStorage = storageRes && storageRes[ACTIVE_FOLDER_KEY];
        if (fromStorage && String(fromStorage).trim()) {
            return String(fromStorage).trim();
        }
        return 'all';
    }

    function setActiveFolderId(fid, opts = {}) {
        const persist = opts.persist !== false;
        activeFolderId = String(fid || 'all').trim() || 'all';
        if (!persist) return;
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(ACTIVE_FOLDER_KEY, activeFolderId);
            }
        } catch (_) {}
        try {
            const st = getExtStorage();
            if (st) {
                const res = st.set({ [ACTIVE_FOLDER_KEY]: activeFolderId });
                if (res && typeof res.catch === 'function') res.catch(() => {});
            }
        } catch (_) {}
    }

    function syncEarlyFoldersCache() {
        try {
            const enabledStr = _isFeatureDisabled ? '0' : '1';
            if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('foxen_cf_enabled', enabledStr);
            if (typeof localStorage !== 'undefined') localStorage.setItem('foxen_cf_enabled', enabledStr);
            const snap = JSON.stringify(getEnabledFolders().map(f => ({
                id: f.id,
                name: f.name,
                icon: f.icon,
                color: f.color || null,
                rule: f.rule
            })));
            if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('foxen_cf_rail_snapshot', snap);
            if (typeof localStorage !== 'undefined') localStorage.setItem('foxen_cf_rail_snapshot', snap);
        } catch (_) {}
    }

    async function saveConfig() {
        syncEarlyFoldersCache();
        const st = getExtStorage();
        if (!st) return;
        try {
            await Promise.resolve(st.set({ [STORAGE_KEY]: config }));
        } catch (_) {}
    }

    // ── Unconfirmed Orders Engine ────────────────────────────────────────────
    function parseOrdersHtml(html, role) {
        const list = [];
        if (!html || typeof DOMParser === 'undefined') return list;
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('a.tc-item.info').forEach(row => {
            const orderIdEl = row.querySelector('.tc-order');
            const userEl = row.querySelector('.media-user-name');
            const priceEl = row.querySelector('.tc-price');
            const descEl = row.querySelector('.order-desc');
            const rawOrder = (orderIdEl?.textContent || '').trim().replace(/^#/, '');
            const username = (userEl?.textContent || '').trim();
            if (!username) return;
            list.push({
                orderId: rawOrder,
                username,
                role: role === 'purchase' ? 'purchase' : 'sale',
                price: (priceEl?.textContent || '').trim().replace(/\s+/g, ' '),
                desc: (descEl?.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 90)
            });
        });
        return list;
    }

    function rebuildUnconfirmedMap(ordersList) {
        const map = new Map();
        if (!Array.isArray(ordersList)) return map;
        for (const o of ordersList) {
            const key = normalizeName(o?.username);
            if (!key) continue;
            if (!map.has(key)) map.set(key, []);
            map.get(key).push({
                orderId: String(o.orderId || ''),
                role: o.role === 'purchase' ? 'purchase' : 'sale',
                price: String(o.price || ''),
                desc: String(o.desc || '')
            });
        }
        return map;
    }

    function serializeUnconfirmedMap() {
        const out = [];
        for (const [key, arr] of unconfirmedByName.entries()) {
            for (const o of arr) {
                out.push({ username: key, orderId: o.orderId, role: o.role, price: o.price, desc: o.desc });
            }
        }
        return out;
    }

    async function refreshUnconfirmedOrders(force = false) {
        if (_refreshInFlight) return _refreshInFlight;

        const st = getExtStorage();
        if (!force && st) {
            try {
                const cached = (await Promise.resolve(st.get([ORDERS_CACHE_KEY])))?.[ORDERS_CACHE_KEY];
                if (cached && Array.isArray(cached.items) && (Date.now() - Number(cached.ts || 0) < ORDERS_CACHE_TTL_MS)) {
                    unconfirmedByName = rebuildUnconfirmedMap(cached.items);
                    ordersLastFetch = Number(cached.ts || 0);
                    ordersError = false;
                    syncRailAndFilter();
                    return;
                }
            } catch (_) {}
        }

        ordersLoading = true;
        _refreshInFlight = (async () => {
            try {
                const [salesRes, purchasesRes] = await Promise.all([
                    fetch('https://funpay.com/orders/trade', { credentials: 'include', cache: 'no-store' }),
                    fetch('https://funpay.com/orders/', { credentials: 'include', cache: 'no-store' })
                ]);
                if (!salesRes.ok && !purchasesRes.ok) {
                    throw new Error('Failed to fetch orders');
                }
                const [salesHtml, purchasesHtml] = await Promise.all([
                    salesRes.ok ? salesRes.text() : '',
                    purchasesRes.ok ? purchasesRes.text() : ''
                ]);
                const combined = [
                    ...parseOrdersHtml(salesHtml, 'sale'),
                    ...parseOrdersHtml(purchasesHtml, 'purchase')
                ];
                unconfirmedByName = rebuildUnconfirmedMap(combined);
                ordersLastFetch = Date.now();
                ordersError = false;
                if (st) {
                    try {
                        await Promise.resolve(st.set({ [ORDERS_CACHE_KEY]: { ts: ordersLastFetch, items: serializeUnconfirmedMap() } }));
                    } catch (_) {}
                }
            } catch (_) {
                ordersError = true;
            } finally {
                ordersLoading = false;
                _refreshInFlight = null;
                syncRailAndFilter();
            }
        })();

        return _refreshInFlight;
    }

    // ── Contact Parsing & Matching ───────────────────────────────────────────
    function getContactId(item) {
        return String(item?.dataset?.id || '').trim();
    }

    function getContactUsername(item) {
        if (!item) return '';
        const gpuOrig = item.querySelector('.media-user-name .fxn-gpu-nick[data-fxn-orig-text]');
        if (gpuOrig?.dataset?.fxnOrigText) {
            return gpuOrig.dataset.fxnOrigText.trim();
        }
        const nameEl = item.querySelector('.media-user-name');
        if (!nameEl) return '';
        const clone = nameEl.cloneNode(true);
        clone.querySelectorAll('.foxen-user-status, .fxn-custom-emoji-img, .fxn-custom-emoji-badge, .fxn-cf-order-pill, .foxen-pin-icon').forEach(n => n.remove());
        return (clone.textContent || '').trim();
    }

    function getContactMessageText(item) {
        return (item?.querySelector('.contact-item-message')?.textContent || '').trim();
    }

    function isContactHidden(item) {
        const id = getContactId(item);
        return Boolean(id && _hiddenDialogs.includes(id));
    }

    function isContactUnread(item) {
        return Boolean(
            item?.classList?.contains('unread')
            || item?.querySelector?.('.contact-item-unread, .unread-dot')
        );
    }

    function hasHeuristicUnconfirmedOrder(item) {
        const msg = getContactMessageText(item);
        if (!msg) return false;
        const paid = /оплатил заказ\s*#|has paid for order\s*#/i.test(msg);
        if (!paid) return false;
        const resolved = /подтвердил|вернул|отзыв|confirmed|refunded|review/i.test(msg);
        return !resolved;
    }

    function getContactUnconfirmedOrders(item) {
        const key = normalizeName(getContactUsername(item));
        const exact = key ? unconfirmedByName.get(key) : null;
        if (exact && exact.length > 0) return exact;
        if (hasHeuristicUnconfirmedOrder(item)) {
            return [{ orderId: '', role: 'sale', price: '', desc: 'Новый оплаченный заказ' }];
        }
        return [];
    }

    function isOrderRule(rule) {
        return rule === 'unconfirmed' || rule === 'unconfirmed_sales' || rule === 'unconfirmed_purchases';
    }

    function contactMatchesFolder(item, folder) {
        if (!item || !folder) return false;
        if (isContactHidden(item)) return false;

        const id = getContactId(item);
        if (id && folder.excludedChatIds?.includes(id)) return false;
        if (folder.includeUnreadOnly && !isContactUnread(item)) return false;

        const inManual = Boolean(id && folder.chatIds?.includes(id));
        const orders = isOrderRule(folder.rule) ? getContactUnconfirmedOrders(item) : [];

        switch (folder.rule) {
            case 'all':
                return true;
            case 'unconfirmed':
                return orders.length > 0 || inManual;
            case 'unconfirmed_sales':
                return orders.some(o => o.role === 'sale') || inManual;
            case 'unconfirmed_purchases':
                return orders.some(o => o.role === 'purchase') || inManual;
            case 'unread':
                return isContactUnread(item) || inManual;
            case 'pinned':
                return Boolean(id && Object.prototype.hasOwnProperty.call(_pinnedChats, id)) || inManual;
            case 'marked':
                return Boolean(id && _userStatuses[id]) || inManual;
            case 'status':
                return Boolean(folder.statusName && id && _userStatuses[id]?.name === folder.statusName) || inManual;
            case 'keyword': {
                if (inManual) return true;
                const kw = normalizeName(folder.keyword);
                if (!kw) return false;
                const hay = normalizeName(getContactUsername(item) + ' ' + getContactMessageText(item));
                return hay.includes(kw);
            }
            case 'manual':
            default:
                return inManual;
        }
    }

    // ── Layout & Rail Rendering ──────────────────────────────────────────────
    function getEffectivePosition() {
        return (window.innerWidth || 1280) <= 991 ? 'top' : 'left';
    }

    function getEnabledFolders() {
        const enabled = config.folders.filter(f => f.enabled || f.id === 'all');
        return enabled.length > 0 ? enabled : [config.folders[0]];
    }

    function clearDropIndicators() {
        if (!_railEl) return;
        _railEl.querySelectorAll('.is-drop-before, .is-drop-after, .is-dragover').forEach(el => {
            el.classList.remove('is-drop-before', 'is-drop-after', 'is-dragover');
        });
    }

    function ensureRailElement() {
        if (_railEl) return _railEl;
        const existing = document.getElementById('fxnChatFoldersRail');
        if (existing) {
            _railEl = existing;
            return _railEl;
        }
        const rail = document.createElement('aside');
        rail.id = 'fxnChatFoldersRail';
        rail.className = 'fxn-cf-rail';
        rail.setAttribute('aria-label', 'Папки чатов');
        _railEl = rail;
        return rail;
    }

    function mountRail() {
        if (_isFeatureDisabled) return false;
        const chatFull = document.querySelector('.chat-full');
        const chatContacts = chatFull?.querySelector('.chat-contacts');
        const contactList = chatContacts?.querySelector('.contact-list');
        if (!chatFull || !chatContacts || !contactList) return false;

        const rail = ensureRailElement();
        const effPos = getEffectivePosition();

        chatFull.classList.add('fxn-cf-enabled');
        chatFull.classList.remove('fxn-cf-pos-left', 'fxn-cf-pos-top');
        chatFull.classList.add(`fxn-cf-pos-${effPos}`);

        rail.dataset.pos = effPos;

        if (effPos === 'top') {
            const header = chatContacts.querySelector('.chat-full-header');
            if (header) {
                if (rail.previousElementSibling !== header) {
                    header.insertAdjacentElement('afterend', rail);
                }
            } else if (rail.parentElement !== chatContacts || chatContacts.firstElementChild !== rail) {
                chatContacts.insertBefore(rail, contactList);
            }
        } else {
            if (rail.parentElement !== chatFull || chatFull.firstElementChild !== rail) {
                chatFull.insertBefore(rail, chatFull.firstChild);
            }
        }
        return true;
    }

    function renderRail() {
        if (_isFeatureDisabled) return;
        if (!mountRail()) return;
        const rail = ensureRailElement();
        const enabled = getEnabledFolders();
        if (!enabled.some(f => f.id === activeFolderId)) {
            setActiveFolderId(enabled[0].id);
        }

        const tabsHtml = enabled.map(f => {
            const isActive = f.id === activeFolderId;
            const orderTab = isOrderRule(f.rule);
            const colorStyle = f.color ? ` style="--fxn-cf-folder-color:${escapeHtml(f.color)};"` : '';
            return `
                <button type="button"
                        class="fxn-cf-tab${isActive ? ' active' : ''}${orderTab ? ' is-order-tab' : ''}"
                        role="tab"
                        draggable="true"
                        aria-selected="${isActive ? 'true' : 'false'}"
                        data-folder-id="${escapeHtml(f.id)}"
                        data-folder-rule="${escapeHtml(f.rule)}"
                        title="${escapeHtml(f.name)} — ПКМ для редактирования, перетащите для перемещения"${colorStyle}>
                    <span class="fxn-cf-glyph" aria-hidden="true">${escapeHtml(f.icon)}</span>
                    <span class="fxn-cf-lbl">${escapeHtml(f.name)}</span>
                    <span class="fxn-cf-badge" data-badge-for="${escapeHtml(f.id)}" hidden></span>
                </button>
            `;
        }).join('');

        rail.innerHTML = `
            <div class="fxn-cf-list" role="tablist" aria-label="Папки">${tabsHtml}</div>
            <div class="fxn-cf-foot">
                <button type="button" class="fxn-cf-add-btn" title="Создать папку" aria-label="Создать папку">${SVG_PLUS}</button>
            </div>
        `;

        rail.querySelectorAll('.fxn-cf-tab').forEach(btn => {
            const fid = btn.dataset.folderId;

            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!fid || fid === activeFolderId) return;
                setActiveFolderId(fid);
                rail.querySelectorAll('.fxn-cf-tab').forEach(b => {
                    const active = b.dataset.folderId === activeFolderId;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-selected', active ? 'true' : 'false');
                });
                const list = document.querySelector('.chat-full .contact-list');
                if (list) list.scrollTop = 0;
                applyActiveFolderFilter();
            });

            btn.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const folder = config.folders.find(f => f.id === fid);
                if (!folder) return;
                openFolderContextMenu(folder, e.clientX, e.clientY);
            });

            // Drag & Drop: reorder folder tabs OR drop chat onto custom folder
            btn.addEventListener('dragstart', (e) => {
                closeContextMenu();
                _draggedFolderId = fid;
                _draggedChatId = null;
                btn.classList.add('is-dragging');
                rail.classList.add('is-reordering');
                try {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/foxen-folder-id', fid);
                } catch (_) {}
            });

            btn.addEventListener('dragend', () => {
                _draggedFolderId = null;
                btn.classList.remove('is-dragging');
                rail.classList.remove('is-reordering');
                clearDropIndicators();
            });

            btn.addEventListener('dragover', (e) => {
                if (_draggedFolderId) {
                    if (_draggedFolderId === fid) return;
                    e.preventDefault();
                    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                    const rect = btn.getBoundingClientRect();
                    const isTop = rail.dataset.pos === 'top';
                    const isAfter = isTop
                        ? (e.clientX > rect.left + rect.width / 2)
                        : (e.clientY > rect.top + rect.height / 2);
                    clearDropIndicators();
                    btn.classList.add(isAfter ? 'is-drop-after' : 'is-drop-before');
                    return;
                }
                if (_draggedChatId) {
                    const folder = config.folders.find(f => f.id === fid);
                    if (!folder || folder.kind === 'builtin') return;
                    e.preventDefault();
                    clearDropIndicators();
                    btn.classList.add('is-dragover');
                }
            });

            btn.addEventListener('dragleave', () => {
                btn.classList.remove('is-drop-before', 'is-drop-after', 'is-dragover');
            });

            btn.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();

                const fromFolderId = _draggedFolderId || e.dataTransfer?.getData('text/foxen-folder-id');
                if (fromFolderId) {
                    const isAfter = btn.classList.contains('is-drop-after');
                    _draggedFolderId = null;
                    rail.classList.remove('is-reordering');
                    clearDropIndicators();
                    if (fromFolderId === fid) return;
                    config.folders = reorderFolders(config.folders, fromFolderId, fid, isAfter);
                    saveConfig();
                    renderRail();
                    return;
                }

                clearDropIndicators();
                const chatId = _draggedChatId || e.dataTransfer?.getData('text/foxen-chat-id');
                _draggedChatId = null;
                if (!chatId) return;
                const folder = config.folders.find(f => f.id === fid);
                if (!folder || folder.kind === 'builtin') return;
                if (!folder.chatIds.includes(chatId)) {
                    folder.chatIds.push(chatId);
                    folder.excludedChatIds = folder.excludedChatIds.filter(x => x !== chatId);
                    saveConfig();
                    syncRailAndFilter();
                    if (typeof showNotification === 'function') {
                        showNotification(`Чат добавлен в «${folder.name}»`, false);
                    }
                }
            });
        });

        rail.querySelector('.fxn-cf-add-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openFolderModal({ create: true });
        });

        updateCountersAndFilter();
        syncEarlyFoldersCache();
    }

    function syncOrderPillOnContact(item, orders) {
        const nameEl = item.querySelector('.media-user-name');
        if (!nameEl) return;
        const existing = nameEl.querySelector('.fxn-cf-order-pill');
        if (!config.layout.showOrderDot || !orders.length) {
            if (existing) existing.remove();
            return;
        }
        const tooltip = orders.map(o => {
            const roleLbl = o.role === 'purchase' ? 'Покупка' : 'Продажа';
            const idPart = o.orderId ? `#${o.orderId}` : 'Новый заказ';
            const pricePart = o.price ? ` · ${o.price}` : '';
            return `${roleLbl} ${idPart}${pricePart}`;
        }).join('\n');

        const pill = existing || document.createElement('span');
        pill.className = 'fxn-cf-order-pill';
        pill.title = `Неподтверждённые заказы:\n${tooltip}`;
        pill.textContent = orders.length > 1 ? String(orders.length) : '';
        if (!existing) nameEl.appendChild(pill);
    }

    function renderEmptyState(contactList, folder, totalContacts) {
        const existing = contactList.querySelector('.fxn-cf-empty');
        if (existing) existing.remove();

        const wrap = document.createElement('div');
        wrap.className = 'fxn-cf-empty';

        let sym = folder.icon || '◇';
        let title = 'В папке пока пусто';
        let desc = 'Перетащите чат на папку или нажмите ПКМ по контакту';
        let actionBtn = '';

        if (totalContacts === 0) {
            sym = '○';
            title = 'Диалогов пока нет';
            desc = 'Как только появится переписка, она отобразится здесь';
        } else if (isOrderRule(folder.rule)) {
            if (ordersLoading) {
                sym = '◷';
                title = 'Проверяем заказы…';
                desc = 'Загружаем неподтверждённые сделки с FunPay';
            } else if (ordersError) {
                sym = '!';
                title = 'Не удалось загрузить заказы';
                desc = 'Проверьте соединение и попробуйте снова';
                actionBtn = '<button type="button" class="fxn-cf-empty-btn" data-cf-action="retry-orders">Повторить</button>';
            } else {
                sym = '✓';
                title = 'Нет неподтверждённых заказов';
                desc = 'Все сделки подтверждены или завершены';
                actionBtn = '<button type="button" class="fxn-cf-empty-btn" data-cf-action="retry-orders">Обновить</button>';
            }
        } else if (folder.rule === 'unread') {
            sym = '✓';
            title = 'Всё прочитано';
            desc = 'Новых непрочитанных сообщений нет';
        } else if (folder.rule === 'pinned') {
            sym = '★';
            title = 'Нет закреплённых чатов';
            desc = 'Закрепите диалог через меню чата';
        } else if (folder.rule === 'marked' || folder.rule === 'status') {
            sym = '◈';
            title = 'Нет чатов с меткой';
            desc = 'Назначьте метку клиенту через меню чата';
        } else if (folder.kind === 'custom') {
            actionBtn = '<button type="button" class="fxn-cf-empty-btn" data-cf-action="edit-folder">Редактировать папку</button>';
        }

        const showAllBtn = folder.id !== 'all'
            ? '<button type="button" class="fxn-cf-empty-btn is-ghost" data-cf-action="show-all">Показать все</button>'
            : '';

        wrap.innerHTML = `
            <div class="fxn-cf-empty-sym" aria-hidden="true">${escapeHtml(sym)}</div>
            <div class="fxn-cf-empty-title">${escapeHtml(title)}</div>
            <div class="fxn-cf-empty-desc">${escapeHtml(desc)}</div>
            ${(actionBtn || showAllBtn) ? `<div class="fxn-cf-empty-actions">${actionBtn}${showAllBtn}</div>` : ''}
        `;

        wrap.querySelector('[data-cf-action="retry-orders"]')?.addEventListener('click', () => refreshUnconfirmedOrders(true));
        wrap.querySelector('[data-cf-action="edit-folder"]')?.addEventListener('click', () => openFolderModal({ editFolderId: folder.id }));
        wrap.querySelector('[data-cf-action="show-all"]')?.addEventListener('click', () => {
            setActiveFolderId('all');
            renderRail();
        });

        contactList.appendChild(wrap);
    }

    function updateCountersAndFilter() {
        const contactList = document.querySelector('.chat-full .contact-list');
        if (!contactList) return;
        const items = Array.from(contactList.querySelectorAll('a.contact-item'));
        const enabled = getEnabledFolders();
        const activeFolder = enabled.find(f => f.id === activeFolderId) || enabled[0];

        const counts = new Map();
        for (const f of enabled) counts.set(f.id, 0);

        let visibleCount = 0;
        let previewSig = '';

        for (const item of items) {
            const orders = getContactUnconfirmedOrders(item);
            syncOrderPillOnContact(item, orders);
            previewSig += `${getContactId(item)}:${getContactMessageText(item).slice(0, 42)}|`;

            for (const f of enabled) {
                if (contactMatchesFolder(item, f)) {
                    if (isOrderRule(f.rule) || isContactUnread(item)) {
                        counts.set(f.id, (counts.get(f.id) || 0) + 1);
                    }
                }
            }

            const matchesActive = contactMatchesFolder(item, activeFolder);
            item.classList.toggle('fxn-cf-hidden', !matchesActive);
            if (matchesActive) visibleCount += 1;
        }

        if (_railEl) {
            for (const f of enabled) {
                const escapedId = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(f.id) : f.id;
                const badge = _railEl.querySelector(`[data-badge-for="${escapedId}"]`);
                if (!badge) continue;
                const val = counts.get(f.id) || 0;
                const orderRule = isOrderRule(f.rule);
                if (!config.layout.showCounters || val <= 0) {
                    badge.hidden = true;
                    badge.textContent = '';
                    badge.classList.remove('is-orders');
                } else {
                    badge.hidden = false;
                    badge.textContent = val > 99 ? '99+' : String(val);
                    badge.classList.toggle('is-orders', orderRule);
                }
            }
        }

        const existingEmpty = contactList.querySelector('.fxn-cf-empty');
        if (visibleCount === 0) {
            renderEmptyState(contactList, activeFolder, items.length);
        } else if (existingEmpty) {
            existingEmpty.remove();
        }

        if (_lastPreviewSignature && previewSig !== _lastPreviewSignature) {
            if (/оплатил заказ|подтвердил|вернул|has paid|confirmed|refunded/i.test(previewSig)) {
                if (_ordersHeuristicTimer) clearTimeout(_ordersHeuristicTimer);
                _ordersHeuristicTimer = setTimeout(() => {
                    _ordersHeuristicTimer = null;
                    refreshUnconfirmedOrders(true);
                }, 2000);
            }
        }
        _lastPreviewSignature = previewSig;
        const cfRoot = contactList.closest?.('.chat-full') || document.querySelector('.chat-full');
        if (cfRoot) cfRoot.classList.add('fxn-cf-filtered');
        const earlyCfStyle = document.getElementById('fxn-cf-early-style');
        if (earlyCfStyle) earlyCfStyle.remove();
    }

    function applyActiveFolderFilter() {
        updateCountersAndFilter();
        syncEarlyFoldersCache();
    }

    function syncRailAndFilter() {
        renderRail();
    }

    // ── Context Menus (ПКМ) ──────────────────────────────────────────────────
    function closeContextMenu() {
        if (_ctxMenuEl) {
            _ctxMenuEl.remove();
            _ctxMenuEl = null;
        }
    }

    function positionContextMenu(menu, clientX, clientY) {
        document.body.appendChild(menu);
        _ctxMenuEl = menu;
        const rect = menu.getBoundingClientRect();
        const x = Math.max(8, Math.min(clientX, window.innerWidth - rect.width - 8));
        const y = Math.max(8, Math.min(clientY, window.innerHeight - rect.height - 8));
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    function openFolderContextMenu(folder, clientX, clientY) {
        closeContextMenu();
        const menu = document.createElement('div');
        menu.id = 'fxnCfContextMenu';
        menu.className = 'fxn-cf-ctx';

        const hiddenBuiltins = config.folders.filter(f => f.kind === 'builtin' && !f.enabled && f.id !== 'all');
        const restoreHtml = hiddenBuiltins.length
            ? `
                <div class="fxn-cf-ctx-sec">
                    <div class="fxn-cf-ctx-sec-title">Показать скрытые</div>
                    ${hiddenBuiltins.map(hb => `
                        <button type="button" class="fxn-cf-ctx-item" data-ctx-restore="${escapeHtml(hb.id)}">
                            <span class="fxn-cf-ctx-sym">${escapeHtml(hb.icon)}</span>
                            <span class="fxn-cf-ctx-lbl">${escapeHtml(hb.name)}</span>
                            <span class="fxn-cf-ctx-end">${SVG_PLUS}</span>
                        </button>
                    `).join('')}
                </div>
            `
            : '';

        const canHide = folder.kind === 'builtin' && folder.id !== 'all';
        const canDelete = folder.kind === 'custom';

        menu.innerHTML = `
            <div class="fxn-cf-ctx-head">
                <span class="fxn-cf-ctx-sym is-lg"${folder.color ? ` style="color:${escapeHtml(folder.color)};"` : ''}>${escapeHtml(folder.icon)}</span>
                <div class="fxn-cf-ctx-head-meta">
                    <span class="fxn-cf-ctx-name">${escapeHtml(folder.name)}</span>
                    <span class="fxn-cf-ctx-sub">${escapeHtml(RULE_LABELS[folder.rule] || 'Папка')}</span>
                </div>
            </div>
            <div class="fxn-cf-ctx-sec">
                <button type="button" class="fxn-cf-ctx-item" data-ctx-action="edit">
                    <span class="fxn-cf-ctx-ico">${SVG_EDIT}</span>
                    <span>Редактировать</span>
                </button>
                ${isOrderRule(folder.rule) ? `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-action="refresh">
                        <span class="fxn-cf-ctx-ico">${SVG_REFRESH}</span>
                        <span>Обновить заказы</span>
                    </button>
                ` : ''}
                ${canHide ? `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-action="hide">
                        <span class="fxn-cf-ctx-ico">${SVG_HIDE}</span>
                        <span>Скрыть папку</span>
                    </button>
                ` : ''}
                ${canDelete ? `
                    <button type="button" class="fxn-cf-ctx-item is-danger" data-ctx-action="delete">
                        <span class="fxn-cf-ctx-ico">${SVG_TRASH}</span>
                        <span>Удалить папку</span>
                    </button>
                ` : ''}
            </div>
            ${restoreHtml}
        `;

        menu.querySelector('[data-ctx-action="edit"]')?.addEventListener('click', () => {
            closeContextMenu();
            openFolderModal({ editFolderId: folder.id });
        });
        menu.querySelector('[data-ctx-action="refresh"]')?.addEventListener('click', () => {
            closeContextMenu();
            refreshUnconfirmedOrders(true);
        });
        menu.querySelector('[data-ctx-action="hide"]')?.addEventListener('click', () => {
            closeContextMenu();
            folder.enabled = false;
            if (activeFolderId === folder.id) setActiveFolderId('all');
            saveConfig();
            syncRailAndFilter();
        });
        menu.querySelector('[data-ctx-action="delete"]')?.addEventListener('click', () => {
            closeContextMenu();
            config.folders = config.folders.filter(f => f.id !== folder.id);
            if (activeFolderId === folder.id) setActiveFolderId('all');
            saveConfig();
            syncRailAndFilter();
        });
        menu.querySelectorAll('[data-ctx-restore]').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = config.folders.find(f => f.id === btn.dataset.ctxRestore);
                if (target) {
                    target.enabled = true;
                    saveConfig();
                    syncRailAndFilter();
                }
                closeContextMenu();
            });
        });

        positionContextMenu(menu, clientX, clientY);
    }

    function openRailBgContextMenu(clientX, clientY) {
        if (_isFeatureDisabled) return;
        closeContextMenu();
        const hiddenBuiltins = config.folders.filter(f => f.kind === 'builtin' && !f.enabled && f.id !== 'all');
        const menu = document.createElement('div');
        menu.id = 'fxnCfContextMenu';
        menu.className = 'fxn-cf-ctx';

        const restoreHtml = hiddenBuiltins.length
            ? `
                <div class="fxn-cf-ctx-sec">
                    <div class="fxn-cf-ctx-sec-title">Показать скрытые</div>
                    ${hiddenBuiltins.map(hb => `
                        <button type="button" class="fxn-cf-ctx-item" data-ctx-restore="${escapeHtml(hb.id)}">
                            <span class="fxn-cf-ctx-sym">${escapeHtml(hb.icon)}</span>
                            <span class="fxn-cf-ctx-lbl">${escapeHtml(hb.name)}</span>
                            <span class="fxn-cf-ctx-end">${SVG_PLUS}</span>
                        </button>
                    `).join('')}
                </div>
            `
            : '';

        menu.innerHTML = `
            <div class="fxn-cf-ctx-sec">
                <button type="button" class="fxn-cf-ctx-item" data-ctx-action="create">
                    <span class="fxn-cf-ctx-ico">${SVG_PLUS}</span>
                    <span>Создать папку</span>
                </button>
                <button type="button" class="fxn-cf-ctx-item" data-ctx-action="refresh">
                    <span class="fxn-cf-ctx-ico">${SVG_REFRESH}</span>
                    <span>Обновить заказы</span>
                </button>
            </div>
            ${restoreHtml}
        `;

        menu.querySelector('[data-ctx-action="create"]')?.addEventListener('click', () => {
            closeContextMenu();
            openFolderModal({ create: true });
        });
        menu.querySelector('[data-ctx-action="refresh"]')?.addEventListener('click', () => {
            closeContextMenu();
            refreshUnconfirmedOrders(true);
        });
        menu.querySelectorAll('[data-ctx-restore]').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = config.folders.find(f => f.id === btn.dataset.ctxRestore);
                if (target) {
                    target.enabled = true;
                    saveConfig();
                    syncRailAndFilter();
                }
                closeContextMenu();
            });
        });

        positionContextMenu(menu, clientX, clientY);
    }

    function openContactContextMenu(contactItem, clientX, clientY) {
        closeContextMenu();
        const notesApi = window.__fxnChatNotesApi || null;
        notesApi?.closePopover?.();
        const chatId = getContactId(contactItem);
        if (!chatId) return;
        const username = getContactUsername(contactItem) || 'Чат';
        const orders = getContactUnconfirmedOrders(contactItem);
        const customFolders = config.folders.filter(f => f.kind === 'custom');

        const pinned = notesApi
            ? Boolean(notesApi.isPinned(chatId))
            : Boolean(Object.prototype.hasOwnProperty.call(_pinnedChats, chatId));
        const curStatus = notesApi
            ? notesApi.getUserStatus(chatId)
            : (_userStatuses[chatId] || null);
        const labels = Array.isArray(notesApi ? notesApi.getLabels() : _customLabels)
            ? (notesApi ? notesApi.getLabels() : _customLabels)
            : [];
        const canHide = typeof window.fxnHideDialog === 'function';

        const menu = document.createElement('div');
        menu.id = 'fxnChatContactMenu';
        menu.className = 'fxn-cf-ctx';

        const orderLinksHtml = orders.filter(o => o.orderId).slice(0, 3).map(o => `
            <a class="fxn-cf-ctx-item is-order-link" href="https://funpay.com/orders/${encodeURIComponent(o.orderId)}/" target="_blank" rel="noopener">
                <span class="fxn-cf-ctx-ico">${SVG_ORDER}</span>
                <span>Заказ #${escapeHtml(o.orderId)}</span>
            </a>
        `).join('');

        const labelItemsHtml = labels.map((lbl, idx) => {
            const isActive = Boolean(curStatus && curStatus.name === lbl.name && curStatus.color === lbl.color);
            return `
                <button type="button" class="fxn-cf-ctx-item${isActive ? ' active is-active' : ''}" data-ctx-label-idx="${idx}">
                    <span class="fxn-cf-ctx-dot" style="background:${escapeHtml(lbl.color || '#94a3b8')};"></span>
                    <span class="fxn-cf-ctx-lbl">${escapeHtml(lbl.name || 'Метка')}</span>
                    ${isActive ? `<span class="fxn-cf-ctx-end is-checked">${SVG_CHECK}</span>` : ''}
                </button>
            `;
        }).join('');

        const activeFolder = config.folders.find(f => f.id === activeFolderId) || null;
        const isInCustomView = Boolean(activeFolder && activeFolder.kind === 'custom' && contactMatchesFolder(contactItem, activeFolder));
        const memberCustomIds = customFolders.filter(f => f.chatIds.includes(chatId)).map(f => f.id);
        const otherCustomFolders = isInCustomView ? customFolders.filter(f => f.id !== activeFolder.id) : [];

        const foldersSectionHtml = !_isFeatureDisabled ? (isInCustomView ? `
            <div class="fxn-cf-ctx-sec">
                <div class="fxn-cf-ctx-sec-title">${otherCustomFolders.length ? `Перенести из «${escapeHtml(activeFolder.name)}»` : 'Папки'}</div>
                ${otherCustomFolders.map(f => `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-move-folder="${escapeHtml(f.id)}">
                        <span class="fxn-cf-ctx-sym"${f.color ? ` style="color:${escapeHtml(f.color)};"` : ''}>${escapeHtml(f.icon)}</span>
                        <span class="fxn-cf-ctx-lbl">${escapeHtml(f.name)}</span>
                        <span class="fxn-cf-ctx-end">${SVG_ARROW_RIGHT}</span>
                    </button>
                `).join('')}
                <button type="button" class="fxn-cf-ctx-item is-danger" data-ctx-remove-active-folder="1">
                    <span class="fxn-cf-ctx-ico">${SVG_CLOSE}</span>
                    <span class="fxn-cf-ctx-lbl">Убрать из «${escapeHtml(activeFolder.name)}»</span>
                </button>
                <button type="button" class="fxn-cf-ctx-item" data-ctx-action="create">
                    <span class="fxn-cf-ctx-ico">${SVG_PLUS}</span>
                    <span>Новая папка с этим чатом</span>
                </button>
                <div class="fxn-cf-ctx-hint">Можно перетащить чат на папку слева</div>
            </div>
        ` : `
            <div class="fxn-cf-ctx-sec">
                <div class="fxn-cf-ctx-sec-title">Папки</div>
                ${customFolders.length
                    ? customFolders.map(f => {
                        const inFolder = f.chatIds.includes(chatId);
                        const canMoveHere = !inFolder && memberCustomIds.length > 0;
                        return `
                            <div class="fxn-cf-ctx-folder-row">
                                <button type="button" class="fxn-cf-ctx-item${inFolder ? ' active is-active' : ''}" data-ctx-folder="${escapeHtml(f.id)}">
                                    <span class="fxn-cf-ctx-sym"${f.color ? ` style="color:${escapeHtml(f.color)};"` : ''}>${escapeHtml(f.icon)}</span>
                                    <span class="fxn-cf-ctx-lbl">${escapeHtml(f.name)}</span>
                                    <span class="fxn-cf-ctx-end${inFolder ? ' is-checked' : ''}">${inFolder ? SVG_CHECK : SVG_PLUS}</span>
                                </button>
                                ${canMoveHere ? `
                                    <button type="button" class="fxn-cf-ctx-move-btn" data-ctx-move-folder="${escapeHtml(f.id)}" title="Перенести сюда (убрать из текущих папок)" aria-label="Перенести в ${escapeHtml(f.name)}">${SVG_ARROW_RIGHT}</button>
                                ` : ''}
                            </div>
                        `;
                    }).join('')
                    : '<div class="fxn-cf-ctx-muted">Личных папок пока нет</div>'}
                <button type="button" class="fxn-cf-ctx-item" data-ctx-action="create">
                    <span class="fxn-cf-ctx-ico">${SVG_PLUS}</span>
                    <span>Новая папка с этим чатом</span>
                </button>
                <div class="fxn-cf-ctx-hint">Можно перетащить чат на папку слева</div>
            </div>
        `) : '';

        menu.innerHTML = `
            <div class="fxn-cf-ctx-head">
                <span class="fxn-cf-ctx-name">${escapeHtml(username)}</span>
                ${orders.length ? `<span class="fxn-cf-ctx-pill">${orders.length} ${orders.length === 1 ? 'заказ' : 'заказа'}</span>` : ''}
            </div>
            <div class="fxn-cf-ctx-sec">
                <div class="fxn-cf-ctx-sec-title">Действия</div>
                <button type="button" class="fxn-cf-ctx-item${pinned ? ' active is-active' : ''}" data-ctx-action="pin">
                    <span class="fxn-cf-ctx-ico">${SVG_PIN}</span>
                    <span class="fxn-cf-ctx-lbl">${pinned ? 'Открепить чат' : 'Закрепить чат'}</span>
                    ${pinned ? `<span class="fxn-cf-ctx-end is-checked">${SVG_CHECK}</span>` : ''}
                </button>
                ${canHide ? `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-action="hide">
                        <span class="fxn-cf-ctx-ico">${SVG_HIDE}</span>
                        <span class="fxn-cf-ctx-lbl">Скрыть из списка</span>
                    </button>
                ` : ''}
            </div>
            ${orderLinksHtml ? `<div class="fxn-cf-ctx-sec"><div class="fxn-cf-ctx-sec-title">Неподтверждённые заказы</div>${orderLinksHtml}</div>` : ''}
            <div class="fxn-cf-ctx-sec">
                <div class="fxn-cf-ctx-sec-title">Метка</div>
                ${labelItemsHtml}
                ${curStatus ? `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-action="clear-label">
                        <span class="fxn-cf-ctx-ico">${SVG_LABEL_OFF}</span>
                        <span class="fxn-cf-ctx-lbl">Убрать метку</span>
                    </button>
                ` : ''}
                ${notesApi ? `
                    <button type="button" class="fxn-cf-ctx-item" data-ctx-action="manage-labels">
                        <span class="fxn-cf-ctx-ico">${SVG_SETTINGS}</span>
                        <span class="fxn-cf-ctx-lbl">Управление метками</span>
                    </button>
                ` : ''}
            </div>
            ${foldersSectionHtml}
        `;

        menu.querySelector('[data-ctx-action="pin"]')?.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (notesApi && typeof notesApi.togglePin === 'function') {
                notesApi.togglePin(chatId);
            } else {
                const nextPinned = { ..._pinnedChats };
                if (Object.prototype.hasOwnProperty.call(nextPinned, chatId)) {
                    delete nextPinned[chatId];
                } else {
                    nextPinned[chatId] = Date.now();
                }
                _pinnedChats = nextPinned;
                try {
                    const st = getExtStorage();
                    if (st) await Promise.resolve(st.set({ foxenPinnedChats: nextPinned }));
                } catch (_) {}
                if (!_isFeatureDisabled) syncRailAndFilter();
            }
            closeContextMenu();
        });

        menu.querySelector('[data-ctx-action="hide"]')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeContextMenu();
            if (typeof window.fxnHideDialog === 'function') {
                window.fxnHideDialog(chatId);
            }
        });

        menu.querySelectorAll('[data-ctx-label-idx]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const idx = parseInt(btn.dataset.ctxLabelIdx, 10);
                const lbl = labels[idx];
                if (lbl && notesApi && typeof notesApi.setUserStatus === 'function') {
                    const isSame = Boolean(curStatus && curStatus.name === lbl.name && curStatus.color === lbl.color);
                    notesApi.setUserStatus(chatId, isSame ? null : { name: lbl.name, color: lbl.color });
                }
                closeContextMenu();
            });
        });

        menu.querySelector('[data-ctx-action="clear-label"]')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            notesApi?.setUserStatus?.(chatId, null);
            closeContextMenu();
        });

        menu.querySelector('[data-ctx-action="manage-labels"]')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeContextMenu();
            notesApi?.openLabelManager?.();
        });

        menu.querySelectorAll('[data-ctx-move-folder]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const targetId = btn.dataset.ctxMoveFolder;
                const srcIds = isInCustomView ? [activeFolder.id] : memberCustomIds;
                const res = moveChatToFolder(config.folders, chatId, targetId, srcIds);
                if (res.ok) {
                    saveConfig();
                    syncRailAndFilter();
                    pulseDropSuccess(targetId);
                    if (typeof showNotification === 'function') {
                        const msg = res.removedFromNames.length === 1
                            ? `Чат перенесён: «${res.removedFromNames[0]}» → «${res.targetName}»`
                            : `Чат перенесён в «${res.targetName}»`;
                        showNotification(msg, false);
                    }
                }
                closeContextMenu();
            });
        });

        menu.querySelector('[data-ctx-remove-active-folder]')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isInCustomView && activeFolder) {
                const res = removeChatFromFolder(config.folders, chatId, activeFolder.id);
                if (res.ok) {
                    saveConfig();
                    syncRailAndFilter();
                    if (typeof showNotification === 'function') {
                        showNotification(`Чат убран из «${res.folderName}»`, false);
                    }
                }
            }
            closeContextMenu();
        });

        menu.querySelectorAll('[data-ctx-folder]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const folder = config.folders.find(f => f.id === btn.dataset.ctxFolder);
                if (!folder) return;
                const idx = folder.chatIds.indexOf(chatId);
                if (idx >= 0) {
                    folder.chatIds.splice(idx, 1);
                } else {
                    folder.chatIds.push(chatId);
                    folder.excludedChatIds = folder.excludedChatIds.filter(x => x !== chatId);
                }
                saveConfig();
                syncRailAndFilter();
                closeContextMenu();
            });
        });

        menu.querySelector('[data-ctx-action="create"]')?.addEventListener('click', () => {
            closeContextMenu();
            openFolderModal({ createWithChatId: chatId });
        });

        positionContextMenu(menu, clientX, clientY);
    }

    // ── Compact Create / Edit Folder Modal ───────────────────────────────────
    function closeFolderModal() {
        document.body?.classList?.remove('fxn-cf-modal-open');
        if (_editorOverlayEl) {
            _editorOverlayEl.remove();
            _editorOverlayEl = null;
        }
    }

    function openFolderModal(opts = {}) {
        closeFolderModal();

        let editingFolder = null;
        let isCreating = false;
        let draft = null;
        let chatSearch = '';

        if (opts.editFolderId) {
            const target = config.folders.find(f => f.id === opts.editFolderId);
            if (target) {
                editingFolder = target;
                draft = { ...target, chatIds: [...target.chatIds], excludedChatIds: [...target.excludedChatIds] };
            }
        }
        if (!draft) {
            isCreating = true;
            draft = {
                id: 'cf_' + Date.now(),
                kind: 'custom',
                name: '',
                icon: '❖',
                enabled: true,
                rule: 'manual',
                chatIds: opts.createWithChatId ? [String(opts.createWithChatId)] : [],
                excludedChatIds: [],
                color: null,
                statusName: _customLabels[0]?.name || '',
                keyword: '',
                includeUnreadOnly: false
            };
        }

        const overlay = document.createElement('div');
        overlay.id = 'fxnCfEditorOverlay';
        overlay.className = 'fxn-cf-overlay';

        const modal = document.createElement('div');
        modal.className = 'fxn-cf-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        overlay.appendChild(modal);

        document.body.classList.add('fxn-cf-modal-open');
        document.body.appendChild(overlay);
        _editorOverlayEl = overlay;

        const collectContactsForPicker = () => {
            const list = [];
            document.querySelectorAll('.chat-full .contact-list a.contact-item').forEach(item => {
                const id = getContactId(item);
                if (!id) return;
                const avatarEl = item.querySelector('.avatar-photo');
                const avatarBg = avatarEl?.style?.backgroundImage || '';
                list.push({
                    id,
                    name: getContactUsername(item) || `Чат ${id}`,
                    avatarBg,
                    ordersCount: getContactUnconfirmedOrders(item).length
                });
            });
            return list;
        };

        const syncPreview = () => {
            const symEl = modal.querySelector('.fxn-cf-preview-sym');
            const nameEl = modal.querySelector('.fxn-cf-preview-name');
            const chip = modal.querySelector('.fxn-cf-preview-chip');
            if (symEl) symEl.textContent = draft.icon || '❖';
            if (nameEl) nameEl.textContent = (draft.name || '').trim() || 'Папка';
            if (chip) {
                if (draft.color) chip.style.setProperty('--fxn-cf-folder-color', draft.color);
                else chip.style.removeProperty('--fxn-cf-folder-color');
            }
        };

        const renderForm = () => {
            const isBuiltin = draft.kind === 'builtin';
            const symbolsHtml = FOLDER_SYMBOLS.map(sym => `
                <button type="button" class="fxn-cf-sym-btn${draft.icon === sym ? ' active' : ''}" data-pick-sym="${escapeHtml(sym)}" title="Символ ${escapeHtml(sym)}">${escapeHtml(sym)}</button>
            `).join('');

            const colorsHtml = FOLDER_COLORS.map(c => {
                const active = (draft.color || null) === c.value;
                const bg = c.value || 'var(--fxn-accent, #c026d3)';
                return `<button type="button" class="fxn-cf-color-dot${active ? ' active' : ''}" data-pick-color="${c.value || ''}" title="${escapeHtml(c.label)}" style="background:${bg};"></button>`;
            }).join('');

            const customRules = [
                ['manual', 'Выбранные чаты вручную'],
                ['unconfirmed_sales', 'Неподтверждённые продажи'],
                ['unconfirmed_purchases', 'Неподтверждённые покупки'],
                ['status', 'По метке клиента'],
                ['keyword', 'По ключевому слову']
            ];

            const ruleFieldHtml = isBuiltin ? '' : `
                <div class="fxn-cf-field">
                    <label class="fxn-cf-label" for="fxnCfRuleSelect">Правило отбора</label>
                    <select id="fxnCfRuleSelect" class="fxn-cf-input">
                        ${customRules.map(([val, lbl]) => `<option value="${val}"${draft.rule === val ? ' selected' : ''}>${lbl}</option>`).join('')}
                    </select>
                </div>
                ${draft.rule === 'status' ? `
                    <div class="fxn-cf-field">
                        <label class="fxn-cf-label" for="fxnCfStatusSelect">Метка клиента</label>
                        <select id="fxnCfStatusSelect" class="fxn-cf-input">
                            ${_customLabels.length
                                ? _customLabels.map(l => `<option value="${escapeHtml(l.name)}"${draft.statusName === l.name ? ' selected' : ''}>${escapeHtml(l.name)}</option>`).join('')
                                : '<option value="">Нет созданных меток</option>'}
                        </select>
                    </div>
                ` : ''}
                ${draft.rule === 'keyword' ? `
                    <div class="fxn-cf-field">
                        <label class="fxn-cf-label" for="fxnCfKeywordInput">Ключевое слово</label>
                        <input type="text" id="fxnCfKeywordInput" class="fxn-cf-input" maxlength="48" placeholder="Например: discord, awp" value="${escapeHtml(draft.keyword || '')}">
                    </div>
                ` : ''}
            `;

            const contacts = collectContactsForPicker();
            const q = normalizeName(chatSearch);
            const filteredContacts = q ? contacts.filter(c => normalizeName(c.name).includes(q)) : contacts;
            const pickerHtml = isBuiltin ? '' : `
                <div class="fxn-cf-field">
                    <div class="fxn-cf-label-row">
                        <label class="fxn-cf-label">Чаты в папке (${draft.chatIds.length})</label>
                        <input type="search" id="fxnCfChatSearch" class="fxn-cf-mini-search" placeholder="Поиск" value="${escapeHtml(chatSearch)}">
                    </div>
                    <div class="fxn-cf-chat-picker">
                        ${filteredContacts.length
                            ? filteredContacts.map(c => {
                                const checked = draft.chatIds.includes(c.id);
                                return `
                                    <label class="fxn-cf-pick-row">
                                        <input type="checkbox" data-pick-chat="${escapeHtml(c.id)}" ${checked ? 'checked' : ''}>
                                        <span class="fxn-cf-pick-ava" style="${escapeHtml(c.avatarBg ? `background-image:${c.avatarBg};` : '')}"></span>
                                        <span class="fxn-cf-pick-name">${escapeHtml(c.name)}</span>
                                        ${c.ordersCount ? `<span class="fxn-cf-order-pill is-static">${c.ordersCount}</span>` : ''}
                                    </label>
                                `;
                            }).join('')
                            : '<div class="fxn-cf-ctx-muted">Контакты не найдены</div>'}
                    </div>
                </div>
            `;

            const titleText = isCreating ? 'Новая папка' : 'Редактировать папку';
            modal.innerHTML = `
                <div class="fxn-cf-modal-head">
                    <div class="fxn-cf-modal-title-wrap">
                        <span class="fxn-cf-preview-chip"${draft.color ? ` style="--fxn-cf-folder-color:${escapeHtml(draft.color)};"` : ''}>
                            <span class="fxn-cf-preview-sym">${escapeHtml(draft.icon || '❖')}</span>
                            <span class="fxn-cf-preview-name">${escapeHtml((draft.name || '').trim() || 'Папка')}</span>
                        </span>
                        <h3>${titleText}</h3>
                    </div>
                    <button type="button" class="fxn-cf-close-btn" id="fxnCfCloseBtn" aria-label="Закрыть">${SVG_CLOSE}</button>
                </div>
                <div class="fxn-cf-modal-body">
                    <div class="fxn-cf-name-row">
                        <div class="fxn-cf-field fxn-cf-name-field">
                            <label class="fxn-cf-label" for="fxnCfNameInput">Название</label>
                            <input type="text" id="fxnCfNameInput" class="fxn-cf-input" maxlength="20" placeholder="Например: VIP" value="${escapeHtml(draft.name)}">
                        </div>
                        <div class="fxn-cf-field fxn-cf-custom-sym-field">
                            <label class="fxn-cf-label" for="fxnCfCustomSym">Свой</label>
                            <input type="text" id="fxnCfCustomSym" class="fxn-cf-input fxn-cf-sym-input" maxlength="2" placeholder="❖" value="${escapeHtml(draft.icon || '')}">
                        </div>
                    </div>
                    <div class="fxn-cf-field">
                        <span class="fxn-cf-label">Символ</span>
                        <div class="fxn-cf-sym-grid">${symbolsHtml}</div>
                    </div>
                    <div class="fxn-cf-field">
                        <span class="fxn-cf-label">Цвет акцента</span>
                        <div class="fxn-cf-color-row">${colorsHtml}</div>
                    </div>
                    ${ruleFieldHtml}
                    ${!isBuiltin ? `
                        <label class="fxn-cf-check-line">
                            <input type="checkbox" id="fxnCfUnreadOnly" ${draft.includeUnreadOnly ? 'checked' : ''}>
                            <span>Только непрочитанные чаты</span>
                        </label>
                    ` : ''}
                    ${pickerHtml}
                </div>
                <div class="fxn-cf-form-foot">
                    ${(!isCreating && !isBuiltin) ? `<button type="button" class="fxn-cf-btn is-danger-ghost" id="fxnCfDeleteBtn">Удалить</button>` : '<span></span>'}
                    <div class="fxn-cf-form-foot-right">
                        <button type="button" class="fxn-cf-btn is-ghost" id="fxnCfCancelBtn">Отмена</button>
                        <button type="button" class="fxn-cf-btn is-primary" id="fxnCfSaveBtn">Сохранить</button>
                    </div>
                </div>
            `;

            modal.querySelector('#fxnCfCloseBtn')?.addEventListener('click', closeFolderModal);
            modal.querySelector('#fxnCfCancelBtn')?.addEventListener('click', closeFolderModal);

            modal.querySelector('#fxnCfNameInput')?.addEventListener('input', (e) => {
                draft.name = e.target.value;
                e.target.classList.remove('is-invalid');
                syncPreview();
            });

            const customSymInput = modal.querySelector('#fxnCfCustomSym');
            customSymInput?.addEventListener('input', (e) => {
                const val = Array.from(String(e.target.value || '').trim()).slice(0, 2).join('');
                draft.icon = val || '❖';
                modal.querySelectorAll('[data-pick-sym]').forEach(x => {
                    x.classList.toggle('active', x.dataset.pickSym === draft.icon);
                });
                syncPreview();
            });

            modal.querySelectorAll('[data-pick-sym]').forEach(btn => {
                btn.addEventListener('click', () => {
                    draft.icon = btn.dataset.pickSym;
                    if (customSymInput) customSymInput.value = draft.icon;
                    modal.querySelectorAll('[data-pick-sym]').forEach(x => x.classList.toggle('active', x === btn));
                    syncPreview();
                });
            });

            modal.querySelectorAll('[data-pick-color]').forEach(btn => {
                btn.addEventListener('click', () => {
                    draft.color = btn.dataset.pickColor || null;
                    modal.querySelectorAll('[data-pick-color]').forEach(x => x.classList.toggle('active', x === btn));
                    syncPreview();
                });
            });

            modal.querySelector('#fxnCfRuleSelect')?.addEventListener('change', (e) => {
                draft.rule = e.target.value;
                if (draft.rule === 'status' && !draft.statusName && _customLabels[0]) {
                    draft.statusName = _customLabels[0].name;
                }
                renderForm();
            });
            modal.querySelector('#fxnCfStatusSelect')?.addEventListener('change', (e) => { draft.statusName = e.target.value; });
            modal.querySelector('#fxnCfKeywordInput')?.addEventListener('input', (e) => { draft.keyword = e.target.value; });
            modal.querySelector('#fxnCfUnreadOnly')?.addEventListener('change', (e) => { draft.includeUnreadOnly = e.target.checked; });

            modal.querySelector('#fxnCfChatSearch')?.addEventListener('input', (e) => {
                chatSearch = e.target.value;
                const qPos = e.target.selectionStart || chatSearch.length;
                renderForm();
                const nextSearch = modal.querySelector('#fxnCfChatSearch');
                if (nextSearch) {
                    nextSearch.focus();
                    try { nextSearch.setSelectionRange(qPos, qPos); } catch (_) {}
                }
            });

            modal.querySelectorAll('[data-pick-chat]').forEach(cb => {
                cb.addEventListener('change', () => {
                    const cid = cb.dataset.pickChat;
                    if (cb.checked) {
                        if (!draft.chatIds.includes(cid)) draft.chatIds.push(cid);
                    } else {
                        draft.chatIds = draft.chatIds.filter(x => x !== cid);
                    }
                    const lbl = modal.querySelector('.fxn-cf-label-row .fxn-cf-label');
                    if (lbl) lbl.textContent = `Чаты в папке (${draft.chatIds.length})`;
                });
            });

            modal.querySelector('#fxnCfDeleteBtn')?.addEventListener('click', () => {
                if (!editingFolder || editingFolder.kind === 'builtin') return;
                config.folders = config.folders.filter(f => f.id !== editingFolder.id);
                if (activeFolderId === editingFolder.id) setActiveFolderId('all');
                saveConfig();
                syncRailAndFilter();
                closeFolderModal();
            });

            modal.querySelector('#fxnCfSaveBtn')?.addEventListener('click', () => {
                const name = String(draft.name || '').trim().slice(0, 20);
                if (!name) {
                    const inp = modal.querySelector('#fxnCfNameInput');
                    if (inp) { inp.classList.add('is-invalid'); inp.focus(); }
                    return;
                }
                draft.name = name;
                draft.icon = normalizeSymbol(draft.icon, '❖');
                const nf = normalizeFolder(draft);
                if (!nf) return;
                if (isCreating) {
                    config.folders.push(nf);
                    setActiveFolderId(nf.id);
                } else if (editingFolder) {
                    const idx = config.folders.findIndex(f => f.id === editingFolder.id);
                    if (idx >= 0) config.folders[idx] = nf;
                }
                saveConfig();
                syncRailAndFilter();
                closeFolderModal();
            });
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeFolderModal();
        });

        renderForm();
        modal.querySelector('#fxnCfNameInput')?.focus();
    }

    function startOrdersInterval() {
        if (_ordersInterval) clearInterval(_ordersInterval);
        _ordersInterval = setInterval(() => {
            if (!document.hidden && !_isFeatureDisabled) refreshUnconfirmedOrders(true);
        }, ORDERS_REFRESH_INTERVAL_MS);
    }

    function unmountFolders() {
        cleanupPointerDrag();
        closeContextMenu();
        closeFolderModal();
        if (_railEl) {
            _railEl.remove();
            _railEl = null;
        }
        const existingRail = document.getElementById('fxnChatFoldersRail');
        if (existingRail) existingRail.remove();

        const chatFull = document.querySelector('.chat-full');
        if (chatFull) {
            chatFull.classList.remove('fxn-cf-enabled', 'fxn-cf-pos-left', 'fxn-cf-pos-top', 'fxn-cf-filtered');
        }
        const earlyCfStyle = document.getElementById('fxn-cf-early-style');
        if (earlyCfStyle) earlyCfStyle.remove();
        syncEarlyFoldersCache();
        document.querySelectorAll('.chat-full .contact-item.fxn-cf-hidden, .contact-list .contact-item.fxn-cf-hidden').forEach(el => {
            el.classList.remove('fxn-cf-hidden');
        });
        document.querySelectorAll('.fxn-cf-empty, .fxn-cf-order-pill').forEach(el => el.remove());

        if (_contactObserver) {
            _contactObserver.disconnect();
            _contactObserver = null;
        }
        if (_contactMutTimer) {
            clearTimeout(_contactMutTimer);
            _contactMutTimer = null;
        }
        if (_ordersInterval) {
            clearInterval(_ordersInterval);
            _ordersInterval = null;
        }
        if (_ordersHeuristicTimer) {
            clearTimeout(_ordersHeuristicTimer);
            _ordersHeuristicTimer = null;
        }
    }

    // ── Event Wiring & Init ──────────────────────────────────────────────────
    function bindGlobalEvents() {
        if (_globalEventsBound) return;
        _globalEventsBound = true;

        document.addEventListener('click', (e) => {
            if (Date.now() < _suppressClickUntil) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            if (_ctxMenuEl && !_ctxMenuEl.contains(e.target)) closeContextMenu();
        }, true);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (_pointerDrag) {
                    if (_pointerDrag.active) _suppressClickUntil = Date.now() + 260;
                    cleanupPointerDrag();
                }
                closeContextMenu();
                closeFolderModal();
            }
        });

        window.addEventListener('scroll', (e) => {
            if (_ctxMenuEl && e && e.target instanceof Node && _ctxMenuEl.contains(e.target)) return;
            closeContextMenu();
        }, true);

        // Pointer-based Liquid Glass Drag & Drop for chats -> folder rail
        document.addEventListener('pointerdown', (e) => {
            if (_isFeatureDisabled || !_railEl) return;
            if (e.button !== 0 || e.pointerType === 'touch') return;
            if (e.target?.closest?.('button, input, .foxen-chat-dots, .fxn-cf-order-pill')) return;
            const item = e.target?.closest?.('.chat-full .contact-list a.contact-item');
            if (!item) return;
            const chatId = getContactId(item);
            if (!chatId) return;
            _pointerDrag = {
                item,
                chatId,
                username: getContactUsername(item) || 'Чат',
                avatarBg: extractContactAvatarBg(item),
                startX: e.clientX,
                startY: e.clientY,
                active: false,
                hoveredEl: null,
                hoveredTarget: null,
                hoveredAction: null
            };
        });

        window.addEventListener('pointermove', (e) => {
            if (!_pointerDrag) return;
            if (!_pointerDrag.active) {
                if (Math.hypot(e.clientX - _pointerDrag.startX, e.clientY - _pointerDrag.startY) < 7) return;
                _pointerDrag.active = true;
                closeContextMenu();
                window.__fxnChatNotesApi?.closePopover?.();
                document.body?.classList?.add('fxn-cf-chat-dragging');
                _pointerDrag.item.classList.add('is-fxn-dragging');
                if (_railEl) {
                    _railEl.classList.add('is-dragging-chat');
                    _railEl.querySelectorAll('.fxn-cf-tab').forEach(tab => {
                        const folder = config.folders.find(f => f.id === tab.dataset.folderId) || null;
                        const ev = evaluateChatDropAction({ el: tab, type: 'folder', folder }, _pointerDrag.chatId);
                        tab.setAttribute('data-drop-eligible', ev.eligible ? 'true' : 'false');
                    });
                    const addBtn = _railEl.querySelector('.fxn-cf-add-btn');
                    if (addBtn) {
                        addBtn.setAttribute('data-drop-eligible', 'true');
                    }
                }
                const ghost = document.createElement('div');
                ghost.id = 'fxnCfDragGhost';
                ghost.className = 'fxn-cf-drag-ghost';
                const initial = escapeHtml((_pointerDrag.username || 'Ч').charAt(0).toUpperCase());
                const avStyle = _pointerDrag.avatarBg ? ` style="background-image:${escapeHtml(_pointerDrag.avatarBg)};"` : '';
                ghost.innerHTML = `
                    <div class="fxn-cf-drag-ghost-av${_pointerDrag.avatarBg ? ' has-img' : ''}"${avStyle}>${_pointerDrag.avatarBg ? '' : initial}</div>
                    <div class="fxn-cf-drag-ghost-meta">
                        <div class="fxn-cf-drag-ghost-name">${escapeHtml(_pointerDrag.username)}</div>
                        <div class="fxn-cf-drag-ghost-badge">Перетащите в папку</div>
                    </div>
                `;
                document.body.appendChild(ghost);
                _dragGhostEl = ghost;
            }

            if (_dragGhostEl) {
                _dragGhostEl.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY - 22}px, 0)`;
            }

            const target = getDropTargetAtPoint(e.clientX, e.clientY);
            const evalRes = evaluateChatDropAction(target, _pointerDrag.chatId);
            if (_pointerDrag.hoveredEl && _pointerDrag.hoveredEl !== target?.el) {
                _pointerDrag.hoveredEl.classList.remove('is-dragover');
            }
            const badge = _dragGhostEl?.querySelector?.('.fxn-cf-drag-ghost-badge');
            if (target && evalRes.eligible) {
                target.el.classList.add('is-dragover');
                _pointerDrag.hoveredEl = target.el;
                _pointerDrag.hoveredTarget = target;
                _pointerDrag.hoveredAction = evalRes;
                if (badge) badge.textContent = evalRes.label;
                _dragGhostEl?.classList?.toggle('is-ready', evalRes.tone !== 'remove');
                _dragGhostEl?.classList?.toggle('is-remove', evalRes.tone === 'remove');
            } else {
                if (target?.el) target.el.classList.remove('is-dragover');
                _pointerDrag.hoveredEl = null;
                _pointerDrag.hoveredTarget = null;
                _pointerDrag.hoveredAction = null;
                if (badge) badge.textContent = (target && evalRes.label) ? evalRes.label : 'Перетащите в папку';
                _dragGhostEl?.classList?.remove('is-ready', 'is-remove');
            }
        });

        const finishPointerDrag = (e) => {
            if (!_pointerDrag) return;
            const drag = _pointerDrag;
            if (drag.active) {
                _suppressClickUntil = Date.now() + 260;
                const shouldDrop = e.type === 'pointerup' && drag.hoveredAction?.eligible && drag.hoveredTarget;
                cleanupPointerDrag();
                if (shouldDrop) {
                    executeChatDrop(drag.chatId, drag.hoveredTarget, drag.hoveredAction);
                }
            } else {
                _pointerDrag = null;
            }
        };
        window.addEventListener('pointerup', finishPointerDrag);
        window.addEventListener('pointercancel', finishPointerDrag);

        // Suppress native HTML5 link drag on contact rows so our Liquid Glass pointer drag takes over
        document.addEventListener('dragstart', (e) => {
            if (_isFeatureDisabled || !_railEl) return;
            const item = e.target?.closest?.('.chat-full .contact-list a.contact-item');
            if (!item) return;
            e.preventDefault();
        });
        document.addEventListener('dragend', () => {
            _draggedChatId = null;
            if (_railEl) {
                _railEl.classList.remove('is-dragging-chat');
                clearDropIndicators();
            }
        });

        // Right-click menu on contact items (always enabled) or empty rail background (when folders active)
        document.addEventListener('contextmenu', (e) => {
            const item = e.target?.closest?.('.chat-full .contact-list a.contact-item');
            if (item) {
                e.preventDefault();
                openContactContextMenu(item, e.clientX, e.clientY);
                return;
            }
            if (_isFeatureDisabled) return;
            const rail = e.target?.closest?.('#fxnChatFoldersRail');
            if (rail && !e.target?.closest?.('.fxn-cf-tab')) {
                e.preventDefault();
                openRailBgContextMenu(e.clientX, e.clientY);
            }
        });

        window.addEventListener('resize', () => {
            if (_isFeatureDisabled) return;
            if (_resizeTimer) clearTimeout(_resizeTimer);
            _resizeTimer = setTimeout(() => {
                _resizeTimer = null;
                if (!_isFeatureDisabled) mountRail();
            }, 120);
        }, { passive: true });

        const extApi = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        if (extApi?.storage?.onChanged) {
            extApi.storage.onChanged.addListener((changes, area) => {
                if (area !== 'local') return;
                if (changes.foxenDisabledFeatures) {
                    const nextDisabled = Array.isArray(changes.foxenDisabledFeatures.newValue)
                        && changes.foxenDisabledFeatures.newValue.includes('chat_folders');
                    if (nextDisabled !== _isFeatureDisabled) {
                        _isFeatureDisabled = nextDisabled;
                        if (_isFeatureDisabled) {
                            unmountFolders();
                        } else {
                            setActiveFolderId(readSavedActiveFolderId(), { persist: false });
                            renderRail();
                            observeContacts();
                            refreshUnconfirmedOrders(false);
                            startOrdersInterval();
                        }
                    }
                    return;
                }
                if (_isFeatureDisabled) return;
                let dirty = false;
                if (changes[STORAGE_KEY]) {
                    config = normalizeConfig(changes[STORAGE_KEY].newValue);
                    dirty = true;
                }
                if (changes.foxenPinnedChats) {
                    _pinnedChats = changes.foxenPinnedChats.newValue || {};
                    dirty = true;
                }
                if (changes.foxenUserStatuses) {
                    _userStatuses = changes.foxenUserStatuses.newValue || {};
                    dirty = true;
                }
                if (changes.foxenHiddenDialogs) {
                    _hiddenDialogs = Array.isArray(changes.foxenHiddenDialogs.newValue) ? changes.foxenHiddenDialogs.newValue.map(String) : [];
                    dirty = true;
                }
                if (changes.foxenCustomLabels) {
                    _customLabels = Array.isArray(changes.foxenCustomLabels.newValue) ? changes.foxenCustomLabels.newValue : [];
                }
                if (dirty) syncRailAndFilter();
            });
        }
    }

    function observeContacts() {
        if (_contactObserver) _contactObserver.disconnect();
        const contactList = document.querySelector('.chat-full .contact-list');
        if (!contactList) return;
        _contactObserver = new MutationObserver(() => {
            if (_contactMutTimer) return;
            _contactMutTimer = setTimeout(() => {
                _contactMutTimer = null;
                updateCountersAndFilter();
            }, 150);
        });
        _contactObserver.observe(contactList, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    async function init() {
        const chatFull = document.querySelector('.chat-full');
        if (!chatFull) return;

        const st = getExtStorage();
        if (st) {
            try {
                const res = await Promise.resolve(st.get([STORAGE_KEY, ACTIVE_FOLDER_KEY, 'foxenPinnedChats', 'foxenUserStatuses', 'foxenHiddenDialogs', 'foxenCustomLabels', 'foxenDisabledFeatures']));
                config = normalizeConfig(res?.[STORAGE_KEY]);
                setActiveFolderId(readSavedActiveFolderId(res), { persist: false });
                _pinnedChats = res?.foxenPinnedChats || {};
                _userStatuses = res?.foxenUserStatuses || {};
                _hiddenDialogs = Array.isArray(res?.foxenHiddenDialogs) ? res.foxenHiddenDialogs.map(String) : [];
                _customLabels = Array.isArray(res?.foxenCustomLabels) ? res.foxenCustomLabels : [];
                _isFeatureDisabled = Array.isArray(res?.foxenDisabledFeatures) && res.foxenDisabledFeatures.includes('chat_folders');
            } catch (_) {}
        }

        bindGlobalEvents();
        window.fxnOpenChatFoldersEditor = openFolderModal;
        window.fxnRefreshChatFolderOrders = () => refreshUnconfirmedOrders(true);

        if (_isFeatureDisabled) {
            unmountFolders();
            return;
        }

        syncEarlyFoldersCache();
        renderRail();
        observeContacts();
        refreshUnconfirmedOrders(false);
        startOrdersInterval();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { parseOrdersHtml, normalizeConfig, contactMatchesFolder, reorderFolders, moveChatToFolder, removeChatFromFolder };
    }
})();
