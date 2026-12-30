// content/ui/main_popup.js
// =============================================================================
// Foxen Modern Redesign UI — Main Window & Navigation Controller
// =============================================================================

function getFoxenExtensionVersion() {
    try {
        const ext = typeof browser !== 'undefined' ? browser : chrome;
        return ext?.runtime?.getManifest?.()?.version || '4.1.0';
    } catch (_) {
        return '4.1.0';
    }
}

function injectFoxenFonts() {
    if (document.getElementById('foxen-fonts')) return;

    const fontPreconnect1 = document.createElement('link');
    fontPreconnect1.rel = 'preconnect';
    fontPreconnect1.href = 'https://fonts.googleapis.com';

    const fontPreconnect2 = document.createElement('link');
    fontPreconnect2.rel = 'preconnect';
    fontPreconnect2.href = 'https://fonts.gstatic.com';
    fontPreconnect2.crossOrigin = 'anonymous';

    const fontLink = document.createElement('link');
    fontLink.id = 'foxen-fonts';
    fontLink.rel = 'stylesheet';
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&family=Jim+Nightshade&family=Inter:wght@400;500;600;700&display=swap';

    (document.head || document.documentElement).appendChild(fontPreconnect1);
    (document.head || document.documentElement).appendChild(fontPreconnect2);
    (document.head || document.documentElement).appendChild(fontLink);
}

function getModalOverlaysHTML() {
    return `
        <div class="foxen-modal-overlay" id="autobump-category-modal-overlay" style="display: none; z-index: 20000000;">
            <div class="foxen-modal-content">
                <div class="foxen-modal-header">
                    <h3>Выберите категории для поднятия</h3>
                    <button class="foxen-modal-close" type="button">&times;</button>
                </div>
                <div class="foxen-modal-body">
                    <div class="autobump-modal-controls" style="display:flex;gap:8px;margin-bottom:12px;">
                        <input type="text" id="autobump-category-search" class="fxn-input" placeholder="Поиск по категориям..." style="flex:1;">
                        <button id="autobump-select-all" class="btn btn-ghost" type="button">Выбрать всё</button>
                    </div>
                    <div id="autobump-category-list" class="autobump-category-list" style="max-height:360px;overflow-y:auto;"></div>
                </div>
                <div class="foxen-modal-footer">
                    <button id="autobump-category-save" class="btn btn-solid" type="button">Сохранить</button>
                </div>
            </div>
        </div>

        <div class="foxen-modal-overlay" id="autobump-exclude-modal-overlay" style="display: none; z-index: 20000000;">
            <div class="foxen-modal-content">
                <div class="foxen-modal-header">
                    <h3>Исключить категории из поднятия</h3>
                    <button class="foxen-modal-close" type="button">&times;</button>
                </div>
                <div class="foxen-modal-body">
                    <div style="font-size:12px;color:var(--fxn-text-desc);margin-bottom:10px;line-height:1.45;">
                        Отметьте категории, которые <b>не нужно</b> поднимать. Все остальные категории будут подниматься как обычно.
                    </div>
                    <div class="autobump-modal-controls" style="display:flex;gap:8px;margin-bottom:12px;">
                        <input type="text" id="autobump-exclude-search" class="fxn-input" placeholder="Поиск по категориям..." style="flex:1;">
                        <button id="autobump-exclude-clear" class="btn btn-ghost" type="button">Сбросить</button>
                    </div>
                    <div id="autobump-exclude-list" class="autobump-category-list" style="max-height:360px;overflow-y:auto;"></div>
                </div>
                <div class="foxen-modal-footer">
                    <button id="autobump-exclude-save" class="btn btn-solid" type="button">Сохранить</button>
                </div>
            </div>
        </div>

        <div class="foxen-modal-overlay" id="fp-activate-inactive-modal-overlay" style="display: none; z-index: 20000000;">
            <div class="foxen-modal-content" style="max-width:680px;">
                <div class="foxen-modal-header">
                    <h3>Неактивные лоты</h3>
                    <button class="foxen-modal-close" type="button">&times;</button>
                </div>
                <div class="foxen-modal-body">
                    <div class="autobump-modal-controls" style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
                        <input type="text" id="fp-inactive-search" class="fxn-input" placeholder="Поиск по названию или категории..." style="flex:1;min-width:180px;">
                        <button id="fp-inactive-select-all" class="btn btn-ghost" type="button">Выбрать все</button>
                        <span id="fp-inactive-count" style="font-size:12px;color:var(--fxn-text-desc);white-space:nowrap;">Найдено: 0 • Выбрано: 0</span>
                    </div>
                    <div id="fp-inactive-list" class="autobump-category-list" style="max-height:380px;overflow-y:auto;"></div>
                    <div id="fp-inactive-progress" style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--fxn-card-color,rgba(255,255,255,0.03));border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));">
                        <div style="height:6px;background:var(--fxn-divider-color,rgba(255,255,255,0.1));border-radius:3px;overflow:hidden;">
                            <div id="fp-inactive-progress-bar" style="height:100%;width:0%;background:var(--fxn-accent,#c026d3);transition:width 0.2s ease;"></div>
                        </div>
                        <div id="fp-inactive-progress-text" style="font-size:12px;color:var(--fxn-text-main);margin-top:6px;"></div>
                    </div>
                </div>
                <div class="foxen-modal-footer" style="display:flex;gap:8px;justify-content:flex-end;">
                    <button id="fp-inactive-confirm-btn" class="btn btn-solid" type="button" disabled>Включить выбранные (0)</button>
                    <button id="fp-inactive-close-btn" class="btn btn-ghost" type="button">Закрыть</button>
                </div>
            </div>
        </div>

        <div class="foxen-modal-overlay" id="lot-io-export-modal" style="display: none; z-index: 20000000;">
            <div class="foxen-modal-content lot-io-modal-card">
                <div class="foxen-modal-header">
                    <div class="lot-io-modal-header-left">
                        <div class="lot-io-modal-header-icon">
                            <span class="material-symbols-rounded">upload_file</span>
                        </div>
                        <div class="lot-io-modal-header-text">
                            <h3>Экспорт лотов</h3>
                            <p>Резервное копирование в файл JSON</p>
                        </div>
                    </div>
                    <button class="foxen-modal-close" type="button" title="Закрыть">&times;</button>
                </div>
                <div class="foxen-modal-body">
                    <p style="margin-bottom:12px;color:var(--fxn-text-desc);font-size:12.5px;">Выберите категории, лоты из которых вы хотите экспортировать в файл:</p>
                    <div class="autobump-modal-controls" style="margin-bottom:12px;">
                        <button id="lot-io-select-all" class="btn btn-ghost" style="width:100%;display:flex;align-items:center;justify-content:center;gap:6px;" type="button">
                            <span class="material-symbols-rounded" style="font-size:17px;">checklist</span>
                            <span>Выбрать / снять все</span>
                        </button>
                    </div>
                    <div class="lot-io-category-list" style="max-height:280px;overflow-y:auto;"></div>
                    <div class="lot-io-warning">
                        <span class="material-symbols-rounded">warning</span>
                        <span><b>Внимание!</b> Не закрывайте и не перезагружайте вкладку до завершения экспорта.</span>
                    </div>
                </div>
                <div class="foxen-modal-footer">
                    <button id="lot-io-export-confirm" class="btn btn-solid" style="display:flex;align-items:center;gap:6px;" type="button">
                        <span class="material-symbols-rounded" style="font-size:18px;">download</span>
                        <span>Экспортировать</span>
                    </button>
                </div>
            </div>
        </div>

        <div class="foxen-modal-overlay" id="lot-io-import-progress-modal" style="display: none; z-index: 20000000;">
            <div class="foxen-modal-content lot-io-modal-card">
                <div class="foxen-modal-header">
                    <div class="lot-io-modal-header-left">
                        <div class="lot-io-modal-header-icon">
                            <span class="material-symbols-rounded">cloud_sync</span>
                        </div>
                        <div class="lot-io-modal-header-text">
                            <h3>Импорт лотов</h3>
                            <p>Создание и публикация предложений на FunPay</p>
                        </div>
                    </div>
                    <button class="foxen-modal-close" id="lot-io-close-modal-btn" type="button" title="Закрыть">&times;</button>
                </div>
                <div class="foxen-modal-body">
                    <div id="lot-io-progress-summary"></div>
                    <div class="lot-io-progress-list"></div>
                </div>
                <div class="foxen-modal-footer">
                    <div id="lot-io-postpone-controls">
                        <button id="lot-io-postpone-btn" class="btn btn-ghost" type="button" style="display:flex;align-items:center;gap:6px;">
                            <span class="material-symbols-rounded" style="font-size:16px;">schedule</span>
                            <span>Отложить на 24 ч</span>
                        </button>
                    </div>
                    <div class="lot-io-footer-actions">
                        <button id="lot-io-continue-btn" class="btn btn-solid" style="display:none;align-items:center;gap:6px;" type="button">
                            <span class="material-symbols-rounded" style="font-size:16px;">play_arrow</span>
                            <span>Продолжить</span>
                        </button>
                        <button id="lot-io-cancel-btn" class="btn btn-ghost" type="button">Отменить</button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function getFoxenLogoUrl(isLight = false) {
    const file = isLight ? 'icons/logo_dark.png' : 'icons/logo.png';
    return (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
        ? chrome.runtime.getURL(file)
        : file;
}

function readCachedPopupGeometry() {
    try {
        const raw = localStorage.getItem('foxen_popup_geometry') ?? sessionStorage.getItem('foxen_popup_geometry');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
        return null;
    }
}

function writeCachedPopupGeometry(patch) {
    try {
        const current = readCachedPopupGeometry() || {};
        const next = { ...current, ...(patch || {}) };
        const serialized = JSON.stringify(next);
        localStorage.setItem('foxen_popup_geometry', serialized);
        sessionStorage.setItem('foxen_popup_geometry', serialized);
        return next;
    } catch (_) {
        return null;
    }
}

function applyFoxenPopupGeometry(windowEl, geo, options = {}) {
    if (!windowEl || !geo || typeof geo !== 'object') return false;
    const isMobile = typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992);
    if (isMobile) return false;

    const suppressTransition = !!options.suppressTransition;
    let changed = false;

    const desiredPos = {};
    if (geo.dragged && geo.left !== undefined && geo.top !== undefined) {
        let left = parseFloat(geo.left);
        let top = parseFloat(geo.top);
        if (!isNaN(left) && !isNaN(top)) {
            left = Math.max(0, Math.min(left, Math.max(0, window.innerWidth - 680)));
            top = Math.max(0, Math.min(top, Math.max(0, window.innerHeight - 480)));
            desiredPos.left = `${Math.round(left)}px`;
            desiredPos.top = `${Math.round(top)}px`;
        }
    }

    const desiredSize = {};
    if (geo.width !== undefined && geo.width !== null) {
        const wVal = parseInt(geo.width, 10);
        if (!isNaN(wVal) && wVal >= 680) {
            desiredSize.width = `${wVal}px`;
        } else {
            desiredSize.removeWidth = true;
        }
    }
    if (geo.height !== undefined && geo.height !== null) {
        const hVal = parseInt(geo.height, 10);
        if (!isNaN(hVal) && hVal >= 480) {
            desiredSize.height = `${hVal}px`;
        } else {
            desiredSize.removeHeight = true;
        }
    }

    const needsPos = desiredPos.left !== undefined && (
        !windowEl.classList.contains('no-transform') ||
        !windowEl.classList.contains('fxn-dragged') ||
        windowEl.style.position !== 'fixed' ||
        windowEl.style.margin !== '0px' && windowEl.style.margin !== '0' ||
        windowEl.style.left !== desiredPos.left ||
        windowEl.style.top !== desiredPos.top
    );
    const needsWidth = desiredSize.width !== undefined
        ? windowEl.style.width !== desiredSize.width
        : (desiredSize.removeWidth && !!windowEl.style.width);
    const needsHeight = desiredSize.height !== undefined
        ? windowEl.style.height !== desiredSize.height
        : (desiredSize.removeHeight && !!windowEl.style.height);

    if (!needsPos && !needsWidth && !needsHeight) return false;

    if (suppressTransition) {
        windowEl.classList.add('fxn-no-transition');
    }

    if (needsPos) {
        windowEl.classList.add('no-transform');
        windowEl.classList.add('fxn-dragged');
        windowEl.style.setProperty('position', 'fixed', 'important');
        windowEl.style.setProperty('margin', '0', 'important');
        windowEl.style.setProperty('left', desiredPos.left, 'important');
        windowEl.style.setProperty('top', desiredPos.top, 'important');
        changed = true;
    }
    if (needsWidth) {
        if (desiredSize.width !== undefined) {
            windowEl.style.setProperty('width', desiredSize.width, 'important');
        } else {
            windowEl.style.removeProperty('width');
        }
        changed = true;
    }
    if (needsHeight) {
        if (desiredSize.height !== undefined) {
            windowEl.style.setProperty('height', desiredSize.height, 'important');
        } else {
            windowEl.style.removeProperty('height');
        }
        changed = true;
    }

    if (suppressTransition) {
        if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(() => {
                windowEl.classList.remove('fxn-no-transition');
            });
        } else {
            void windowEl.offsetWidth;
            windowEl.classList.remove('fxn-no-transition');
        }
    }

    return changed;
}

if (typeof window !== 'undefined') {
    window.__fxnApplyPopupGeometry = applyFoxenPopupGeometry;
    window.__fxnWriteCachedPopupGeometry = writeCachedPopupGeometry;
}

function createMainPopup() {
    injectFoxenFonts();

    // Clean up any stale/orphaned inspector modal outside .foxen-popup
    const staleInspector = document.getElementById('foxen-menu-settings-modal');
    if (staleInspector && staleInspector.parentElement && !staleInspector.closest('.foxen-popup')) {
        staleInspector.remove();
    }

    let popup = document.querySelector('.foxen-popup');
    if (popup) return popup;

    const logoUrl = getFoxenLogoUrl(false);
    const extVersion = getFoxenExtensionVersion();

    const cachedScrim = (() => {
        try {
            return localStorage.getItem('foxenScrimEnabled') ?? sessionStorage.getItem('foxenScrimEnabled');
        } catch (_) { return null; }
    })();
    const isScrimDisabled = cachedScrim === 'false';

    popup = document.createElement('div');
    popup.id = 'foxenMainPopup';
    popup.className = 'foxen-popup fxn-popup' + (isScrimDisabled ? ' fxn-no-scrim' : '');
    popup.innerHTML = `
        <div class="scrim"></div>

        <div class="window">
            <div class="titlebar">
                <button type="button" class="fxn-mobile-menu-btn" id="fxnMobileMenuBtn" aria-label="Меню разделов" title="Разделы меню">
                    <span class="material-symbols-rounded">menu</span>
                    <span class="fxn-mobile-menu-text">Разделы</span>
                </button>
                <div class="titlebar-title" id="fxnTitlebarTitle">FOXEN v${extVersion}</div>
                <div class="titlebar-actions" style="display:flex;align-items:center;gap:8px;margin-left:auto;">
                    <div class="traffic">
                        <span class="traffic-min" title="Превратить в стильный Dockbar (вместо кнопки в меню)"></span>
                        <span class="traffic-max" title="Развернуть / Обычный размер"></span>
                        <span class="traffic-close fxn-popup-close" title="Закрыть (Esc)"></span>
                    </div>
                </div>
            </div>

            <div class="body">
                <!-- Mobile Backdrop for Sidebar Drawer -->
                <div class="fxn-mobile-sidebar-backdrop" id="fxnMobileSidebarBackdrop"></div>

                <!-- ================= SIDEBAR ================= -->
                <nav class="sidebar" id="fxnSidebar">
                    <div class="brand">
                        <img class="brand-logo" src="${logoUrl}" alt="Foxen Logo" onerror="this.src='https://funpay.com/img/layout/avatar.png'">
                        <div class="brand-name">
                            <div class="t1">FOXEN</div>
                            <div class="t2">Extension v${extVersion}</div>
                        </div>
                        <button type="button" class="fxn-mobile-sidebar-close" id="fxnMobileSidebarClose" title="Закрыть меню">
                            <span class="material-symbols-rounded">close</span>
                        </button>
                    </div>

                    <div class="sidebar-divider"></div>

                    <div class="search">
                        <span class="material-symbols-rounded">search</span>
                        <input type="text" placeholder="Поиск настроек..." id="searchInput" autocomplete="off" style="flex:1;">
                        <button type="button" id="searchClearBtn" style="display:none;background:none;border:none;color:var(--fxn-text-subtle,#94a3b8);cursor:pointer;padding:0 2px;font-size:13px;line-height:1;" title="Очистить поиск">✕</button>
                    </div>

                    <!-- SIDEBAR NAVIGATION ACCORDION -->
                    <div class="nav" id="nav">
                        <!-- Group 1: Главная & Настройки -->
                        <div class="nav-group open" data-group="main">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">tune</span></div>
                                <div class="nav-text">Главная & Настройки</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="ai_msg_config"><span class="dot"></span>ИИ Настройка сообщений <span style="font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.08);color:#ffffff;border:1px solid rgba(255,255,255,0.18);margin-left:auto;letter-spacing:0.04em;">DEV</span></div>
                                <div class="nav-subitem active" data-target="general"><span class="dot"></span>Общие настройки</div>
                                <div class="nav-subitem" data-target="accounts"><span class="dot"></span>Мульти-аккаунты</div>
                                <div class="nav-subitem" data-target="settings_io"><span class="dot"></span>Экспорт / Импорт</div>
                                <div class="nav-subitem" data-target="needs"><span class="dot"></span>Мастер настройки</div>
                            </div>
                        </div>

                        <!-- Group 2: Торговля & Лоты -->
                        <div class="nav-group" data-group="seller">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">storefront</span></div>
                                <div class="nav-text">Торговля & Лоты</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="lot_io"><span class="dot"></span>Управление лотами</div>
                                <div class="nav-subitem" data-target="ai_audit"><span class="dot"></span>ИИ-Аудит лотов</div>
                                <div class="nav-subitem" data-target="autobump"><span class="dot"></span>Авто-поднятие</div>
                                <div class="nav-subitem" data-target="auto_delivery"><span class="dot"></span>Авто-выдача</div>
                            </div>
                        </div>

                        <!-- Group 3: Чат & Клиенты -->
                        <div class="nav-group" data-group="chat">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">forum</span></div>
                                <div class="nav-text">Чат & Клиенты</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="auto_review"><span class="dot"></span>Авто-ответчик & Отзывы</div>
                                <div class="nav-subitem" data-target="templates"><span class="dot"></span>Шаблоны ответов</div>
                                <div class="nav-subitem" data-target="slash_commands"><span class="dot"></span>Слэш-команды</div>
                                <div class="nav-subitem" data-target="blacklist"><span class="dot"></span>Чёрный список</div>
                            </div>
                        </div>

                        <!-- Group 4: Финансы & Инструменты -->
                        <div class="nav-group" data-group="tools">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">account_balance_wallet</span></div>
                                <div class="nav-text">Финансы & Расчёты</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="calculator"><span class="dot"></span>Калькулятор комиссий</div>
                                <div class="nav-subitem" data-target="currency_calc"><span class="dot"></span>Курсы валют</div>
                                <div class="nav-subitem" data-target="piggy_banks"><span class="dot"></span>Копилки целей</div>
                                <div class="nav-subitem" data-target="notes"><span class="dot"></span>Личные заметки</div>
                            </div>
                        </div>

                        <!-- Group 5: Интеграции & ИИ -->
                        <div class="nav-group" data-group="integrations">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">hub</span></div>
                                <div class="nav-text">Интеграции & ИИ</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="telegram"><span class="dot"></span>Telegram-бот</div>
                                <div class="nav-subitem" data-target="ai_settings"><span class="dot"></span>Нейросеть (ИИ)</div>
                                <div class="nav-subitem" data-target="tickets"><span class="dot"></span>Тикеты FunPay <span style="font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.08);color:#ffffff;border:1px solid rgba(255,255,255,0.18);margin-left:auto;letter-spacing:0.04em;">DEV</span></div>
                            </div>
                        </div>

                        <!-- Group 6: Кастомизация -->
                        <div class="nav-group" data-group="customization">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">palette</span></div>
                                <div class="nav-text">Кастомизация & Стиль</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="theme"><span class="dot"></span>Внешний вид</div>
                                <div class="nav-subitem" data-target="chat_sidebar"><span class="dot"></span>Sidebar в чате</div>
                                <div class="nav-subitem" data-target="theme_gallery"><span class="dot"></span>Каталог тем</div>
                                <div class="nav-subitem" data-target="effects"><span class="dot"></span>Эффекты & Курсор</div>
                            </div>
                        </div>

                        <!-- Group 7: Справка & О проекте -->
                        <div class="nav-group" data-group="help">
                            <div class="nav-item cat">
                                <div class="nav-icon"><span class="material-symbols-rounded">help</span></div>
                                <div class="nav-text">Справка & О проекте</div>
                                <div class="nav-chevron"></div>
                            </div>
                            <div class="nav-sub">
                                <div class="nav-subitem" data-target="overview"><span class="dot"></span>Обучение & Тур</div>
                                <div class="nav-subitem" data-target="support"><span class="dot"></span>Поддержка проекта</div>
                            </div>
                        </div>
                    </div>

                    <!-- Account status in footer -->
                    <div class="account">
                        <div class="account-row" id="fxnSidebarAccountWidget" title="Нажмите для перехода в профиль">
                            <div class="avatar"><img src="${logoUrl}" alt="Avatar" id="fxnSidebarAvatar"></div>
                            <div class="account-text">
                                <div class="name"><span id="fxnSidebarUsername">Foxen User</span> <span class="account-tag" id="fxnSidebarTag">PREMIUM</span></div>
                                <div class="sub" id="fxnSidebarSub">ID —</div>
                            </div>
                            <div class="chevron"></div>
                        </div>
                    </div>
                </nav>

                <!-- ================= CONTENT PANELS ================= -->
                <div class="content fxn-content-area" id="fxn-content-area">

                    <!-- PANEL: МОЙ ПРОФИЛЬ & БАННЕРЫ ЛОТОВ (PROFILE) -->
                    <section class="panel foxen-page-content" id="profile" data-page="profile">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">account_circle</span></div>
                                <div>
                                    <div class="crumb">Foxen &amp; Профиль</div>
                                    <h1>Мой профиль</h1>
                                    <p>Информация об аккаунте, статус подписки и статистика продавца</p>
                                </div>
                                <div class="fxn-profile-header-actions">
                                    <button type="button" class="btn btn-ghost btn-sm" id="fxnProfileRefreshBtn" title="Обновить профиль из базы данных">
                                        <span class="material-symbols-rounded fxn-refresh-icon">refresh</span>
                                        <span>Обновить</span>
                                    </button>
                                </div>
                            </div>

                            <!-- Profile & Subscription Overview (Full-width stacked) -->
                            <div class="fxn-profile-overview">
                                <!-- Surface 1: Seller Identity & Metrics -->
                                <div class="fxn-profile-card fxn-profile-hero-card">
                                    <div class="fxn-profile-hero-top">
                                        <div class="fxn-profile-avatar-wrap">
                                            <img src="${logoUrl}" alt="Avatar" id="fxnProfileAvatar" class="fxn-profile-avatar">
                                            <span class="fxn-profile-online-dot" id="fxnProfileOnlineDot" title="Онлайн"></span>
                                        </div>
                                        <div class="fxn-profile-hero-meta">
                                            <div class="fxn-profile-username-wrap">
                                                <span class="fxn-profile-username fxn-spm-username" id="fxnProfileUsername">Foxen User</span>
                                            </div>
                                            <div class="fxn-profile-tags-wrap">
                                                <button type="button" class="fxn-profile-id-box" id="fxnProfileCopyIdBtn" title="Нажмите, чтобы скопировать FunPay ID">
                                                    <span class="material-symbols-rounded">fingerprint</span>
                                                    <span class="fxn-profile-mono">ID <span id="fxnProfileFpUserId">—</span></span>
                                                    <span class="material-symbols-rounded copy-icon">content_copy</span>
                                                </button>
                                            </div>
                                        </div>
                                        <a href="#" target="_blank" rel="noopener noreferrer" class="fxn-profile-fpid-link" id="fxnProfileFpUserLink" title="Открыть профиль на FunPay">
                                            <span>Профиль FunPay</span>
                                            <span class="material-symbols-rounded">open_in_new</span>
                                        </a>
                                    </div>

                                    <div class="fxn-profile-stats-bar">
                                        <button type="button" class="fxn-pstat-cell" id="fxnProfileRatingBox" title="Рейтинг продавца (нажмите для просмотра отзывов)">
                                            <span class="fxn-pstat-left">
                                                <span class="material-symbols-rounded fxn-pstat-ico fxn-pstat-ico-star">star</span>
                                                <span class="fxn-pstat-lbl">Рейтинг</span>
                                            </span>
                                            <span class="fxn-pstat-val" id="fxnProfileRatingVal">5.0</span>
                                        </button>
                                        <button type="button" class="fxn-pstat-cell" id="fxnProfileReviewsBox" title="Отзывы покупателей на FunPay">
                                            <span class="fxn-pstat-left">
                                                <span class="material-symbols-rounded fxn-pstat-ico">rate_review</span>
                                                <span class="fxn-pstat-lbl">Отзывы</span>
                                            </span>
                                            <span class="fxn-pstat-val" id="fxnProfileReviewsVal">—</span>
                                        </button>
                                        <button type="button" class="fxn-pstat-cell" id="fxnProfileLotsBox" title="Предложений на продаже">
                                            <span class="fxn-pstat-left">
                                                <span class="material-symbols-rounded fxn-pstat-ico">shopping_bag</span>
                                                <span class="fxn-pstat-lbl">Лоты</span>
                                            </span>
                                            <span class="fxn-pstat-val" id="fxnProfileLotsVal">—</span>
                                        </button>
                                    </div>
                                </div>

                                <!-- Surface 2: Subscription & License Key -->
                                <div class="fxn-profile-card fxn-profile-sub-card">
                                    <div class="fxn-profile-sub-head">
                                        <div class="fxn-profile-sub-title-wrap">
                                            <span class="material-symbols-rounded fxn-profile-sub-ico">military_tech</span>
                                            <span class="fxn-profile-sub-title">Подписка Foxen</span>
                                            <span class="fxn-sub-status-pill">
                                                <span class="fxn-spm-status-dot" id="fxnProfileStatusDot"></span>
                                                <span id="fxnProfileSubStatus">Не активна</span>
                                            </span>
                                        </div>
                                        <a href="https://foxen.cc/premium" target="_blank" rel="noopener noreferrer" class="fxn-profile-stars-btn fxn-spm-tg-stars-btn">
                                            <span class="material-symbols-rounded">stars</span>
                                            <span>Купить Premium</span>
                                            <span class="material-symbols-rounded fxn-stars-ext">open_in_new</span>
                                        </a>
                                    </div>

                                    <div class="fxn-profile-sub-strip">
                                        <div class="fxn-sub-metric">
                                            <span class="fxn-sub-lbl">Тариф</span>
                                            <span class="fxn-sub-val fxn-sub-plan" id="fxnProfileSubPlan">FREE</span>
                                        </div>
                                        <div class="fxn-sub-metric">
                                            <span class="fxn-sub-lbl">Действует до</span>
                                            <span class="fxn-sub-val fxn-profile-tabular" id="fxnProfileSubExpiry">—</span>
                                        </div>
                                        <button type="button" class="fxn-sub-metric fxn-clickable-cell" id="fxnProfileEffectRow" title="Нажмите для настройки анимации ника">
                                            <span class="fxn-sub-lbl">Эффект ника</span>
                                            <span class="fxn-sub-val fxn-profile-effect-link">
                                                <span id="fxnProfileEffectVal">Стандарт</span>
                                                <span class="material-symbols-rounded">chevron_right</span>
                                            </span>
                                        </button>
                                    </div>

                                    <div class="fxn-free-gift-banner fxn-free-gift-banner--profile" role="region" aria-label="Бесплатный Foxen Premium на 1 месяц">
                                        <div class="fxn-free-gift-lead">
                                            <span class="material-symbols-rounded fxn-free-gift-glyph" aria-hidden="true">redeem</span>
                                            <div class="fxn-free-gift-text">
                                                <div class="fxn-free-gift-title">Бесплатный месяц Foxen Premium</div>
                                                <div class="fxn-free-gift-sub">За подписку на канал и группу в @foxenbot</div>
                                            </div>
                                        </div>
                                        <a href="https://t.me/foxenbot?start=free_premium" target="_blank" rel="noopener noreferrer" class="fxn-free-gift-gold-btn">
                                            <span>Забрать ключ</span>
                                            <span class="material-symbols-rounded" aria-hidden="true">arrow_outward</span>
                                        </a>
                                    </div>

                                    <div class="fxn-license-bar">
                                        <div class="fxn-license-input-row">
                                            <div class="fxn-license-input-wrap">
                                                <span class="material-symbols-rounded fxn-license-key-ico">key</span>
                                                <input type="text" id="fxnLicenseKeyInput" class="fxn-input fxn-license-input" placeholder="Активация ключа: FXN-M01-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">
                                            </div>
                                            <button type="button" id="fxnRedeemKeyBtn" class="fxn-license-submit-btn">
                                                <span class="material-symbols-rounded">check_circle</span>
                                                <span>Активировать</span>
                                            </button>
                                        </div>
                                        <div id="fxnLicenseFeedback" class="fxn-license-feedback"></div>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ КАСТОМНЫЙ НИК (100 GPU-ЭФФЕКТОВ) ═══ -->
                            <div class="section-label" style="margin-top: 20px;">Кастомный ник (100 GPU-эффектов)</div>
                            <div class="group" id="fxnNicknameFxGroup">
                                <div class="fxn-nfx-studio">
                                    <div class="fxn-nfx-stage">
                                        <div class="fxn-nfx-stage-meta">
                                            <span class="fxn-nfx-code-pill" id="fxnNfxCodePill">Стандарт</span>
                                            <span class="fxn-nfx-stage-badge" id="fxnNfxStageBadge">Предпросмотр</span>
                                        </div>
                                        <div class="fxn-nfx-stage-preview">
                                            <span class="fxn-nfx-preview-name" id="fxnNfxPreviewHost">Foxen</span>
                                        </div>
                                    </div>
                                    <div class="fxn-nfx-colors-bar" id="fxnNfxColorsBar" style="display:none;">
                                        <div class="fxn-nfx-colors" id="fxnNfxColorRow"></div>
                                    </div>
                                    <div class="fxn-nfx-action-bar">
                                        <div class="fxn-nfx-actions">
                                            <button type="button" class="fxn-nfx-btn" id="fxnNfxResetColorsBtn" style="display:none;">Сбросить цвета</button>
                                            <button type="button" class="fxn-nfx-btn" id="fxnNfxClearBtn">Убрать</button>
                                            <button type="button" class="fxn-nfx-btn primary" id="fxnNfxSaveBtn">Сохранить</button>
                                        </div>
                                        <div class="fxn-nfx-status" id="fxnNfxStatus" role="status" aria-live="polite"></div>
                                    </div>
                                    <div class="fxn-nfx-toolbar">
                                        <div class="fxn-nfx-search-wrap">
                                            <span class="material-symbols-rounded fxn-nfx-search-icon" aria-hidden="true">search</span>
                                            <input type="search" class="fxn-nfx-search" id="fxnNfxSearch" placeholder="Поиск (#01, золото, неон...)" autocomplete="off">
                                        </div>
                                        <div class="fxn-nfx-toolbar-meta">
                                            <button type="button" class="fxn-nfx-anim-toggle" id="fxnNfxAnimateAllBtn" aria-pressed="false">
                                                <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>
                                                <span>Анимация</span>
                                            </button>
                                            <span class="fxn-nfx-count-badge" id="fxnNfxCountBadge">100 из 100</span>
                                        </div>
                                    </div>
                                    <div class="fxn-nfx-grid" id="fxnNfxGrid"></div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: НАСТРОЙКА СООБЩЕНИЙ (AI_MSG_CONFIG) -->
                    <section class="panel foxen-page-content" id="ai_msg_config" data-page="ai_msg_config" style="position:relative;">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">tune</span></div>
                                <div>
                                    <div class="crumb">Главная &amp; Настройки</div>
                                    <h1>ИИ Настройка сообщений</h1>
                                    <p>Автоматическая генерация и настройка шаблонов и автоответов под ваш персональный стиль</p>
                                </div>
                                <div class="status-pill" style="color: var(--fxn-text-main); border-color: var(--fxn-divider-color); background: var(--fxn-card-color);">
                                    <span class="material-symbols-rounded" style="font-size: 14px; color: var(--fxn-text-main);">construction</span>
                                    <span>В РАЗРАБОТКЕ</span>
                                </div>
                            </div>

                            <div class="group fxn-empty-dev-card" style="padding: 48px 24px; text-align: center; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 16px; background: var(--fxn-card-color); border: 1px dashed var(--fxn-divider-color); border-radius: 16px; width: 100%; box-sizing: border-box;">
                                <div style="width: 64px; height: 64px; border-radius: 18px; background: var(--fxn-card-color-hover); border: 1px solid var(--fxn-divider-color); display: flex !important; align-items: center !important; justify-content: center !important; color: var(--fxn-text-main); margin: 0 auto !important; align-self: center !important;">
                                    <span class="material-symbols-rounded" style="font-size: 32px; color: var(--fxn-text-main); display: flex; align-items: center; justify-content: center;">auto_awesome</span>
                                </div>
                                <div style="display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 6px; max-width: 480px; width: 100%; margin: 0 auto !important; text-align: center !important;">
                                    <div style="font-size: 17px; font-weight: 700; color: var(--fxn-text-main); letter-spacing: -0.01em; text-align: center !important;">Данная функция требует доработки</div>
                                    <div style="font-size: 13px; color: var(--fxn-text-desc); line-height: 1.55; text-align: center !important;">
                                        В настоящее время модуль интеллектуальной конфигурации сообщений дорабатывается и улучшается. В следующей версии расширения он обязательно будет доступен.
                                    </div>
                                </div>
                                <div style="display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 7px; padding: 6px 14px; border-radius: 999px; background: var(--fxn-card-color-hover); border: 1px solid var(--fxn-divider-color); color: var(--fxn-text-main); font-size: 12px; font-weight: 600; letter-spacing: 0.02em; margin: 0 auto !important; align-self: center !important;">
                                    <span class="material-symbols-rounded" style="font-size: 16px; color: var(--fxn-text-desc);">schedule</span>
                                    <span>В следующей версии обязательно будет доступно</span>
                                </div>
                            </div>

                            <!-- [DEV: В РАЗРАБОТКЕ - СОДЕРЖИМОЕ ЗАКОММЕНТИРОВАНО]
<!- - STEP 1: СТИЛЬ И ТОН - ->
                            <div class="section-label">1. Стиль и тон сообщений</div>
                            <div class="group" style="padding:16px;display:flex;flex-direction:column;gap:14px;">
                                <div style="width:100%;">
                                    <div style="font-size:12px;font-weight:600;color:var(--fxn-text-main);margin-bottom:10px;">Готовые стили:</div>
                                    <div class="fxn-aimsg-presets-grid" id="fxnAiMsgPresets" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;box-sizing:border-box;">
                                        <button type="button" class="fxn-aimsg-preset-pill active" data-preset="polite_brief">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">verified</span>
                                            <span class="fxn-aimsg-preset-name">Вежливо, кратко</span>
                                        </button>
                                        <button type="button" class="fxn-aimsg-preset-pill" data-preset="friendly_creative">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">waving_hand</span>
                                            <span class="fxn-aimsg-preset-name">Дружелюбно</span>
                                        </button>
                                        <button type="button" class="fxn-aimsg-preset-pill" data-preset="premium_care">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">star</span>
                                            <span class="fxn-aimsg-preset-name">Премиум-сервис</span>
                                        </button>
                                        <button type="button" class="fxn-aimsg-preset-pill" data-preset="turbo_speed">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">bolt</span>
                                            <span class="fxn-aimsg-preset-name">Турбо-продавец</span>
                                        </button>
                                        <button type="button" class="fxn-aimsg-preset-pill" data-preset="gamer_vibe">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">auto_awesome</span>
                                            <span class="fxn-aimsg-preset-name">Игровой стиль</span>
                                        </button>
                                        <button type="button" class="fxn-aimsg-preset-pill" data-preset="trust_warranty">
                                            <span class="material-symbols-rounded fxn-aimsg-preset-ico">verified_user</span>
                                            <span class="fxn-aimsg-preset-name">Надёжность</span>
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label class="field-label" for="fxnAiMsgCustomStyle" style="display:block;margin-bottom:8px;">Индивидуальные требования к тексту:</label>
                                    <textarea id="fxnAiMsgCustomStyle" class="template-input fxn-aimsg-textarea" placeholder="Опишите желаемый стиль своими словами (например: Вежливо, коротко и по делу, на «Вы», без лишней вежливости, четкие инструкции)..."></textarea>
                                </div>
                            </div>

                            <!- - STEP 2: ВЫБОРКА БЛОКОВ - ->
                            <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;">
                                <span>2. Разделы для настройки</span>
                                <div style="display:flex;gap:8px;">
                                    <button type="button" id="fxnAiSelectAllBlocksBtn" class="fxn-aimsg-action-btn">Выбрать все</button>
                                    <button type="button" id="fxnAiDeselectAllBlocksBtn" class="fxn-aimsg-action-btn">Снять все</button>
                                </div>
                            </div>
                            <div class="group" style="padding:14px;display:flex;flex-direction:column;gap:12px;">
                                <!- - CARD 1: ОТЗЫВЫ - ->
                                <div class="fxn-aimsg-block-card selected" data-block="reviews">
                                    <div class="fxn-aimsg-card-head">
                                        <label class="fxn-aimsg-checkbox-container" title="Включить / выключить раздел">
                                            <input type="checkbox" id="fxnAiBlockReviews" class="fxn-aimsg-native-cb" checked>
                                            <span class="fxn-aimsg-custom-cb">
                                                <svg class="fxn-aimsg-cb-svg" viewBox="0 0 16 16" fill="none">
                                                    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                                                </svg>
                                            </span>
                                        </label>
                                        <div class="fxn-aimsg-head-content" data-toggle-expand="reviews">
                                            <div class="fxn-aimsg-title-row">
                                                <span class="material-symbols-rounded fxn-aimsg-title-ico">reviews</span>
                                                <span class="fxn-aimsg-title-text">Ответы на отзывы (1–5 звезд)</span>
                                                <span class="fxn-aimsg-tag">5 полей</span>
                                                <span class="material-symbols-rounded fxn-aimsg-expand-arrow">keyboard_arrow_down</span>
                                            </div>
                                            <div class="fxn-aimsg-block-desc">
                                                Индивидуальные автоответы под каждую оценку покупателя. Позволяет мгновенно благодарить за высокую оценку или оперативно решать вопросы при низкой оценке. Нажмите, чтобы посмотреть список входящих полей.
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-sublist" id="fxnAiSublist_reviews" style="display:none;">
                                        <div class="fxn-aimsg-sublist-header">Состав раздела:</div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">star</span>
                                            <span class="fxn-aimsg-sub-name">5 звезд:</span>
                                            <span class="fxn-aimsg-sub-desc">Благодарность за покупку и приглашение вернуться</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">star</span>
                                            <span class="fxn-aimsg-sub-name">4 звезды:</span>
                                            <span class="fxn-aimsg-sub-desc">Спасибо за отзыв и предложение помощи в чате</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">star</span>
                                            <span class="fxn-aimsg-sub-name">3 звезды:</span>
                                            <span class="fxn-aimsg-sub-desc">Вежливое выяснение проблемы и готовность всё решить</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet warn">warning</span>
                                            <span class="fxn-aimsg-sub-name">2 звезды:</span>
                                            <span class="fxn-aimsg-sub-desc">Извинения за неудобство, замена или возврат средств</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet err">error</span>
                                            <span class="fxn-aimsg-sub-name">1 звезда:</span>
                                            <span class="fxn-aimsg-sub-desc">Срочное решение вопроса в личных сообщениях</span>
                                        </div>
                                    </div>
                                </div>

                                <!- - CARD 2: АВТООТВЕТЧИК - ->
                                <div class="fxn-aimsg-block-card selected" data-block="chatAr">
                                    <div class="fxn-aimsg-card-head">
                                        <label class="fxn-aimsg-checkbox-container" title="Включить / выключить раздел">
                                            <input type="checkbox" id="fxnAiBlockChatAr" class="fxn-aimsg-native-cb" checked>
                                            <span class="fxn-aimsg-custom-cb">
                                                <svg class="fxn-aimsg-cb-svg" viewBox="0 0 16 16" fill="none">
                                                    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                                                </svg>
                                            </span>
                                        </label>
                                        <div class="fxn-aimsg-head-content" data-toggle-expand="chatAr">
                                            <div class="fxn-aimsg-title-row">
                                                <span class="material-symbols-rounded fxn-aimsg-title-ico">forum</span>
                                                <span class="fxn-aimsg-title-text">Автоответчик в чате</span>
                                                <span class="fxn-aimsg-tag">3 поля</span>
                                                <span class="material-symbols-rounded fxn-aimsg-expand-arrow">keyboard_arrow_down</span>
                                            </div>
                                            <div class="fxn-aimsg-block-desc">
                                                Приветственные и сервисные сообщения в диалоге с клиентом: первое приветствие покупателя, сообщение сразу после оплаты заказа и финальное подтверждение сделки.
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-sublist" id="fxnAiSublist_chatAr" style="display:none;">
                                        <div class="fxn-aimsg-sublist-header">Состав раздела:</div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">chat</span>
                                            <span class="fxn-aimsg-sub-name">Приветствие:</span>
                                            <span class="fxn-aimsg-sub-desc">Первое сообщение покупателю при открытии диалога</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">shopping_cart_checkout</span>
                                            <span class="fxn-aimsg-sub-name">Новый заказ:</span>
                                            <span class="fxn-aimsg-sub-desc">Мгновенное сообщение после оплаты заказа</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">task_alt</span>
                                            <span class="fxn-aimsg-sub-name">Подтверждение сделки:</span>
                                            <span class="fxn-aimsg-sub-desc">Благодарность за закрытие сделки и просьба отзыва</span>
                                        </div>
                                    </div>
                                </div>

                                <!- - CARD 3: БОНУС - ->
                                <div class="fxn-aimsg-block-card selected" data-block="bonus">
                                    <div class="fxn-aimsg-card-head">
                                        <label class="fxn-aimsg-checkbox-container" title="Включить / выключить раздел">
                                            <input type="checkbox" id="fxnAiBlockBonus" class="fxn-aimsg-native-cb" checked>
                                            <span class="fxn-aimsg-custom-cb">
                                                <svg class="fxn-aimsg-cb-svg" viewBox="0 0 16 16" fill="none">
                                                    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                                                </svg>
                                            </span>
                                        </label>
                                        <div class="fxn-aimsg-head-content" data-toggle-expand="bonus">
                                            <div class="fxn-aimsg-title-row">
                                                <span class="material-symbols-rounded fxn-aimsg-title-ico">redeem</span>
                                                <span class="fxn-aimsg-title-text">Бонус за отзыв 5 звезд</span>
                                                <span class="fxn-aimsg-tag">1 поле</span>
                                                <span class="material-symbols-rounded fxn-aimsg-expand-arrow">keyboard_arrow_down</span>
                                            </div>
                                            <div class="fxn-aimsg-block-desc">
                                                Автоматическая отправка персонального промокода, подарка или накопительной скидки после оставленного покупателем положительного отзыва на высшую оценку.
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-sublist" id="fxnAiSublist_bonus" style="display:none;">
                                        <div class="fxn-aimsg-sublist-header">Состав раздела:</div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">redeem</span>
                                            <span class="fxn-aimsg-sub-name">Текст бонуса:</span>
                                            <span class="fxn-aimsg-sub-desc">Сообщение с промокодом, подарком или скидкой в чат</span>
                                        </div>
                                    </div>
                                </div>

                                <!- - CARD 4: ШАБЛОНЫ - ->
                                <div class="fxn-aimsg-block-card selected" data-block="templates">
                                    <div class="fxn-aimsg-card-head">
                                        <label class="fxn-aimsg-checkbox-container" title="Включить / выключить раздел">
                                            <input type="checkbox" id="fxnAiBlockTemplates" class="fxn-aimsg-native-cb" checked>
                                            <span class="fxn-aimsg-custom-cb">
                                                <svg class="fxn-aimsg-cb-svg" viewBox="0 0 16 16" fill="none">
                                                    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                                                </svg>
                                            </span>
                                        </label>
                                        <div class="fxn-aimsg-head-content" data-toggle-expand="templates">
                                            <div class="fxn-aimsg-title-row">
                                                <span class="material-symbols-rounded fxn-aimsg-title-ico">description</span>
                                                <span class="fxn-aimsg-title-text">Шаблоны быстрых ответов</span>
                                                <span class="fxn-aimsg-tag">7 шаблонов</span>
                                                <span class="material-symbols-rounded fxn-aimsg-expand-arrow">keyboard_arrow_down</span>
                                            </div>
                                            <div class="fxn-aimsg-block-desc">
                                                Кнопки быстрых заготовленных фраз в карточке чата сделки: статус готовности, инструкции по активации, просьба оставить отзыв и гарантийные обязательства.
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-sublist" id="fxnAiSublist_templates" style="display:none;">
                                        <div class="fxn-aimsg-sublist-header">Состав раздела:</div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">chat</span>
                                            <span class="fxn-aimsg-sub-name">Приветствие:</span>
                                            <span class="fxn-aimsg-sub-desc">Стандартная фраза начала диалога</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">check_circle</span>
                                            <span class="fxn-aimsg-sub-name">Заказ выполнен:</span>
                                            <span class="fxn-aimsg-sub-desc">Инструкция по подтверждению заказа на FunPay</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">rate_review</span>
                                            <span class="fxn-aimsg-sub-name">Попросить отзыв:</span>
                                            <span class="fxn-aimsg-sub-desc">Вежливая просьба оставить оценку</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">favorite</span>
                                            <span class="fxn-aimsg-sub-name">Спасибо за заказ:</span>
                                            <span class="fxn-aimsg-sub-desc">Финальная благодарность покупателю с датой</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">description</span>
                                            <span class="fxn-aimsg-sub-name">Инструкция:</span>
                                            <span class="fxn-aimsg-sub-desc">Пошаговая инструкция по активации и получению</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">hourglass_top</span>
                                            <span class="fxn-aimsg-sub-name">Ожидание:</span>
                                            <span class="fxn-aimsg-sub-desc">Предупреждение о подготовке выдачи</span>
                                        </div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">verified_user</span>
                                            <span class="fxn-aimsg-sub-name">Гарантия:</span>
                                            <span class="fxn-aimsg-sub-desc">Напоминание о гарантии и поддержке продавца</span>
                                        </div>
                                    </div>
                                </div>

                                <!- - CARD 5: ЗАПРОС ОТЗЫВА В ЗАКАЗЕ - ->
                                <div class="fxn-aimsg-block-card selected" data-block="reviewReq">
                                    <div class="fxn-aimsg-card-head">
                                        <label class="fxn-aimsg-checkbox-container" title="Включить / выключить раздел">
                                            <input type="checkbox" id="fxnAiBlockReviewReq" class="fxn-aimsg-native-cb" checked>
                                            <span class="fxn-aimsg-custom-cb">
                                                <svg class="fxn-aimsg-cb-svg" viewBox="0 0 16 16" fill="none">
                                                    <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
                                                </svg>
                                            </span>
                                        </label>
                                        <div class="fxn-aimsg-head-content" data-toggle-expand="reviewReq">
                                            <div class="fxn-aimsg-title-row">
                                                <span class="material-symbols-rounded fxn-aimsg-title-ico">send</span>
                                                <span class="fxn-aimsg-title-text">Кнопка просьбы об отзыве в заказе</span>
                                                <span class="fxn-aimsg-tag">1 поле</span>
                                                <span class="material-symbols-rounded fxn-aimsg-expand-arrow">keyboard_arrow_down</span>
                                            </div>
                                            <div class="fxn-aimsg-block-desc">
                                                Текст, который автоматически подставляется в чат по нажатию быстрой кнопки запроса отзыва в карточке завершенного заказа.
                                            </div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-sublist" id="fxnAiSublist_reviewReq" style="display:none;">
                                        <div class="fxn-aimsg-sublist-header">Состав раздела:</div>
                                        <div class="fxn-aimsg-subitem">
                                            <span class="material-symbols-rounded fxn-aimsg-sub-bullet">send</span>
                                            <span class="fxn-aimsg-sub-name">Текст запроса:</span>
                                            <span class="fxn-aimsg-sub-desc">Сообщение, вставляемое в чат по клику на кнопку в заказе</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!- - STEP 3: ПАРАМЕТРЫ - ->
                            <div class="section-label">3. Параметры</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">code</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Переменные FunPay</div>
                                        <div class="row-sub">Автоматическая подстановка {buyername}, {lotname}, {welcome}, {orderlink}</div>
                                    </div>
                                    <button class="switch on" id="fxnAiOptionVars" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">text_fields</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Строго без эмодзи</div>
                                        <div class="row-sub">Использовать только чистый текст и знаки препинания без смайлов</div>
                                    </div>
                                    <button class="switch on" id="fxnAiOptionNoEmoji" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">shuffle</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Spintax-рандомизация {вариант 1|вариант 2}</div>
                                        <div class="row-sub">Генерировать альтернативные фразы для разнообразия автоответов</div>
                                    </div>
                                    <button class="switch" id="fxnAiOptionSpintax" data-toggle></button>
                                </div>
                            </div>

                            <!- - ACTION BUTTON & STATUS - ->
                            <div style="margin:20px 0 10px 0;">
                                <button type="button" id="fxnAiMsgGenerateBtn" class="btn btn-solid fxn-aimsg-generate-btn">
                                    <span class="material-symbols-rounded fxn-aimsg-btn-icon">auto_awesome</span>
                                    <span class="fxn-aimsg-btn-text">Сгенерировать сообщения через ИИ</span>
                                </button>
                                <div id="fxnAiGenCooldownBadge" class="fxn-aimsg-cd-badge" style="display:flex;align-items:center;gap:6px;margin-top:7px;font-size:11.5px;color:var(--fxn-text-subtle);"></div>
                            </div>

                            <div id="fxnAiMsgStatus" class="fxn-aimsg-status-box" style="display:none;"></div>

                            <!- - STEP 4: РЕЗУЛЬТАТЫ ПРЕДПРОСМОТРА И ПРИМЕНЕНИЕ - ->
                            <div id="fxnAiMsgResults" class="fxn-aimsg-results-box" style="display:none;">
                                <div class="fxn-aimsg-results-header">
                                    <div class="fxn-aimsg-results-title-wrap">
                                        <span class="material-symbols-rounded" style="color:var(--fxn-accent,#ffffff);">check_circle</span>
                                        <div>
                                            <div class="fxn-aimsg-results-title">Сообщения сформированы</div>
                                            <div class="fxn-aimsg-results-sub">Отметьте нужные поля галочками или вставьте по отдельности</div>
                                        </div>
                                    </div>
                                    <div class="fxn-aimsg-results-actions" style="display:flex;align-items:center;gap:8px;">
                                        <button type="button" id="fxnAiResultsSelectAllBtn" class="fxn-aimsg-action-btn" title="Выбрать все карточки" style="padding:4px 9px;font-size:11.5px;">Все</button>
                                        <button type="button" id="fxnAiResultsDeselectAllBtn" class="fxn-aimsg-action-btn" title="Снять выбор со всех карточек" style="padding:4px 9px;font-size:11.5px;">Снять</button>
                                        <button type="button" id="fxnAiMsgApplyAllBtn" class="btn btn-solid fxn-aimsg-apply-btn" title="Вставить выбранные тексты и сохранить">
                                            <span class="material-symbols-rounded">save</span>
                                            <span id="fxnAiApplyBtnText">Применить выбранное</span>
                                        </button>
                                    </div>
                                </div>

                                <div id="fxnAiMsgResultsCards" class="fxn-aimsg-cards-list"></div>

                                <div class="fxn-aimsg-bottom-bar" style="margin-top:16px;">
                                    <button type="button" id="fxnAiMsgApplyAllBottomBtn" class="btn btn-solid fxn-aimsg-apply-btn" style="width:100%;justify-content:center;">
                                        <span class="material-symbols-rounded">done_all</span>
                                        <span id="fxnAiApplyBottomBtnText">Применить выбранные поля</span>
                                    </button>
                                </div>
                            </div>

                            <!- - SUCCESS BANNER - ->
                            <div id="fxnAiMsgSuccessBanner" class="fxn-aimsg-success-banner" style="display:none;">
                                <div style="display:flex;align-items:center;gap:12px;">
                                    <span class="material-symbols-rounded" style="font-size:26px;color:var(--fxn-accent,#ffffff);">task_alt</span>
                                    <div>
                                        <div style="font-weight:600;font-size:13.5px;color:var(--fxn-text-main);">Настройки успешно обновлены и сохранены</div>
                                        <div style="font-size:12px;color:var(--fxn-text-subtle);">Все сгенерированные сообщения вставлены в поля расширения.</div>
                                    </div>
                                </div>
                                <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
                                    <button type="button" class="btn btn-outline" id="fxnAiJumpAutoReviewBtn" style="font-size:12px;padding:6px 14px;">
                                        Открыть Авто-ответчик & Отзывы
                                    </button>
                                    <button type="button" class="btn btn-outline" id="fxnAiJumpTemplatesBtn" style="font-size:12px;padding:6px 14px;">
                                        Открыть Шаблоны ответов
                                    </button>
                                </div>
                            </div>

                        
                            -->
                        </div>
                    </section>

                    <!-- PANEL 1: ОБЩИЕ НАСТРОЙКИ (GENERAL) -->
                    <section class="panel active foxen-page-content" id="general" data-page="general">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">settings</span></div>
                                <div>
                                    <div class="crumb">Главная & Настройки</div>
                                    <h1>Общие настройки</h1>
                                    <p>Базовые параметры отображения и поведение расширения</p>
                                </div>
                                <div class="status-pill on"><span class="material-symbols-rounded">check_circle</span><span>АКТИВНО</span></div>
                            </div>

                            <div class="fxn-free-gift-banner fxn-free-gift-banner--general" role="region" aria-label="Бесплатный Foxen Premium на 1 месяц">
                                <div class="fxn-free-gift-icon" aria-hidden="true">
                                    <span class="material-symbols-rounded">redeem</span>
                                </div>
                                <div class="fxn-free-gift-text">
                                    <div class="fxn-free-gift-title">Foxen Premium на 1 месяц <span class="fxn-free-gift-tag">Бесплатно</span></div>
                                    <div class="fxn-free-gift-sub">Подпишитесь на канал и группу в @foxenbot — ключ выдаётся сразу</div>
                                </div>
                                <div class="fxn-free-gift-actions">
                                    <button type="button" class="fxn-free-gift-secondary fxn-free-gift-activate-btn">Ввести ключ</button>
                                    <a href="https://t.me/foxenbot?start=free_premium" target="_blank" rel="noopener noreferrer" class="fxn-free-gift-cta">
                                        <span>Забрать ключ</span>
                                        <span class="material-symbols-rounded" aria-hidden="true">arrow_outward</span>
                                    </a>
                                </div>
                            </div>

                            <div class="section-label">Интерфейс и статистика</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">bar_chart</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Статистика продаж</div>
                                        <div class="row-sub">Отображать подробные графики и статистику в разделе «Продажи»</div>
                                    </div>
                                    <button class="switch on" id="showSalesStatsCheckbox" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">account_balance</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Статистика финансов</div>
                                        <div class="row-sub">Отображать детальную статистику доходов и расходов в «Финансы»</div>
                                    </div>
                                    <button class="switch on" id="showFinanceStatsCheckbox" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">visibility_off</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Скрыть баланс</div>
                                        <div class="row-sub">Маскировать точную сумму баланса в шапке сайта для стримов и скриншотов</div>
                                    </div>
                                    <button class="switch" id="hideBalanceCheckbox" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">dashboard</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Кастомная главная страница</div>
                                        <div class="row-sub">Применить современную домашнюю страницу FunPay с улучшенным поиском</div>
                                    </div>
                                    <button class="switch on" id="enableRedesignedHomepageGeneral" data-toggle></button>
                                </div>
                            </div>

                            <div class="section-label">Торговля и автоматизация</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">autorenew</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Авто-восстановление лотов</div>
                                        <div class="row-sub">Автоматически возвращать деактивированные лоты при пополнении остатка</div>
                                    </div>
                                    <button class="switch on" id="fpAutoRestoreEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">pause_circle</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Авто-деактивация лотов</div>
                                        <div class="row-sub">Скрывать лоты при исчерпании остатка товара</div>
                                    </div>
                                    <button class="switch" id="fpAutoDisableEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">edit_note</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Быстрое редактирование цен</div>
                                        <div class="row-sub">Возможность менять цену прямо в таблице предложений без захода в лот</div>
                                    </div>
                                    <button class="switch on" id="foxenInlinePriceEditor" data-toggle></button>
                                </div>
                            </div>

                            <div class="section-label">Чат и общение</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">reply</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Быстрый ответ и цитирование</div>
                                        <div class="row-sub">Кнопка ответа на конкретные сообщения покупателя в чате</div>
                                    </div>
                                    <button class="switch on" id="foxenChatReply" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">sticky_note_2</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Заметки к лотам в чате</div>
                                        <div class="row-sub">Отображать ваши подсказки и заметки к товару прямо в диалоге</div>
                                    </div>
                                    <button class="switch on" id="foxenChatLotNotes" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">blur_on</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Размытие списка чатов</div>
                                        <div class="row-sub">Скрывать имена и текст сообщений в левой панели (режим стримера / защита от показа)</div>
                                    </div>
                                    <button class="switch" id="foxenBlurChatContacts" data-toggle></button>
                                </div>
                            </div>

                            <div class="section-label">Звуковые уведомления & аудио</div>
                            <div class="fxn-sound-section-card">
                                <div class="fxn-sound-header">
                                    <div class="fxn-sound-header-left">
                                        <div class="fxn-sound-header-icon">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                                <path d="M12 3v18"></path>
                                                <path d="M8 8v8"></path>
                                                <path d="M4 11v2"></path>
                                                <path d="M16 6v12"></path>
                                                <path d="M20 10v4"></path>
                                            </svg>
                                        </div>
                                        <div class="fxn-sound-header-text">
                                            <div class="fxn-sound-crumb">ЗВУКОВЫЕ УВЕДОМЛЕНИЯ & АУДИО</div>
                                            <h2 class="fxn-sound-title">Звук уведомлений</h2>
                                            <p class="fxn-sound-desc">Сигнал при новых сообщениях и заказах</p>
                                        </div>
                                    </div>
                                    <button id="testNotificationSound" class="fxn-sound-preview-action-btn" type="button" title="Прослушать текущий выбранный звук">
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                            <polygon points="5 3 19 12 5 21 5 3"/>
                                        </svg>
                                        <span>Прослушать</span>
                                    </button>
                                </div>

                                <input type="hidden" id="notificationSound" value="default">

                                <div class="fxn-sound-grid-container">
                                    <div class="fxn-sound-chips-grid" id="fxnSoundChips">
                                        <!-- 1: Default -->
                                        <button type="button" class="fxn-vireon-sound-chip active" data-sound="default">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                                    <path d="M4 4l3 8-4 5c0 0 5 3 9 3s9-3 9-3l-4-5 3-8-6 3-3-2-3 2-6-3z"/>
                                                    <circle cx="9" cy="13" r="1" fill="currentColor"/>
                                                    <circle cx="15" cy="13" r="1" fill="currentColor"/>
                                                    <path d="M12 16a1 1 0 0 0 0-2 1 1 0 0 0 0 2z" fill="currentColor"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">Default</span>
                                            </div>
                                        </button>

                                        <!-- 2: Telegram -->
                                        <button type="button" class="fxn-vireon-sound-chip" data-sound="tg">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                    <line x1="22" y1="2" x2="11" y2="13"/>
                                                    <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">Telegram</span>
                                            </div>
                                        </button>

                                        <!-- 3: ВКонтакте -->
                                        <button type="button" class="fxn-vireon-sound-chip" data-sound="vk">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M13.162 18.994c.609 0 .858-.406.851-.915-.031-1.917.714-2.949 2.059-1.604 1.488 1.488 1.796 2.519 3.603 2.519h3.2c.808 0 1.126-.405.894-1.182-.825-2.61-3.753-5.289-3.741-5.713.067-.424.965-1.282 2.833-3.924 1.848-2.609 2.088-4.175 1.258-4.175h-3.166c-.663 0-.965.311-1.222.954-.836 2.15-2.35 4.316-2.948 4.316-.222 0-.323-.102-.323-.662V7.126c0-.895-.262-1.126-.826-1.126h-4.966c-.516 0-.825.385-.825.75 0 .71.954.873 1.053 2.87v4.338c0 .951-.171 1.125-.547 1.125-.998 0-3.424-3.666-4.869-7.864-.277-.808-.557-1.137-1.37-1.137H2.47c-.83 0-.996.39-.996.822 0 .769.985 4.606 4.582 9.697 2.399 3.447 5.776 5.393 7.106 5.393z"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">ВКонтакте</span>
                                            </div>
                                        </button>

                                        <!-- 4: iPhone -->
                                        <button type="button" class="fxn-vireon-sound-chip" data-sound="iphone">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.84c.62-.75 1.04-1.8 0.92-2.84-.9.04-1.99.6-2.63 1.35-.57.65-1.07 1.71-.93 2.72.99.08 2.02-.48 2.64-1.23z"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">iPhone</span>
                                            </div>
                                        </button>

                                        <!-- 5: Discord -->
                                        <button type="button" class="fxn-vireon-sound-chip" data-sound="discord">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">Discord</span>
                                            </div>
                                        </button>

                                        <!-- 6: WhatsApp -->
                                        <button type="button" class="fxn-vireon-sound-chip" data-sound="whatsapp">
                                            <div class="fxn-sound-chip-lead">
                                                <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                                                </svg>
                                                <span class="fxn-sound-chip-title">WhatsApp</span>
                                            </div>
                                        </button>
                                    </div>

                                    <!-- 7: Своя мелодия -->
                                    <button type="button" class="fxn-vireon-sound-chip fxn-vireon-sound-chip-full" data-sound="custom">
                                        <div class="fxn-sound-chip-lead">
                                            <svg class="fxn-sound-chip-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                <path d="M9 18V5l12-2v13"></path>
                                                <circle cx="6" cy="18" r="3"></circle>
                                                <circle cx="18" cy="16" r="3"></circle>
                                            </svg>
                                            <span class="fxn-sound-chip-title">Своя мелодия</span>
                                            <span class="fxn-sound-chip-badge">Пользовательский WAV</span>
                                        </div>
                                    </button>
                                </div>

                                <!-- Volume Slider Section -->
                                <div class="fxn-sound-volume-wrap">
                                    <div class="fxn-sound-volume-header">
                                        <div class="fxn-sound-volume-left">
                                            <svg class="fxn-sound-vol-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
                                            </svg>
                                            <span class="fxn-sound-vol-label">Громкость звука</span>
                                        </div>
                                        <span id="notificationVolumeValue" class="fxn-sound-vol-value">100%</span>
                                    </div>
                                    <input type="range" id="notificationVolume" min="0" max="100" value="100" class="fxn-vireon-slider">
                                </div>


                                <!-- Custom Sound Waveform Editor Container -->
                                <div id="fxnCustomSoundBlock" class="fxn-custom-sound-box fxn-hidden" style="display:none !important;">
                                    <div class="fxn-custom-sound-top">
                                        <div class="fxn-custom-sound-meta">
                                            <div class="fxn-custom-sound-title">Своя мелодия для уведомлений</div>
                                            <div class="fxn-custom-sound-file" id="fxnCustomSoundFileName">Файл не выбран</div>
                                        </div>
                                        <input type="file" id="fxnCustomSoundInput" accept="audio/*" style="display:none;">
                                        <button type="button" id="fxnCustomSoundUploadBtn" class="fxn-sound-btn-upload">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                                <polyline points="17 8 12 3 7 8"/>
                                                <line x1="12" y1="3" x2="12" y2="15"/>
                                            </svg>
                                            <span>Загрузить аудиофайл</span>
                                        </button>
                                    </div>

                                    <div id="fxnCustomSoundEditor" style="display:none;">
                                        <div class="fxn-custom-sound-editor-header">
                                            <span class="fxn-custom-sound-range" id="fxnCustomSoundRange">0:00 - 0:05 (5.0 сек)</span>
                                            <span class="fxn-custom-sound-hint">Потяните за края для обрезки</span>
                                        </div>

                                        <div id="fxnWaveWrap" class="fxn-wave-wrapper">
                                            <canvas id="fxnWaveCanvas" class="fxn-wave-canvas"></canvas>
                                            <div id="fxnWaveSel" class="fxn-wave-selection"></div>
                                            <div id="fxnWaveSelHandleL" class="fxn-wave-handle handle-left" title="Начало отрезка"></div>
                                            <div id="fxnWaveSelHandleR" class="fxn-wave-handle handle-right" title="Конец отрезка"></div>
                                            <div id="fxnWavePlayhead" class="fxn-wave-playhead" style="display:none;"></div>
                                        </div>

                                        <div class="fxn-custom-sound-actions">
                                            <button type="button" id="fxnCustomSoundPreviewBtn" class="fxn-sound-action-subbtn">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                                    <polygon points="5 3 19 12 5 21 5 3"/>
                                                </svg>
                                                <span>Прослушать отрезок</span>
                                            </button>
                                            <button type="button" id="fxnCustomSoundSaveBtn" class="fxn-sound-action-subbtn fxn-save-subbtn">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                                                    <polyline points="17 21 17 13 7 13 7 21"/>
                                                    <polyline points="7 3 7 8 15 8"/>
                                                </svg>
                                                <span>Сохранить мелодию</span>
                                            </button>
                                        </div>

                                        <div id="fxnCustomSoundSaved" class="fxn-custom-sound-saved-alert" style="display:none;">
                                            ✓ Мелодия (<span id="fxnCustomSoundSavedLen">5.0</span> сек) сохранена и установлена
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="section-label">Discord Webhook логирование</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">notifications_active</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Отправка логов в Discord</div>
                                        <div class="row-sub">Уведомления о продажах, заказах и событиях в ваш Discord сервер</div>
                                    </div>
                                    <button class="switch" id="discordLogEnabled" data-toggle></button>
                                </div>
                            </div>
                            <div id="discordSettingsContainer" class="group" style="padding:16px;display:flex;flex-direction:column;gap:12px;">
                                <div>
                                    <label class="field-label">Discord Webhook URL</label>
                                    <input type="text" id="discordWebhookUrl" class="fxn-input" placeholder="https://discord.com/api/webhooks/..." style="width:100%;">
                                </div>
                                <div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap;">
                                    <div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--fxn-text-main);">
                                        <button class="switch" id="discordPingEveryone" data-toggle type="button"></button>
                                        <span style="cursor:pointer;" onclick="document.getElementById('discordPingEveryone')?.click()">Пинг @everyone</span>
                                    </div>
                                    <div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--fxn-text-main);">
                                        <button class="switch" id="discordPingHere" data-toggle type="button"></button>
                                        <span style="cursor:pointer;" onclick="document.getElementById('discordPingHere')?.click()">Пинг @here</span>
                                    </div>
                                </div>
                                <button id="testDiscordWebhookBtn" class="btn btn-ghost" type="button" style="align-self:flex-start;"><span class="material-symbols-rounded">send</span>Отправить тест в Discord</button>
                            </div>

                            <div class="section-label">Идентификация и приватность</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">fingerprint</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Идентификатор Foxen</div>
                                        <div class="row-sub">Отображать метку «Foxen» у собеседников, которые также пользуются расширением</div>
                                    </div>
                                    <button class="switch on" id="fxnIdentifierEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">bug_report</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Локальная телеметрия ошибок</div>
                                        <div class="row-sub">Автоматический сбор и исправление непредвиденных сбоев скрипта</div>
                                    </div>
                                    <button class="switch on" id="fxnTelemetryEnabled" data-toggle></button>
                                </div>
                            </div>

                        </div>
                    </section>

                    <!-- PANEL 2: ЧТО ТЕБЕ НУЖНО (NEEDS) -->
                    <section class="panel foxen-page-content" id="needs" data-page="needs">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">tune</span></div>
                                <div>
                                    <div class="crumb">Главная & Настройки</div>
                                    <h1>Что тебе нужно</h1>
                                    <p>Персональный конфигуратор функций: включите только необходимые инструменты</p>
                                </div>
                            </div>

                            <div id="fxn-needs-features-container"></div>
                        </div>
                    </section>

                    <!-- PANEL 3: АККАУНТЫ (ACCOUNTS) -->
                    <section class="panel foxen-page-content" id="accounts" data-page="accounts">
                        <div class="panel-body fxn-vireon-panel-body">
                            <button id="addCurrentAccountBtn" class="fxn-vireon-add-btn" type="button">
                                <div class="fxn-vireon-add-icon">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                                        <line x1="12" y1="5" x2="12" y2="19"/>
                                        <line x1="5" y1="12" x2="19" y2="12"/>
                                    </svg>
                                </div>
                                <span>Добавить текущий аккаунт в список</span>
                            </button>

                            <div class="fxn-vireon-sec-label">СОХРАНЕННЫЕ ПРОФИЛИ</div>
                            <div id="foxenAccountsList" class="fxn-vireon-cards-list"></div>

                            <button id="foxenCleanLogoutBtn" class="fxn-vireon-logout-btn" type="button">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                                    <polyline points="16 17 21 12 16 7"/>
                                    <line x1="21" y1="12" x2="9" y2="12"/>
                                </svg>
                                <span>Выйти из аккаунта FunPay (очистить куки)</span>
                            </button>
                        </div>
                    </section>

                    <!-- PANEL: СПРАВКА & ТУР (OVERVIEW) -->
                    <section class="panel foxen-page-content" id="overview" data-page="overview">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">info</span></div>
                                <div>
                                    <div class="crumb">Справка & О проекте</div>
                                    <h1>Справка & Видео-тур</h1>
                                    <p>Полный справочник по всем возможностям расширения Foxen</p>
                                </div>
                            </div>

                            <div class="preview-card" style="text-align:center;padding:48px 24px;">
                                <div style="display:inline-flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:50%;background:rgba(192,38,211,0.12);color:var(--fxn-primary-hover,#d946ef);margin-bottom:16px;">
                                    <span class="material-symbols-rounded" style="font-size:32px;">hourglass_top</span>
                                </div>
                                <div style="font-size:16px;font-weight:600;color:var(--fxn-text-main);margin-bottom:8px;">Готовим обзор...</div>
                                <p style="font-size:13px;color:var(--fxn-text-desc);max-width:440px;margin:0 auto;line-height:1.5;">Мы обновляем интерактивный тур и справочные материалы под новую версию Foxen. Скоро здесь появится актуальный обзор возможностей расширения.</p>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL 5: ПОДДЕРЖКА (SUPPORT) -->
                    <!-- PANEL 5: ПОДДЕРЖКА (SUPPORT) -->
                    <section class="panel foxen-page-content" id="support" data-page="support">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">favorite</span></div>
                                <div>
                                    <div class="crumb">Справка & О проекте</div>
                                    <h1>Поддержка проекта</h1>
                                    <p>Развитие расширения Foxen, подписка Premium, благодарность автору оригинального FunPay Tools и открытый исходный код</p>
                                </div>
                            </div>

                            <!-- БЛОК 1: ПОДДЕРЖКА FOXEN ЧЕРЕЗ PREMIUM (ОДИН РАЗРАБОТЧИК) -->
                            <div style="border-radius:14px;padding:20px 22px;background:var(--fxn-card-color);border:1px solid var(--fxn-divider-color);box-shadow:0 4px 20px rgba(0,0,0,0.12);margin-bottom:14px;">
                                <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--fxn-text-desc);letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">
                                    <span class="material-symbols-rounded" style="font-size:15px;color:var(--fxn-text-desc);">military_tech</span>
                                    <span>Foxen Premium</span>
                                </div>
                                <div style="font-size:16px;color:var(--fxn-text-main);font-weight:700;margin-bottom:8px;line-height:1.35;">
                                    Поддержите разработку Foxen подпиской Premium
                                </div>
                                <p style="font-size:12.5px;color:var(--fxn-text-desc);margin-bottom:16px;line-height:1.6;">
                                    Расширение Foxen создаётся и развивается <b>одним человеком</b> (<a href="https://github.com/SanoSenpay" target="_blank" style="color:var(--fxn-text-main);text-decoration:underline;text-underline-offset:2px;">SanoSenpai</a>) — в свободное время, без сторонних инвесторов и без навязчивой рекламы. Приобретая <b>Foxen Premium</b>, вы напрямую помогаете мне оплачивать серверную инфраструктуру Cloudflare Workers, инфраструктуру базы данных и токены нейросетей, а взамен получаете доступ ко всем эксклюзивным PRO-возможностям.
                                </p>

                                <div class="fxn-support-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;">
                                    <a href="https://foxen.cc/premium" target="_blank" rel="noopener noreferrer" class="btn btn-solid" style="font-weight:600;padding:10px 14px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;">
                                        <span class="material-symbols-rounded" style="font-size:18px;margin-right:6px;">stars</span>Купить Foxen Premium
                                    </a>
                                    <a href="https://t.me/FoxenFF" target="_blank" class="btn btn-ghost" style="font-weight:500;padding:10px 14px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;">
                                        <span class="material-symbols-rounded" style="font-size:18px;margin-right:6px;">send</span>Telegram-канал Foxen
                                    </a>
                                </div>
                            </div>

                            <!-- БЛОК 2: БЛАГОДАРНОСТЬ XAVIERSDEV И FUNPAY TOOLS PRO -->
                            <div style="border-radius:14px;padding:20px 22px;background:var(--fxn-card-color);border:1px solid var(--fxn-divider-color);box-shadow:0 4px 20px rgba(0,0,0,0.12);margin-bottom:14px;">
                                <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--fxn-text-desc);letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">
                                    <span class="material-symbols-rounded" style="font-size:15px;color:var(--fxn-text-desc);">handshake</span>
                                    <span>Благодарность оригиналу & XaviersDev</span>
                                </div>
                                <div style="font-size:16px;color:var(--fxn-text-main);font-weight:700;margin-bottom:8px;line-height:1.35;">
                                    Фундамент расширения: FunPay Tools от XaviersDev
                                </div>
                                <p style="font-size:12.5px;color:var(--fxn-text-desc);margin-bottom:12px;line-height:1.6;">
                                    Расширение <b>Foxen</b> существует благодаря огромному труду разработчика <b>XaviersDev</b> — создателя оригинального проекта <b>FunPay Tools</b> (лицензия MIT). Именно его идеи, смелость и открытая кодовая база заложили основу для современных инструментов работы на FunPay.
                                </p>
                                <div style="font-size:12px;color:var(--fxn-text-main);margin-bottom:16px;line-height:1.55;background:var(--fxn-card-color-hover);border:1px solid var(--fxn-divider-color);border-left:3px solid var(--fxn-accent-fg, var(--fxn-accent));padding:10px 14px;border-radius:8px;">
                                    💡 <b>Как поддержать автора оригинального проекта?</b><br>
                                    Вы можете выразить благодарность <b>XaviersDev</b>, купив подписку <b>FunPay Tools PRO</b> на официальном сайте оригинала или оставив отзыв в Chrome Web Store.
                                </div>
                                
                                <div class="fxn-support-grid-3" style="display:grid;grid-template-columns:repeat(3, 1fr);gap:8px;width:100%;">
                                    <a href="https://funpay.tools" target="_blank" class="btn btn-solid" style="font-weight:600;padding:9px 6px;font-size:11.5px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;white-space:nowrap;">
                                        <span class="material-symbols-rounded" style="font-size:16px;margin-right:4px;">verified</span>FunPay Tools PRO
                                    </a>
                                    <a href="https://github.com/XaviersDev/FunPay-Tools" target="_blank" class="btn btn-ghost" style="font-weight:500;padding:9px 6px;font-size:11.5px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;white-space:nowrap;">
                                        <span class="material-symbols-rounded" style="font-size:16px;margin-right:4px;">code</span>GitHub XaviersDev
                                    </a>
                                    <a href="https://chromewebstore.google.com/detail/funpay-tools/pibmnjjfpojnakckilflcboodkndkibb/reviews" target="_blank" class="btn btn-ghost" style="font-weight:500;padding:9px 6px;font-size:11.5px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;white-space:nowrap;">
                                        <span class="material-symbols-rounded" style="font-size:16px;margin-right:4px;">thumb_up</span>Отзыв в Chrome
                                    </a>
                                </div>
                            </div>

                            <!-- БЛОК 3: БЕСПЛАТНЫЙ ВКЛАД (ЗВЁЗДЫ И ОТЗЫВЫ) -->
                            <div style="border-radius:14px;padding:18px 22px;background:var(--fxn-card-color);border:1px solid var(--fxn-divider-color);box-shadow:0 4px 20px rgba(0,0,0,0.12);">
                                <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--fxn-text-desc);letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">
                                    <span class="material-symbols-rounded" style="font-size:15px;color:var(--fxn-text-desc);">star</span>
                                    <span>Бесплатная поддержка</span>
                                </div>
                                <div style="font-size:14.5px;color:var(--fxn-text-main);font-weight:600;margin-bottom:6px;">Понравился Foxen? Уделите минуту!</div>
                                <p style="font-size:12.5px;color:var(--fxn-text-desc);margin-bottom:14px;line-height:1.55;">
                                    Даже без покупки подписки вы можете здорово поддержать меня. Поставьте звёздочку на GitHub или оставьте отзыв в каталоге Mozilla Add-ons — это вдохновляет продолжать разработку и помогает новым продавцам узнать о проекте.
                                </p>
                                <div class="fxn-support-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;">
                                    <a href="https://addons.mozilla.org/ru/firefox/addon/foxen/" target="_blank" class="btn btn-ghost" style="font-weight:500;padding:9px 14px;font-size:12.5px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;">
                                        <span class="material-symbols-rounded" style="font-size:17px;margin-right:6px;">rate_review</span>Отзыв в Mozilla Add-ons
                                    </a>
                                    <a href="https://github.com/SanoSenpay/Foxen" target="_blank" class="btn btn-ghost" style="font-weight:500;padding:9px 14px;font-size:12.5px;justify-content:center;text-align:center;width:100%;box-sizing:border-box;">
                                        <span class="material-symbols-rounded" style="font-size:17px;margin-right:6px;">star</span>Звезда на GitHub
                                    </a>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL 6: АВТО-ПОДНЯТИЕ (AUTOBUMP) -->
                    <section class="panel foxen-page-content" id="autobump" data-page="autobump">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">rocket_launch</span></div>
                                <div>
                                    <div class="crumb">Торговля & Лоты</div>
                                    <h1>Авто-Поднятие лотов</h1>
                                    <p>Автоматическое поднятие ваших предложений по настраиваемому таймеру</p>
                                </div>
                            </div>

                            <div class="section-label">Параметры автоподнятия</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">power_settings_new</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить авто-поднятие</div>
                                        <div class="row-sub">Автоматически поднимать лоты в фоне при открытом браузере</div>
                                    </div>
                                    <button class="switch" id="autoBumpEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">schedule</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Интервал поднятия (минуты)</div>
                                        <div class="row-sub">Минимум 5 мин. Рекомендуется 245 мин (раз в 4 часа + 5 мин запас)</div>
                                    </div>
                                    <input type="number" id="autoBumpCooldown" class="fxn-input" style="width:100px;text-align:right;" min="5" value="245">
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">checklist</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Выборочное поднятие категорий</div>
                                        <div class="row-sub">Поднимать только конкретно выбранные вами категории</div>
                                    </div>
                                    <button class="switch" id="selectiveBumpEnabled" data-toggle></button>
                                </div>
                                <div class="row" id="fxnSelectCategoriesRow">
                                    <div class="row-icon"><span class="material-symbols-rounded">category</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Список выбранных категорий</div>
                                        <div class="row-sub">Нажмите для выбора категорий для поднятия</div>
                                    </div>
                                    <button id="configureSelectiveBumpBtn" class="btn btn-ghost" type="button">Выбрать...</button>
                                </div>
                                <div class="row" id="fxnExcludeBumpRow">
                                    <div class="row-icon"><span class="material-symbols-rounded">block</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Исключить категории из поднятия <span id="fxnBumpExcludedCount" style="font-size:11px;font-weight:600;color:var(--fxn-text-desc);margin-left:6px;"></span></div>
                                        <div class="row-sub">Выберите категории, которые НЕ нужно поднимать при авто-поднятии</div>
                                    </div>
                                    <button id="configureExcludedBumpBtn" class="btn btn-ghost" type="button">Исключить...</button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">bolt</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Только категории с автовыдачей</div>
                                        <div class="row-sub">Поднимать только разделы, где есть товары со значком молнии</div>
                                    </div>
                                    <button class="switch" id="bumpOnlyAutoDelivery" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">auto_awesome</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Умное авто-поднятие</div>
                                        <div class="row-sub">Рандомизация задержки (±1–4 мин) для естественного поведения</div>
                                    </div>
                                    <button class="switch on" id="foxenSmartBumpEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div class="section-label">Консоль событий</div>
                            <div id="autoBumpConsole" class="foxen-console">Ожидание запуска сервиса автоподнятия...</div>
                        </div>
                    </section>

                    <!-- PANEL 7: АВТО-ОТВЕТЫ (AUTO_REVIEW) -->
                    <section class="panel foxen-page-content" id="auto_review" data-page="auto_review">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">smart_toy</span></div>
                                <div>
                                    <div class="crumb">Чат & Клиенты</div>
                                    <h1>Авто-Ответы & Автоответчик</h1>
                                    <p>Автоматические ответы на отзывы 1–5 звезд, приветствия и новые заказы</p>
                                </div>
                            </div>

                            <div class="template-variables-guide" style="background:rgba(255,255,255,0.03);border:1px solid var(--fxn-divider-color);border-radius:12px;padding:14px 16px;margin:16px 0;">
                                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                                    <div style="font-size:12.5px;font-weight:700;color:var(--fxn-text-main);">Переменные для автоответов:</div>
                                    <span style="font-size:11px;color:var(--fxn-text-subtle);">📋 Кликните на тег для копирования</span>
                                </div>
                                <div class="fxn-var-chips-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:8px;">
                                    <div class="fxn-var-item" data-code="{buyername}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{buyername}</span>
                                        <span class="var-desc">Имя покупателя</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{sellername}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{sellername}</span>
                                        <span class="var-desc">Ваш ник продавца</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{lotname}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{lotname}</span>
                                        <span class="var-desc">Название товара / лота</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{category}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{category}</span>
                                        <span class="var-desc">Категория / игра</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{orderid}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{orderid}</span>
                                        <span class="var-desc">Номер заказа (#ABC12345)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{orderlink}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{orderlink}</span>
                                        <span class="var-desc">Ссылка на страницу заказа</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{date}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{date}</span>
                                        <span class="var-desc">Текущая дата</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{time}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{time}</span>
                                        <span class="var-desc">Текущее время</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{welcome}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{welcome}</span>
                                        <span class="var-desc">Приветствие («Доброе утро»)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{rating}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{rating}</span>
                                        <span class="var-desc">Оценка отзыва (звёзды ★)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{вариант 1|вариант 2|вариант 3}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{вариант 1|вариант 2}</span>
                                        <span class="var-desc">Случайный выбор (Spintax)</span>
                                    </div>
                                </div>
                            </div>

                            <div class="section-label">Ответы на отзывы</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">reviews</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Авто-ответ на отзывы</div>
                                        <div class="row-sub">Мгновенный ответ покупателю в зависимости от оценки</div>
                                    </div>
                                    <button class="switch" id="autoReviewEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div class="group" style="padding:16px;display:flex;flex-direction:column;gap:12px;">
                                <div>
                                    <label class="field-label">⭐⭐⭐⭐⭐ (5 звёзд)</label>
                                    <textarea id="fxn-review-5" class="template-input" style="height:60px;resize:vertical;" placeholder="Спасибо за покупку, {buyername}! Будем рады видеть вас снова."></textarea>
                                </div>
                                <div>
                                    <label class="field-label">⭐⭐⭐⭐ (4 звезды)</label>
                                    <textarea id="fxn-review-4" class="template-input" style="height:60px;resize:vertical;" placeholder="Спасибо за отзыв! Напишите нам в чат, если возникли вопросы."></textarea>
                                </div>
                                <div>
                                    <label class="field-label">⭐⭐⭐ (3 звезды)</label>
                                    <textarea id="fxn-review-3" class="template-input" style="height:60px;resize:vertical;" placeholder="Здравствуйте! Что пошло не так? Напишите нам в чат, решим проблему."></textarea>
                                </div>
                                <div>
                                    <label class="field-label">⭐⭐ (2 звезды)</label>
                                    <textarea id="fxn-review-2" class="template-input" style="height:60px;resize:vertical;" placeholder="Здравствуйте! Свяжитесь с нами, поможем разобраться."></textarea>
                                </div>
                                <div>
                                    <label class="field-label">⭐ (1 звезда)</label>
                                    <textarea id="fxn-review-1" class="template-input" style="height:60px;resize:vertical;" placeholder="Здравствуйте! Напишите нам в личные сообщения для решения проблемы."></textarea>
                                </div>
                            </div>

                            <div class="section-label">Бонус за отзыв 5 ★</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">redeem</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Отправлять бонус в чат за 5 ★</div>
                                        <div class="row-sub">Автоматически присылать покупателю подарок или промокод после отличной оценки</div>
                                    </div>
                                    <button class="switch" id="bonusForReviewEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">tune</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Режим бонуса</div>
                                        <div class="row-sub">Один постоянный текст или случайный из списка</div>
                                    </div>
                                    <div style="display:flex;gap:12px;align-items:center;">
                                        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;">
                                            <input type="radio" name="bonusMode" value="single" checked> Одиночный
                                        </label>
                                        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;">
                                            <input type="radio" name="bonusMode" value="random"> Случайный
                                        </label>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">timer</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Задержка отправки бонуса (сек)</div>
                                        <div class="row-sub">Время перед отправкой сообщения в чат</div>
                                    </div>
                                    <input type="number" id="bonusForReviewDelaySec" class="fxn-input" style="width:80px;text-align:right;" min="0" max="60" value="4">
                                </div>
                            </div>

                            <div id="singleBonusContainer" class="group" style="padding:16px;">
                                <label class="field-label">Текст бонуса / промокод</label>
                                <textarea id="singleBonusText" class="template-input" style="height:70px;resize:vertical;" placeholder="Ваш промокод на следующую покупку: BONUS50"></textarea>
                            </div>

                            <div id="randomBonusContainer" class="group" style="padding:16px;display:none;">
                                <label class="field-label">Список случайных бонусов</label>
                                <div id="bonus-list-container" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;"></div>
                                <div style="display:flex;gap:8px;">
                                    <input type="text" id="newBonusText" class="fxn-input" placeholder="Новый текст бонуса...">
                                    <button id="addBonusBtn" class="btn btn-solid" type="button">Добавить</button>
                                </div>
                            </div>

                            <div class="section-label">Автоответчик в чате</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">waving_hand</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Авто-приветствие в новых чатах</div>
                                        <div class="row-sub">Приветствовать покупателя при открытии диалога</div>
                                    </div>
                                    <button class="switch" id="greetingEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">shopping_cart_checkout</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Ответ при новом заказе</div>
                                        <div class="row-sub">Отправлять мгновенное сообщение при оплате заказа покупателем</div>
                                    </div>
                                    <button class="switch" id="newOrderReplyEnabled" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">task_alt</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Ответ при подтверждении заказа</div>
                                        <div class="row-sub">Благодарить за закрытие заказа и напоминать об отзыве</div>
                                    </div>
                                    <button class="switch" id="orderConfirmReplyEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div class="group" style="padding:16px;display:flex;flex-direction:column;gap:12px;">
                                <div>
                                    <label class="field-label">Текст приветствия</label>
                                    <textarea id="greetingText" class="template-input" style="height:60px;resize:vertical;" placeholder="Здравствуйте! Чем могу помочь?"></textarea>
                                </div>
                                <div>
                                    <label class="field-label">Текст при новом заказе</label>
                                    <textarea id="newOrderReplyText" class="template-input" style="height:60px;resize:vertical;" placeholder="Спасибо за заказ! Сейчас всё подготовлю."></textarea>
                                </div>
                                <div>
                                    <label class="field-label">Текст при подтверждении заказа</label>
                                    <textarea id="orderConfirmReplyText" class="template-input" style="height:60px;resize:vertical;" placeholder="Спасибо за покупку! Буду благодарен за отзыв ⭐"></textarea>
                                </div>
                            </div>

                            <div class="section-label">Автоответ по ключевым словам</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">key</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить ответы по ключевым словам</div>
                                        <div class="row-sub">Автоматически отвечать при совпадении слов в сообщении</div>
                                    </div>
                                    <button class="switch" id="keywordsEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div class="group" style="padding:16px;">
                                <div id="keywords-list-container" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;"></div>
                                <div style="display:flex;flex-direction:column;gap:8px;">
                                    <div style="display:flex;gap:8px;">
                                        <input type="text" id="newKeyword" class="fxn-input" placeholder="Ключевое слово (например, «наличие»)" style="flex:1;">
                                        <div style="display:flex;align-items:center;gap:8px;">
                                            <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--fxn-text-desc);">
                                                <input type="radio" name="newKeywordMatchMode" value="exact" checked> Точное
                                            </label>
                                            <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:var(--fxn-text-desc);">
                                                <input type="radio" name="newKeywordMatchMode" value="contains"> Содержит
                                            </label>
                                        </div>
                                    </div>
                                    <div style="display:flex;gap:8px;">
                                        <input type="text" id="newKeywordResponse" class="fxn-input" placeholder="Текст ответа..." style="flex:1;">
                                        <button id="addKeywordBtn" class="btn btn-solid" type="button">Добавить правило</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: АВТО-ВЫДАЧА (AUTO_DELIVERY) -->
                    <section class="panel foxen-page-content" id="auto_delivery" data-page="auto_delivery">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">bolt</span></div>
                                <div>
                                    <div class="crumb">Торговля & Лоты</div>
                                    <h1>Авто-Выдача товаров</h1>
                                    <p>Мгновенная автоматическая доставка ключей, аккаунтов и файлов покупателям</p>
                                </div>
                                <div class="status-pill on" id="fxnAutoDeliveryStatusPill"><span class="material-symbols-rounded">bolt</span><span>СЛУЖБА АКТИВНА</span></div>
                            </div>

                            <div class="section-label">Основные параметры</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">power_settings_new</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить сервис автовыдачи</div>
                                        <div class="row-sub">Обрабатывать заказы и отправлять товар покупателю автоматически</div>
                                    </div>
                                    <button class="switch on" id="autoDeliveryEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div class="section-label">Правила и товары</div>
                            <div class="group" style="padding:16px;">
                                <div id="auto-delivery-rules-container">
                                    <p style="color:var(--fxn-text-desc);font-size:13px;margin-bottom:12px;">Создавайте правила привязки текстов выдачи и ключей к названиям лотов.</p>
                                    <button class="btn btn-solid" id="addAutoDeliveryRuleBtn" type="button"><span class="material-symbols-rounded">add</span>Добавить правило выдачи</button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: УПРАВЛЕНИЕ ЛОТАМИ (LOT_IO) -->
                    <section class="panel foxen-page-content" id="lot_io" data-page="lot_io">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">inventory_2</span></div>
                                <div>
                                    <div class="crumb">Торговля & Лоты</div>
                                    <h1>Управление лотами</h1>
                                    <p>Резервное копирование предложений в JSON, массовое редактирование цен и перенос</p>
                                </div>
                            </div>

                            <div class="section-label">Резервная копия & Перенос</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">import_export</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Экспорт и импорт предложений</div>
                                        <div class="row-sub">Резервное копирование, восстановление и конвертер Cardinal перенесены в единый мастер «Экспорт / Импорт»</div>
                                    </div>
                                    <button id="lotIoGoMasterBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                        <span class="material-symbols-rounded" style="font-size:16px;">arrow_forward</span>
                                        <span>Перейти в мастер</span>
                                    </button>
                                </div>
                            </div>

                            <div class="section-label">Массовые операции</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">tune</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Массовый редактор лотов</div>
                                        <div class="row-sub">Быстрое изменение цен, описаний и валюты для множества лотов одновременно</div>
                                    </div>
                                    <button id="fp-bulk-edit-btn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                        <span class="material-symbols-rounded" style="font-size:16px;">edit_note</span>
                                        <span>Открыть</span>
                                    </button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">play_circle</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включение неактивных лотов</div>
                                        <div class="row-sub">Просканировать выключенные лоты во всех категориях и выбрать, какие включить</div>
                                    </div>
                                    <button id="fp-activate-all-inactive-btn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;white-space:nowrap;flex-shrink:0;">
                                        <span class="material-symbols-rounded" style="font-size:16px;">checklist</span>
                                        <span>Выбрать</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: ИИ-АУДИТ ЛОТОВ (AI_AUDIT) -->
                    <section class="panel foxen-page-content" id="ai_audit" data-page="ai_audit">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">search_insights</span></div>
                                <div>
                                    <div class="crumb">Торговля & Лоты</div>
                                    <h1>Аудит всех лотов</h1>
                                    <p>Полная проверка названий, цен, структуры каталога и отзывов с конкретными рекомендациями</p>
                                </div>
                            </div>

                            <div id="fp-audit-start-wrap">
                                <div class="group" style="padding:18px 20px;margin-bottom:14px;">
                                    <div style="font-size:13.5px;color:var(--fxn-text-main);font-weight:600;margin-bottom:6px;">Автоматическая проверка всех ваших лотов</div>
                                    <p style="font-size:12.5px;color:var(--fxn-text-desc);margin:0 0 14px;line-height:1.55;">
                                        Foxen просканирует все ваши предложения и последние 30 отзывов, проверит дубли, информативность названий, аномалии цен и подготовит практические рекомендации с помощью ИИ.
                                    </p>
                                    <div style="display:flex;gap:10px;flex-wrap:wrap;">
                                        <button id="fp-audit-quick-btn" class="btn btn-solid" type="button" style="flex:1;min-width:220px;justify-content:center;padding:11px 16px;">
                                            <span class="material-symbols-rounded" style="font-size:18px;margin-right:6px;">fact_check</span>
                                            <span>Запустить полный аудит всех лотов</span>
                                        </button>
                                        <button id="fp-audit-start-btn" class="btn btn-ghost" type="button" style="justify-content:center;padding:11px 16px;">
                                            <span class="material-symbols-rounded" style="font-size:18px;margin-right:6px;">chat</span>
                                            <span>Интерактивный аудит с вопросами</span>
                                        </button>
                                    </div>
                                    <p id="fp-audit-cooldown-msg" style="display:none;text-align:center;font-size:12px;color:var(--fxn-text-desc);margin:10px 0 0;"></p>
                                </div>
                                <div id="fp-audit-saved-wrap"></div>
                            </div>

                            <div id="fp-audit-loading" class="group" style="display:none;padding:28px 20px;text-align:center;font-size:13px;color:var(--fxn-text-desc);white-space:pre-line;line-height:1.7;"></div>

                            <div id="fp-audit-survey" class="group" style="display:none;padding:18px 20px;">
                                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                                    <span id="fp-audit-q-num" style="font-size:12px;font-weight:600;color:var(--fxn-text-desc);">Вопрос 1</span>
                                </div>
                                <div style="height:6px;background:var(--fxn-divider-color,rgba(255,255,255,0.1));border-radius:4px;overflow:hidden;margin-bottom:16px;">
                                    <div id="fp-audit-progress-bar" style="height:100%;width:0%;background:var(--fxn-accent,#c026d3);transition:width 0.2s ease;"></div>
                                </div>
                                <div id="fp-audit-q-container" style="margin-bottom:16px;"></div>
                                <div style="display:flex;gap:10px;justify-content:space-between;">
                                    <button id="fp-audit-prev-btn" class="btn btn-ghost" type="button">← Назад</button>
                                    <button id="fp-audit-next-btn" class="btn btn-solid" type="button">Далее →</button>
                                </div>
                            </div>

                            <div id="fp-audit-processing" class="group" style="display:none;padding:28px 20px;text-align:center;font-size:13px;color:var(--fxn-text-desc);line-height:1.6;">
                                Формируем персональные рекомендации на основе ваших лотов и ответов...
                            </div>

                            <div id="fp-audit-results" style="display:none;"></div>
                        </div>
                    </section>

                    <!-- PANEL: TELEGRAM БОТ (TELEGRAM) -->
                    <section class="panel foxen-page-content" id="telegram" data-page="telegram">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-icons">send</span></div>
                                <div>
                                    <div class="crumb">Интеграции & ИИ</div>
                                    <h1>Telegram Бот & Уведомления</h1>
                                    <p>Мгновенные уведомления о новых заказах, сообщениях и удалённое управление через личного бота</p>
                                </div>
                                <div class="status-pill" id="fxnTgStatusPill"><span class="material-symbols-rounded" style="font-size:14px;">circle</span><span id="fxnTgStatusText">ОТКЛЮЧЕН</span></div>
                            </div>

                            <div class="section-label">Статус интеграции</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-icons">smart_toy</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить Telegram-бота</div>
                                        <div class="row-sub">Отправлять push-уведомления и принимать команды управления</div>
                                    </div>
                                    <button class="switch" id="fxnTgEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div id="fxnTgConfig" class="group" style="padding:16px;display:none;flex-direction:column;gap:14px;">
                                <div>
                                    <label class="field-label">Токен бота (от @BotFather)</label>
                                    <div style="display:flex;gap:8px;">
                                        <input type="password" id="fxnTgToken" class="fxn-input" placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ..." style="flex:1;">
                                        <button type="button" id="fxnTgToggleToken" class="btn btn-ghost" style="padding:0 12px;">
                                            <span class="material-icons">visibility</span>
                                        </button>
                                    </div>
                                    <div style="font-size:11.5px;color:var(--fxn-text-desc);margin-top:4px;">Создайте бота в Telegram через @BotFather и вставьте его токен сюда</div>
                                </div>

                                <div>
                                    <label class="field-label">Chat ID (ваш ID в Telegram)</label>
                                    <div style="display:flex;gap:8px;">
                                        <input type="text" id="fxnTgChatId" class="fxn-input" placeholder="Например: 123456789" style="flex:1;">
                                        <button type="button" id="fxnTgConnectBtn" class="btn btn-ghost"><span class="material-icons" style="font-size:16px;">autorenew</span>Подключить / Проверить</button>
                                        <button type="button" id="fxnTgTestBtn" class="btn btn-ghost"><span class="material-icons" style="font-size:16px;">send</span>Тест</button>
                                    </div>
                                    <div id="fxnTgStatus" style="font-size:12px;margin-top:4px;"></div>
                                </div>

                                <div style="border-top:1px solid var(--fxn-divider-color);padding-top:12px;display:flex;flex-direction:column;gap:8px;">
                                    <div style="font-size:12.5px;font-weight:600;color:var(--fxn-text-main);">Параметры уведомлений:</div>
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;">
                                        <span style="font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;" onclick="document.getElementById('fxnTgNotifyOrders')?.click()">Новые заказы и оплата</span>
                                        <button class="switch on" id="fxnTgNotifyOrders" data-toggle type="button"></button>
                                    </div>
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;">
                                        <span style="font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;" onclick="document.getElementById('fxnTgNotifyMessages')?.click()">Новые сообщения в чатах</span>
                                        <button class="switch on" id="fxnTgNotifyMessages" data-toggle type="button"></button>
                                    </div>
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;">
                                        <span style="font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;" onclick="document.getElementById('fxnTgAllowControl')?.click()">Разрешить команды (/bump, /stats, /orders)</span>
                                        <button class="switch on" id="fxnTgAllowControl" data-toggle type="button"></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>


                    <!-- PANEL: СВОЙ API КЛЮЧ / ИИ (AI_SETTINGS) -->
                    <section class="panel foxen-page-content" id="ai_settings" data-page="ai_settings">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-icons">vpn_key</span></div>
                                <div>
                                    <div class="crumb">Интеграции & ИИ</div>
                                    <h1>Свой API ключ (ИИ)</h1>
                                    <p>Подключение персональных ключей Gemini, OpenAI или OpenRouter с автоматическим каскадом моделей при исчерпании лимитов</p>
                                </div>
                            </div>

                            <div class="section-label">Выберите провайдера</div>
                            <div class="group" style="padding:16px;display:flex;gap:10px;">
                                <button type="button" class="btn btn-ghost fxn-ai-provider-btn" data-provider="gemini" style="flex:1;">Google Gemini</button>
                                <button type="button" class="btn btn-ghost fxn-ai-provider-btn" data-provider="openai" style="flex:1;">OpenAI (ChatGPT)</button>
                                <button type="button" class="btn btn-ghost fxn-ai-provider-btn" data-provider="openrouter" style="flex:1;">OpenRouter</button>
                            </div>

                            <div class="section-label">Параметры подключения</div>
                            <div class="group" style="padding:16px;display:flex;flex-direction:column;gap:14px;">
                                <div>
                                    <label class="field-label">API Ключ</label>
                                    <div style="display:flex;gap:8px;">
                                        <input type="password" id="fxnAIApiKey" class="fxn-input" placeholder="Вставьте ваш API ключ..." style="flex:1;">
                                        <button type="button" id="fxnAIToggleKey" class="btn btn-ghost" style="padding:0 12px;">
                                            <span class="material-icons eye-open">visibility</span>
                                            <span class="material-icons eye-closed" style="display:none;">visibility_off</span>
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label class="field-label">Модель (опционально)</label>
                                    <input type="text" id="fxnAIModel" class="fxn-input" placeholder="gemini-helium (авто-каскад при лимитах)" style="width:100%;">
                                    <div id="fxnAIModelHint" style="font-size:11.5px;color:var(--fxn-text-desc);margin-top:4px;"></div>
                                </div>

                                <div style="display:flex;gap:10px;align-items:center;margin-top:4px;">
                                    <button type="button" id="fxnAITestBtn" class="btn btn-ghost"><span class="material-icons" style="font-size:16px;">send</span>Проверить подключение</button>
                                    <button type="button" id="fxnAIClearBtn" class="btn btn-ghost" style="color:#ef4444;">Очистить ключ</button>
                                    <span id="fxnAITestStatus" style="font-size:12px;margin-left:auto;"></span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: ШАБЛОНЫ ОТВЕТОВ (TEMPLATES) -->
                    <section class="panel foxen-page-content" id="templates" data-page="templates">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">description</span></div>
                                <div>
                                    <div class="crumb">Чат & Клиенты</div>
                                    <h1>Шаблоны быстрых ответов</h1>
                                    <p>Кнопки готовых фраз в чате с поддержкой переменных {buyername}, {date}, картинок и ИИ</p>
                                </div>
                            </div>

                            <div class="section-label">Настройки кнопок</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">send</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Отправлять сразу по клику</div>
                                        <div class="row-sub">Если выключено — текст сначала вставляется в поле ввода для редактирования</div>
                                    </div>
                                    <button class="switch" id="sendTemplatesImmediately" data-toggle></button>
                                </div>
                            </div>

                            <div class="template-variables-guide" style="background:rgba(255,255,255,0.03);border:1px solid var(--fxn-divider-color);border-radius:12px;padding:14px 16px;margin:16px 0;">
                                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                                    <div style="font-size:12.5px;font-weight:700;color:var(--fxn-text-main);">Переменные для подстановки:</div>
                                    <span style="font-size:11px;color:var(--fxn-text-subtle);">📋 Кликните на тег для копирования</span>
                                </div>
                                <div class="fxn-var-chips-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:8px;">
                                    <div class="fxn-var-item" data-code="{buyername}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{buyername}</span>
                                        <span class="var-desc">Имя покупателя в чате</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{sellername}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{sellername}</span>
                                        <span class="var-desc">Ваш ник продавца</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{lotname}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{lotname}</span>
                                        <span class="var-desc">Название товара</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{category}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{category}</span>
                                        <span class="var-desc">Категория / игра</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{order_id}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{order_id}</span>
                                        <span class="var-desc">Номер заказа (#ABC12345)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{orderlink}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{orderlink}</span>
                                        <span class="var-desc">Ссылка на заказ</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{bal}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{bal}</span>
                                        <span class="var-desc">Баланс продавца</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{activesells}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{activesells}</span>
                                        <span class="var-desc">Активные продажи</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{date}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{date}</span>
                                        <span class="var-desc">Текущая дата</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{time}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{time}</span>
                                        <span class="var-desc">Текущее время</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{welcome}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{welcome}</span>
                                        <span class="var-desc">Приветствие («Доброе утро»)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{rating}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{rating}</span>
                                        <span class="var-desc">Оценка отзыва (звёзды ★)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{вариант 1|вариант 2|вариант 3}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{вариант 1|вариант 2}</span>
                                        <span class="var-desc">Случайный выбор (Spintax)</span>
                                    </div>
                                    <div class="fxn-var-item" data-code="{ai: ваш запрос}" title="Нажмите, чтобы скопировать">
                                        <span class="variable-code">{ai: ваш запрос}</span>
                                        <span class="var-desc">Ответ через ИИ</span>
                                    </div>
                                </div>
                            </div>

                            <div class="section-label">Список шаблонов</div>
                            <div id="template-settings-container" class="template-settings-list"></div>
                            
                            <div style="display:flex;gap:10px;margin-top:12px;">
                                <button id="addCustomTemplateBtn" class="btn btn-solid" type="button"><span class="material-symbols-rounded">add</span>Добавить шаблон</button>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: СЛЭШ-КОМАНДЫ (SLASH_COMMANDS) -->
                    <section class="panel foxen-page-content" id="slash_commands" data-page="slash_commands">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">terminal</span></div>
                                <div>
                                    <div class="crumb">Чат & Клиенты</div>
                                    <h1>Слэш-команды в чате</h1>
                                    <p>Быстрые команды и автодополнение в чатах FunPay (наберите «/» для вызова)</p>
                                </div>
                            </div>

                            <div class="section-label">Параметры слэш-команд</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">terminal</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить слэш-команды</div>
                                        <div class="row-sub">Активировать быстрое разворачивание команд при вводе в поле диалога</div>
                                    </div>
                                    <button class="switch on" id="fxnSlashEnabled" data-toggle></button>
                                </div>
                            </div>

                            <div id="fxnSlashConfig" style="display:flex;flex-direction:column;gap:14px;margin-top:12px;">
                                <div class="group" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
                                        <span style="font-size:12.5px;color:var(--fxn-text-main);cursor:pointer;" onclick="document.getElementById('fxnSlashAutocomplete')?.click()">Показывать подсказки при вводе «/»</span>
                                        <button class="switch on" id="fxnSlashAutocomplete" data-toggle type="button"></button>
                                    </div>
                                    <div style="font-size:12.5px;color:var(--fxn-text-desc);margin-top:4px;">Клавиша для разворачивания команды:</div>
                                    <div style="display:flex;gap:16px;font-size:12.5px;color:var(--fxn-text-main);">
                                        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="radio" name="fxnSlashKey" value="both" checked> Tab или Enter</label>
                                        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="radio" name="fxnSlashKey" value="tab"> Только Tab</label>
                                        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="radio" name="fxnSlashKey" value="enter"> Только Enter</label>
                                    </div>
                                </div>

                                <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                                    <span>Пользовательские команды</span>
                                    <button id="fxnSlashAddBtn" class="btn btn-solid" type="button" style="padding:6px 12px;font-size:12px;">
                                        <span class="material-symbols-rounded" style="font-size:15px;">add</span>Добавить команду
                                    </button>
                                </div>

                                <div id="fxnSlashList" style="display:flex;flex-direction:column;gap:8px;"></div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: ЧЁРНЫЙ СПИСОК (BLACKLIST) -->
                    <section class="panel foxen-page-content" id="blacklist" data-page="blacklist">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">block</span></div>
                                <div>
                                    <div class="crumb">Чат & Клиенты</div>
                                    <h1>Чёрный список покупателей</h1>
                                    <p>Блокировка нежелательных пользователей: скрытие их сообщений, отключение автоответов и выдачи</p>
                                </div>
                            </div>

                            <div class="group" style="padding:16px;margin-bottom:16px;display:flex;gap:10px;flex-wrap:wrap;">
                                <input type="text" id="fp-bl-name-input" class="fxn-input" placeholder="Никнейм покупателя..." style="flex:1;min-width:180px;">
                                <input type="text" id="fp-bl-note-input" class="fxn-input" placeholder="Причина / заметка (необязательно)..." style="flex:1;min-width:180px;">
                                <button id="fp-bl-add-btn" class="btn btn-solid" type="button"><span class="material-symbols-rounded">person_add</span>Заблокировать</button>
                            </div>

                            <div class="section-label">Список заблокированных</div>
                            <div id="fp-bl-list" class="group" style="padding:16px;"></div>
                        </div>
                    </section>

                    <!-- PANEL: ТИКЕТЫ (TICKETS) -->
                    <section class="panel foxen-page-content" id="tickets" data-page="tickets" style="position:relative;">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">support_agent</span></div>
                                <div>
                                    <div class="crumb">Поддержка & Автоматизация</div>
                                    <h1>Тикеты FunPay</h1>
                                    <p>Управление обращениями в техподдержку FunPay и авто-подтверждение сделок</p>
                                </div>
                                <div class="status-pill" style="color: var(--fxn-text-main); border-color: var(--fxn-divider-color); background: var(--fxn-card-color);">
                                    <span class="material-symbols-rounded" style="font-size: 14px; color: var(--fxn-text-main);">construction</span>
                                    <span>В РАЗРАБОТКЕ</span>
                                </div>
                            </div>

                            <div class="group fxn-empty-dev-card" style="padding: 48px 24px; text-align: center; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 16px; background: var(--fxn-card-color); border: 1px dashed var(--fxn-divider-color); border-radius: 16px; width: 100%; box-sizing: border-box;">
                                <div style="width: 64px; height: 64px; border-radius: 18px; background: var(--fxn-card-color-hover); border: 1px solid var(--fxn-divider-color); display: flex !important; align-items: center !important; justify-content: center !important; color: var(--fxn-text-main); margin: 0 auto !important; align-self: center !important;">
                                    <span class="material-symbols-rounded" style="font-size: 32px; color: var(--fxn-text-main); display: flex; align-items: center; justify-content: center;">construction</span>
                                </div>
                                <div style="display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 6px; max-width: 480px; width: 100%; margin: 0 auto !important; text-align: center !important;">
                                    <div style="font-size: 17px; font-weight: 700; color: var(--fxn-text-main); letter-spacing: -0.01em; text-align: center !important;">Временно недоступно: находится в разработке</div>
                                    <div style="font-size: 13px; color: var(--fxn-text-desc); line-height: 1.55; text-align: center !important;">
                                        Мы полностью обновляем модуль тикетов FunPay, систему авто-подтверждения сделок и интеграцию со службой поддержки.
                                    </div>
                                </div>
                                <div style="display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 7px; padding: 6px 14px; border-radius: 999px; background: var(--fxn-card-color-hover); border: 1px solid var(--fxn-divider-color); color: var(--fxn-text-main); font-size: 12px; font-weight: 600; letter-spacing: 0.02em; margin: 0 auto !important; align-self: center !important;">
                                    <span class="material-symbols-rounded" style="font-size: 16px; color: var(--fxn-text-desc);">schedule</span>
                                    <span>Скоро появится в следующем обновлении</span>
                                </div>
                            </div>

                            <!-- [DEV: В РАЗРАБОТКЕ - СОДЕРЖИМОЕ ЗАКОММЕНТИРОВАНО]
<div class="fxn-tkt-container">
                                <!- - macOS Segmented Switcher - ->
                                <div class="fxn-tkt-segment">
                                    <button type="button" class="fxn-tkt-segment-btn active" data-tkt-tab="my-tickets">
                                        <span class="material-symbols-rounded">forum</span>
                                        <span>Мои обращения</span>
                                    </button>
                                    <button type="button" class="fxn-tkt-segment-btn" data-tkt-tab="auto-confirm">
                                        <span class="material-symbols-rounded">verified</span>
                                        <span>Авто-подтверждение</span>
                                    </button>
                                </div>

                                <!- - TAB 1: Мои обращения - ->
                                <div class="fxn-tkt-pane active" data-tkt-pane="my-tickets">
                                    <!- - Секция: Сводка - ->
                                    <div class="section-label">Сводка обращений</div>
                                    <div class="fxn-tkt-metrics-group group">
                                        <div class="fxn-tkt-metric-cell">
                                            <span class="fxn-tkt-metric-label">Всего заявок</span>
                                            <span id="fp-tkt-metric-total" class="fxn-tkt-metric-val">0</span>
                                        </div>
                                        <div class="fxn-tkt-metric-cell is-accent">
                                            <span class="fxn-tkt-metric-label">В обработке</span>
                                            <span id="fp-tkt-metric-active" class="fxn-tkt-metric-val">0</span>
                                        </div>
                                        <div class="fxn-tkt-metric-cell is-solved">
                                            <span class="fxn-tkt-metric-label">Решённые</span>
                                            <span id="fp-tkt-metric-solved" class="fxn-tkt-metric-val">0</span>
                                        </div>
                                    </div>

                                    <!- - Секция: Поиск и фильтры - ->
                                    <div class="section-label">Фильтры и поиск</div>
                                    <div class="group" style="padding:12px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                                        <div class="fxn-tkt-search-wrap" style="flex:1; min-width:180px;">
                                            <span class="material-symbols-rounded">search</span>
                                            <input id="fp-tickets-search" type="text" class="fxn-tkt-input" placeholder="Поиск по теме или номеру...">
                                        </div>
                                        <select id="fp-tickets-status-filter" class="fxn-tkt-select">
                                            <option value="all">Все статусы</option>
                                            <option value="active">Актуальные</option>
                                            <option value="solved">Решённые / Закрытые</option>
                                        </select>
                                        <select id="fp-tickets-sort" class="fxn-tkt-select">
                                            <option value="newest_first">Сначала новые</option>
                                            <option value="oldest_first">Сначала старые</option>
                                            <option value="last_answered">По последнему ответу</option>
                                        </select>
                                        <button id="fp-create-ticket-btn" class="btn btn-solid fxn-accent-glow-btn" type="button" style="white-space:nowrap; gap:6px;">
                                            <span class="material-symbols-rounded">add_circle</span>
                                            <span>Создать заявку</span>
                                        </button>
                                    </div>

                                    <!- - Секция: Список обращений - ->
                                    <div class="section-label" style="display:flex; justify-content:space-between; align-items:center;">
                                        <span>Список обращений</span>
                                        <span id="fp-tickets-count" style="font-size:11.5px; font-weight:500; text-transform:none; color:var(--fxn-text-desc);"></span>
                                    </div>
                                    <div id="fp-tickets-list"></div>
                                    <div id="fp-tickets-empty" style="display:none; text-align:center; color:var(--fxn-text-desc); font-size:13px; padding:36px 16px; background:var(--fxn-card-color); border:1px solid var(--fxn-divider-color); border-radius:12px;">
                                        <span class="material-symbols-rounded" style="font-size:36px; opacity:0.4; display:block; margin:0 auto 8px;">inbox</span>
                                        Обращений не найдено
                                    </div>
                                    <div id="fp-tickets-loading" style="text-align:center; color:var(--fxn-text-desc); font-size:13px; padding:36px 0;">
                                        <span class="material-symbols-rounded" style="font-size:28px; display:inline-block; animation:fxnSpin 1s linear infinite; margin-bottom:6px;">sync</span>
                                        <div>Загрузка обращений FunPay...</div>
                                    </div>
                                </div>

                                <!- - TAB 2: Авто-подтверждение - ->
                                <div class="fxn-tkt-pane" data-tkt-pane="auto-confirm">
                                    <!- - Категория 1: О функции - ->
                                    <div class="section-label">О функции</div>
                                    <div class="group">
                                        <div class="row">
                                            <div class="row-icon" style="background:var(--fxn-accent-soft); color:var(--fxn-accent); border:1px solid var(--fxn-accent-border);">
                                                <span class="material-symbols-rounded">verified_user</span>
                                            </div>
                                            <div class="row-text">
                                                <div class="row-title">Авто-подтверждение сделок в техподдержке</div>
                                                <div class="row-sub">Автоматический поиск оплаченных заказов, где покупатель не подтвердил завершение более 24 часов, и составление регламентного обращения агентам FunPay.</div>
                                            </div>
                                        </div>
                                    </div>

                                    <!- - Категория 2: Критерии поиска - ->
                                    <div class="section-label">Критерии поиска заказов</div>
                                    <div class="group">
                                        <div class="row">
                                            <div class="row-icon"><span class="material-symbols-rounded">schedule</span></div>
                                            <div class="row-text">
                                                <div class="row-title">Возраст заказа с момента оплаты (часов)</div>
                                                <div class="row-sub">Минимальный период ожидания подтверждения покупателем (FunPay принимает от 24ч)</div>
                                            </div>
                                            <input id="fp-ticket-age-hours" type="number" min="1" max="720" value="24" class="fxn-tkt-input" style="width:100px; padding:6px 10px !important; text-align:center;">
                                        </div>
                                        <div class="row">
                                            <div class="row-icon"><span class="material-symbols-rounded">tag</span></div>
                                            <div class="row-text">
                                                <div class="row-title">Максимум заказов в одной заявке</div>
                                                <div class="row-sub">Рекомендуется указывать до 5 заказов, чтобы арбитраж закрыл их без задержек</div>
                                            </div>
                                            <input id="fp-ticket-max-orders" type="number" min="1" max="15" value="5" class="fxn-tkt-input" style="width:100px; padding:6px 10px !important; text-align:center;">
                                        </div>
                                    </div>

                                    <!- - Категория 3: Шаблон сообщения - ->
                                    <div class="section-label">Шаблон текста обращения</div>
                                    <div class="group" style="padding:14px; display:flex; flex-direction:column; gap:12px;">
                                        <div style="display:flex; justify-content:space-between; align-items:center;">
                                            <div style="font-size:12.5px; font-weight:600; color:var(--fxn-text-main);">Текст заявки в службу поддержки:</div>
                                            <button id="fp-ticket-reset-template-btn" type="button" class="btn btn-ghost" style="padding:3px 8px; font-size:11px; gap:4px; color:var(--fxn-text-desc);" title="Восстановить текст по умолчанию">
                                                <span class="material-symbols-rounded" style="font-size:14px;">restart_alt</span>
                                                <span>По умолчанию</span>
                                            </button>
                                        </div>
                                        <textarea id="fp-ticket-custom-template" class="fxn-tkt-input" style="min-height:130px; padding:12px !important; font-size:12.5px; line-height:1.55; resize:vertical; font-family:inherit;" placeholder="Введите текст обращения в техподдержку..."></textarea>

                                        <!- - Переменные для подстановки - ->
                                        <div class="template-variables-guide" style="background:rgba(255,255,255,0.03); border:1px solid var(--fxn-divider-color); border-radius:10px; padding:12px 14px; margin:0;">
                                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                                                <div style="font-size:12px; font-weight:700; color:var(--fxn-text-main);">Переменные для подстановки:</div>
                                                <span style="font-size:11px; color:var(--fxn-text-desc);">Нажмите на тег для вставки в текст</span>
                                            </div>
                                            <div class="fxn-var-chips-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:6px;">
                                                <div class="fxn-var-item fp-tkt-var" data-code="{orders_bullet}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{orders_bullet}</span>
                                                    <span class="var-desc">Список заказов пунктами (• Заказ #ID)</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{orders}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{orders}</span>
                                                    <span class="var-desc">Номера заказов через запятую</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{hours}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{hours}</span>
                                                    <span class="var-desc">Количество часов ожидания</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{username}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{username}</span>
                                                    <span class="var-desc">Ваш никнейм на FunPay</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{count}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{count}</span>
                                                    <span class="var-desc">Количество выбранных заказов</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{date}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{date}</span>
                                                    <span class="var-desc">Текущая дата</span>
                                                </div>
                                                <div class="fxn-var-item fp-tkt-var" data-code="{time}" title="Нажмите, чтобы вставить">
                                                    <span class="variable-code">{time}</span>
                                                    <span class="var-desc">Текущее время</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!- - Категория 4: Найденные заказы - ->
                                    <div class="section-label" id="fp-auto-orders-label" style="display:none; justify-content:space-between; align-items:center;">
                                        <span>Найденные неподтверждённые заказы</span>
                                        <button id="fp-auto-orders-select-all" type="button" class="btn btn-ghost" style="padding:2px 8px; font-size:11px;">Выбрать все</button>
                                    </div>
                                    <div id="fp-auto-ticket-orders-box" class="group" style="display:none; padding:12px; flex-direction:column; gap:6px; max-height:160px; overflow-y:auto;">
                                        <div id="fp-auto-ticket-orders-list" style="display:flex; flex-direction:column; gap:6px;"></div>
                                    </div>

                                    <!- - Категория 5: Запуск - ->
                                    <div class="section-label">Действие</div>
                                    <div class="group">
                                        <div class="row">
                                            <div class="row-icon" style="background:var(--fxn-accent-soft); color:var(--fxn-accent); border:1px solid var(--fxn-accent-border);">
                                                <span class="material-symbols-rounded">send</span>
                                            </div>
                                            <div class="row-text">
                                                <div class="row-title">Подготовить обращение в поддержку</div>
                                                <div class="row-sub" id="fp-auto-ticket-status">Нажмите для сканирования заказов и генерации заявки</div>
                                            </div>
                                            <button id="fp-send-auto-ticket-btn" class="btn btn-solid fxn-accent-glow-btn" type="button" style="white-space:nowrap; gap:6px; font-weight:600;">
                                                <span class="material-symbols-rounded">search_check</span>
                                                <span>Собрать и подготовить</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!- - Оверлей просмотра и диалога по тикету - ->
                            <div id="fp-ticket-detail-panel" class="fxn-tkt-overlay" style="padding:0;">
                                <!- - Шапка диалога - ->
                                <div style="display:flex; align-items:center; gap:12px; padding:12px 18px; background:var(--fxn-header-color); border-bottom:1px solid var(--fxn-divider-color); flex-shrink:0;">
                                    <button id="fp-ticket-detail-back" type="button" class="btn btn-ghost fxn-icon-btn" title="Назад к списку">
                                        <span class="material-symbols-rounded">arrow_back</span>
                                    </button>
                                    <div id="fp-tkt-av" style="width:36px; height:36px; border-radius:50%; background:var(--fxn-accent-soft); border:1px solid var(--fxn-accent-border); color:var(--fxn-accent); font-weight:700; display:flex; align-items:center; justify-content:center; font-size:14px; flex-shrink:0;"></div>
                                    <div style="flex:1; min-width:0;">
                                        <div id="fp-ticket-detail-title" style="font-size:14px; font-weight:700; color:var(--fxn-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></div>
                                        <div id="fp-ticket-detail-status" style="font-size:11px; margin-top:2px;"></div>
                                    </div>
                                    <button id="fp-ticket-detail-close-btn" type="button" class="btn btn-ghost" style="color:#e05252; border:1px solid rgba(224,82,82,0.3); background:rgba(224,82,82,0.08); font-size:11.5px; padding:5px 10px; gap:4px;" title="Закрыть обращение на FunPay">
                                        <span class="material-symbols-rounded" style="font-size:15px;">check_circle</span>
                                        <span>Закрыть заявку</span>
                                    </button>
                                </div>

                                <!- - Область переписки - ->
                                <div id="fp-tdm" style="flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:8px;"></div>

                                <!- - Превью вложения - ->
                                <div id="fp-tapr" style="display:none; padding:8px 18px 0; background:var(--fxn-card-color); border-top:1px solid var(--fxn-divider-color); flex-shrink:0;">
                                    <div style="position:relative; display:inline-block;">
                                        <img id="fp-tath" src="" alt="attachment" style="height:60px; border-radius:8px; border:1px solid var(--fxn-divider-color); display:block;">
                                        <button id="fp-tarm" type="button" style="all:unset; position:absolute; top:-6px; right:-6px; background:#232530; color:#fff; border-radius:50%; width:20px; height:20px; font-size:12px; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
                                    </div>
                                </div>

                                <!- - Панель ввода ответа - ->
                                <div id="fp-tria" style="display:none; align-items:flex-end; gap:10px; padding:12px 18px; background:var(--fxn-header-color); border-top:1px solid var(--fxn-divider-color); flex-shrink:0;">
                                    <label id="fp-attach-lbl" class="btn btn-ghost fxn-icon-btn" style="cursor:pointer;" title="Прикрепить изображение (или Ctrl+V в поле)">
                                        <span class="material-symbols-rounded">attach_file</span>
                                        <input type="file" id="fp-ticket-attach-input" accept="image/*" style="display:none;">
                                    </label>
                                    <div style="flex:1; background:var(--fxn-card-color); border:1px solid var(--fxn-divider-color); border-radius:18px; padding:8px 14px; display:flex; align-items:center; min-height:38px; box-sizing:border-box;">
                                        <textarea id="fp-tri" rows="1" class="fxn-tkt-input" style="border:none !important; background:transparent !important; box-shadow:none !important; padding:0 !important; width:100%; resize:none; font-size:13px; line-height:1.45; max-height:100px;" placeholder="Напишите ответ... (можно вставить скриншот Ctrl+V)"></textarea>
                                    </div>
                                    <button id="fp-ticket-reply-btn" class="btn btn-primary" type="button" style="width:38px; height:38px; border-radius:50%; padding:0; justify-content:center;">
                                        <span class="material-symbols-rounded" style="font-size:19px;">send</span>
                                    </button>
                                </div>
                            </div>

                            <!- - Оверлей подтверждения перед отправкой - ->
                            <div id="fp-ticket-confirm-overlay" class="fxn-tkt-overlay" style="padding:22px; gap:12px; z-index:30;">
                                <div style="display:flex; align-items:center; gap:8px;">
                                    <span class="material-symbols-rounded" style="color:var(--fxn-accent); font-size:22px;">rate_review</span>
                                    <span style="font-weight:700; font-size:16px; color:var(--fxn-text-main);">Проверьте заявку перед отправкой</span>
                                </div>
                                <div style="font-size:12px; color:var(--fxn-text-desc);">
                                    Текст будет отправлен напрямую в службу поддержки FunPay. Вы можете отредактировать его прямо здесь:
                                </div>
                                <textarea id="fp-ticket-confirm-text" class="fxn-tkt-input" style="flex:1; min-height:160px; padding:12px !important; font-size:13px; line-height:1.55; resize:none; font-family:inherit;"></textarea>
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:4px;">
                                    <button id="fp-ticket-confirm-yes" class="btn btn-primary" type="button" style="padding:10px; font-weight:700;">Отправить в ТП</button>
                                    <button id="fp-ticket-confirm-no" class="btn btn-ghost" type="button" style="padding:10px; font-weight:600; border:1px solid var(--fxn-divider-color);">Отмена</button>
                                </div>
                            </div>

                            <!- - Оверлей создания нового обращения - ->
                            <div id="fp-new-ticket-panel" class="fxn-tkt-overlay" style="z-index:28;">
                                <div style="display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid var(--fxn-divider-color); flex-shrink:0;">
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        <span class="material-symbols-rounded" style="color:var(--fxn-accent); font-size:20px;">add_circle</span>
                                        <span style="font-weight:700; font-size:15px; color:var(--fxn-text-main);">Новое обращение в ТП FunPay</span>
                                    </div>
                                    <button id="fp-new-ticket-close" type="button" class="btn btn-ghost fxn-icon-btn" style="width:28px; height:28px;">✕</button>
                                </div>
                                <div id="fp-new-ticket-fields" style="display:flex; flex-direction:column; gap:12px; flex:1; overflow-y:auto; padding:18px;"></div>
                                <div style="flex-shrink:0; padding:12px 18px; border-top:1px solid var(--fxn-divider-color);">
                                    <button id="fp-new-ticket-submit" class="btn btn-primary" type="button" style="width:100%; padding:10px; font-weight:700;">Далее →</button>
                                </div>
                            </div>

                            -->
                        </div>
                    </section>

                    <!-- PANEL: КАЛЬКУЛЯТОР (CALCULATOR) -->
                    <section class="panel foxen-page-content" id="calculator" data-page="calculator">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">calculate</span></div>
                                <div>
                                    <div class="crumb">Финансы & Расчёты</div>
                                    <h1>Калькулятор</h1>
                                    <p>Быстрый подсчет комиссии FunPay, стоимости товаров и прибыли</p>
                                </div>
                            </div>

                            <div class="calculator-container">
                                <div class="calculator-display"><span id="calcDisplay">0</span></div>
                                
                                <div class="fxn-calc-presets" style="display:grid;grid-template-columns:repeat(4, 1fr);gap:6px;margin-bottom:12px;">
                                    <button class="btn btn-ghost fxn-calc-preset-btn" data-fee="3" type="button" title="Вычесть комиссию FunPay 3%">−3%</button>
                                    <button class="btn btn-ghost fxn-calc-preset-btn" data-fee="8" type="button" title="Вычесть комиссию FunPay 8%">−8%</button>
                                    <button class="btn btn-ghost fxn-calc-preset-btn" data-fee="10" type="button" title="Вычесть комиссию FunPay 10%">−10%</button>
                                    <button class="btn btn-ghost fxn-calc-preset-btn" data-fee="15" type="button" title="Вычесть комиссию FunPay 15%">−15%</button>
                                </div>

                                <div class="calculator-buttons">
                                    <button class="calc-btn" data-action="clear" type="button">AC</button>
                                    <button class="calc-btn" data-action="toggle-sign" type="button">+/-</button>
                                    <button class="calc-btn" data-action="percentage" type="button">%</button>
                                    <button class="calc-btn calc-btn-operator" data-action="divide" type="button">÷</button>
                                    <button class="calc-btn" data-key="7" type="button">7</button>
                                    <button class="calc-btn" data-key="8" type="button">8</button>
                                    <button class="calc-btn" data-key="9" type="button">9</button>
                                    <button class="calc-btn calc-btn-operator" data-action="multiply" type="button">×</button>
                                    <button class="calc-btn" data-key="4" type="button">4</button>
                                    <button class="calc-btn" data-key="5" type="button">5</button>
                                    <button class="calc-btn" data-key="6" type="button">6</button>
                                    <button class="calc-btn calc-btn-operator" data-action="subtract" type="button">−</button>
                                    <button class="calc-btn" data-key="1" type="button">1</button>
                                    <button class="calc-btn" data-key="2" type="button">2</button>
                                    <button class="calc-btn" data-key="3" type="button">3</button>
                                    <button class="calc-btn calc-btn-operator" data-action="add" type="button">+</button>
                                    <button class="calc-btn" data-key="0" style="grid-column: span 2;" type="button">0</button>
                                    <button class="calc-btn" data-action="decimal" type="button">.</button>
                                    <button class="calc-btn calc-btn-operator" data-action="calculate" type="button">=</button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: ВАЛЮТЫ (CURRENCY_CALC) -->
                    <section class="panel foxen-page-content" id="currency_calc" data-page="currency_calc">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">currency_exchange</span></div>
                                <div>
                                    <div class="crumb">Финансы & Расчёты</div>
                                    <h1>Конвертер валют</h1>
                                    <p>Актуальные курсы валют в реальном времени для расчета сделок</p>
                                </div>
                            </div>

                            <div class="group" style="padding:20px;max-width:500px;margin:0 auto;">
                                <div style="display:grid;grid-template-columns:1fr 140px;gap:12px;margin-bottom:14px;">
                                    <input type="number" id="currencyAmountFrom" class="fxn-input" value="100" style="width:100% !important;box-sizing:border-box;">
                                    <select id="currencySelectFrom" class="fxn-select" style="width:100% !important;box-sizing:border-box;"></select>
                                </div>
                                <div style="display:flex;align-items:center;justify-content:center;margin-bottom:14px;gap:12px;">
                                    <button id="currencySwapBtn" class="btn btn-ghost" type="button" style="width:36px;height:36px;padding:0;border-radius:50%;"><span class="material-symbols-rounded">swap_vert</span></button>
                                    <div id="currencyRateDisplay" style="font-family:var(--fxn-font-mono);font-size:12px;color:var(--fxn-text-desc);"></div>
                                </div>
                                <div style="display:grid;grid-template-columns:1fr 140px;gap:12px;">
                                    <input type="text" id="currencyAmountTo" class="fxn-input" readonly style="width:100% !important;box-sizing:border-box;background:rgba(255,255,204,0.04);">
                                    <select id="currencySelectTo" class="fxn-select" style="width:100% !important;box-sizing:border-box;"></select>
                                </div>
                                <div id="currency-error-display" style="color:#ef4444;font-size:12px;margin-top:10px;text-align:center;"></div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: КОПИЛКИ (PIGGY_BANKS) -->
                    <section class="panel foxen-page-content" id="piggy_banks" data-page="piggy_banks">
                        <div class="panel-body">
                            <div class="panel-header fxn-pb-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">savings</span></div>
                                <div class="fxn-pb-header-text">
                                    <div class="crumb">Финансы & Расчёты</div>
                                    <h1>Финансовые копилки</h1>
                                    <p>Отслеживайте накопления на цели прямо от вашего баланса FunPay</p>
                                </div>
                                <button id="create-piggy-bank-btn" class="fxn-pb-create-btn" type="button">
                                    <span class="material-symbols-rounded" aria-hidden="true">add</span>
                                    <span>Новая копилка</span>
                                </button>
                            </div>

                            <div class="fxn-pb-summary">
                                <div class="fxn-pb-summary-item">
                                    <span class="material-symbols-rounded" aria-hidden="true">account_balance_wallet</span>
                                    <span class="fxn-pb-summary-label">Баланс FunPay</span>
                                    <strong id="fxnPbBalanceVal">0 ₽</strong>
                                </div>
                                <div class="fxn-pb-summary-item is-right">
                                    <span id="fxnPbCountVal">0 целей</span>
                                </div>
                            </div>

                            <div class="section-label">Ваши копилки</div>
                            <div id="piggy-banks-list-container" class="fxn-pb-list"></div>
                        </div>
                    </section>

                    <!-- PANEL: ЗАМЕТКИ (NOTES) -->
                    <section class="panel foxen-page-content" id="notes" data-page="notes">
                        <div class="panel-body" style="display:flex;flex-direction:column;">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">edit_note</span></div>
                                <div>
                                    <div class="crumb">Финансы & Расчёты</div>
                                    <h1>Личные заметки</h1>
                                    <p>Блокнот с мгновенным автосохранением: сохраняйте важные данные, контакты и идеи</p>
                                </div>
                            </div>

                            <div class="group" style="flex:1;display:flex;flex-direction:column;padding:12px;margin-bottom:0;">
                                <textarea id="foxenNotesArea" class="fxn-input" style="flex:1;min-height:360px;resize:none;font-family:inherit;line-height:1.6;" placeholder="Начните писать здесь свои заметки..."></textarea>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: ЭКСПОРТ / ИМПОРТ (SETTINGS_IO MASTER HUB) -->
                    <section class="panel foxen-page-content" id="settings_io" data-page="settings_io">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">import_export</span></div>
                                <div>
                                    <div class="crumb">Главная & Настройки</div>
                                    <h1>Экспорт / Импорт</h1>
                                    <p>Единый мастер резервного копирования и переноса настроек, лотов, шаблонов и данных</p>
                                </div>
                            </div>

                            <!-- 1. НАСТРОЙКИ FOXEN -->
                            <div class="section-label">Настройки расширения</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">tune</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Резервная копия конфигурации Foxen</div>
                                        <div class="row-sub">Сохранение и перенос всех параметров, переключателей и режимов в файл JSON</div>
                                    </div>
                                </div>
                                <div class="lot-io-action-bar" style="padding:0 16px 14px 16px;margin-top:0;">
                                    <button id="fxnExportAllSettingsBtn" class="btn btn-solid" type="button">
                                        <span class="material-symbols-rounded">download</span>
                                        <span>Экспортировать всё в JSON</span>
                                    </button>
                                    <button id="fxnImportAllSettingsBtn" class="btn btn-ghost" type="button">
                                        <span class="material-symbols-rounded">upload</span>
                                        <span>Импортировать из файла</span>
                                    </button>
                                    <input type="file" id="fxnImportAllSettingsFile" accept=".json" style="display:none;">
                                </div>
                            </div>

                            <!-- 2. ЛОТЫ И ПРЕДЛОЖЕНИЯ FUNPAY -->
                            <div class="section-label">Лоты & Торговые предложения</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">call_split</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Разделять неактивные предложения</div>
                                        <div class="row-sub">Выносить неактивные лоты в отдельный визуальный блок с разделителем на страницах торговли</div>
                                    </div>
                                    <button class="switch on" id="fxnSeparateInactiveLots" data-toggle></button>
                                </div>
                                <div class="row" style="border-top:1px solid var(--fxn-divider-color);margin-top:2px;">
                                    <div class="row-icon"><span class="material-symbols-rounded">inventory_2</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Экспорт и импорт лотов</div>
                                        <div class="row-sub">Сохранение предложений аккаунта в JSON-файл или восстановление / перенос базы лотов</div>
                                    </div>
                                </div>
                                <div class="lot-io-action-bar" style="padding:0 16px 14px 16px;margin-top:0;">
                                    <button id="lot-io-export-btn" class="btn btn-solid" type="button">
                                        <span class="material-symbols-rounded">download</span>
                                        <span>Экспорт лотов</span>
                                    </button>
                                    <button id="lot-io-import-btn" class="btn btn-ghost" type="button">
                                        <span class="material-symbols-rounded">upload</span>
                                        <span>Импорт лотов</span>
                                    </button>
                                    <input type="file" id="lot-io-import-file" accept=".json" style="display:none;">
                                </div>

                                <div class="row" style="border-top:1px solid var(--fxn-divider-color);margin-top:2px;">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M7 16V4m0 0L3 8m4-4l4 4m6 4v12m0 0l4-4m-4 4l-4-4"/>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Конвертер Cardinal</div>
                                        <div class="row-sub">Конвертация базы предложений из бота Cardinal в формат Foxen</div>
                                    </div>
                                    <button id="convert-cardinal-lots-btn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                        <span class="material-symbols-rounded" style="font-size:16px;">open_in_new</span>
                                        <span>Конвертер</span>
                                    </button>
                                </div>

                                <div id="lot-io-pending-imports-list" class="lot-io-pending-container" style="padding:0 16px 14px 16px;">
                                    <!-- Заполняется динамически через renderPendingImports() -->
                                </div>
                            </div>

                            <!-- 3. ШАБЛОНЫ И АВТООТВЕТ -->
                            <div class="section-label">Шаблоны & Автоответ</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">forum</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Шаблоны быстрых ответов</div>
                                        <div class="row-sub">Экспорт и восстановление базы готовых шаблонных сообщений для чатов (.fxnprst)</div>
                                    </div>
                                    <div style="display:flex;gap:8px;">
                                        <button id="fxnMasterExportTemplatesBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">download</span>
                                            <span>Экспорт</span>
                                        </button>
                                        <button id="fxnMasterImportTemplatesBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">upload</span>
                                            <span>Импорт</span>
                                        </button>
                                        <input type="file" id="fxnMasterImportTemplatesFile" accept=".fxnprst,.json" style="display:none;">
                                    </div>
                                </div>
                                <div class="row" style="border-top:1px solid var(--fxn-divider-color);margin-top:2px;">
                                    <div class="row-icon"><span class="material-symbols-rounded">smart_toy</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Правила автоответа</div>
                                        <div class="row-sub">Сохранение и перенос триггеров и ключевых слов автоответчика (.fxnar)</div>
                                    </div>
                                    <div style="display:flex;gap:8px;">
                                        <button id="fxnMasterExportAutoreplyBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">download</span>
                                            <span>Экспорт</span>
                                        </button>
                                        <button id="fxnMasterImportAutoreplyBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">upload</span>
                                            <span>Импорт</span>
                                        </button>
                                        <input type="file" id="fxnMasterImportAutoreplyFile" accept=".fxnar,.json" style="display:none;">
                                    </div>
                                </div>
                            </div>

                            <!-- 4. ОФОРМЛЕНИЕ И ТЕМЫ -->
                            <div class="section-label">Оформление & Темы</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">palette</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Кастомная тема Foxen</div>
                                        <div class="row-sub">Экспорт текущей цветовой палитры, эффектов и стилей в файл .fptheme</div>
                                    </div>
                                    <div style="display:flex;gap:8px;">
                                        <button id="fxnMasterExportThemeBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">download</span>
                                            <span>Экспорт темы</span>
                                        </button>
                                        <button id="fxnMasterImportThemeBtn" class="btn btn-ghost btn-sm" type="button" style="display:flex;align-items:center;gap:6px;">
                                            <span class="material-symbols-rounded" style="font-size:16px;">upload</span>
                                            <span>Импорт темы</span>
                                        </button>
                                        <input type="file" id="fxnMasterImportThemeFile" accept=".fptheme,.json" style="display:none;">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: КАСТОМИЗАЦИЯ ТЕМЫ (THEME) -->
                    <section class="panel foxen-page-content" id="theme" data-page="theme">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">palette</span></div>
                                <div>
                                    <div class="crumb">Кастомизация & Стиль</div>
                                    <h1>Внешний вид &amp; Тема</h1>
                                    <p>Полная настройка визуального стиля: цвета, фоны, прозрачность, размытие и шрифты</p>
                                </div>
                            </div>

                            <!-- ═══ 1. ОСНОВНОЙ ПЕРЕКЛЮЧАТЕЛЬ ═══ -->
                            <div class="section-label">Кастомная тема</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">brush</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Включить кастомную тему</div>
                                        <div class="row-sub">Применить темную тему и пользовательские стили ко всем страницам FunPay</div>
                                    </div>
                                    <button class="switch on" id="enableCustomThemeCheckbox" data-toggle></button>
                                </div>
                            </div>

                            <!-- ═══ 2. ПАЛИТРА ЦВЕТОВ (ТОЧНО ПО СКРИНШОТУ) ═══ -->
                            <div class="section-label">Палитра цветов темы</div>
                            <div class="group" style="padding:18px 20px;">
                                <div class="fxn-color-bars-grid">
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Основной цвет:</label>
                                        <div class="fxn-color-bar-track" id="themeBgColor1Track" title="Выбрать основной цвет">
                                            <div id="themeBgColor1Swatch" class="fxn-color-bar-fill" style="background:#ff6d15;"></div>
                                        </div>
                                        <input type="hidden" id="themeBgColor1" value="#ff6d15">
                                    </div>
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Акцентный цвет:</label>
                                        <div class="fxn-color-bar-track" id="themeBgColor2Track" title="Выбрать акцентный цвет">
                                            <div id="themeBgColor2Swatch" class="fxn-color-bar-fill" style="background:#f4cf78;"></div>
                                        </div>
                                        <input type="hidden" id="themeBgColor2" value="#f4cf78">
                                    </div>
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Фон блоков:</label>
                                        <div class="fxn-color-bar-track" id="themeContainerBgColorTrack" title="Выбрать цвет фона блоков">
                                            <div id="themeContainerBgColorSwatch" class="fxn-color-bar-fill" style="background:#0b0b0b;"></div>
                                        </div>
                                        <input type="hidden" id="themeContainerBgColor" value="#0b0b0b">
                                    </div>
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Цвет текста:</label>
                                        <div class="fxn-color-bar-track" id="themeTextColorTrack" title="Выбрать цвет текста">
                                            <div id="themeTextColorSwatch" class="fxn-color-bar-fill" style="background:#f0f0f0;"></div>
                                        </div>
                                        <input type="hidden" id="themeTextColor" value="#f0f0f0">
                                    </div>
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Цвет ссылок:</label>
                                        <div class="fxn-color-bar-track" id="themeLinkColorTrack" title="Выбрать цвет ссылок">
                                            <div id="themeLinkColorSwatch" class="fxn-color-bar-fill" style="background:#2d6bb3;"></div>
                                        </div>
                                        <input type="hidden" id="themeLinkColor" value="#2d6bb3">
                                    </div>
                                    <div class="fxn-color-bar-item">
                                        <label class="fxn-color-bar-label">Шрифт интерфейса:</label>
                                        <select id="themeFont" class="fxn-input" style="width:100%;height:32px;font-size:12.5px;padding:4px 10px;">
                                            <option value="Helvetica Neue">Helvetica Neue (Системный)</option>
                                            <option value="Inter">Inter</option>
                                            <option value="Roboto">Roboto</option>
                                            <option value="Montserrat">Montserrat</option>
                                            <option value="Open Sans">Open Sans</option>
                                            <option value="JetBrains Mono">JetBrains Mono</option>
                                            <option value="Fira Code">Fira Code</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 3. ФОНОВОЕ ИЗОБРАЖЕНИЕ ═══ -->
                            <div class="section-label">Фоновое изображение / GIF</div>
                            <div class="group" style="padding:16px;">
                                <div id="bg-image-preview" style="width:100%;height:100px;background:rgba(0,0,0,0.3);border:1px solid var(--fxn-divider-color);border-radius:10px;margin-bottom:12px;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;color:var(--fxn-text-desc);font-size:12px;">Нет изображения</div>
                                <div style="display:flex;gap:10px;flex-wrap:wrap;">
                                    <button id="uploadBgImageBtn" class="btn btn-ghost" type="button"><span class="material-symbols-rounded" style="font-size:16px;">upload</span>Загрузить фон</button>
                                    <button id="removeBgImageBtn" class="btn btn-ghost" type="button"><span class="material-symbols-rounded" style="font-size:16px;">delete</span>Удалить</button>
                                    <button id="generatePaletteBtn" class="btn btn-ghost" type="button"><span class="material-symbols-rounded" style="font-size:16px;">auto_awesome</span>Цвета из фона</button>
                                    <input type="file" id="bgImageInput" accept="image/*,image/gif" style="display:none;">
                                </div>
                            </div>

                            <!-- ═══ 4. ПАРАМЕТРЫ ОТОБРАЖЕНИЯ ═══ -->
                            <div class="section-label">Параметры отображения</div>
                            <div class="settings-grid">
                                <div class="fxn-slider-card">
                                    <div class="fxn-slider-header">
                                        <label class="field-label" for="themeBgBlur">
                                            <span class="material-symbols-rounded">blur_on</span>
                                            <span>Размытие фона</span>
                                        </label>
                                        <span class="slider-value" id="themeBgBlurValue">0px</span>
                                    </div>
                                    <div class="slider-wrap">
                                        <input type="range" id="themeBgBlur" min="0" max="20" step="1" value="0">
                                    </div>
                                </div>
                                <div class="fxn-slider-card">
                                    <div class="fxn-slider-header">
                                        <label class="field-label" for="themeBgBrightness">
                                            <span class="material-symbols-rounded">brightness_medium</span>
                                            <span>Яркость фона</span>
                                        </label>
                                        <span class="slider-value" id="themeBgBrightnessValue">100%</span>
                                    </div>
                                    <div class="slider-wrap">
                                        <input type="range" id="themeBgBrightness" min="20" max="150" step="1" value="100">
                                    </div>
                                </div>
                                <div class="fxn-slider-card">
                                    <div class="fxn-slider-header">
                                        <label class="field-label" for="themeContainerBgOpacity">
                                            <span class="material-symbols-rounded">opacity</span>
                                            <span>Прозрачность блоков</span>
                                        </label>
                                        <span class="slider-value" id="themeContainerBgOpacityValue">100%</span>
                                    </div>
                                    <div class="slider-wrap">
                                        <input type="range" id="themeContainerBgOpacity" min="0" max="100" step="1" value="100">
                                    </div>
                                </div>
                                <div class="fxn-slider-card">
                                    <div class="fxn-slider-header">
                                        <label class="field-label" for="themeBorderRadius">
                                            <span class="material-symbols-rounded">rounded_corner</span>
                                            <span>Закругление углов</span>
                                        </label>
                                        <span class="slider-value" id="themeBorderRadiusValue">8px</span>
                                    </div>
                                    <div class="slider-wrap">
                                        <input type="range" id="themeBorderRadius" min="0" max="30" step="1" value="8">
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 5. УЛУЧШЕННЫЕ РАЗДЕЛИТЕЛИ ═══ -->
                            <div class="section-label">Разделители в таблицах</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                                            <line x1="3" y1="12" x2="21" y2="12"></line>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Улучшенные разделители</div>
                                        <div class="row-sub">Светящиеся glow-разделители между строками предложений</div>
                                    </div>
                                    <button class="switch" id="enableImprovedSeparators" data-toggle></button>
                                </div>
                            </div>

                            <!-- ═══ 6. КРУГЛЯШКИ И АВАТАРЫ ═══ -->
                            <div class="section-label">Кругляшки на профилях</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <circle cx="12" cy="12" r="9"></circle>
                                            <circle cx="12" cy="12" r="3" fill="currentColor"></circle>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Кастомизация кругляшек</div>
                                        <div class="row-sub">Изменить размер, прозрачность и размытие кругов на страницах FunPay</div>
                                    </div>
                                    <button class="switch" id="enableCircleCustomization" data-toggle></button>
                                </div>
                            </div>
                            <div id="circleCustomizationControls" class="group" style="display:none;padding:16px;">
                                <div style="display:flex;justify-content:center;align-items:center;height:120px;background:rgba(0,0,0,0.3);border-radius:12px;margin-bottom:14px;border:1px solid var(--fxn-divider-color);">
                                    <div id="circlePreviewContainer" style="transition:opacity 0.3s ease;">
                                        <div id="circlePreview" style="position:relative;width:90px;height:90px;transform-origin:center center;transition:transform 0.3s ease, filter 0.3s ease, opacity 0.3s ease;">
                                            <img src="https://funpay.com/img/circles/funpay_poke.jpg" alt="" style="width:100%;height:100%;border-radius:50%;">
                                        </div>
                                    </div>
                                </div>
                                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
                                    <span style="font-size:13px;color:var(--fxn-text-main);font-weight:600;">Отображать кругляшки</span>
                                    <button class="switch on" id="showCircles" data-toggle></button>
                                </div>
                                <div style="display:flex;flex-direction:column;gap:12px;">
                                    <div class="fxn-slider-card">
                                        <div class="fxn-slider-header">
                                            <label class="field-label" for="circleSize">
                                                <span class="material-symbols-rounded">circle</span>
                                                <span>Размер кругляшек</span>
                                            </label>
                                            <span class="slider-value" id="circleSizeValue">100%</span>
                                        </div>
                                        <div class="slider-wrap">
                                            <input type="range" id="circleSize" min="50" max="150" step="1" value="100">
                                        </div>
                                    </div>
                                    <div class="fxn-slider-card">
                                        <div class="fxn-slider-header">
                                            <label class="field-label" for="circleOpacity">
                                                <span class="material-symbols-rounded">opacity</span>
                                                <span>Прозрачность</span>
                                            </label>
                                            <span class="slider-value" id="circleOpacityValue">100%</span>
                                        </div>
                                        <div class="slider-wrap">
                                            <input type="range" id="circleOpacity" min="0" max="100" step="1" value="100">
                                        </div>
                                    </div>
                                    <div class="fxn-slider-card">
                                        <div class="fxn-slider-header">
                                            <label class="field-label" for="circleBlur">
                                                <span class="material-symbols-rounded">blur_on</span>
                                                <span>Размытие</span>
                                            </label>
                                            <span class="slider-value" id="circleBlurValue">0px</span>
                                        </div>
                                        <div class="slider-wrap">
                                            <input type="range" id="circleBlur" min="0" max="50" step="1" value="0">
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 7. ДОПОЛНИТЕЛЬНЫЕ ЭФФЕКТЫ ═══ -->
                            <div class="section-label">Дополнительные эффекты</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">blur_on</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Эффект глассморфизма (Glass)</div>
                                        <div class="row-sub">Стеклянное размытие под блоками контента</div>
                                    </div>
                                    <button class="switch" id="enableGlassmorphism" type="button"></button>
                                </div>
                                <div id="glassmorphismControls" class="fxn-nested-block" style="display:none;padding:14px 16px;flex-direction:column;gap:12px;">
                                    <div class="fxn-slider-card">
                                        <div class="fxn-slider-header">
                                            <label class="field-label" for="glassmorphismBlur">
                                                <span class="material-symbols-rounded">lens_blur</span>
                                                <span>Сила размытия Glass</span>
                                            </label>
                                            <span class="slider-value" id="glassmorphismBlurValue">10px</span>
                                        </div>
                                        <div class="slider-wrap">
                                            <input type="range" id="glassmorphismBlur" min="0" max="30" step="1" value="10">
                                        </div>
                                    </div>
                                    <div class="fxn-slider-card">
                                        <div class="fxn-slider-header">
                                            <label class="field-label" for="glassContainerBgOpacity">
                                                <span class="material-symbols-rounded">opacity</span>
                                                <span>Прозрачность стеклянных блоков</span>
                                            </label>
                                            <span class="slider-value" id="glassContainerBgOpacityValue">75%</span>
                                        </div>
                                        <div class="slider-wrap">
                                            <input type="range" id="glassContainerBgOpacity" min="10" max="100" step="1" value="75">
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <rect x="5" y="2" width="14" height="20" rx="3"></rect>
                                            <line x1="12" y1="6" x2="12" y2="12" stroke-width="2.5"></line>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Кастомный скроллбар</div>
                                        <div class="row-sub">Стилизованная тонкая полоса прокрутки</div>
                                    </div>
                                    <button class="switch" id="enableCustomScrollbar" data-toggle></button>
                                </div>
                                <div id="customScrollbarControls" class="fxn-nested-block" style="display:none;">
                                    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;align-items:center;">
                                        <div>
                                            <label class="field-label" style="margin-bottom:6px;">Цвет ползунка</label>
                                            <input type="color" id="scrollbarThumbColor" value="#555555" class="fxn-input" style="width:100%;height:32px;padding:2px;cursor:pointer;">
                                        </div>
                                        <div>
                                            <label class="field-label" style="margin-bottom:6px;">Цвет трека</label>
                                            <input type="color" id="scrollbarTrackColor" value="#222222" class="fxn-input" style="width:100%;height:32px;padding:2px;cursor:pointer;">
                                        </div>
                                        <div class="fxn-slider-card" style="padding:8px 12px;">
                                            <div class="fxn-slider-header">
                                                <label class="field-label" for="scrollbarWidth" style="margin:0;">
                                                    <span class="material-symbols-rounded">straighten</span>
                                                    <span>Ширина</span>
                                                </label>
                                                <span class="slider-value" id="scrollbarWidthValue">8px</span>
                                            </div>
                                            <div class="slider-wrap" style="margin-top:4px;">
                                                <input type="range" id="scrollbarWidth" min="2" max="20" step="1" value="8">
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <line x1="4" y1="20" x2="20" y2="20"></line>
                                            <polyline points="7 10 12 15 17 10"></polyline>
                                            <line x1="12" y1="4" x2="12" y2="15"></line>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Положение шапки снизу</div>
                                        <div class="row-sub">Перенести навигационную панель в нижнюю часть экрана</div>
                                    </div>
                                    <button class="switch" id="headerPositionBottom" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">dashboard</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Редизайн главной страницы</div>
                                        <div class="row-sub">Современный карточный макет вместо стандартной раскладки FunPay</div>
                                    </div>
                                    <button class="switch" id="enableRedesignedHomepage" data-toggle></button>
                                </div>
                            </div>

                            <!-- ═══ 8. ЗАТЕМНЕНИЕ СЗАДИ ОКНА FOXEN ═══ -->
                            <div class="section-label">
                                <span>Затемнение сзади окна Foxen</span>
                            </div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">filter_drama</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Тёмный туман (затемнение) сзади окна</div>
                                        <div class="row-sub">Включить затемняющую дымку на странице вокруг окна Foxen</div>
                                    </div>
                                    <button class="switch ${isScrimDisabled ? '' : 'on'}" id="fxnScrimEnabled" type="button"></button>
                                </div>
                            </div>

                            <!-- ═══ 8b. SIDEBAR В ЧАТЕ ═══ -->
                            <div class="section-label">Sidebar в чате</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">dock_to_right</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Настройки Sidebar в чате</div>
                                        <div class="row-sub">Управление карточкой заказа, заметками, шаблонами ответов и прозрачностью</div>
                                    </div>
                                    <button class="btn btn-secondary fxn-open-chat-sb-settings" type="button" style="font-size:12px;padding:6px 14px;border-radius:8px;background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.16);cursor:pointer;font-weight:600;">Настроить</button>
                                </div>
                            </div>

                            <!-- ═══ 9. ДЕЙСТВИЯ С ТЕМОЙ ═══ -->
                            <div class="section-label">
                                <span>Действия с темой</span>
                            </div>
                            <div class="group fxn-theme-actions-card">
                                <div class="fxn-theme-actions-grid">
                                    <button id="randomizeThemeBtn" class="fxn-theme-action-btn" type="button" title="Сгенерировать случайную гармоничную палитру цветов">
                                        <div class="fxn-theme-action-icon random">
                                            <span class="material-symbols-rounded">casino</span>
                                        </div>
                                        <div class="fxn-theme-action-text">
                                            <div class="fxn-theme-action-title">Случайная палитра</div>
                                            <div class="fxn-theme-action-desc">Сгенерировать цвета</div>
                                        </div>
                                    </button>

                                    <button id="shareThemeBtn" class="fxn-theme-action-btn" type="button" title="Поделиться темой в каталоге Foxen (foxen.cc)">
                                        <div class="fxn-theme-action-icon share">
                                            <span class="material-symbols-rounded">share</span>
                                        </div>
                                        <div class="fxn-theme-action-text">
                                            <div class="fxn-theme-action-title">Поделиться темой</div>
                                            <div class="fxn-theme-action-desc">Каталог тем Foxen</div>
                                        </div>
                                    </button>
                                </div>

                                <div class="fxn-theme-actions-footer">
                                    <button id="resetThemeBtn" class="fxn-theme-reset-btn" type="button" title="Сбросить все цвета и фоновые настройки к исходным">
                                        <span class="material-symbols-rounded">restart_alt</span>
                                        <span>Сбросить оформление к стандартному</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: SIDEBAR В ЧАТЕ (CHAT_SIDEBAR) -->
                    <section class="panel foxen-page-content" id="chat_sidebar" data-page="chat_sidebar">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon"><span class="material-symbols-rounded">dock_to_right</span></div>
                                <div>
                                    <div class="crumb">Кастомизация &amp; Стиль</div>
                                    <h1>Sidebar в чате</h1>
                                    <p>Управление блоками правой панели в чате FunPay и их визуальным стилем</p>
                                </div>
                            </div>

                            <!-- ═══ 1. ЭЛЕМЕНТЫ САЙДБАРА ═══ -->
                            <div class="section-label">Отображение элементов сайдбара</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">receipt_long</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Карточка заказа FunPay</div>
                                        <div class="row-sub">Детальная информация о заказе, лоте, сумме и кнопка копирования никнейма</div>
                                    </div>
                                    <button class="switch on" id="fxnSbShowOrderBadge" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">edit_note</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Заметки о клиенте</div>
                                        <div class="row-sub">Блок для сохранения персональных заметок о покупателе</div>
                                    </div>
                                    <button class="switch on" id="fxnSbShowBuyerNotes" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">chat</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Шаблоны ответов</div>
                                        <div class="row-sub">Быстрые кнопки шаблонов сообщений прямо в правом сайдбаре чата</div>
                                    </div>
                                    <button class="switch on" id="fxnSbShowTemplates" data-toggle></button>
                                </div>
                                <div class="row">
                                    <div class="row-icon"><span class="material-symbols-rounded">badge</span></div>
                                    <div class="row-text">
                                        <div class="row-title">Служебная информация FunPay</div>
                                        <div class="row-sub">Стандартные блоки сайта: дата регистрации и просматриваемый лот покупателя</div>
                                    </div>
                                    <button class="switch on" id="fxnSbShowNativeInfo" data-toggle></button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- PANEL: КАТАЛОГ ТЕМ (THEME_GALLERY) -->
                    <section class="panel foxen-page-content" id="theme_gallery" data-page="theme_gallery">
                        <div class="panel-body" id="fxn-theme-gallery-root">
                            <!-- Динамически заполняется функцией loadThemeGallery() из content/features/theme_gallery.js -->
                        </div>
                    </section>

                    <!-- PANEL: ЭФФЕКТЫ (EFFECTS) -->
                    <section class="panel foxen-page-content" id="effects" data-page="effects">
                        <div class="panel-body">
                            <div class="panel-header">
                                <div class="panel-icon">
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"/>
                                    </svg>
                                </div>
                                <div>
                                    <div class="crumb">Кастомизация & Стиль</div>
                                    <h1>Эффекты & Курсор</h1>
                                    <p>Атмосферные частицы на странице, анимации курсора и интерактивные эффекты</p>
                                </div>
                            </div>

                            <!-- ═══ 1. ЧАСТИЦЫ НА СТРАНИЦЕ (SCREEN PARTICLES) ═══ -->
                            <div class="section-label">Частицы на странице</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25"/>
                                            <line x1="8" y1="16" x2="8.01" y2="16"/>
                                            <line x1="8" y1="20" x2="8.01" y2="20"/>
                                            <line x1="12" y1="18" x2="12.01" y2="18"/>
                                            <line x1="12" y1="22" x2="12.01" y2="22"/>
                                            <line x1="16" y1="16" x2="16.01" y2="16"/>
                                            <line x1="16" y1="20" x2="16.01" y2="20"/>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Анимированные частицы на странице</div>
                                        <div class="row-sub">Снегопад, сакура, дождь, осенние листья и другие атмосферные эффекты</div>
                                    </div>
                                    <button class="switch" id="foxenParticleEnabled" data-toggle></button>
                                </div>
                                <div id="foxenParticleControls" class="fxn-nested-block" style="display:none;flex-direction:column;gap:14px;padding:16px;">
                                    <div>
                                        <label class="field-label">Тема / Пресет частиц</label>
                                        <select id="foxenParticlePreset" class="fxn-select" style="width:100%;">
                                            <option value="snow">❄️ Снегопад (Snow)</option>
                                            <option value="sakura">🌸 Лепестки сакуры (Sakura)</option>
                                            <option value="rain">💧 Освежающий дождь (Rain)</option>
                                            <option value="autumn">🍂 Осенний листопад (Autumn Leaves)</option>
                                            <option value="fireflies">✨ Светлячки (Fireflies)</option>
                                            <option value="embers">🔥 Искры и пепел (Embers)</option>
                                            <option value="stardust">🌠 Звездная пыль и метеоры (Stardust)</option>
                                            <option value="bubbles">🫧 Подводные пузырьки (Bubbles)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="field-label">Интенсивность</label>
                                        <div id="foxenParticleIntensityGroup" class="fxn-particle-pills"></div>
                                    </div>
                                    <div id="foxenParticleStyleWrap" style="display:none;">
                                        <label class="field-label">Палитра</label>
                                        <div id="foxenParticleStyleGroup" class="fxn-particle-pills"></div>
                                    </div>
                                    <div class="settings-grid" style="margin-bottom:0;border:none;padding:0;background:transparent;">
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Плотность</label>
                                                <span class="slider-value" id="foxenParticleCountValue">40</span>
                                            </div>
                                            <input type="range" id="foxenParticleCount" min="20" max="320" step="5" value="40">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Ветер / Поток</label>
                                                <span class="slider-value" id="foxenParticleWindValue">0.4</span>
                                            </div>
                                            <input type="range" id="foxenParticleWind" min="-2.0" max="2.0" step="0.1" value="0.4">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Скорость</label>
                                                <span class="slider-value" id="foxenParticleSpeedValue">1.0x</span>
                                            </div>
                                            <input type="range" id="foxenParticleSpeed" min="0.2" max="3.0" step="0.1" value="1.0">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Боке и свечение</label>
                                                <span class="slider-value" id="foxenParticleBokehValue">75%</span>
                                            </div>
                                            <input type="range" id="foxenParticleBokeh" min="0" max="100" step="5" value="75">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Размер частиц</label>
                                                <span class="slider-value" id="foxenParticleScaleValue">1.0x</span>
                                            </div>
                                            <input type="range" id="foxenParticleScale" min="0.5" max="2.0" step="0.1" value="1.0">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Прозрачность</label>
                                                <span class="slider-value" id="foxenParticleOpacityValue">90%</span>
                                            </div>
                                            <input type="range" id="foxenParticleOpacity" min="20" max="100" step="5" value="90">
                                        </div>
                                    </div>
                                    <div style="display:flex;flex-direction:column;gap:8px;padding-top:6px;border-top:1px solid var(--fxn-divider-color);">
                                        <div class="fxn-particle-toggle-row">
                                            <span>Параллакс камеры</span>
                                            <button class="switch on" id="foxenParticleParallax" data-toggle type="button" role="switch" aria-checked="true"></button>
                                        </div>
                                        <div class="fxn-particle-toggle-row">
                                            <span id="foxenParticleExtraLabel">Кристаллы льда</span>
                                            <button class="switch on" id="foxenParticleExtra" data-toggle type="button" role="switch" aria-checked="true"></button>
                                        </div>
                                        <div class="fxn-particle-toggle-row">
                                            <span>Реакция на курсор и клики</span>
                                            <button class="switch on" id="foxenParticleInteractive" data-toggle type="button" role="switch" aria-checked="true"></button>
                                        </div>
                                    </div>
                                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:4px;">
                                        <span style="font-size:11.5px;color:var(--fxn-text-desc);">Клик по странице создаёт порыв / рябь / метеор</span>
                                        <button type="button" class="btn btn-ghost btn-sm" id="foxenParticleResetBtn">Сбросить</button>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 2. ЭФФЕКТЫ КУРСОРА (CURSOR FX) ═══ -->
                            <div class="section-label">Визуальные эффекты курсора</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"/>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Эффекты шлейфа курсора</div>
                                        <div class="row-sub">Стилизованные следы и геометрическая анимация мыши</div>
                                    </div>
                                    <button class="switch" id="cursorFxEnabled" data-toggle></button>
                                </div>
                                <div id="cursorFxControls" class="fxn-nested-block" style="display:none;flex-direction:column;gap:14px;padding:16px;">
                                    <!-- Visual Trail Style Selector Chips -->
                                    <div>
                                        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                                            <label class="field-label" style="margin:0;">Стиль шлейфа</label>
                                            <span id="cursorFxActiveTypeLabel" style="font-size:11px;color:var(--fxn-accent,#c026d3);font-weight:600;">Коса</span>
                                        </div>

                                        <select id="cursorFxType" style="display:none;">
                                            <option value="braid">Коса</option>
                                            <option value="coil">Пружина</option>
                                            <option value="circuit">Схема</option>
                                            <option value="rails">Рельсы</option>
                                            <option value="fan">Веер</option>
                                            <option value="chain">Цепь</option>
                                        </select>

                                        <div class="fxn-trail-grid" id="fxnTrailPresets">
                                            <button type="button" class="fxn-trail-chip active" data-type="braid" title="Двойное плетение нитей">
                                                <span class="material-symbols-rounded fxn-trail-icon">waves</span>
                                                <span class="fxn-trail-title">Коса</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="coil" title="Спиральный шнур">
                                                <span class="material-symbols-rounded fxn-trail-icon">cyclone</span>
                                                <span class="fxn-trail-title">Пружина</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="circuit" title="Кибер-микросхема">
                                                <span class="material-symbols-rounded fxn-trail-icon">memory</span>
                                                <span class="fxn-trail-title">Схема</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="rails" title="Параллельные рельсы">
                                                <span class="material-symbols-rounded fxn-trail-icon">reorder</span>
                                                <span class="fxn-trail-title">Рельсы</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="fan" title="Геометрический веер">
                                                <span class="material-symbols-rounded fxn-trail-icon">radar</span>
                                                <span class="fxn-trail-title">Веер</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="chain" title="Неоновая цепь">
                                                <span class="material-symbols-rounded fxn-trail-icon">link</span>
                                                <span class="fxn-trail-title">Цепь</span>
                                            </button>
                                        </div>
                                    </div>

                                    <!-- Unified Color & RGB Control Bar -->
                                    <div class="fxn-trail-color-bar" style="padding:12px 14px;background:rgba(255,255,255,0.03);border:1px solid var(--fxn-divider-color);border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                                        <div style="display:flex;align-items:center;gap:10px;">
                                            <span class="fxn-trail-label" style="margin:0 !important;margin-bottom:0 !important;padding:0 !important;font-size:12.5px;font-weight:600;color:var(--fxn-text-main);line-height:1;display:inline-flex;align-items:center;">Цвет эффекта</span>
                                            <div style="display:flex;align-items:center;gap:8px;">
                                                <button type="button" id="cursorFxColor1" class="fxn-custom-color-btn" style="width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,0.45);background:#c026d3;cursor:pointer;flex-shrink:0;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:inline-flex;align-items:center;justify-content:center;padding:0;outline:none;transition:transform 0.15s ease, border-color 0.15s ease;overflow:hidden;" title="Выбрать свой цвет">
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="pointer-events:none;color:#ffffff;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.7));">
                                                        <path d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10c1.38 0 2.5-1.12 2.5-2.5 0-.61-.23-1.21-.64-1.67-.08-.1-.13-.21-.13-.33 0-.28.22-.5.5-.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 8 6.5 8s1.5.67 1.5 1.5S7.33 11 6.5 11zm3-4C8.67 7 8 6.33 8 5.5S8.67 4 9.5 4s1.5.67 1.5 1.5S10.33 7 9.5 7zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 4 14.5 4s1.5.67 1.5 1.5S15.33 7 14.5 7zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 8 17.5 8s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>
                                                    </svg>
                                                </button>
                                                <div style="width:1px;height:14px;background:rgba(255,255,255,0.12);margin:0 2px;flex-shrink:0;"></div>
                                                <div class="fxn-quick-swatches" id="cursorFxQuickSwatches">
                                                    <span class="fxn-mini-swatch active" data-color="#c026d3" style="background:#c026d3;" title="Неон"></span>
                                                    <span class="fxn-mini-swatch" data-color="#38bdf8" style="background:#38bdf8;" title="Голубой"></span>
                                                    <span class="fxn-mini-swatch" data-color="#22c55e" style="background:#22c55e;" title="Изумруд"></span>
                                                    <span class="fxn-mini-swatch" data-color="#f97316" style="background:#f97316;" title="Огонь"></span>
                                                    <span class="fxn-mini-swatch" data-color="#ffffff" style="background:#ffffff;" title="Белый"></span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style="display:flex;align-items:center;gap:8px;">
                                            <span style="font-size:12px;color:var(--fxn-text-main);font-weight:500;">Радуга (RGB)</span>
                                            <button class="switch" id="cursorFxRgb" data-toggle></button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 2.1 ЭФФЕКТЫ ПРИ КЛИКЕ (CLICK FX) ═══ -->
                            <div class="section-label">Эффекты при клике</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <circle cx="12" cy="12" r="9"></circle>
                                            <circle cx="12" cy="12" r="3"></circle>
                                            <path d="M12 3v3M12 18v3M3 12h3M18 12h3"></path>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Анимация нажатий мыши</div>
                                        <div class="row-sub">Геометрические минималистичные всплески и фигуры в точке клика</div>
                                    </div>
                                    <button class="switch" id="clickFxEnabled" data-toggle></button>
                                </div>
                                <div id="clickFxControls" class="fxn-nested-block" style="display:none;flex-direction:column;gap:14px;padding:16px;">
                                    <!-- Visual Style Selector Chips (16 presets) -->
                                    <div>
                                        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                                            <label class="field-label" style="margin:0;">Стиль анимации</label>
                                            <span id="clickFxActiveTypeLabel" style="font-size:11px;color:var(--fxn-accent,#c026d3);font-weight:600;">Кольцо</span>
                                        </div>

                                        <div class="fxn-trail-grid" id="fxnClickPresets">
                                            <button type="button" class="fxn-trail-chip active" data-type="ring" title="Кольцо — расширяющаяся окружность">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"></circle></svg></span>
                                                <span class="fxn-trail-title">Кольцо</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="collapse" title="Коллапс — сходящаяся окружность">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"></circle><circle cx="12" cy="12" r="3" fill="currentColor"></circle></svg></span>
                                                <span class="fxn-trail-title">Коллапс</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="morph" title="Морф — вращающийся квадрат в окружность">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="5" width="14" height="14" rx="4"></rect></svg></span>
                                                <span class="fxn-trail-title">Морф</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="arc" title="Дуги — встречные вращающиеся сегменты">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12a8 8 0 0 1 16 0"></path><path d="M20 12a8 8 0 0 1-16 0" stroke-dasharray="2 3"></path></svg></span>
                                                <span class="fxn-trail-title">Дуги</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="split" title="Сплит — деление круга пополам">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="12" r="4"></circle><circle cx="17" cy="12" r="4"></circle></svg></span>
                                                <span class="fxn-trail-title">Сплит</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="triangle" title="Треугольник — расширяющийся тригон">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 4 20 19 4 19"></polygon></svg></span>
                                                <span class="fxn-trail-title">Треугольник</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="orbit" title="Орбита — спутники вокруг ядра">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"></ellipse><circle cx="12" cy="12" r="2.5" fill="currentColor"></circle></svg></span>
                                                <span class="fxn-trail-title">Орбита</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="intersect" title="Пересечение — два пересекающихся кольца">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="12" r="6"></circle><circle cx="15" cy="12" r="6"></circle></svg></span>
                                                <span class="fxn-trail-title">Пересечение</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="focus" title="Фокус — угловой видоискатель цели">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2.5" fill="currentColor"></circle><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"></path></svg></span>
                                                <span class="fxn-trail-title">Фокус</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="double_morph" title="Двойной морф — ромб и концентрический круг">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 3 21 12 12 21 3 12"></polygon><circle cx="12" cy="12" r="4"></circle></svg></span>
                                                <span class="fxn-trail-title">2x Морф</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="spiral" title="Спираль — закручивающийся вихрь">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12a2 2 0 0 1 2 2c0 2-2 3-4 3s-5-2-5-5 3-7 7-7 9 3 9 9"></path></svg></span>
                                                <span class="fxn-trail-title">Спираль</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="clock" title="Циферблат — секундная стрелка с кольцом">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"></circle><polyline points="12 7 12 12 15 12"></polyline></svg></span>
                                                <span class="fxn-trail-title">Циферблат</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="wire" title="Каркас — изометрический 3D-куб">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 3v18M12 12l8-4.5M12 12L4 7.5"></path></svg></span>
                                                <span class="fxn-trail-title">Каркас</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="plus" title="Крест — расходящееся 4-лучевое перекрестие">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="4" x2="12" y2="20"></line><line x1="4" y1="12" x2="20" y2="12"></line></svg></span>
                                                <span class="fxn-trail-title">Крест</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="dash" title="Лучи — радиальный импульс штрихов">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"></path></svg></span>
                                                <span class="fxn-trail-title">Лучи</span>
                                            </button>
                                            <button type="button" class="fxn-trail-chip" data-type="random" title="Случайный эффект при каждом клике">
                                                <span class="fxn-trail-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"></path></svg></span>
                                                <span class="fxn-trail-title">Случайный</span>
                                            </button>
                                        </div>
                                    </div>

                                    <!-- Unified Color & RGB Control Bar -->
                                    <div class="fxn-trail-color-bar" style="padding:12px 14px;background:rgba(255,255,255,0.03);border:1px solid var(--fxn-divider-color);border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                                        <div style="display:flex;align-items:center;gap:10px;">
                                            <span class="fxn-trail-label" style="margin:0 !important;margin-bottom:0 !important;padding:0 !important;font-size:12.5px;font-weight:600;color:var(--fxn-text-main);line-height:1;display:inline-flex;align-items:center;">Цвет эффекта</span>
                                            <div style="display:flex;align-items:center;gap:8px;">
                                                <button type="button" id="clickFxColor1" class="fxn-custom-color-btn" style="width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,0.45);background:#c026d3;cursor:pointer;flex-shrink:0;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:inline-flex;align-items:center;justify-content:center;padding:0;outline:none;transition:transform 0.15s ease, border-color 0.15s ease;overflow:hidden;" title="Выбрать свой цвет">
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="pointer-events:none;color:#ffffff;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.7));">
                                                        <path d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10c1.38 0 2.5-1.12 2.5-2.5 0-.61-.23-1.21-.64-1.67-.08-.1-.13-.21-.13-.33 0-.28.22-.5.5-.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 8 6.5 8s1.5.67 1.5 1.5S7.33 11 6.5 11zm3-4C8.67 7 8 6.33 8 5.5S8.67 4 9.5 4s1.5.67 1.5 1.5S10.33 7 9.5 7zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 4 14.5 4s1.5.67 1.5 1.5S15.33 7 14.5 7zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 8 17.5 8s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>
                                                    </svg>
                                                </button>
                                                <div style="width:1px;height:14px;background:rgba(255,255,255,0.12);margin:0 2px;flex-shrink:0;"></div>
                                                <div class="fxn-quick-swatches" id="clickFxQuickSwatches">
                                                    <span class="fxn-mini-swatch active" data-color="#c026d3" style="background:#c026d3;" title="Неон"></span>
                                                    <span class="fxn-mini-swatch" data-color="#38bdf8" style="background:#38bdf8;" title="Голубой"></span>
                                                    <span class="fxn-mini-swatch" data-color="#22c55e" style="background:#22c55e;" title="Изумруд"></span>
                                                    <span class="fxn-mini-swatch" data-color="#f97316" style="background:#f97316;" title="Огонь"></span>
                                                    <span class="fxn-mini-swatch" data-color="#ffffff" style="background:#ffffff;" title="Белый"></span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style="display:flex;align-items:center;gap:8px;">
                                            <span style="font-size:12px;color:var(--fxn-text-main);font-weight:500;">Радуга (RGB)</span>
                                            <button class="switch" id="clickFxRgb" data-toggle></button>
                                        </div>
                                    </div>

                                    <!-- Sliders (Scale, Speed, Stroke Width) -->
                                    <div class="settings-grid" style="margin-bottom:0;border:none;padding:0;background:transparent;">
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Размер анимации</label>
                                                <span class="slider-value" id="clickFxScaleValue">1.0x</span>
                                            </div>
                                            <input type="range" id="clickFxScale" min="0.5" max="2.5" step="0.1" value="1.0">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Скорость воспроизведения</label>
                                                <span class="slider-value" id="clickFxSpeedValue">1.0x</span>
                                            </div>
                                            <input type="range" id="clickFxSpeed" min="0.4" max="2.5" step="0.1" value="1.0">
                                        </div>
                                        <div style="grid-column: 1 / -1;">
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Толщина линий</label>
                                                <span class="slider-value" id="clickFxStrokeValue">1.5px</span>
                                            </div>
                                            <input type="range" id="clickFxStroke" min="1.0" max="4.0" step="0.25" value="1.5">
                                        </div>
                                    </div>

                                    <!-- Interactive Click Test Zone -->
                                    <div id="clickFxTestZone" style="padding:14px;border:1px dashed rgba(255,255,255,0.18);border-radius:12px;background:rgba(255,255,255,0.02);cursor:pointer;text-align:center;user-select:none;transition:background 0.15s ease, border-color 0.15s ease;">
                                        <div style="font-size:12.5px;font-weight:600;color:var(--fxn-text-main);margin-bottom:2px;pointer-events:none;">Зона тестирования эффекта</div>
                                        <div style="font-size:11px;color:var(--fxn-text-desc);pointer-events:none;">Кликайте внутри этой зоны для проверки выбранной анимации</div>
                                    </div>
                                </div>
                            </div>

                            <!-- ═══ 3. КАСТОМНЫЙ КУРСОР (CUSTOM CURSOR) ═══ -->
                            <div class="section-label">Кастомный курсор</div>
                            <div class="group">
                                <div class="row">
                                    <div class="row-icon">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <polygon points="3 3 10.07 19.97 12.58 12.58 19.97 10.07 3 3"></polygon>
                                        </svg>
                                    </div>
                                    <div class="row-text">
                                        <div class="row-title">Включить кастомный курсор</div>
                                        <div class="row-sub">Заменить стандартный указатель мыши на стилизованный</div>
                                    </div>
                                    <button class="switch" id="customCursorEnabled" data-toggle></button>
                                </div>
                                <div id="customCursorControls" class="fxn-nested-block" style="display:none;flex-direction:column;gap:14px;padding:16px;">
                                    <div id="customCursorUploadWrap" style="padding:14px;background:rgba(255,255,255,0.03);border-radius:12px;border:1px solid var(--fxn-divider-color);display:flex;flex-direction:column;gap:12px;">
                                        <div style="display:flex;gap:12px;align-items:center;">
                                            <div id="cursor-image-preview" style="width:48px;height:48px;border-radius:10px;background:rgba(255,255,255,0.06);background-size:contain;background-position:center;background-repeat:no-repeat;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--fxn-text-desc);border:1px solid var(--fxn-divider-color);flex-shrink:0;">Нет</div>
                                            <div style="display:flex;flex-direction:column;gap:6px;flex:1;">
                                                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                                                    <input type="file" id="cursorImageInput" accept="image/*,.cur,.ico,.svg" style="display:none;">
                                                    <button type="button" id="uploadCursorImageBtn" class="btn btn-ghost btn-sm" style="display:flex;align-items:center;gap:6px;">
                                                        <span class="material-symbols-rounded" style="font-size:16px;">upload_file</span>
                                                        <span>Загрузить курсор</span>
                                                    </button>
                                                    <button type="button" id="removeCursorImageBtn" class="btn btn-ghost btn-sm" style="color:#ef4444;">Удалить</button>
                                                </div>
                                                <div style="font-size:11px;color:var(--fxn-text-desc);">PNG, SVG, WEBP, ICO или CUR</div>
                                            </div>
                                        </div>
                                        
                                    </div>

                                    <div class="settings-grid" style="margin-bottom:0;border:none;padding:0;background:transparent;">
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Размер курсора</label>
                                                <span class="slider-value" id="customCursorSizeValue">32px</span>
                                            </div>
                                            <input type="range" id="customCursorSize" min="16" max="64" step="2" value="32">
                                        </div>
                                        <div>
                                            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                                                <label class="field-label" style="margin:0;">Прозрачность</label>
                                                <span class="slider-value" id="customCursorOpacityValue">100%</span>
                                            </div>
                                            <input type="range" id="customCursorOpacity" min="20" max="100" step="5" value="100">
                                        </div>
                                    </div>
                                    <div style="margin-top:14px;display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--fxn-divider-color);">
                                        <span style="font-size:13px;color:var(--fxn-text-main);">Скрыть системный курсор</span>
                                        <button class="switch" id="hideSystemCursor" data-toggle></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
            <div class="fxn-window-resizer" title="Изменить размер окна"></div>
        </div>

    `;

    // Modal close & Scrim click handlers
    popup.querySelectorAll('.fxn-popup-close, .traffic-close').forEach(btn => {
        btn.addEventListener('click', () => {
            popup.classList.remove('active');
            popup.classList.remove('mobile-sidebar-open');
            document.body.classList.remove('fxn-popup-open', 'fxn-popup-transparent-open');
            if (typeof window.closeFoxenMenuSettings === 'function') {
                window.closeFoxenMenuSettings();
            }
            if (typeof window.fxnSyncDockbarActive === 'function') {
                window.fxnSyncDockbarActive();
            }
            if (typeof window.fxnCloseAllDropdowns === 'function') {
                window.fxnCloseAllDropdowns();
            }
        });
    });

    popup.addEventListener('click', (e) => {
        if (e.target === popup || e.target?.classList?.contains('scrim')) {
            popup.classList.remove('active');
            popup.classList.remove('mobile-sidebar-open');
            document.body.classList.remove('fxn-popup-open', 'fxn-popup-transparent-open');
            if (typeof window.closeFoxenMenuSettings === 'function') {
                window.closeFoxenMenuSettings();
            }
            if (typeof window.fxnSyncDockbarActive === 'function') {
                window.fxnSyncDockbarActive();
            }
            if (typeof window.fxnCloseAllDropdowns === 'function') {
                window.fxnCloseAllDropdowns();
            }
        }
    });

    // Apply cached theme, blur, geometry, and last active panel synchronously before first paint
    const preWinEl = popup.querySelector('.window');
    let cachedTheme = null;
    let cachedBlurRaw = null;
    let cachedPage = null;
    try {
        cachedTheme = localStorage.getItem('foxen_popup_theme') ?? sessionStorage.getItem('foxen_popup_theme');
        cachedBlurRaw = localStorage.getItem('foxen_glass_blur') ?? sessionStorage.getItem('foxen_glass_blur');
        cachedPage = localStorage.getItem('foxen_last_active_page') ?? sessionStorage.getItem('foxen_last_active_page');
    } catch (_) {}
    if (!cachedTheme) {
        const attrTheme = document.documentElement?.getAttribute('data-fxn-popup-theme');
        if (attrTheme === 'light' || attrTheme === 'dark' || attrTheme === 'transparent') {
            cachedTheme = attrTheme;
        }
    }
    if (preWinEl && cachedTheme) {
        const isLight = cachedTheme === 'light';
        const isTransparent = cachedTheme === 'transparent';
        preWinEl.classList.toggle('light-theme', isLight);
        preWinEl.classList.toggle('transparent-theme', isTransparent);
        popup.classList.toggle('light-theme', isLight);
        popup.classList.toggle('fxn-menu-transparent', isTransparent);
        const parsedBlur = parseInt(cachedBlurRaw, 10);
        const blurVal = Number.isFinite(parsedBlur) ? Math.min(24, Math.max(0, parsedBlur)) : 16;
        popup.classList.toggle('fxn-menu-blur', isTransparent && blurVal > 0);
        preWinEl.style.setProperty('--fxn-glass-blur', `${blurVal}px`);
        popup.style.setProperty('--fxn-glass-blur', `${blurVal}px`);
        popup.style.setProperty('--fxn-menu-blur', `${blurVal}px`);
        const preLogo = popup.querySelector('.brand-logo');
        if (preLogo) preLogo.src = getFoxenLogoUrl(isLight);
    }
    const cachedGeo = readCachedPopupGeometry();
    if (preWinEl && cachedGeo) {
        applyFoxenPopupGeometry(preWinEl, cachedGeo, { suppressTransition: true });
    }
    if (cachedPage) {
        const initialPanel = popup.querySelector('#' + cachedPage) || popup.querySelector(`[data-page="${cachedPage}"]`);
        if (initialPanel) {
            popup.querySelectorAll('.panel.active').forEach(p => p.classList.remove('active'));
            popup.querySelectorAll('.nav-subitem.active').forEach(i => i.classList.remove('active'));
            popup.querySelectorAll('.nav-group.open').forEach(g => g.classList.remove('open'));
            initialPanel.classList.add('active');
            const initialSub = popup.querySelector(`.nav-subitem[data-target="${cachedPage}"]`);
            if (initialSub) {
                initialSub.classList.add('active');
                initialSub.closest('.nav-group')?.classList.add('open');
                const rawText = initialSub.textContent.trim().replace(/^●\s*/, '').replace(/DEV$/, '').trim();
                const tbTitle = popup.querySelector('#fxnTitlebarTitle') || popup.querySelector('.titlebar-title');
                if (tbTitle && rawText) {
                    tbTitle.textContent = `FOXEN v${extVersion} • ${rawText}`;
                }
            } else if (cachedPage === 'profile') {
                const accountWidget = popup.querySelector('#fxnSidebarAccountWidget');
                if (accountWidget) accountWidget.classList.add('active');
                const tbTitle = popup.querySelector('#fxnTitlebarTitle') || popup.querySelector('.titlebar-title');
                if (tbTitle) tbTitle.textContent = `FOXEN v${extVersion} • Профиль`;
            }
        }
    }

    initMainPopupEvents(popup);
    return popup;
}

function initMainPopupEvents(popup) {
    const extVersion = getFoxenExtensionVersion();
    if (!popup) return;
    if (popup.dataset.fxnEventsInit === 'true') return;
    popup.dataset.fxnEventsInit = 'true';

    const windowEl = popup.querySelector('.window');

    // Helper to calculate and apply dynamic gradient progress fill (--slider-fill)
    const updateSliderFill = (slider) => {
        if (!slider || slider.type !== 'range') return;
        const min = parseFloat(slider.min) !== undefined && !isNaN(parseFloat(slider.min)) ? parseFloat(slider.min) : 0;
        const max = parseFloat(slider.max) !== undefined && !isNaN(parseFloat(slider.max)) ? parseFloat(slider.max) : 100;
        const val = parseFloat(slider.value) !== undefined && !isNaN(parseFloat(slider.value)) ? parseFloat(slider.value) : 0;
        const range = max - min;
        const percent = range > 0 ? Math.min(Math.max(((val - min) / range) * 100, 0), 100) : 0;
        slider.style.setProperty('--slider-fill', `${percent}%`);
    };

    const updateAllSliders = (container) => {
        const root = container || popup;
        if (!root) return;
        const sliders = root.querySelectorAll('input[type="range"]');
        sliders.forEach(updateSliderFill);
    };

    window.updateFoxenSliderFill = updateSliderFill;
    window.updateFoxenAllSliders = updateAllSliders;

    // Reactively update --slider-fill on ANY range slider change across popup & modals
    popup.addEventListener('input', (e) => {
        if (e.target && e.target.type === 'range') {
            updateSliderFill(e.target);
        }
    }, { passive: true });

    popup.addEventListener('change', (e) => {
        if (e.target && e.target.type === 'range') {
            updateSliderFill(e.target);
        }
    }, { passive: true });

    setTimeout(() => updateAllSliders(popup), 60);

    const updateLogoTheme = (isLight) => {
        const logoImg = popup.querySelector('.brand-logo');
        if (logoImg) {
            logoImg.src = getFoxenLogoUrl(isLight);
        }
    };

    // WCAG contrast token calculator for dynamic accent colors (prevents black-on-dark & white-on-light merges)
    const computeFoxenAccentTokens = (hexInput) => {
        let hex = String(hexInput || '#c026d3').trim();
        if (/^#?[0-9a-f]{3}$/i.test(hex)) {
            const h = hex.replace('#', '');
            hex = '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        } else if (/^[0-9a-f]{6}$/i.test(hex)) {
            hex = '#' + hex;
        } else if (!/^#[0-9a-f]{6}$/i.test(hex)) {
            hex = '#c026d3';
        }
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const toLin = (v) => {
            const c = v / 255;
            return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        const lum = (rr, gg, bb) => 0.2126 * toLin(rr) + 0.7152 * toLin(gg) + 0.0722 * toLin(bb);
        const ratio = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const toHex = (rr, gg, bb) => '#' + [rr, gg, bb].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
        const mixToward = (targetRgb, bgLum, minRatio) => {
            if (ratio(lum(r, g, b), bgLum) >= minRatio) return hex;
            for (let step = 1; step <= 20; step++) {
                const t = step / 20;
                const nr = r + (targetRgb[0] - r) * t;
                const ng = g + (targetRgb[1] - g) * t;
                const nb = b + (targetRgb[2] - b) * t;
                if (ratio(lum(nr, ng, nb), bgLum) >= minRatio) return toHex(nr, ng, nb);
            }
            return toHex(targetRgb[0], targetRgb[1], targetRgb[2]);
        };

        const L = lum(r, g, b);
        const accentOn = L > 0.35 ? '#0a0a0c' : '#ffffff';
        const fgDark = mixToward([244, 244, 245], lum(20, 20, 20), 4.8);
        const fgLight = mixToward([17, 17, 19], lum(255, 255, 255), 4.8);
        const surfaceDark = L < 0.05 ? '#27272c' : hex;
        const borderDark = L < 0.05 ? 'rgba(255, 255, 255, 0.34)' : hex;
        const surfaceLight = L > 0.85 ? '#e4e4e7' : hex;
        const borderLight = L > 0.85 ? 'rgba(0, 0, 0, 0.28)' : hex;
        const softDark = L < 0.10 ? 'rgba(255, 255, 255, 0.12)' : `rgba(${r}, ${g}, ${b}, 0.18)`;
        const softLight = L > 0.75 ? 'rgba(0, 0, 0, 0.08)' : `rgba(${r}, ${g}, ${b}, 0.12)`;

        return { hex, luminance: L, accentOn, fgDark, fgLight, surfaceDark, borderDark, surfaceLight, borderLight, softDark, softLight };
    };

    const applyFoxenAccentColor = (hexInput, isLightOverride) => {
        const tokens = computeFoxenAccentTokens(hexInput);
        const isLightTheme = isLightOverride !== undefined
            ? !!isLightOverride
            : (windowEl?.classList?.contains('light-theme') || document.documentElement?.getAttribute('data-fxn-popup-theme') === 'light');
        const targets = [document.documentElement, popup, windowEl].filter(Boolean);
        targets.forEach(el => {
            el.style.setProperty('--fxn-accent', tokens.hex);
            el.style.setProperty('--fxn-active', tokens.hex);
            el.style.setProperty('--fxn-accent-on', tokens.accentOn);
            el.style.setProperty('--fxn-accent-fg', isLightTheme ? tokens.fgLight : tokens.fgDark);
            el.style.setProperty('--fxn-accent-surface', isLightTheme ? tokens.surfaceLight : tokens.surfaceDark);
            el.style.setProperty('--fxn-accent-border', isLightTheme ? tokens.borderLight : tokens.borderDark);
            el.style.setProperty('--fxn-accent-soft', isLightTheme ? tokens.softLight : tokens.softDark);
        });
        document.documentElement.style.setProperty('--fxn-btn-color', tokens.hex);
        const headerBtn = document.getElementById('foxenButton');
        if (headerBtn) {
            const isLightPage = document.documentElement?.classList?.contains('fxn-theme-light')
                || document.documentElement?.classList?.contains('fxn-custom-theme-off');
            const btnFg = (!isLightPage && tokens.luminance < 0.06) ? tokens.fgDark : tokens.hex;
            headerBtn.style.setProperty('color', btnFg, 'important');
        }
        return tokens;
    };

    if (typeof window !== 'undefined') {
        window.__fxnComputeAccentTokens = computeFoxenAccentTokens;
        window.__fxnApplyAccentColor = applyFoxenAccentColor;
    }

    // Unified Popup Theme switcher (Dark / Light / Transparent)
    const applyPopupTheme = (theme) => {
        if (!windowEl) return;
        const isLight = theme === 'light';
        const isTransparent = theme === 'transparent';
        windowEl.classList.toggle('light-theme', isLight);
        windowEl.classList.toggle('transparent-theme', isTransparent);
        popup.classList.toggle('light-theme', isLight);
        popup.classList.toggle('fxn-menu-transparent', isTransparent);

        const rawBlur = window.__foxenGlassBlur;
        const parsedBlur = parseInt(rawBlur, 10);
        const blurVal = Number.isFinite(parsedBlur) ? Math.min(24, Math.max(0, parsedBlur)) : 16;
        popup.classList.toggle('fxn-menu-blur', isTransparent && blurVal > 0);
        windowEl.style.setProperty('--fxn-glass-blur', `${blurVal}px`);
        popup.style.setProperty('--fxn-glass-blur', `${blurVal}px`);
        popup.style.setProperty('--fxn-menu-blur', `${blurVal}px`);
        document.documentElement.style.setProperty('--fxn-glass-blur', `${blurVal}px`);

        const transpSw = popup.querySelector('#fxnMenuTransparentEnabled');
        const transpControls = popup.querySelector('#fxnMenuTransparentControls');

        if (isLight) {
            updateLogoTheme(true);
            if (transpSw) transpSw.classList.remove('on');
            if (transpControls) transpControls.style.display = 'none';
        } else if (isTransparent) {
            updateLogoTheme(false);
            if (transpSw) transpSw.classList.add('on');
            if (transpControls) transpControls.style.display = 'flex';
        } else {
            // dark default
            updateLogoTheme(false);
            if (transpSw) transpSw.classList.remove('on');
            if (transpControls) transpControls.style.display = 'none';
        }

        const root = document.documentElement;
        if (root) {
            root.setAttribute('data-fxn-popup-theme', theme);
            root.classList.toggle('fxn-popup-theme-light', theme === 'light');
            root.classList.toggle('fxn-popup-theme-dark', theme === 'dark');
            root.classList.toggle('fxn-popup-theme-transparent', theme === 'transparent');
        }
        try {
            localStorage.setItem('foxen_popup_theme', theme);
            sessionStorage.setItem('foxen_popup_theme', theme);
        } catch (_) {}
        document.body?.classList.toggle('fxn-popup-open', popup.classList.contains('active'));
        document.body?.classList.toggle('fxn-popup-transparent-open', isTransparent && popup.classList.contains('active'));

        const activeAccent = window.__foxenAccentColor
            || (function() { try { return localStorage.getItem('foxen_accent_color') || sessionStorage.getItem('foxen_accent_color'); } catch (_) { return null; } })()
            || '#c026d3';
        applyFoxenAccentColor(activeAccent, isLight);

        const profileModal = popup.querySelector('#fxnSidebarProfileModal');
        if (profileModal) {
            profileModal.classList.toggle('transparent-theme', theme === 'transparent');
            profileModal.classList.toggle('light-theme', theme === 'light');
        }

        if (typeof $ !== 'undefined') {
            $('.actions').toggleClass('theme-light', theme === 'light');
            $('.actions').toggleClass('theme-transparent', theme === 'transparent');
        }
    };

    // Keep body.fxn-popup-open & body.fxn-popup-transparent-open synced whenever popup/window/root classes change
    const syncPopupBodyClasses = () => {
        const isOpen = popup.classList.contains('active');
        const isTransp = popup.classList.contains('fxn-menu-transparent')
            || popup.classList.contains('fxn-menu-blur')
            || !!windowEl?.classList.contains('transparent-theme')
            || !!windowEl?.classList.contains('glass-mode')
            || document.documentElement.classList.contains('fxn-popup-theme-transparent')
            || document.documentElement.getAttribute('data-fxn-popup-theme') === 'transparent';
        document.body?.classList.toggle('fxn-popup-open', isOpen);
        document.body?.classList.toggle('fxn-popup-transparent-open', isOpen && isTransp);
    };
    try {
        const popupActiveObs = new MutationObserver(syncPopupBodyClasses);
        popupActiveObs.observe(popup, { attributes: true, attributeFilter: ['class'] });
        if (windowEl) {
            popupActiveObs.observe(windowEl, { attributes: true, attributeFilter: ['class'] });
        }
        popupActiveObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-fxn-popup-theme'] });
        syncPopupBodyClasses();
    } catch (_) {}

    // Restore saved Popup Theme (Dark/Light/Transparent), Glassmorphism Blur, Scrim & Accent Color
    try {
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        if (storage && storage.local) {
            Promise.resolve(storage.local.get(['foxenPopupTheme', 'foxenAccentColor', 'foxenGlassBlur', 'foxenScrimEnabled', 'fxnScrimEnabled', 'foxenTheme'])).then((res) => {
                const storedBlur = res?.foxenGlassBlur ?? res?.foxenTheme?.menuBlur;
                if (storedBlur !== undefined && storedBlur !== null && !isNaN(parseInt(storedBlur, 10))) {
                    window.__foxenGlassBlur = Math.min(24, Math.max(0, parseInt(storedBlur, 10)));
                } else if (window.__foxenGlassBlur === undefined) {
                    window.__foxenGlassBlur = 16;
                }
                const savedTheme = res?.foxenPopupTheme || (res?.foxenTheme?.menuTransparent ? 'transparent' : null);
                if (savedTheme) {
                    applyPopupTheme(savedTheme);
                }
                const scrimVal = res?.foxenScrimEnabled ?? res?.fxnScrimEnabled;
                if (scrimVal !== undefined) {
                    const isScrimOn = !!scrimVal;
                    popup.classList.toggle('fxn-no-scrim', !isScrimOn);
                    const scrimSw = popup.querySelector('#fxnScrimEnabled');
                    if (scrimSw) scrimSw.classList.toggle('on', isScrimOn);
                    try {
                        localStorage.setItem('foxenScrimEnabled', isScrimOn ? 'true' : 'false');
                        sessionStorage.setItem('foxenScrimEnabled', isScrimOn ? 'true' : 'false');
                    } catch (_) {}
                }
                const col = res?.foxenAccentColor || (function() { try { return localStorage.getItem('foxen_accent_color') || sessionStorage.getItem('foxen_accent_color'); } catch (_) { return null; } })();
                if (col) {
                    window.__foxenAccentColor = col;
                    window.__fptUserAccent = col;
                    applyFoxenAccentColor(col);
                }
            }).catch(() => {});
        }
    } catch (_) {}

    // Restore saved Geometry (Position & Size)
    try {
        const isMobile = (typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992));
        if (isMobile && windowEl) {
            windowEl.classList.add('mobile-fullscreen', 'fullscreen');
            windowEl.classList.remove('fxn-dragged');
            windowEl.style.removeProperty('top');
            windowEl.style.removeProperty('left');
            windowEl.style.removeProperty('right');
            windowEl.style.removeProperty('bottom');
            windowEl.style.removeProperty('width');
            windowEl.style.removeProperty('height');
            windowEl.style.removeProperty('margin');
            windowEl.style.removeProperty('position');
            windowEl.style.removeProperty('transform');
        } else {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
            if (storage && storage.local) {
                Promise.resolve(storage.local.get(['foxenPopupPosition', 'foxenPopupSize', 'foxenPopupDragged'])).then((res) => {
                    const currentMobile = (typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992));
                    if (currentMobile || !windowEl) return;
                    const geoPatch = {
                        dragged: !!(res?.foxenPopupDragged && res?.foxenPopupPosition),
                        left: res?.foxenPopupPosition?.left,
                        top: res?.foxenPopupPosition?.top
                    };
                    if (res?.foxenPopupSize) {
                        const wVal = parseInt(res.foxenPopupSize.width, 10);
                        const hVal = parseInt(res.foxenPopupSize.height, 10);
                        if (!isNaN(wVal) && wVal >= 680) {
                            geoPatch.width = wVal;
                        } else {
                            try { storage.local.remove('foxenPopupSize'); } catch (_) {}
                            geoPatch.width = null;
                        }
                        if (!isNaN(hVal) && hVal >= 480) {
                            geoPatch.height = hVal;
                        } else {
                            geoPatch.height = null;
                        }
                    }
                    applyFoxenPopupGeometry(windowEl, geoPatch, { suppressTransition: true });
                    writeCachedPopupGeometry(geoPatch);
                }).catch(() => {});
            }
        }
    } catch (_) {}

    // Traffic buttons functionality
    // 1. Close button (Red)
    popup.querySelectorAll('.traffic-close, .fxn-popup-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            popup.classList.remove('active');
            popup.classList.remove('mobile-sidebar-open');
            document.body.classList.remove('fxn-popup-open');
            if (typeof window.closeFoxenMenuSettings === 'function') {
                window.closeFoxenMenuSettings();
            }
            if (typeof window.fxnSyncDockbarActive === 'function') {
                window.fxnSyncDockbarActive();
            }
            if (typeof window.fxnCloseAllDropdowns === 'function') {
                window.fxnCloseAllDropdowns();
            }
            const isMobile = (typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992));
            if (windowEl && !isMobile) {
                windowEl.classList.remove('fullscreen');
            }
        });
    });

    // 2. Yellow button - Transforms navbar button into stylish Apple-style Dockbar
    popup.querySelectorAll('.traffic-min').forEach(btn => {
        btn.title = 'Превратить в стильный Dockbar (вместо кнопки в меню)';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            popup.classList.remove('active');
            if (typeof window.closeFoxenMenuSettings === 'function') {
                window.closeFoxenMenuSettings();
            }
            if (typeof window.fxnSyncDockbarActive === 'function') {
                window.fxnSyncDockbarActive();
            }
            if (typeof window.fxnEnableDockbar === 'function') {
                window.fxnEnableDockbar(true);
            }
        });
    });

    // 3. Green button - Toggles Fullscreen / Standard window size (smooth bidirectional transition)
    popup.querySelectorAll('.traffic-max').forEach(btn => {
        btn.title = 'Развернуть на весь экран';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (windowEl) {
                windowEl.classList.toggle('fullscreen');
            }
        });
    });

    // Mobile navigation drawer toggle & backdrop handlers
    const mobileMenuBtn = popup.querySelector('#fxnMobileMenuBtn');
    const mobileSidebarClose = popup.querySelector('#fxnMobileSidebarClose');
    const mobileSidebarBackdrop = popup.querySelector('#fxnMobileSidebarBackdrop');

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            popup.classList.toggle('mobile-sidebar-open');
        });
    }

    if (mobileSidebarClose) {
        mobileSidebarClose.addEventListener('click', (e) => {
            e.stopPropagation();
            popup.classList.remove('mobile-sidebar-open');
        });
    }

    if (mobileSidebarBackdrop) {
        mobileSidebarBackdrop.addEventListener('click', (e) => {
            e.stopPropagation();
            popup.classList.remove('mobile-sidebar-open');
        });
    }

    // Global Click-to-Copy handler for template variable tags
    popup.addEventListener('click', (e) => {
        const item = e.target.closest('.fxn-var-item, .variable-code');
        if (!item) return;
        const code = item.dataset.code || item.textContent.trim();
        if (code && code.startsWith('{')) {
            navigator.clipboard.writeText(code);
            if (typeof showNotification === 'function') {
                showNotification('Скопировано: ' + code);
            }
            item.classList.add('copied');
            setTimeout(() => item.classList.remove('copied'), 1200);
        }
    });

    const scrim = popup.querySelector('.scrim');
    if (scrim) {
        scrim.addEventListener('click', () => {
            popup.classList.remove('active');
            popup.classList.remove('mobile-sidebar-open');
            document.body.classList.remove('fxn-popup-open');
            if (typeof window.closeFoxenMenuSettings === 'function') {
                window.closeFoxenMenuSettings();
            }
            if (typeof window.fxnCloseAllDropdowns === 'function') {
                window.fxnCloseAllDropdowns();
            }
        });
    }

    const getMenuSettingsModal = () => null;
    window.closeFoxenMenuSettings = () => {};

    // Dragging of Main Popup window by hovering and dragging .titlebar (GitHub-style makePopupInteractive)
    const initWindowDragging = () => {
        const titlebar = popup.querySelector('.titlebar');
        const win = popup.querySelector('.window');
        if (!titlebar || !win || titlebar.dataset.dragInit === 'true') return;
        const isMobile = (typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992));
        if (isMobile) return;
        titlebar.dataset.dragInit = 'true';

        let isDragging = false;
        let offset = { x: 0, y: 0 };

        titlebar.addEventListener('mousedown', (e) => {
            if (e.target.closest('button, .traffic, input, select, textarea, a, .fxn-titlebar-gear-btn, .close-btn')) return;
            if (e.button !== 0) return;

            isDragging = true;
            const rect = win.getBoundingClientRect();
            win.classList.add('no-transform');
            win.classList.add('fxn-dragged');
            win.classList.add('fxn-dragging');
            win.style.setProperty('position', 'fixed', 'important');
            win.style.setProperty('margin', '0', 'important');
            win.style.setProperty('left', `${rect.left}px`, 'important');
            win.style.setProperty('top', `${rect.top}px`, 'important');
            win.style.setProperty('right', 'auto', 'important');
            win.style.setProperty('bottom', 'auto', 'important');

            offset.x = e.clientX - rect.left;
            offset.y = e.clientY - rect.top;

            win.style.transition = 'none';
            document.body.style.userSelect = 'none';
            titlebar.style.cursor = 'grabbing';
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;

            let left = e.clientX - offset.x;
            let top = e.clientY - offset.y;

            const winWidth = window.innerWidth;
            const winHeight = window.innerHeight;
            const popupWidth = win.offsetWidth;
            const popupHeight = win.offsetHeight;

            left = Math.max(0, Math.min(left, winWidth - popupWidth));
            top = Math.max(0, Math.min(top, winHeight - popupHeight));

            win.style.setProperty('left', `${Math.round(left)}px`, 'important');
            win.style.setProperty('top', `${Math.round(top)}px`, 'important');

            const inspector = getMenuSettingsModal();
            if (inspector && (inspector.classList.contains('active') || (inspector.style.display !== 'none' && inspector.style.display !== ''))) {
                positionInspector(inspector);
            }
        });

        window.addEventListener('mouseup', async () => {
            if (isDragging) {
                isDragging = false;
                win.classList.remove('fxn-dragging');
                titlebar.style.cursor = '';
                document.body.style.userSelect = '';
                win.style.transition = '';
                writeCachedPopupGeometry({
                    dragged: true,
                    left: win.style.left,
                    top: win.style.top
                });
                try {
                    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                    if (storage && storage.local) {
                        await storage.local.set({ 
                            foxenPopupPosition: { top: win.style.top, left: win.style.left },
                            foxenPopupDragged: true 
                        });
                    }
                } catch (_) {}
            }
        });

    };
    initWindowDragging();

    // Resizing of Main Popup window (GitHub-style scaling & storage save)
    const initWindowResizing = () => {
        const win = popup.querySelector('.window');
        if (!win || win.dataset.resizeInit === 'true') return;
        const isMobile = (typeof window.fxnIsMobileDevice === 'function' ? window.fxnIsMobileDevice() : (window.innerWidth <= 992));
        if (isMobile) return;
        win.dataset.resizeInit = 'true';

        // 1. Dedicated corner drag handle
        const resizer = win.querySelector('.fxn-window-resizer');
        if (resizer) {
            resizer.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const startW = win.offsetWidth;
                const startH = win.offsetHeight;
                const startX = e.clientX;
                const startY = e.clientY;
                document.body.style.userSelect = 'none';
                win.classList.add('fxn-resizing');
                win.style.transition = 'none';

                const onMouseMove = (moveEvt) => {
                    const newW = Math.max(680, Math.min(window.innerWidth - 20, startW + (moveEvt.clientX - startX)));
                    const newH = Math.max(480, Math.min(window.innerHeight - 20, startH + (moveEvt.clientY - startY)));
                    win.style.setProperty('width', `${Math.round(newW)}px`, 'important');
                    win.style.setProperty('height', `${Math.round(newH)}px`, 'important');

                    const inspector = getMenuSettingsModal();
                    if (inspector && (inspector.classList.contains('active') || (inspector.style.display !== 'none' && inspector.style.display !== ''))) {
                        positionInspector(inspector);
                    }
                };

                const onMouseUp = async () => {
                    document.body.style.userSelect = '';
                    win.classList.remove('fxn-resizing');
                    win.style.transition = '';
                    window.removeEventListener('mousemove', onMouseMove);
                    window.removeEventListener('mouseup', onMouseUp);
                    const curW = Math.max(680, win.offsetWidth);
                    const curH = Math.max(480, win.offsetHeight);
                    writeCachedPopupGeometry({ width: curW, height: curH });
                    try {
                        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                        if (storage && storage.local) {
                            await storage.local.set({
                                foxenPopupSize: { width: `${curW}px`, height: `${curH}px` }
                            });
                        }
                    } catch (_) {}
                };

                window.addEventListener('mousemove', onMouseMove);
                window.addEventListener('mouseup', onMouseUp);
            });
        }

        // 2. ResizeObserver for repositioning inspector when window size changes
        const resizeObs = new ResizeObserver(() => {
            const inspector = getMenuSettingsModal();
            if (inspector && (inspector.classList.contains('active') || (inspector.style.display !== 'none' && inspector.style.display !== ''))) {
                positionInspector(inspector);
            }
        });
        resizeObs.observe(win);
    };
    initWindowResizing();

    // Universal Switch toggle wiring helper (strictly once per element)
    const wireUniversalSwitch = (sw) => {
        if (!sw || sw.dataset.switchWired === 'true') return;
        sw.dataset.switchWired = 'true';
        try {
            Object.defineProperty(sw, 'checked', {
                get() { return this.classList.contains('on'); },
                set(val) { this.classList.toggle('on', !!val); },
                configurable: true
            });
            if (sw.id === 'foxenBlurChatContacts') {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                storage?.local?.get(['foxen_blur_chat_contacts'], (res) => {
                    sw.classList.toggle('on', Boolean(res?.foxen_blur_chat_contacts));
                });
            }
            if (sw.id === 'headerPositionBottom') {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                storage?.local?.get(['headerPositionBottom', 'foxenTheme'], (res) => {
                    const isB = res?.headerPositionBottom === true || res?.foxenTheme?.headerPosition === 'bottom';
                    sw.classList.toggle('on', Boolean(isB));
                });
            }
            if (sw.id && sw.id.startsWith('fxnAiOption')) {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                storage?.local?.get([sw.id], (res) => {
                    if (res && res[sw.id] !== undefined) {
                        sw.classList.toggle('on', Boolean(res[sw.id]));
                    }
                });
            }
            if (sw.id && sw.id.startsWith('fxnSb')) {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                storage?.local?.get(['foxenChatSidebarSettings'], (res) => {
                    const s = res?.foxenChatSidebarSettings || {};
                    const sbPropMap = {
                        'fxnSbShowOrderBadge': 'showOrderBadge',
                        'fxnSbShowBuyerNotes': 'showBuyerNotes',
                        'fxnSbShowTemplates': 'showTemplates',
                        'fxnSbShowNativeInfo': 'showNativeInfo'
                    };
                    const prop = sbPropMap[sw.id];
                    if (prop) {
                        const val = s[prop] !== undefined ? s[prop] : true;
                        sw.classList.toggle('on', Boolean(val));
                    }
                });
            }
        } catch (_) {}

        sw.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            sw.classList.toggle('on');
            const isOn = sw.classList.contains('on');

            sw.dispatchEvent(new CustomEvent('change', { detail: { checked: isOn }, bubbles: true }));

            // Direct sync with chrome.storage only for standard non-modal settings
            if (sw.id && !sw.id.startsWith('fxnModal') && !sw.closest('.fxn-menu-inspector')) {
                if (sw.id.startsWith('fxnSb')) {
                    const sbPropMap = {
                        'fxnSbShowOrderBadge': 'showOrderBadge',
                        'fxnSbShowBuyerNotes': 'showBuyerNotes',
                        'fxnSbShowTemplates': 'showTemplates',
                        'fxnSbShowNativeInfo': 'showNativeInfo'
                    };
                    const prop = sbPropMap[sw.id];
                    if (prop) {
                        try {
                            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                            const getSidebarSettings = () => new Promise(resolve => {
                                try {
                                    storage?.local?.get(['foxenChatSidebarSettings'], res => {
                                        resolve(res?.foxenChatSidebarSettings || {});
                                    });
                                } catch (_) {
                                    try {
                                        storage?.local?.get('foxenChatSidebarSettings').then(res => {
                                            resolve(res?.foxenChatSidebarSettings || {});
                                        }).catch(() => resolve({}));
                                    } catch (__) {
                                        resolve({});
                                    }
                                }
                            });

                            getSidebarSettings().then(currentSettings => {
                                const nextSettings = { ...currentSettings, [prop]: isOn };
                                try {
                                    storage?.local?.set({ foxenChatSidebarSettings: nextSettings });
                                } catch (_) {}

                                // Immediate real-time application in chat sidebar
                                if (typeof window.applyChatSidebarSettings === 'function') {
                                    window.applyChatSidebarSettings(nextSettings);
                                }
                                window.dispatchEvent(new CustomEvent('foxenChatSidebarSettingsChanged', { detail: nextSettings }));
                            });
                        } catch (err) {
                            console.warn('Foxen: error saving sidebar settings:', err);
                        }
                    }
                    return;
                }
                if (sw.id === 'foxenBlurChatContacts') {
                    document.documentElement.classList.toggle('fxn-blur-chats', isOn);
                    document.body?.classList.toggle('fxn-blur-chats', isOn);
                    try {
                        sessionStorage.setItem('foxen_blur_chat_contacts', isOn ? '1' : '0');
                        localStorage.setItem('foxen_blur_chat_contacts', isOn ? '1' : '0');
                    } catch (_) {}
                    window.dispatchEvent(new CustomEvent('foxen_blur_chat_changed', { detail: { enabled: isOn } }));
                }
                if (sw.id === 'headerPositionBottom') {
                    (async () => {
                        try {
                            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                            const { foxenTheme = {} } = await storage.local.get('foxenTheme');
                            foxenTheme.headerPosition = isOn ? 'bottom' : 'top';
                            await storage.local.set({ headerPositionBottom: isOn, foxenTheme });
                            if (typeof applyHeaderPosition === 'function') applyHeaderPosition();
                            if (typeof applyCustomTheme === 'function') applyCustomTheme();
                        } catch (_) {}
                    })();
                }
                const map = {
                    'showSalesStatsCheckbox': 'showSalesStats',
                    'showFinanceStatsCheckbox': 'showFinanceStats',
                    'hideBalanceCheckbox': 'hideBalance',
                    'foxenBlurChatContacts': 'foxen_blur_chat_contacts',
                    'enableRedesignedHomepageGeneral': 'enableRedesignedHomepage',
                    'fxnIdentifierEnabled': 'foxenIdentifierEnabled',
                    'fxnTelemetryEnabled': 'fpt_telemetry_enabled',
                    'autoBumpEnabled': 'autoBumpEnabled',
                    'selectiveBumpEnabled': 'foxenSelectiveBumpEnabled',
                    'bumpOnlyAutoDelivery': 'foxenBumpOnlyAutoDelivery',
                    'autoReviewEnabled': 'autoReviewEnabled',
                    'bonusForReviewEnabled': 'bonusForReviewEnabled',
                    'greetingEnabled': 'greetingEnabled',
                    'newOrderReplyEnabled': 'newOrderReplyEnabled',
                    'orderConfirmReplyEnabled': 'orderConfirmReplyEnabled',
                    'autoDeliveryEnabled': 'autoDeliveryEnabled',
                    'sendTemplatesImmediately': 'sendTemplatesImmediately',
                    'enableCustomThemeCheckbox': 'enableCustomTheme',
                    'cursorFxEnabled': 'cursorFxEnabled',
                    'clickFxEnabled': 'clickFxEnabled',
                    'customCursorEnabled': 'customCursorEnabled',
                    'slashCommandsEnabled': 'slashCommandsEnabled',
                    'fxnSeparateInactiveLots': 'separateInactiveLots',
                    'fxnOfferBannersToggle': 'offerBannersEnabled'
                };
                const key = map[sw.id] || sw.id;
                try {
                    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                    if (storage && storage.local) {
                        storage.local.set({ [key]: isOn });
                    }
                } catch (_) {}
            }
        });

        const parentRow = sw.closest('.row');
        if (parentRow && !parentRow.dataset.rowSwitchBound) {
            parentRow.dataset.rowSwitchBound = 'true';
            parentRow.style.cursor = 'pointer';
            parentRow.addEventListener('click', (e) => {
                if (e.target === sw || sw.contains(e.target) || e.target.closest('button, a, input, select, textarea')) return;
                sw.click();
            });
        }
    };

    // Live Theme Controls & Real-Time Sync (Zero Reload Needed)
    const initLiveThemeControls = () => {
        popup.querySelectorAll('.fxn-open-chat-sb-settings').forEach(btn => {
            if (btn.dataset.wired === 'true') return;
            btn.dataset.wired = 'true';
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                if (typeof window.switchFoxenPanel === 'function') {
                    window.switchFoxenPanel('chat_sidebar');
                }
            });
        });
        if (typeof setupThemeCustomizationHandlers === 'function') {
            try { setupThemeCustomizationHandlers(); } catch (_) {}
        } else if (typeof setupFptMenuTransparency === 'function') {
            try { setupFptMenuTransparency(); } catch (_) {}
        }

        // Live Scrim toggle (Тёмный туман сзади окна)
        const scrimToggle = popup.querySelector('#fxnScrimEnabled');
        if (scrimToggle && scrimToggle.dataset.scrimWired !== 'true') {
            scrimToggle.dataset.scrimWired = 'true';
            scrimToggle.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                scrimToggle.classList.toggle('on');
                const isScrimOn = scrimToggle.classList.contains('on');
                popup.classList.toggle('fxn-no-scrim', !isScrimOn);
                try {
                    localStorage.setItem('foxenScrimEnabled', isScrimOn ? 'true' : 'false');
                    sessionStorage.setItem('foxenScrimEnabled', isScrimOn ? 'true' : 'false');
                } catch (_) {}
                try {
                    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                    if (storage && storage.local) {
                        storage.local.set({ 
                            foxenScrimEnabled: isScrimOn,
                            fxnScrimEnabled: isScrimOn 
                        });
                    }
                } catch (_) {}
            });
        }

        // Live Menu Transparent switch (Прозрачность окна Foxen)
        const menuTranspToggle = popup.querySelector('#fxnMenuTransparentEnabled');
        if (menuTranspToggle && menuTranspToggle.dataset.transpWired !== 'true') {
            menuTranspToggle.dataset.transpWired = 'true';
            menuTranspToggle.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                menuTranspToggle.classList.toggle('on');
                const isTransp = menuTranspToggle.classList.contains('on');
                applyPopupTheme(isTransp ? 'transparent' : 'dark');
                try {
                    const ext = typeof browser !== 'undefined' ? browser : chrome;
                    const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
                    await ext.storage.local.set({ 
                        foxenPopupTheme: isTransp ? 'transparent' : 'dark',
                        foxenTheme: { ...foxenTheme, menuTransparent: isTransp }
                    });
                } catch (_) {}
            });
        }

        // Live Glassmorphism Toggle & Sliders
        const glassToggle = popup.querySelector('#enableGlassmorphism');
        const glassControls = popup.querySelector('#glassmorphismControls');
        const glassBlurInput = popup.querySelector('#glassmorphismBlur');
        const glassBlurVal = popup.querySelector('#glassmorphismBlurValue');
        const glassOpacityInput = popup.querySelector('#glassContainerBgOpacity');
        const glassOpacityVal = popup.querySelector('#glassContainerBgOpacityValue');
        const themeOpacityInput = popup.querySelector('#themeContainerBgOpacity');
        const themeOpacityVal = popup.querySelector('#themeContainerBgOpacityValue');

        // Initial sync of Glassmorphism state from storage
        try {
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            Promise.resolve(ext.storage.local.get('foxenTheme')).then((res) => {
                const ft = res?.foxenTheme || {};
                const isGlass = !!ft.enableGlassmorphism;
                if (glassToggle) glassToggle.classList.toggle('on', isGlass);
                if (glassControls) glassControls.style.display = isGlass ? 'flex' : 'none';
                if (ft.glassmorphismBlur !== undefined && glassBlurInput) {
                    glassBlurInput.value = ft.glassmorphismBlur;
                    if (glassBlurVal) glassBlurVal.textContent = `${ft.glassmorphismBlur}px`;
                }
                const op = ft.containerBgOpacity !== undefined ? Math.round(parseFloat(ft.containerBgOpacity) * 100) : (isGlass ? 75 : 100);
                if (glassOpacityInput) glassOpacityInput.value = op;
                if (glassOpacityVal) glassOpacityVal.textContent = `${op}%`;
                if (themeOpacityInput) themeOpacityInput.value = op;
                if (themeOpacityVal) themeOpacityVal.textContent = `${op}%`;
            }).catch(() => {});
        } catch (_) {}

        const updateGlassmorphism = async (patch = {}) => {
            try {
                const ext = typeof browser !== 'undefined' ? browser : chrome;
                const { foxenTheme = {} } = await ext.storage.local.get('foxenTheme');
                const defTheme = (typeof DEFAULT_THEME !== 'undefined') ? DEFAULT_THEME : { containerBgOpacity: 1, glassmorphismBlur: 10 };
                const nextTheme = { ...defTheme, ...foxenTheme, ...patch };
                delete nextTheme.bgImage;
                await ext.storage.local.set({ foxenTheme: nextTheme });
                if (typeof applyCustomTheme === 'function') {
                    await applyCustomTheme();
                } else if (typeof window.applyCustomTheme === 'function') {
                    await window.applyCustomTheme();
                }
            } catch (_) {}
        };

        if (glassToggle && glassToggle.dataset.glassWired !== 'true') {
            glassToggle.dataset.glassWired = 'true';
            glassToggle.addEventListener('click', async (e) => {
                e.preventDefault();
                e.stopPropagation();
                glassToggle.classList.toggle('on');
                const isGlass = glassToggle.classList.contains('on');
                if (glassControls) glassControls.style.display = isGlass ? 'flex' : 'none';
                
                const patch = { enableGlassmorphism: isGlass };
                if (isGlass) {
                    const curOp = glassOpacityInput ? parseFloat(glassOpacityInput.value) : 75;
                    const normalizedOp = (curOp && curOp < 100) ? curOp / 100 : 0.75;
                    patch.containerBgOpacity = normalizedOp;
                    const percent = Math.round(normalizedOp * 100);
                    if (glassOpacityInput) glassOpacityInput.value = percent;
                    if (glassOpacityVal) glassOpacityVal.textContent = `${percent}%`;
                    if (themeOpacityInput) themeOpacityInput.value = percent;
                    if (themeOpacityVal) themeOpacityVal.textContent = `${percent}%`;
                }
                await updateGlassmorphism(patch);
            });
        }

        if (glassBlurInput && glassBlurInput.dataset.wired !== 'true') {
            glassBlurInput.dataset.wired = 'true';
            glassBlurInput.addEventListener('input', (e) => {
                const val = parseInt(e.target.value, 10);
                if (glassBlurVal) glassBlurVal.textContent = `${val}px`;
                document.documentElement.style.setProperty('--fxn-theme-glass-blur', `${val}px`);
                updateGlassmorphism({ glassmorphismBlur: val });
            });
        }

        const syncOpacity = (val) => {
            if (glassOpacityInput) glassOpacityInput.value = val;
            if (glassOpacityVal) glassOpacityVal.textContent = `${val}%`;
            if (themeOpacityInput) themeOpacityInput.value = val;
            if (themeOpacityVal) themeOpacityVal.textContent = `${val}%`;
            updateGlassmorphism({ containerBgOpacity: val / 100 });
        };

        if (glassOpacityInput && glassOpacityInput.dataset.wired !== 'true') {
            glassOpacityInput.dataset.wired = 'true';
            glassOpacityInput.addEventListener('input', (e) => {
                syncOpacity(parseInt(e.target.value, 10));
            });
        }

        if (themeOpacityInput && themeOpacityInput.dataset.wiredGlass !== 'true') {
            themeOpacityInput.dataset.wiredGlass = 'true';
            themeOpacityInput.addEventListener('input', (e) => {
                syncOpacity(parseInt(e.target.value, 10));
            });
        }

        // Live Section 8 Controls (Popup opacity, blur, tint)
        const menuOpacityInput = popup.querySelector('#fxnMenuOpacity');
        const menuOpacityVal = popup.querySelector('#fxnMenuOpacityValue');
        if (menuOpacityInput && menuOpacityInput.dataset.wired !== 'true') {
            menuOpacityInput.dataset.wired = 'true';
            menuOpacityInput.addEventListener('input', (e) => {
                const val = parseInt(e.target.value, 10);
                if (menuOpacityVal) menuOpacityVal.textContent = `${val}%`;
                const tint = popup.querySelector('#fxnMenuTintColor')?.value || '#2a1033';
                popup.style.setProperty('--fxn-menu-bg', hexToRgba(tint, val / 100));
                updateGlassmorphism({ menuOpacity: val });
            });
        }

        const menuBlurInput = popup.querySelector('#fxnMenuBlur');
        const menuBlurVal = popup.querySelector('#fxnMenuBlurValue');
        if (menuBlurInput && menuBlurInput.dataset.wired !== 'true') {
            menuBlurInput.dataset.wired = 'true';
            menuBlurInput.addEventListener('input', (e) => {
                const val = parseInt(e.target.value, 10);
                if (menuBlurVal) menuBlurVal.textContent = `${val}px`;
                popup.style.setProperty('--fxn-menu-blur', `${val}px`);
                windowEl?.style.setProperty('--fxn-glass-blur', `${val}px`);
                updateGlassmorphism({ menuBlur: val });
            });
        }

        const menuTintInput = popup.querySelector('#fxnMenuTintColor');
        if (menuTintInput && menuTintInput.dataset.wired !== 'true') {
            menuTintInput.dataset.wired = 'true';
            menuTintInput.addEventListener('input', (e) => {
                const tint = e.target.value;
                const op = menuOpacityInput ? parseFloat(menuOpacityInput.value) / 100 : 0.48;
                popup.style.setProperty('--fxn-menu-bg', hexToRgba(tint, op));
                updateGlassmorphism({ menuTintColor: tint });
            });
        }
    };
    initLiveThemeControls();

    // Close on Escape key
    if (!window.__fxnEscListenerAdded) {
        window.__fxnEscListenerAdded = true;
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const activePopup = document.querySelector('.foxen-popup.active');
                if (activePopup) {
                    activePopup.classList.remove('active');
                    activePopup.classList.remove('mobile-sidebar-open');
                    document.body.classList.remove('fxn-popup-open', 'fxn-popup-transparent-open');
                    if (typeof window.closeFoxenMenuSettings === 'function') {
                        try { window.closeFoxenMenuSettings(); } catch (_) {}
                    }
                    if (typeof window.fxnSyncDockbarActive === 'function') {
                        window.fxnSyncDockbarActive();
                    }
                    if (typeof window.fxnCloseAllDropdowns === 'function') {
                        window.fxnCloseAllDropdowns();
                    }
                }
            }
        });
    }

    // Logo Brand Interactions:
    // LMB -> Cycle Theme: Dark -> Light -> Transparent -> Dark
    // RMB -> Open Accent Color Palette Popover with Glassmorphism Slider
    const brandEl = popup.querySelector('.brand');
    if (brandEl) {
        brandEl.style.cursor = 'pointer';
        brandEl.title = 'ЛКМ: Переключить тему (Тёмная / Светлая / Прозрачная) | ПКМ: Палитра & Glassmorphism';

        // LMB: Cycle 3 Themes
        brandEl.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (windowEl) {
                let currentTheme = 'dark';
                if (windowEl.classList.contains('light-theme')) {
                    currentTheme = 'light';
                } else if (windowEl.classList.contains('transparent-theme') || popup.classList.contains('fxn-menu-transparent')) {
                    currentTheme = 'transparent';
                }

                let nextTheme = 'light';
                if (currentTheme === 'dark') nextTheme = 'light';
                else if (currentTheme === 'light') nextTheme = 'transparent';
                else nextTheme = 'dark';

                applyPopupTheme(nextTheme);

                try {
                    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                    if (storage && storage.local) {
                        Promise.resolve(storage.local.get('foxenTheme')).then((res) => {
                            const curTheme = res?.foxenTheme || {};
                            storage.local.set({
                                foxenPopupTheme: nextTheme,
                                foxenTheme: { ...curTheme, menuTransparent: nextTheme === 'transparent' }
                            });
                        }).catch(() => {});
                    }
                } catch (_) {}

                const labels = {
                    'dark': 'Активирована тёмная тема',
                    'light': 'Активирована светлая тема',
                    'transparent': 'Активирована прозрачная тема (Glassmorphism)'
                };
                if (typeof showNotification === 'function') {
                    showNotification(labels[nextTheme] || 'Тема переключена', false);
                }
            }
        });

        // RMB: Open Accent Color Popover with Glassmorphism Slider
        brandEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const currentColor = window.__foxenAccentColor 
                || (function() { try { return localStorage.getItem('foxen_accent_color') || sessionStorage.getItem('foxen_accent_color'); } catch (_) { return null; } })()
                || '#c026d3';
            const curGlass = window.__foxenGlassBlur 
                || (function() { try { return parseInt(localStorage.getItem('foxen_glass_blur'), 10) || 16; } catch (_) { return 16; } })()
                || 16;
            if (typeof foxenOpenColorPicker === 'function') {
                foxenOpenColorPicker(brandEl, currentColor, (cleanHex) => {
                    window.__foxenAccentColor = cleanHex;
                    window.__fptUserAccent = cleanHex;
                    try {
                        localStorage.setItem('foxen_accent_color', cleanHex);
                        sessionStorage.setItem('foxen_accent_color', cleanHex);
                    } catch (_) {}
                    applyFoxenAccentColor(cleanHex);
                    if (typeof applyButtonStyles === 'function') {
                        applyButtonStyles({ color: cleanHex });
                    }

                    // Synchronize with "Акцентный цвет" in Appearance tab
                    const swatch2 = document.getElementById('themeBgColor2Swatch');
                    if (swatch2) swatch2.style.background = cleanHex;
                    const input2 = document.getElementById('themeBgColor2') || document.getElementById('themeColor2');
                    if (input2) input2.value = cleanHex;
                    if (typeof applyLiveThemeProperty === 'function') {
                        applyLiveThemeProperty('bgColor2', cleanHex);
                    }

                    try {
                        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                        if (storage && storage.local) {
                            Promise.resolve(storage.local.get('foxenTheme')).then((res) => {
                                const curTheme = res?.foxenTheme || {};
                                curTheme.bgColor2 = cleanHex;
                                storage.local.set({ 
                                    foxenAccentColor: cleanHex,
                                    foxenHeaderButtonStyles: { color: cleanHex },
                                    foxenTheme: curTheme
                                });
                            }).catch(() => {});
                        }
                    } catch (_) {}
                }, {
                    showGlassSlider: true,
                    initialGlass: curGlass,
                    onGlassChange: (val) => {
                        window.__foxenGlassBlur = val;
                        try {
                            localStorage.setItem('foxen_glass_blur', String(val));
                            sessionStorage.setItem('foxen_glass_blur', String(val));
                        } catch (_) {}
                        if (windowEl) {
                            windowEl.style.setProperty('--fxn-glass-blur', `${val}px`);
                        }
                        if (popup) {
                            popup.style.setProperty('--fxn-glass-blur', `${val}px`);
                            popup.style.setProperty('--fxn-menu-blur', `${val}px`);
                        }
                        document.documentElement.style.setProperty('--fxn-glass-blur', `${val}px`);
                        if (!windowEl?.classList.contains('transparent-theme')) {
                            applyPopupTheme('transparent');
                        }
                        try {
                            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
                            if (storage && storage.local) {
                                Promise.resolve(storage.local.get('foxenTheme')).then((res) => {
                                    const curTheme = res?.foxenTheme || {};
                                    storage.local.set({
                                        foxenPopupTheme: 'transparent',
                                        foxenGlassBlur: val,
                                        foxenTheme: {
                                            ...curTheme,
                                            menuTransparent: true,
                                            menuBlur: val,
                                            menuBlurEnabled: val > 0
                                        }
                                    });
                                }).catch(() => {});
                            }
                        } catch (_) {}
                        const syncBlurInput = document.getElementById('fxnMenuBlur');
                        if (syncBlurInput) {
                            syncBlurInput.value = val;
                            const badge = document.getElementById('fxnMenuBlurValue');
                            if (badge) badge.textContent = `${val}px`;
                        }
                    }
                });
            }
        });
    }

    // Helper to switch active panel cleanly
    window.switchFoxenPanel = (targetId) => {
        const root = document.querySelector('.foxen-popup') || popup;
        if (!root) return;

        root.classList.remove('mobile-sidebar-open');

        let effectiveId = targetId;
        let targetPanel = effectiveId ? (root.querySelector('#' + effectiveId) || root.querySelector(`[data-page="${effectiveId}"]`)) : null;

        // If targetId is unrecognized or missing, default to 'general'
        if (!targetPanel) {
            effectiveId = 'general';
            targetPanel = root.querySelector('#general') || root.querySelector('.panel');
        }

        const subitems = root.querySelectorAll('.nav-subitem');
        const panels = root.querySelectorAll('.panel');
        const groups = root.querySelectorAll('.nav-group');
        const targetSub = root.querySelector(`.nav-subitem[data-target="${effectiveId}"]`);
        const parentGroup = targetSub ? targetSub.closest('.nav-group') : null;
        const alreadyActive = !!(
            targetPanel?.classList.contains('active') &&
            (!targetSub || targetSub.classList.contains('active')) &&
            (!parentGroup || parentGroup.classList.contains('open'))
        );

        if (!alreadyActive) {
            subitems.forEach(i => i.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));

            if (targetSub) {
                targetSub.classList.add('active');
                if (parentGroup) {
                    const isSearching = !!(root.querySelector('#searchInput')?.value.trim());
                    if (!isSearching) {
                        groups.forEach(g => g.classList.remove('open'));
                    }
                    parentGroup.classList.add('open');
                }
            }

            if (targetPanel) {
                targetPanel.classList.add('active');
                if (typeof updateAllSliders === 'function') {
                    updateAllSliders(targetPanel);
                }
                // If active search query exists, re-filter this target panel immediately
                const curSearchVal = (root.querySelector('#searchInput')?.value || '').trim();
                if (curSearchVal && typeof filterFoxenPanelContent === 'function') {
                    filterFoxenPanelContent(targetPanel, curSearchVal);
                }
            }
        }

        if (targetSub) {
            const rawText = targetSub.textContent.trim().replace(/^●\s*/, '').replace(/DEV$/, '').trim();
            const tbTitle = root.querySelector('#fxnTitlebarTitle') || root.querySelector('.titlebar-title');
            if (tbTitle && rawText) {
                tbTitle.textContent = `FOXEN v${extVersion} • ${rawText}`;
            }
        }

        // Синхронизация активного состояния виджета аккаунта в футере сайдбара
        const accountWidget = root.querySelector('#fxnSidebarAccountWidget');
        if (accountWidget) {
            accountWidget.classList.toggle('active', effectiveId === 'profile');
        }

        if (typeof window.fxnSyncDockbarActive === 'function') {
            window.fxnSyncDockbarActive();
        }

        // Trigger subtab initializers
        if (effectiveId === 'ai_msg_config' && typeof initializeAIMsgConfigTab === 'function') {
            initializeAIMsgConfigTab();
        } else if (effectiveId === 'accounts' && typeof renderAccountsList === 'function') {
            renderAccountsList();
        } else if (effectiveId === 'tickets' && typeof initTicketsTab === 'function') {
            initTicketsTab();
        } else if (effectiveId === 'piggy_banks' && typeof initializePiggyBank === 'function') {
            initializePiggyBank();
        } else if (effectiveId === 'currency_calc' && typeof initializeCurrencyCalculator === 'function') {
            initializeCurrencyCalculator();
        } else if (effectiveId === 'calculator' && typeof initializeCalculatorLogic === 'function') {
            initializeCalculatorLogic();
        } else if (effectiveId === 'theme_gallery' && typeof loadThemeGallery === 'function') {
            loadThemeGallery();
        } else if (effectiveId === 'needs' && typeof initializeNeedsTab === 'function') {
            initializeNeedsTab();
        } else if (effectiveId === 'overview' && typeof initializeOverviewTour === 'function') {
            initializeOverviewTour();
        } else if (effectiveId === 'telegram' && typeof initializeTelegramUI === 'function') {
            initializeTelegramUI();
        } else if (effectiveId === 'slash_commands' && typeof initializeSlashCommandsUI === 'function') {
            initializeSlashCommandsUI();
        } else if (effectiveId === 'blacklist' && typeof initializeBlacklist === 'function') {
            initializeBlacklist();
        } else if (effectiveId === 'ai_settings' && typeof initializeAISettings === 'function') {
            initializeAISettings();
        } else if (effectiveId === 'lot_io' && typeof initializeLotIO === 'function') {
            initializeLotIO();
        } else if (effectiveId === 'ai_audit' && typeof initializeAILotAudit === 'function') {
            initializeAILotAudit();
        } else if (effectiveId === 'notes' && typeof initializeNotes === 'function') {
            initializeNotes();
        } else if (effectiveId === 'settings_io') {
            if (typeof initializeSettingsIO === 'function') initializeSettingsIO();
            if (typeof initializeLotIO === 'function') initializeLotIO();
        } else if (effectiveId === 'theme' && typeof updateThemePreview === 'function') {
            updateThemePreview();
        } else if (effectiveId === 'profile') {
            if (typeof setupNicknameFxPicker === 'function') setupNicknameFxPicker(popup);
            if (typeof window.__foxenRefreshNicknameFxPicker === 'function') window.__foxenRefreshNicknameFxPicker();
            if (typeof fxnRefreshSidebarProfileData === 'function' && !popup._fxnProfileAutoRefreshed) {
                popup._fxnProfileAutoRefreshed = true;
                fxnRefreshSidebarProfileData(popup, false);
            }
        } else if (effectiveId === 'effects') {
            if (typeof setupCursorFxHandlers === 'function') setupCursorFxHandlers();
            if (typeof setupClickFxHandlers === 'function') setupClickFxHandlers();
        }

        try {
            localStorage.setItem('foxen_last_active_page', effectiveId);
            sessionStorage.setItem('foxen_last_active_page', effectiveId);
        } catch (_) {}
        try {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
            if (storage && storage.local) {
                storage.local.set({ foxenLastActivePage: effectiveId });
            }
        } catch (_) {}
    };

    // Accordion categories in sidebar
    const groups = popup.querySelectorAll('.nav-group');

    groups.forEach(group => {
        const header = group.querySelector('.nav-item.cat');
        if (header) {
            header.addEventListener('click', () => {
                const isCurrentlyOpen = group.classList.contains('open');
                groups.forEach(g => g.classList.remove('open'));
                if (!isCurrentlyOpen) {
                    group.classList.add('open');
                    const currentActiveSub = group.querySelector('.nav-subitem.active');
                    if (currentActiveSub) {
                        window.switchFoxenPanel(currentActiveSub.dataset.target);
                    } else {
                        const firstSub = group.querySelector('.nav-subitem');
                        if (firstSub) window.switchFoxenPanel(firstSub.dataset.target);
                    }
                }
            });
        }
    });

    // Subitem navigation
    const subitems = popup.querySelectorAll('.nav-subitem');
    subitems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            window.switchFoxenPanel(item.dataset.target);
        });
    });

    // Guarantee that at least one group is open and one panel is active
    const hasActivePanel = popup.querySelector('.panel.active');
    if (!hasActivePanel) {
        const firstGroup = popup.querySelector('.nav-group[data-group="main"]') || popup.querySelector('.nav-group');
        if (firstGroup) firstGroup.classList.add('open');
        const firstPanel = popup.querySelector('.panel#general') || popup.querySelector('.panel');
        if (firstPanel) firstPanel.classList.add('active');
        const firstSubitem = popup.querySelector('.nav-subitem[data-target="general"]') || popup.querySelector('.nav-subitem');
        if (firstSubitem) firstSubitem.classList.add('active');
    }

    // Redirect button in lot_io to master hub
    popup.querySelector('#lotIoGoMasterBtn')?.addEventListener('click', () => {
        window.switchFoxenPanel('settings_io');
    });

    // Universal Switch toggles (bidirectional sync with underlying controls & storage)
    popup.querySelectorAll('.switch[data-toggle]').forEach(wireUniversalSwitch);

    // Deep Search & Filtering across sidebar, all panels and setting descriptions
    function filterFoxenPanelContent(panel, query) {
        if (!panel) return false;
        if (!query) {
            panel.querySelectorAll('.row, .group, .section-label, .fxn-color-bar-item, .panel-body > div').forEach(el => {
                el.style.display = '';
                el.classList.remove('fxn-search-matched');
                el.style.animationDelay = '';
            });
            return true;
        }

        const cleanQ = query.toLowerCase().trim();
        const headerEl = panel.querySelector('.panel-header');
        const headerText = (headerEl ? headerEl.textContent : '').toLowerCase();
        const headerMatches = headerText.includes(cleanQ);

        const rows = panel.querySelectorAll('.row');
        let anyRowMatched = false;
        let matchIndex = 0;

        if (rows.length > 0) {
            rows.forEach(row => {
                const rowText = (row.textContent || '').toLowerCase();
                const isMatch = headerMatches || rowText.includes(cleanQ);
                if (isMatch) {
                    row.style.display = '';
                    row.classList.remove('fxn-search-matched');
                    void row.offsetWidth;
                    row.classList.add('fxn-search-matched');
                    row.style.animationDelay = `${Math.min(matchIndex * 25, 250)}ms`;
                    matchIndex++;
                    anyRowMatched = true;
                } else {
                    row.style.display = 'none';
                    row.classList.remove('fxn-search-matched');
                    row.style.animationDelay = '';
                }
            });

            // Filter parent setting groups (.group)
            panel.querySelectorAll('.group').forEach(grp => {
                const hasVisible = Array.from(grp.querySelectorAll('.row')).some(r => r.style.display !== 'none');
                grp.style.display = hasVisible ? '' : 'none';
            });

            // Filter section labels (.section-label)
            panel.querySelectorAll('.section-label').forEach(lbl => {
                let next = lbl.nextElementSibling;
                while (next && !next.classList.contains('group')) {
                    next = next.nextElementSibling;
                }
                if (next && next.classList.contains('group')) {
                    lbl.style.display = next.style.display === 'none' ? 'none' : '';
                }
            });
        }

        // Check standalone cards/blocks inside panel (e.g. support, accounts, etc.)
        const directCards = panel.querySelectorAll('.panel-body > div:not(.panel-header)');
        let anyCardMatched = false;
        if (directCards.length > 0) {
            directCards.forEach(card => {
                if (card.classList.contains('group') || card.classList.contains('section-label')) return;
                const cardText = (card.textContent || '').toLowerCase();
                const cardMatches = headerMatches || cardText.includes(cleanQ);
                if (rows.length === 0) {
                    if (cardMatches) {
                        card.style.display = '';
                        card.classList.remove('fxn-search-matched');
                        void card.offsetWidth;
                        card.classList.add('fxn-search-matched');
                        card.style.animationDelay = `${Math.min(matchIndex * 30, 250)}ms`;
                        matchIndex++;
                    } else {
                        card.style.display = 'none';
                        card.classList.remove('fxn-search-matched');
                        card.style.animationDelay = '';
                    }
                }
                if (cardMatches) anyCardMatched = true;
            });
        }

        const panelFullText = (panel.textContent || '').toLowerCase();
        const panelMatches = headerMatches || anyRowMatched || anyCardMatched || panelFullText.includes(cleanQ);
        return panelMatches;
    }

    function performFoxenSearch(query) {
        const cleanQ = (query || '').toLowerCase().trim();
        const searchClearBtn = popup.querySelector('#searchClearBtn');
        if (searchClearBtn) {
            searchClearBtn.style.display = cleanQ ? 'inline-block' : 'none';
        }

        if (!cleanQ) {
            subitems.forEach(si => {
                si.style.display = '';
                si.classList.remove('fxn-search-matched');
                si.style.animationDelay = '';
            });
            groups.forEach(g => {
                g.style.display = '';
                g.classList.remove('fxn-search-matched');
            });
            popup.querySelectorAll('.panel').forEach(p => filterFoxenPanelContent(p, ''));

            // Re-open only currently active group
            const activeSub = popup.querySelector('.nav-subitem.active');
            if (activeSub) {
                const parentGroup = activeSub.closest('.nav-group');
                groups.forEach(g => {
                    if (g === parentGroup) g.classList.add('open');
                    else g.classList.remove('open');
                });
            }
            return;
        }

        let firstMatchedTarget = null;
        let activePanelHasMatch = false;
        const currentActivePanel = popup.querySelector('.panel.active');

        groups.forEach(group => {
            let anyGroupItemVisible = false;
            let groupMatchIndex = 0;

            group.querySelectorAll('.nav-subitem').forEach(si => {
                const targetId = si.dataset.target;
                const panel = targetId ? (popup.querySelector('#' + targetId) || popup.querySelector(`[data-page="${targetId}"]`)) : null;

                const subitemMatches = si.textContent.toLowerCase().includes(cleanQ);
                let panelMatches = false;

                if (panel) {
                    panelMatches = filterFoxenPanelContent(panel, cleanQ);
                }

                const isOverallMatch = subitemMatches || panelMatches;

                if (isOverallMatch) {
                    si.style.display = '';
                    si.classList.remove('fxn-search-matched');
                    void si.offsetWidth;
                    si.classList.add('fxn-search-matched');
                    si.style.animationDelay = `${Math.min(groupMatchIndex * 20, 200)}ms`;
                    groupMatchIndex++;
                    anyGroupItemVisible = true;
                    if (!firstMatchedTarget) {
                        firstMatchedTarget = targetId;
                    }
                    if (currentActivePanel && panel === currentActivePanel) {
                        activePanelHasMatch = true;
                    }
                } else {
                    si.style.display = 'none';
                    si.classList.remove('fxn-search-matched');
                    si.style.animationDelay = '';
                }
            });

            group.style.display = anyGroupItemVisible ? '' : 'none';
            if (anyGroupItemVisible) {
                group.classList.add('open');
            } else {
                group.classList.remove('open');
            }
        });

        // If currently active panel does not match query, auto switch to the first matched panel
        if (!activePanelHasMatch && firstMatchedTarget && typeof window.switchFoxenPanel === 'function') {
            window.switchFoxenPanel(firstMatchedTarget);
        }
    }

    // Search filter across navigation items and panels
    const searchInput = popup.querySelector('#searchInput');
    const searchClearBtn = popup.querySelector('#searchClearBtn');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            performFoxenSearch(e.target.value);
        });

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                searchInput.value = '';
                performFoxenSearch('');
                searchInput.blur();
            }
        });
    }

    if (searchClearBtn) {
        searchClearBtn.addEventListener('click', () => {
            if (searchInput) {
                searchInput.value = '';
                performFoxenSearch('');
                searchInput.focus();
            }
        });
    }

    // Sidebar account status updater
    if (typeof fxnUpdateSidebarAccountWidget === 'function') {
        fxnUpdateSidebarAccountWidget(popup);
    }
}

// --- Foxen Nickname Effects Dictionary & Helpers (Compact v2 / 100 GPU presets) ---
function fxnFormatNicknameEffectName(effect) {
    if (!effect) return 'Стандарт';
    if (window.FOXEN_NICKNAME_FX && typeof window.FOXEN_NICKNAME_FX.formatEffectName === 'function') {
        return window.FOXEN_NICKNAME_FX.formatEffectName(effect);
    }
    return String(effect) || 'Стандарт';
}

let _fxnNfxInitialized = false;
function setupNicknameFxPicker(popupEl) {
    const root = popupEl || document.getElementById('foxenMainPopup');
    const fx = window.FOXEN_NICKNAME_FX;
    if (!root || !fx) return;

    const previewHost = root.querySelector('#fxnNfxPreviewHost');
    const codePill = root.querySelector('#fxnNfxCodePill');
    const stageBadge = root.querySelector('#fxnNfxStageBadge');
    const colorsBar = root.querySelector('#fxnNfxColorsBar');
    const colorRow = root.querySelector('#fxnNfxColorRow');
    const searchEl = root.querySelector('#fxnNfxSearch');
    const animateAllBtn = root.querySelector('#fxnNfxAnimateAllBtn');
    const countBadge = root.querySelector('#fxnNfxCountBadge');
    const gridEl = root.querySelector('#fxnNfxGrid');
    const resetBtn = root.querySelector('#fxnNfxResetColorsBtn');
    const clearBtn = root.querySelector('#fxnNfxClearBtn');
    const saveBtn = root.querySelector('#fxnNfxSaveBtn');
    const statusEl = root.querySelector('#fxnNfxStatus');
    if (!previewHost || !gridEl) return;

    const PREVIEW_FONT = '700 21px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const CARD_FONT = '700 14px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const IGNORED_NAMES = new Set(['Foxen User', 'Пользователь FunPay', 'Пользователь', '']);
    const NICK_FX_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 часов
    const NICK_FX_COOLDOWN_KEY = 'fxn_last_nick_fx_update_ts';

    const fxnApiFetch = async (url, options = {}) => {
        const extApi = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        if (extApi?.runtime?.sendMessage) {
            return new Promise((resolve, reject) => {
                try {
                    extApi.runtime.sendMessage({ action: 'fxnFetchProxy', url, options }, (res) => {
                        if (extApi.runtime.lastError || !res) {
                            fetch(url, options).then(resolve).catch(reject);
                            return;
                        }
                        if (res.error) {
                            resolve({
                                ok: false,
                                status: res.status || 0,
                                statusText: res.error,
                                json: async () => ({ error: res.error })
                            });
                            return;
                        }
                        resolve({
                            ok: Boolean(res.ok),
                            status: res.status || (res.ok ? 200 : 500),
                            statusText: res.statusText || '',
                            text: async () => res.text || '',
                            json: async () => {
                                try { return JSON.parse(res.text); } catch (_) { return {}; }
                            }
                        });
                    });
                } catch (_) {
                    fetch(url, options).then(resolve).catch(reject);
                }
            });
        }
        return fetch(url, options);
    };

    const readCleanNickEl = (el) => {
        if (!el) return '';
        const gpuOrig = el.querySelector?.('.fxn-gpu-nick[data-fxn-orig-text]')?.dataset?.fxnOrigText;
        if (gpuOrig && gpuOrig.trim()) return gpuOrig.trim();
        if (el.dataset?.fxnOrigText && el.dataset.fxnOrigText.trim()) return el.dataset.fxnOrigText.trim();
        return (el.textContent || '').trim();
    };

    const getOwnerInfo = () => {
        let username = '';
        let userId = null;
        const navName = document.querySelector('#header .user-link-dropdown .user-link-name, #header .user-link-name, .navbar-right .user-link-name');
        if (navName) {
            const candidate = readCleanNickEl(navName);
            if (!IGNORED_NAMES.has(candidate)) username = candidate;
        }
        const navLink = document.querySelector('#header a.user-link-dropdown[href*="/users/"], .navbar-right a[href*="/users/"], a.user-link[href*="/users/"]');
        if (navLink?.getAttribute) {
            const m = (navLink.getAttribute('href') || '').match(/\/users\/(\d+)/);
            if (m) userId = m[1];
        }
        if (!username) {
            const uiNameEl = root.querySelector('#fxnProfileUsername, #fxnSidebarUsername');
            if (uiNameEl) {
                const candidate = readCleanNickEl(uiNameEl);
                if (!IGNORED_NAMES.has(candidate)) username = candidate;
            }
        }
        try {
            if (document.body?.dataset?.appData) {
                const parsed = JSON.parse(document.body.dataset.appData);
                const d = Array.isArray(parsed) ? parsed[0] : parsed;
                if (!username && d?.userName) {
                    const candidate = String(d.userName).trim();
                    if (!IGNORED_NAMES.has(candidate)) username = candidate;
                }
                if (!userId && d?.userId) userId = String(d.userId).trim();
            }
        } catch (_) {}
        if (!userId) {
            const uidText = root.querySelector('#fxnProfileFpUserId, #fxnSpmFpUserId')?.textContent?.trim();
            if (uidText && /^\d+$/.test(uidText)) userId = uidText;
        }
        if (!userId && root._fxnSpmCurrentUserId && /^\d+$/.test(String(root._fxnSpmCurrentUserId))) {
            userId = String(root._fxnSpmCurrentUserId);
        }
        return { username: username || 'Foxen', userId };
    };

    if (_fxnNfxInitialized) {
        if (gridEl.children.length === 0 && typeof window.__foxenRefreshNicknameFxPicker === 'function') {
            window.__foxenRefreshNicknameFxPicker();
        }
        return;
    }
    _fxnNfxInitialized = true;

    let owner = getOwnerInfo();
    const initialRaw = (typeof window.__foxenGetMyNicknameEffect === 'function') ? window.__foxenGetMyNicknameEffect() : null;
    const initialParsed = fx.parseCompactEffect(initialRaw);

    let searchQ = '';
    let animateVisible = false;
    let isDirty = false;
    let isSaving = false;
    let lastNickFxUpdateTs = 0;
    let selectedNum = initialParsed?.num || null;
    let selectedColors = selectedNum
        ? (fx.BY_NUM.get(selectedNum)?.defaultColors || []).map((d, i) => initialParsed?.colors?.[i] || d)
        : [];
    let previewMaskKey = null;
    const cardMaskKeys = new Map();
    let cardObserver = null;

    const getExtStorage = () => {
        const extApi = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
        return extApi?.storage || null;
    };

    const getCooldownRemainingMs = () => {
        if (!lastNickFxUpdateTs) return 0;
        return Math.max(0, (lastNickFxUpdateTs + NICK_FX_COOLDOWN_MS) - Date.now());
    };

    const formatCooldownShort = (ms) => {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        if (totalSec >= 3600) {
            const h = Math.floor(totalSec / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            return `${h}ч ${String(m).padStart(2, '0')}м`;
        }
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const formatCooldownVerbose = (ms) => {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        if (totalSec >= 3600) {
            const h = Math.floor(totalSec / 3600);
            const m = Math.ceil((totalSec % 3600) / 60);
            if (m === 60) return `${h + 1} ч`;
            return m > 0 ? `${h} ч ${m} мин` : `${h} ч`;
        }
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        if (m <= 0) return `${s} сек`;
        if (s === 0) return `${m} мин`;
        return `${m} мин ${s} сек`;
    };

    const persistCooldownTs = (ts) => {
        lastNickFxUpdateTs = Number(ts) || 0;
        try {
            getExtStorage()?.local?.set({ [NICK_FX_COOLDOWN_KEY]: lastNickFxUpdateTs });
        } catch (_) {}
    };

    const syncStageBadge = () => {
        if (!stageBadge) return;
        const rem = getCooldownRemainingMs();
        if (rem > 0) {
            stageBadge.textContent = `КД · ${formatCooldownShort(rem)}`;
            stageBadge.classList.add('is-cooldown');
        } else {
            stageBadge.textContent = isDirty ? 'Не сохранено' : 'Предпросмотр';
            stageBadge.classList.remove('is-cooldown');
        }
    };

    const syncCooldownUi = () => {
        syncStageBadge();
        if (isSaving) {
            if (saveBtn) saveBtn.disabled = true;
            return;
        }
        const rem = getCooldownRemainingMs();
        if (rem > 0) {
            if (saveBtn) {
                saveBtn.disabled = true;
                saveBtn.textContent = `КД · ${formatCooldownShort(rem)}`;
            }
            if (statusEl && (!statusEl.textContent || statusEl.dataset.cdHint === '1')) {
                statusEl.textContent = `Следующее сохранение доступно через ${formatCooldownVerbose(rem)}`;
                statusEl.dataset.cdHint = '1';
                statusEl.classList.remove('is-success', 'is-error');
                statusEl.classList.add('is-info');
            }
        } else {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Сохранить';
            }
            if (statusEl && statusEl.dataset.cdHint === '1') {
                delete statusEl.dataset.cdHint;
                statusEl.textContent = '';
                statusEl.classList.remove('is-success', 'is-error', 'is-info');
            }
        }
    };

    const confirmNickFxSave = (compact, presetLabel) => {
        return new Promise((resolve) => {
            const existing = document.getElementById('fxnNfxConfirmDialog');
            if (existing) existing.remove();

            const dialog = document.createElement('dialog');
            dialog.id = 'fxnNfxConfirmDialog';
            dialog.className = 'fxn-lbsp-confirm-dialog';
            dialog.setAttribute('closedby', 'any');
            dialog.setAttribute('aria-labelledby', 'fxnNfxConfirmTitle');

            const isLight = root.classList.contains('light-theme') ||
                document.documentElement?.getAttribute('data-fxn-popup-theme') === 'light';
            dialog.setAttribute('data-fxn-popup-theme', isLight ? 'light' : 'dark');

            if (!compact) {
                dialog.innerHTML = `
                    <div class="fxn-lbsp-confirm-body">
                        <h1 id="fxnNfxConfirmTitle" class="fxn-lbsp-confirm-title">Убрать эффект ника?</h1>
                        <p class="fxn-lbsp-confirm-text">Ваш ник вернётся к стандартному виду для всех пользователей. Повторно изменить выбор можно будет через <strong>6 часов</strong>.</p>
                        <form method="dialog" class="fxn-lbsp-confirm-actions">
                            <button type="submit" value="cancel" class="fxn-lbsp-btn" autofocus>Отмена</button>
                            <button type="submit" value="confirm" class="fxn-lbsp-btn primary">Убрать</button>
                        </form>
                    </div>
                `;
            } else {
                const safeLabel = String(presetLabel || compact)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                dialog.innerHTML = `
                    <div class="fxn-lbsp-confirm-body">
                        <h1 id="fxnNfxConfirmTitle" class="fxn-lbsp-confirm-title">Сохранить кастомный ник?</h1>
                        <p class="fxn-lbsp-confirm-text">Эффект <strong>${safeLabel}</strong> появится на вашем нике для всех пользователей Foxen. После сохранения изменить его снова получится только через <strong>6 часов</strong>.</p>
                        <form method="dialog" class="fxn-lbsp-confirm-actions">
                            <button type="submit" value="cancel" class="fxn-lbsp-btn" autofocus>Отмена</button>
                            <button type="submit" value="confirm" class="fxn-lbsp-btn primary">Сохранить</button>
                        </form>
                    </div>
                `;
            }

            if (!('closedBy' in HTMLDialogElement.prototype)) {
                const isOutside = (e) => {
                    const r = dialog.getBoundingClientRect();
                    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                };
                let pressedOutside = false;
                dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
                dialog.addEventListener('pointerup', (e) => {
                    if (pressedOutside && isOutside(e)) dialog.close();
                });
            }

            dialog.addEventListener('close', () => {
                const confirmed = dialog.returnValue === 'confirm';
                dialog.returnValue = '';
                dialog.remove();
                resolve(confirmed);
            }, { once: true });

            document.body.appendChild(dialog);
            dialog.returnValue = '';
            dialog.showModal();
        });
    };

    const releaseCardMask = (cardNum) => {
        const key = cardMaskKeys.get(cardNum);
        if (key) {
            fx.releaseTextMask(key);
            cardMaskKeys.delete(cardNum);
        }
    };

    const releaseAllCardMasks = () => {
        for (const key of cardMaskKeys.values()) {
            fx.releaseTextMask(key);
        }
        cardMaskKeys.clear();
    };

    const disconnectCardObserver = () => {
        if (cardObserver) {
            try { cardObserver.disconnect(); } catch (_) {}
            cardObserver = null;
        }
    };

    const setStatus = (msg, type = 'success') => {
        if (!statusEl) return;
        delete statusEl.dataset.cdHint;
        const normalized = typeof type === 'boolean' ? (type ? 'success' : 'error') : type;
        const text = msg ? String(msg) : '';
        statusEl.textContent = (normalized === 'success' && text && !text.startsWith('✓ '))
            ? `✓ ${text}`
            : text;
        statusEl.classList.remove('is-success', 'is-error', 'is-info');
        if (text) {
            if (normalized === 'success') statusEl.classList.add('is-success');
            else if (normalized === 'error') statusEl.classList.add('is-error');
            else statusEl.classList.add('is-info');
        }
    };

    const mountCardSample = (sampleHost, preset, live) => {
        const spec = fx.resolveEffectSpec(preset.num);
        const name = owner.username || 'Foxen';
        const isLiveNow = sampleHost.dataset.fxnLive === '1';
        if (isLiveNow === Boolean(live) && sampleHost.firstChild) return;
        releaseCardMask(preset.num);
        sampleHost.innerHTML = '';
        sampleHost.dataset.fxnLive = live ? '1' : '0';
        if (live) {
            const estW = Math.max(48, Math.round(name.length * 9.5) + 10);
            const { node, maskKey } = fx.buildGpuNicknameNode(name, spec, {
                font: CARD_FONT,
                width: estW,
                height: 22,
                dpr: Math.min(window.devicePixelRatio || 1, 2)
            });
            if (maskKey) cardMaskKeys.set(preset.num, maskKey);
            sampleHost.appendChild(node);
        } else {
            const { node } = fx.buildGpuNicknameNode(name, spec, { staticOnly: true });
            sampleHost.appendChild(node);
        }
    };

    const setupVisibleCardsObserver = () => {
        disconnectCardObserver();
        const cards = gridEl.querySelectorAll('.fxn-nfx-card');
        if (!animateVisible) {
            cards.forEach(card => {
                const num = card.dataset.nfxNum;
                if (!num || num === selectedNum) return;
                const preset = fx.BY_NUM.get(num);
                const sampleHost = card.querySelector('.fxn-nfx-card-sample');
                if (preset && sampleHost) mountCardSample(sampleHost, preset, false);
            });
            return;
        }
        if (typeof IntersectionObserver !== 'undefined') {
            cardObserver = new IntersectionObserver((entries) => {
                if (!animateVisible) return;
                entries.forEach(entry => {
                    const card = entry.target;
                    const num = card.dataset.nfxNum;
                    const preset = fx.BY_NUM.get(num);
                    const sampleHost = card.querySelector('.fxn-nfx-card-sample');
                    if (!preset || !sampleHost) return;
                    const shouldLive = entry.isIntersecting || num === selectedNum;
                    mountCardSample(sampleHost, preset, shouldLive);
                });
            }, { root: gridEl, rootMargin: '32px', threshold: 0.01 });
            cards.forEach(card => cardObserver.observe(card));
        } else {
            cards.forEach(card => {
                const preset = fx.BY_NUM.get(card.dataset.nfxNum);
                const sampleHost = card.querySelector('.fxn-nfx-card-sample');
                if (preset && sampleHost) mountCardSample(sampleHost, preset, true);
            });
        }
    };

    const syncAnimBtnUI = () => {
        if (!animateAllBtn) return;
        animateAllBtn.classList.toggle('active', animateVisible);
        animateAllBtn.setAttribute('aria-pressed', animateVisible ? 'true' : 'false');
        const ico = animateAllBtn.querySelector('.material-symbols-rounded');
        const lbl = animateAllBtn.querySelector('span:last-child');
        if (ico) ico.textContent = animateVisible ? 'pause_circle' : 'play_arrow';
        if (lbl) lbl.textContent = animateVisible ? 'Пауза' : 'Анимация';
    };

    const renderPreviewStage = () => {
        if (previewMaskKey) {
            fx.releaseTextMask(previewMaskKey);
            previewMaskKey = null;
        }
        previewHost.innerHTML = '';
        const name = owner.username || 'Foxen';
        if (!selectedNum) {
            previewHost.textContent = name;
            if (codePill) {
                codePill.textContent = 'Стандарт';
                codePill.title = 'Стандарт';
            }
            if (resetBtn) resetBtn.style.display = 'none';
            syncStageBadge();
            return;
        }
        const compact = fx.encodeCompactEffect(selectedNum, selectedColors);
        const spec = fx.resolveEffectSpec(compact);
        if (!spec) return;
        if (codePill) {
            const label = `#${spec.preset.num} · ${spec.preset.name}`;
            codePill.textContent = label;
            codePill.title = label;
        }
        if (resetBtn) resetBtn.style.display = spec.hasCustomColors ? '' : 'none';

        const estW = Math.max(96, Math.round(name.length * 14) + 20);
        const { node, maskKey } = fx.buildGpuNicknameNode(name, spec, {
            font: PREVIEW_FONT,
            width: estW,
            height: 32,
            dpr: Math.min(window.devicePixelRatio || 1, 2)
        });
        previewMaskKey = maskKey;
        previewHost.appendChild(node);
        syncStageBadge();
    };

    const renderColorChips = () => {
        if (!selectedNum) {
            if (colorsBar) colorsBar.style.display = 'none';
            if (colorRow) colorRow.innerHTML = '';
            return;
        }
        const compact = fx.encodeCompactEffect(selectedNum, selectedColors);
        const spec = fx.resolveEffectSpec(compact);
        if (!spec) {
            if (colorsBar) colorsBar.style.display = 'none';
            if (colorRow) colorRow.innerHTML = '';
            return;
        }
        if (colorsBar) colorsBar.style.display = 'flex';
        if (colorRow) {
            colorRow.innerHTML = '';
            const labels = fx.COLOR_SLOT_LABELS[spec.preset.category] || ['Цвет 1', 'Цвет 2', 'Цвет 3'];
            spec.preset.defaultColors.forEach((def, idx) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'fxn-nfx-color-chip';
                const val = (selectedColors[idx] || def).toLowerCase();
                const swatch = document.createElement('span');
                swatch.className = 'fxn-nfx-color-swatch';
                swatch.style.backgroundColor = val;
                const lbl = document.createElement('span');
                lbl.className = 'fxn-nfx-color-label';
                lbl.textContent = labels[idx] || `Цвет ${idx + 1}`;
                const hex = document.createElement('span');
                hex.className = 'fxn-nfx-color-hex';
                hex.textContent = val;
                chip.append(swatch, lbl, hex);
                chip.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const curHex = (selectedColors[idx] || def).toLowerCase();
                    if (typeof window.foxenOpenColorPicker === 'function') {
                        window.foxenOpenColorPicker(chip, curHex, (newHex) => {
                            if (!newHex) return;
                            const nextVal = String(newHex).trim().toLowerCase();
                            if (!/^#[0-9a-f]{6}$/.test(nextVal)) return;
                            selectedColors[idx] = nextVal;
                            swatch.style.backgroundColor = nextVal;
                            hex.textContent = nextVal;
                            isDirty = true;
                            renderPreviewStage();
                        });
                    }
                });
                colorRow.appendChild(chip);
            });
        }
    };

    const renderPreview = () => {
        renderPreviewStage();
        renderColorChips();
    };

    const renderGrid = () => {
        disconnectCardObserver();
        releaseAllCardMasks();
        gridEl.innerHTML = '';
        const q = searchQ.trim().toLowerCase();
        const frag = document.createDocumentFragment();
        let shown = 0;
        for (const p of fx.EFFECTS) {
            if (q && !`${p.num} ${p.name} ${p.desc} ${p.id}`.toLowerCase().includes(q)) continue;
            shown += 1;
            const isSelected = selectedNum === p.num;
            const card = document.createElement('button');
            card.type = 'button';
            card.dataset.nfxNum = String(p.num);
            card.className = 'fxn-nfx-card' + (isSelected ? ' active' : '');

            const top = document.createElement('div');
            top.className = 'fxn-nfx-card-top';
            const sampleHost = document.createElement('span');
            sampleHost.className = 'fxn-nfx-card-sample';
            mountCardSample(sampleHost, p, isSelected);
            const num = document.createElement('span');
            num.className = 'fxn-nfx-card-num';
            num.textContent = `#${p.num}`;
            top.append(sampleHost, num);

            const nm = document.createElement('span');
            nm.className = 'fxn-nfx-card-name';
            nm.textContent = p.name;
            card.append(top, nm);

            card.addEventListener('mouseenter', () => {
                if (selectedNum !== p.num && !animateVisible) {
                    mountCardSample(sampleHost, p, true);
                }
            });
            card.addEventListener('mouseleave', () => {
                if (selectedNum !== p.num && !animateVisible) {
                    mountCardSample(sampleHost, p, false);
                }
            });
            card.addEventListener('click', () => {
                document.querySelector('.fxn-pro-color-picker')?.remove();
                const prevSelected = selectedNum;
                selectedNum = p.num;
                selectedColors = [...p.defaultColors];
                isDirty = true;
                renderPreview();
                if (prevSelected && prevSelected !== p.num) {
                    const prevCard = gridEl.querySelector(`.fxn-nfx-card[data-nfx-num="${prevSelected}"]`);
                    const prevPreset = fx.BY_NUM.get(prevSelected);
                    if (prevCard) {
                        prevCard.classList.remove('active');
                        if (!animateVisible) {
                            const prevSample = prevCard.querySelector('.fxn-nfx-card-sample');
                            if (prevSample && prevPreset) mountCardSample(prevSample, prevPreset, false);
                        }
                    }
                }
                card.classList.add('active');
                mountCardSample(sampleHost, p, true);
                setStatus('');
            });
            frag.appendChild(card);
        }
        if (shown === 0) {
            const empty = document.createElement('div');
            empty.className = 'fxn-nfx-empty';
            empty.textContent = 'Ничего не найдено по вашему запросу.';
            frag.appendChild(empty);
        }
        gridEl.appendChild(frag);
        if (countBadge) countBadge.textContent = `${shown} из ${fx.EFFECTS.length}`;
        if (animateVisible) setupVisibleCardsObserver();
    };

    window.__foxenRefreshNicknameFxPicker = () => {
        const nextOwner = getOwnerInfo();
        const nameChanged = nextOwner.username !== owner.username;
        owner = nextOwner;
        let selectionChanged = false;
        if (!isDirty && typeof window.__foxenGetMyNicknameEffect === 'function') {
            const latestRaw = window.__foxenGetMyNicknameEffect();
            const parsed = fx.parseCompactEffect(latestRaw);
            const nextNum = parsed?.num || null;
            const nextColors = nextNum
                ? (fx.BY_NUM.get(nextNum)?.defaultColors || []).map((d, i) => parsed?.colors?.[i] || d)
                : [];
            if (nextNum !== selectedNum || nextColors.join(',') !== selectedColors.join(',')) {
                selectedNum = nextNum;
                selectedColors = nextColors;
                selectionChanged = true;
            }
        }
        if (nameChanged || selectionChanged || gridEl.children.length === 0) {
            renderGrid();
        }
        renderPreview();
        syncCooldownUi();
    };

    if (animateAllBtn) {
        animateAllBtn.addEventListener('click', () => {
            animateVisible = !animateVisible;
            syncAnimBtnUI();
            setupVisibleCardsObserver();
        });
    }
    if (searchEl) {
        searchEl.addEventListener('input', () => {
            searchQ = searchEl.value || '';
            renderGrid();
        });
    }
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            document.querySelector('.fxn-pro-color-picker')?.remove();
            if (!selectedNum) return;
            const p = fx.BY_NUM.get(selectedNum);
            if (!p) return;
            selectedColors = [...p.defaultColors];
            isDirty = true;
            renderPreview();
        });
    }
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            document.querySelector('.fxn-pro-color-picker')?.remove();
            const prevSelected = selectedNum;
            selectedNum = null;
            selectedColors = [];
            isDirty = true;
            renderPreview();
            if (prevSelected) {
                const prevCard = gridEl.querySelector(`.fxn-nfx-card[data-nfx-num="${prevSelected}"]`);
                const prevPreset = fx.BY_NUM.get(prevSelected);
                if (prevCard) {
                    prevCard.classList.remove('active');
                    if (!animateVisible) {
                        const prevSample = prevCard.querySelector('.fxn-nfx-card-sample');
                        if (prevSample && prevPreset) mountCardSample(prevSample, prevPreset, false);
                    }
                }
            }
            setStatus('');
        });
    }
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            if (getCooldownRemainingMs() > 0) {
                syncCooldownUi();
                return;
            }
            const info = getOwnerInfo();
            if (!info.userId) {
                setStatus('Не удалось определить ваш FunPay ID.', 'error');
                return;
            }
            const compact = selectedNum ? fx.encodeCompactEffect(selectedNum, selectedColors) : null;
            const preset = selectedNum ? fx.BY_NUM.get(selectedNum) : null;
            const presetLabel = preset ? `#${preset.num} · ${preset.name}` : (compact || '');
            const confirmed = await confirmNickFxSave(compact, presetLabel);
            if (!confirmed) return;

            isSaving = true;
            syncCooldownUi();
            setStatus('Сохранение...', 'info');
            try {
                const reqHeaders = { 'Content-Type': 'application/json' };
                try {
                    const st = getExtStorage();
                    if (st?.local) {
                        const perUserKey = `fxnProfileSession_${info.userId}`;
                        const sd = await st.local.get([perUserKey, 'fxnProfileSession']);
                        const sess = sd?.[perUserKey] || (String(sd?.fxnProfileSession?.funpayUserId || '') === String(info.userId) ? sd.fxnProfileSession : null);
                        const tok = sess?.session || sess?.token;
                        if (tok && typeof tok === 'string') {
                            reqHeaders['Authorization'] = 'Bearer ' + tok;
                        }
                    }
                } catch (_) {}
                const res = await fxnApiFetch('https://api.foxen.cc/api/user/nickname-effect', {
                    method: 'POST',
                    headers: reqHeaders,
                    body: JSON.stringify({
                        fp_user_id: info.userId,
                        username: info.username,
                        effect: compact
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    const errMsg = typeof data.error === 'string'
                        ? data.error
                        : (data.error?.message || `Ошибка HTTP ${res.status}`);
                    if (res.status === 429) {
                        const serverTs = Number(data.lastNicknameEffectUpdate || 0)
                            || (data.error?.nextAllowedAt ? Number(data.error.nextAllowedAt) - NICK_FX_COOLDOWN_MS : 0);
                        if (serverTs > 0) persistCooldownTs(serverTs);
                    }
                    setStatus(errMsg, 'error');
                    return;
                }
                const savedEffect = data.effect ?? compact;
                isDirty = false;
                if (!data.unchanged) {
                    persistCooldownTs(Number(data.lastNicknameEffectUpdate || Date.now()));
                }
                if (typeof window.__foxenApplyLocalNicknameEffect === 'function') {
                    window.__foxenApplyLocalNicknameEffect(savedEffect);
                }
                if (typeof window.__foxenSyncNicknamesRegistry === 'function') {
                    window.__foxenSyncNicknamesRegistry(true);
                }
                const profileEffectEl = root.querySelector('#fxnProfileEffectVal');
                if (profileEffectEl) {
                    profileEffectEl.textContent = fx.formatEffectName(savedEffect);
                }
                if (data.unchanged) {
                    setStatus('Этот эффект ника уже сохранён', 'success');
                } else {
                    setStatus(
                        savedEffect
                            ? 'Ник сохранён для всех · следующее изменение через 6 ч'
                            : 'Эффект ника убран · следующее изменение через 6 ч',
                        'success'
                    );
                }
            } catch (e) {
                setStatus('Ошибка сети: ' + String(e?.message || e), 'error');
            } finally {
                isSaving = false;
                syncCooldownUi();
            }
        });
    }

    const extStorage = getExtStorage();
    const stopCooldownTimer = () => {
        if (root._fxnNfxCdTimer) {
            clearInterval(root._fxnNfxCdTimer);
            root._fxnNfxCdTimer = null;
        }
    };
    const ensureCooldownTimer = () => {
        if (getCooldownRemainingMs() > 0 && root.classList.contains('active')) {
            if (!root._fxnNfxCdTimer) {
                root._fxnNfxCdTimer = setInterval(() => {
                    syncCooldownUi();
                    if (getCooldownRemainingMs() <= 0 || !root.classList.contains('active')) {
                        stopCooldownTimer();
                    }
                }, 1000);
            }
        } else {
            stopCooldownTimer();
        }
    };
    const syncCooldownUiOrig = syncCooldownUi;
    const _runCooldownSync = () => {
        syncCooldownUiOrig();
        ensureCooldownTimer();
    };
    if (extStorage?.local) {
        Promise.resolve(extStorage.local.get([NICK_FX_COOLDOWN_KEY])).then((res) => {
            lastNickFxUpdateTs = Number(res?.[NICK_FX_COOLDOWN_KEY] || 0);
            _runCooldownSync();
        }).catch(() => {});
    }
    if (extStorage?.onChanged) {
        extStorage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;
            if (changes[NICK_FX_COOLDOWN_KEY]) {
                lastNickFxUpdateTs = Number(changes[NICK_FX_COOLDOWN_KEY].newValue || 0);
                _runCooldownSync();
            }
        });
    }
    stopCooldownTimer();

    syncAnimBtnUI();
    renderGrid();
    renderPreview();
    _runCooldownSync();
}
if (typeof window !== 'undefined') {
    window.setupNicknameFxPicker = setupNicknameFxPicker;
}

/**
 * Извлечение рейтинга, числа отзывов и лотов из DOM или HTML страницы профиля FunPay
 */
function fxnExtractFpProfileStats(doc, rawHtml = '') {
    let rating = null;
    const rEl = doc?.querySelector('.rating .big, .user-profile-rating .big, .rating-value');
    if (rEl && rEl.textContent) {
        const m = rEl.textContent.trim().replace(',', '.').match(/(\d+(?:\.\d+)?)/);
        if (m) rating = m[1];
    }
    if (!rating) {
        const ratingCol = doc?.querySelector('.profile-header-col-rating');
        if (ratingCol && ratingCol.textContent) {
            const txt = ratingCol.textContent;
            const m = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:из|out of)\s*5/i) || txt.match(/(\d+(?:[.,]\d+)?)/);
            if (m) rating = m[1].replace(',', '.');
        }
    }
    if (!rating && rawHtml) {
        const m = rawHtml.match(/class=["'](?:rating-value|big)["']>([\d.,]+)</i) || rawHtml.match(/(\d+(?:[.,]\d+)?)\s*из\s*5/i);
        if (m) rating = m[1].replace(',', '.');
    }

    let reviewsCount = null;
    const revSelectors = [
        '.profile-header-col-rating',
        '.fxn-profile-rating .fxn-count',
        '.fxn-profile-rating',
        '.rating-mini-count',
        '.reviews-count',
        '.user-profile-rating',
        'a[href*="/reviews"]'
    ];
    if (doc) {
        for (const sel of revSelectors) {
            const els = doc.querySelectorAll(sel);
            for (const el of els) {
                const txt = (el.textContent || '').trim();
                if (!txt) continue;
                const mWord = txt.match(/(?:Всего\s+)?(\d[\d\s\u00A0]*)\s*(?:отзыв|отзыва|отзывов|reviews?)/i);
                if (mWord) {
                    reviewsCount = mWord[1].replace(/[\s\u00A0]+/g, '');
                    break;
                }
                if (el.matches('.fxn-count, .rating-mini-count, .reviews-count')) {
                    const mNum = txt.match(/(\d[\d\s\u00A0]*)/);
                    if (mNum) {
                        reviewsCount = mNum[1].replace(/[\s\u00A0]+/g, '');
                        break;
                    }
                }
                if (/нет\s+отзывов|no\s+reviews/i.test(txt)) {
                    reviewsCount = '0';
                    break;
                }
            }
            if (reviewsCount !== null) break;
        }
    }
    if (reviewsCount === null && rawHtml) {
        const mHtml = rawHtml.match(/(?:Всего\s+)?(\d[\d\s\u00A0]*)\s*(?:отзыв|отзыва|отзывов|reviews?)/i);
        if (mHtml) {
            reviewsCount = mHtml[1].replace(/[\s\u00A0]+/g, '');
        }
    }

    const lotsCount = doc ? doc.querySelectorAll('.offer .tc-item').length : 0;
    return { rating, reviewsCount, lotsCount };
}

/**
 * Получение актуальной статистики FunPay (рейтинг и количество отзывов)
 */
async function fxnFetchFpUserStats(userId) {
    if (!userId) return null;
    try {
        let liveLotsCount = null;

        // 1. Если пользователь находится на своей странице профиля, считываем напрямую из DOM
        if (window.location.pathname.startsWith(`/users/${userId}`)) {
            const live = fxnExtractFpProfileStats(document, '');
            liveLotsCount = live.lotsCount;
            if (live.reviewsCount !== null) {
                const stats = {
                    rating: live.rating || '5.0',
                    reviewsCount: live.reviewsCount,
                    lotsCount: live.lotsCount,
                    ts: Date.now()
                };
                const api = typeof browser !== 'undefined' ? browser : chrome;
                api?.storage?.local?.set({ foxen_user_fp_stats: stats });
                return stats;
            }
        }

        // 2. Фоновый same-origin запрос к странице профиля FunPay
        const res = await fetch(`https://funpay.com/users/${encodeURIComponent(userId)}/`, {
            credentials: 'include',
            headers: { 'Accept': 'text/html' }
        });
        if (!res.ok) return null;
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const extracted = fxnExtractFpProfileStats(doc, html);

        const stats = {
            rating: extracted.rating || '5.0',
            reviewsCount: extracted.reviewsCount !== null ? extracted.reviewsCount : '0',
            lotsCount: liveLotsCount !== null && liveLotsCount > 0 ? liveLotsCount : extracted.lotsCount,
            ts: Date.now()
        };
        const api = typeof browser !== 'undefined' ? browser : chrome;
        api?.storage?.local?.set({ foxen_user_fp_stats: stats });
        return stats;
    } catch (err) {
        console.warn('[Foxen Profile] Error fetching user stats from FunPay:', err);
        return null;
    }
}

async function fxnUpdateSidebarAccountWidget(popupEl) {
    if (!popupEl) return;

    // Инициализируем модалку и слушатели событий
    fxnInitSidebarProfileModal(popupEl);

    try {
        // 1. Быстрый сбор данных из DOM текущей страницы FunPay (строго из шапки активного пользователя)
        const headerUserLink = document.querySelector(
            '#header .user-link-dropdown a.user-link, ' +
            '#header .navbar-right .user-link-dropdown a, ' +
            '#header a.user-link-dropdown, ' +
            '#header .user-link[href*="/users/"], ' +
            '.navbar-right .user-link-dropdown a.user-link, ' +
            '.navbar-right a.user-link[href*="/users/"]'
        );
        let domUsername = null;
        if (headerUserLink) {
            const nameEl = headerUserLink.querySelector('.user-link-name') || headerUserLink;
            const txt = nameEl.textContent.trim();
            if (txt && !txt.startsWith('+') && !txt.startsWith('₽') && !txt.startsWith('$') && !txt.startsWith('€')) {
                domUsername = txt;
            }
        }
        if (!domUsername) {
            const standaloneName = document.querySelector('#header .user-link-name, .navbar-right .user-link-name');
            if (standaloneName) domUsername = standaloneName.textContent.trim();
        }
        
        let domAvatar = null;
        const avEl = document.querySelector('#header .user-link-dropdown .avatar-photo, #header .navbar-right .avatar-photo, .navbar-right .avatar-photo, #header .avatar-photo, #header .user-link img');
        if (avEl) {
            const bg = avEl.style?.backgroundImage || window.getComputedStyle(avEl).backgroundImage;
            if (bg && bg !== 'none') {
                const m = bg.match(/url\(["']?([^"')]+)["']?\)/);
                if (m) domAvatar = m[1];
            }
            if (!domAvatar && avEl.getAttribute('src')) domAvatar = avEl.getAttribute('src');
        }

        let domUserId = null;
        if (headerUserLink) {
            const m = headerUserLink.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) domUserId = m[1];
        }
        if (!domUserId) {
            const headerUserIdEl = document.querySelector('#header a[href*="/users/"], .navbar-right a[href*="/users/"]');
            if (headerUserIdEl) {
                const m = headerUserIdEl.getAttribute('href')?.match(/\/users\/(\d+)/);
                if (m) domUserId = m[1];
            }
        }

        if (!domUserId || !domUsername) {
            try {
                const appDataStr = document.body?.dataset?.appData;
                if (appDataStr) {
                    const parsed = JSON.parse(appDataStr);
                    const appData = Array.isArray(parsed) ? parsed[0] : parsed;
                    if (!domUserId && appData?.userId) domUserId = String(appData.userId);
                    if (!domUsername && (appData?.userName || appData?.username)) domUsername = appData.userName || appData.username;
                }
            } catch (_) {}
        }

        // 2. Чтение локального кэша для мгновенного отображения (0ms задержка)
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        let cached = null;
        let storeData = null;
        if (storage && storage.local) {
            storeData = await storage.local.get([
                'foxenUserProfileCache', 
                'foxenUserProfile', 
                'foxen_user_profile', 
                'fpCurrentUserInfo', 
                'fxn_my_nickname_effect', 
                'foxen_user_fp_stats'
            ]);
            cached = storeData?.foxenUserProfileCache?.data || storeData?.foxenUserProfile || storeData?.foxen_user_profile || null;
            if (!domUserId && storeData?.fpCurrentUserInfo?.userId) {
                domUserId = String(storeData.fpCurrentUserInfo.userId);
            }
            if (!domUsername && storeData?.fpCurrentUserInfo?.username) {
                domUsername = String(storeData.fpCurrentUserInfo.username);
            }
        }

        // Определяем эффект ника из хранилища или runtime
        let myEff = null;
        if (typeof window.__foxenGetMyNicknameEffect === 'function') {
            myEff = window.__foxenGetMyNicknameEffect();
        }
        if (!myEff && storeData?.fxn_my_nickname_effect) {
            myEff = storeData.fxn_my_nickname_effect;
        }
        if (!myEff && storeData?.foxen_user_profile?.nickname_effect) {
            myEff = storeData.foxen_user_profile.nickname_effect;
        }
        if (!myEff && storeData?.foxenUserProfile?.nickname_effect) {
            myEff = storeData.foxenUserProfile.nickname_effect;
        }
        if (!myEff && cached?.nickname_effect) {
            myEff = cached.nickname_effect;
        }

        const cachedStats = storeData?.foxen_user_fp_stats || null;

        // Рендерим предварительные данные с проверкой срока действия и явной деактивации
        const cachedSub = cached?.subscription || {};
        const hasExpiry = Boolean(cachedSub.expires_at);
        const isExpired = hasExpiry && (new Date(cachedSub.expires_at).getTime() <= Date.now());
        const explicitlyInactive = cachedSub.is_active === false || cached?.is_premium === false;
        const isPrem = !explicitlyInactive && !isExpired && Boolean(cached?.is_premium || cachedSub.is_active);
        const isLife = isPrem && !hasExpiry && Boolean(cachedSub.is_lifetime || cachedSub.plan_id === 'lifetime');

        const initialData = {
            username: domUsername || cached?.fp_user || cached?.username || storeData?.fpCurrentUserInfo?.username || 'Пользователь FunPay',
            avatar: domAvatar || cached?.avatar_url || cached?.avatarUrl || null,
            userId: domUserId || cached?.fp_user_id || cached?.userId || storeData?.fpCurrentUserInfo?.userId || null,
            foxenId: cached?.foxen_id || cached?.FOXEN_ID || '—',
            subscription: {
                is_active: isPrem,
                is_lifetime: isLife,
                plan_id: isPrem ? (cached?.subscription?.plan_id || 'premium') : 'free',
                status: isPrem ? 'active' : 'inactive',
                expires_at: cached?.subscription?.expires_at || null
            },
            tgUsername: cached?.tg_username || cached?.TG_USER || null,
            isVerified: Boolean(cached?.is_fp_verified),
            nicknameEffect: myEff,
            createdAt: cached?.created_at || cached?.CREATED_AT || null,
            rating: cachedStats?.rating || null,
            reviewsCount: cachedStats?.reviewsCount || null
        };

        fxnRenderSidebarProfileUI(popupEl, initialData);

        // 3. Фоновый запрос актуальных данных из БД (Worker / FunPay)
        fxnRefreshSidebarProfileData(popupEl, false);
    } catch (err) {
        console.warn('[Foxen Profile] Error updating sidebar account:', err);
    }
}

/**
 * Инициализация каталога и выборки баннеров предложений (все 74 баннера)
 */
function fxnInitLotBannersCatalog(popupEl) {
    if (!popupEl || popupEl._fxnLotBannersCatalogInited) return;
    const grid = popupEl.querySelector('#fxnBannerCardsGrid');
    if (!grid) return;
    popupEl._fxnLotBannersCatalogInited = true;

    const availableNums = window.__foxenLotBannersNums || [
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
        41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 58, 59, 60, 61, 62, 63,
        64, 65, 67, 68, 69, 70, 71, 72, 74, 75, 76, 77, 78, 80
    ];

    const previewRow = popupEl.querySelector('#fxnBannerPreviewRow');
    const previewBadge = popupEl.querySelector('#fxnPreviewActiveBadge');
    const brightnessSlider = popupEl.querySelector('#fxnBannerBrightnessSlider');
    const brightnessVal = popupEl.querySelector('#fxnBannerBrightnessVal');
    const searchInput = popupEl.querySelector('#fxnBannerSearchInput');
    const clearSearchBtn = popupEl.querySelector('#fxnBannerSearchClearBtn');
    const filterChips = popupEl.querySelectorAll('#fxnBannerFilterChips .fxn-chip');
    const totalCountEl = popupEl.querySelector('#fxnBannerTotalCount');
    const enableToggle = popupEl.querySelector('#fxnOfferBannersToggle');

    const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
    const api = (typeof browser !== 'undefined' && browser.runtime?.getURL) ? browser : chrome;

    function getBannerUrl(num) {
        return `https://cdn.foxen.cc/download/Catalog/LotBanners/banner${num}.webp`;
    }

    let activeBannerId = 'banner11';
    let currentBrightness = 70;
    let currentFilterRange = 'all';
    let currentSearchQuery = '';

    function updatePreview(bannerUrl, label) {
        if (!previewRow) return;
        const targetBg = bannerUrl ? `url("${bannerUrl.replace(/"/g, '%22')}")` : 'none';
        previewRow.style.setProperty('--fxn-lot-banner-url', targetBg);
        previewRow.style.setProperty('--fxn-lot-banner-opacity', (currentBrightness / 100).toFixed(2));
        previewRow.style.removeProperty('background-image');
        previewRow.style.removeProperty('filter');
        if (previewBadge) {
            previewBadge.textContent = label || 'Баннер выбран';
        }
    }

    function renderCards() {
        if (!grid) return;
        grid.innerHTML = '';

        const filtered = availableNums.filter(num => {
            if (currentFilterRange !== 'all') {
                const parts = currentFilterRange.split('-');
                if (parts.length === 2) {
                    const min = parseInt(parts[0], 10);
                    const max = parseInt(parts[1], 10);
                    if (num < min || num > max) return false;
                }
            }
            if (currentSearchQuery) {
                const q = currentSearchQuery.toLowerCase();
                const str = String(num);
                const title = `баннер #${num}`.toLowerCase();
                if (!str.includes(q) && !title.includes(q) && !`banner${num}`.includes(q)) {
                    return false;
                }
            }
            return true;
        });

        if (totalCountEl) {
            totalCountEl.textContent = `${filtered.length} из ${availableNums.length} баннеров`;
        }

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; padding: 32px 16px; text-align: center; color: var(--fxn-text-subtle, #9ca3af); font-size: 13px;">
                    Баннеры по запросу «${currentSearchQuery}» не найдены
                </div>
            `;
            return;
        }

        filtered.forEach(num => {
            const bannerId = `banner${num}`;
            const bannerUrl = getBannerUrl(num);
            const isSelected = activeBannerId === bannerId;

            const card = document.createElement('div');
            card.className = `fxn-banner-pick-card ${isSelected ? 'active' : ''}`;
            card.dataset.bannerId = bannerId;
            card.dataset.bannerNum = num;

            card.innerHTML = `
                <div class="fxn-bpc-preview-wrap">
                    <div class="fxn-bpc-thumb" style="background-image: url('${bannerUrl}');"></div>
                    <div class="fxn-bpc-badge">#${num}</div>
                    <div class="fxn-bpc-check" style="${isSelected ? '' : 'display:none;'}">
                        <span class="material-symbols-rounded">check_circle</span>
                    </div>
                </div>
                <div class="fxn-bpc-info">
                    <span class="fxn-bpc-title">Баннер #${num}</span>
                    <button type="button" class="fxn-bpc-select-btn ${isSelected ? 'selected' : ''}">
                        ${isSelected ? 'Выбрано' : 'Выбрать'}
                    </button>
                </div>
            `;

            card.addEventListener('click', (e) => {
                e.stopPropagation();
                selectBanner(bannerId, num, bannerUrl);
            });

            grid.appendChild(card);
        });
    }

    function selectBanner(bannerId, num, bannerUrl) {
        activeBannerId = bannerId;
        const targetUrl = bannerUrl || getBannerUrl(num);
        updatePreview(targetUrl, `Баннер #${num}`);

        grid?.querySelectorAll('.fxn-banner-pick-card').forEach(c => {
            const isCur = c.dataset.bannerId === bannerId;
            c.classList.toggle('active', isCur);
            const check = c.querySelector('.fxn-bpc-check');
            if (check) check.style.display = isCur ? '' : 'none';
            const btn = c.querySelector('.fxn-bpc-select-btn');
            if (btn) {
                btn.classList.toggle('selected', isCur);
                btn.textContent = isCur ? 'Выбрано' : 'Выбрать';
            }
        });

        storage?.local?.set({ fxn_my_lot_banner: bannerId });

        if (typeof window.__foxenApplyLotBanners === 'function') {
            window.__foxenApplyLotBanners();
        }
    }

    if (storage?.local) {
        Promise.resolve(storage.local.get([
            'offerBannersEnabled',
            'fxn_my_lot_banner',
            'fxn_lot_banner_brightness'
        ])).then(res => {
            if (res?.offerBannersEnabled !== undefined && enableToggle) {
                enableToggle.classList.toggle('on', res.offerBannersEnabled !== false);
            }
            if (res?.fxn_my_lot_banner) {
                activeBannerId = res.fxn_my_lot_banner === 'custom' ? 'banner11' : res.fxn_my_lot_banner;
            }
            if (res?.fxn_lot_banner_brightness !== undefined) {
                currentBrightness = parseInt(res.fxn_lot_banner_brightness, 10) || 70;
                if (brightnessSlider) brightnessSlider.value = currentBrightness;
                if (brightnessVal) brightnessVal.textContent = `${currentBrightness}%`;
            }
            if (brightnessSlider && typeof window.updateFoxenSliderFill === 'function') {
                window.updateFoxenSliderFill(brightnessSlider);
            }

            const m = activeBannerId.match(/^banner(\d+)$/i);
            const num = m ? parseInt(m[1], 10) : 11;
            updatePreview(getBannerUrl(num), `Баннер #${num}`);
            renderCards();
        }).catch(() => {});
    } else {
        if (brightnessSlider && typeof window.updateFoxenSliderFill === 'function') {
            window.updateFoxenSliderFill(brightnessSlider);
        }
        renderCards();
    }

    if (brightnessSlider) {
        brightnessSlider.addEventListener('input', (e) => {
            currentBrightness = parseInt(e.target.value, 10) || 70;
            const opacityVal = (currentBrightness / 100).toFixed(2);
            if (brightnessVal) brightnessVal.textContent = `${currentBrightness}%`;
            if (previewRow) {
                previewRow.style.setProperty('--fxn-lot-banner-opacity', opacityVal);
                previewRow.style.removeProperty('filter');
            }
            if (document.documentElement) {
                document.documentElement.style.setProperty('--fxn-lot-banner-opacity', opacityVal);
            }
            storage?.local?.set({ fxn_lot_banner_brightness: currentBrightness });
        });
    }

    if (enableToggle) {
        enableToggle.addEventListener('change', (e) => {
            const isOn = (e.detail && typeof e.detail.checked === 'boolean')
                ? e.detail.checked
                : enableToggle.classList.contains('on');
            storage?.local?.set({ offerBannersEnabled: isOn });
            if (typeof window.__foxenApplyLotBanners === 'function') {
                window.__foxenApplyLotBanners();
            }
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentSearchQuery = e.target.value.trim();
            if (clearSearchBtn) {
                clearSearchBtn.style.display = currentSearchQuery ? 'inline-flex' : 'none';
            }
            renderCards();
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            currentSearchQuery = '';
            clearSearchBtn.style.display = 'none';
            renderCards();
        });
    }

    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentFilterRange = chip.dataset.range || 'all';
            renderCards();
        });
    });
}

/**
 * Инициализация обработчиков интерактивности профиля и перехода из сайдбара
 */
function fxnInitSidebarProfileModal(popupEl) {
    if (!popupEl || popupEl._fxnSpmInitialized) return;
    popupEl._fxnSpmInitialized = true;

    // Полный демонтаж любых устаревших оверлейных модалок профиля в DOM
    popupEl.querySelectorAll('.fxn-sidebar-profile-modal, #fxnSidebarProfileModal').forEach(el => el.remove());
    const sidebar = popupEl.querySelector('#fxnSidebar');
    if (sidebar) {
        sidebar.classList.remove('has-profile-modal-open');
    }

    const widget = popupEl.querySelector('#fxnSidebarAccountWidget');
    const refreshBtn = popupEl.querySelector('#fxnProfileRefreshBtn, #fxnSpmRefreshBtn');
    const copyIdBtn = popupEl.querySelector('#fxnProfileCopyIdBtn, #fxnSpmCopyIdBtn');
    const effectRow = popupEl.querySelector('#fxnProfileEffectRow, #fxnSpmEffectRow');
    const ratingBox = popupEl.querySelector('#fxnProfileRatingBox, #fxnSpmRatingBox');
    const reviewsBox = popupEl.querySelector('#fxnProfileReviewsBox, #fxnSpmReviewsBox');
    const lotsBox = popupEl.querySelector('#fxnProfileLotsBox');
    const statsBtn = popupEl.querySelector('#fxnSpmStatsBtn') || popupEl.querySelector('#fxnSpmStatsLink');

    // Открытие полноценного раздела «profile» по клику на плашку профиля в футере сайдбара
    if (widget) {
        widget.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof window.switchFoxenPanel === 'function') {
                window.switchFoxenPanel('profile');
            }
            fxnRefreshSidebarProfileData(popupEl, false);
            if (typeof window.__foxenScanAndApplyNicknameEffects === 'function') {
                setTimeout(() => window.__foxenScanAndApplyNicknameEffects(), 60);
            }
        };
    }

    popupEl.querySelectorAll('.fxn-free-gift-activate-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.switchFoxenPanel === 'function') {
                window.switchFoxenPanel('profile');
            }
            fxnRefreshSidebarProfileData(popupEl, false);
            setTimeout(() => {
                const input = popupEl.querySelector('#fxnLicenseKeyInput');
                if (input) {
                    input.focus();
                    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 80);
        });
    });

    // Принудительное обновление данных из БД
    if (refreshBtn) {
        refreshBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            fxnRefreshSidebarProfileData(popupEl, true);
        });
    }

    // Копирование FunPay ID в буфер обмена с тактильной обратной связью
    if (copyIdBtn) {
        copyIdBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const idTag = popupEl.querySelector('#fxnProfileFpUserId, #fxnSpmFpUserId');
            const idText = idTag ? idTag.textContent.trim() : '';
            if (!idText || idText === '—') return;

            try {
                await navigator.clipboard.writeText(idText);
                const icon = copyIdBtn.querySelector('.copy-icon') || copyIdBtn.querySelector('.material-symbols-rounded');
                if (icon) {
                    const prev = icon.textContent;
                    icon.textContent = 'check';
                    copyIdBtn.classList.add('is-copied');
                    setTimeout(() => {
                        icon.textContent = prev;
                        copyIdBtn.classList.remove('is-copied');
                    }, 1800);
                }
            } catch (_) {}
        });
    }

    // Активация лицензионного ключа Foxen Premium (Upstash Redis + Cloudflare Worker)
    const redeemKeyBtn = popupEl.querySelector('#fxnRedeemKeyBtn');
    const licenseInput = popupEl.querySelector('#fxnLicenseKeyInput');
    const feedbackEl = popupEl.querySelector('#fxnLicenseFeedback');

    if (redeemKeyBtn && licenseInput) {
        const handleRedeem = async () => {
            const rawKey = licenseInput.value.trim().toUpperCase();
            if (!rawKey) {
                if (feedbackEl) {
                    feedbackEl.textContent = 'Пожалуйста, введите лицензионный ключ (FXN-M01-...)';
                    feedbackEl.className = 'fxn-license-feedback is-error';
                }
                licenseInput.focus();
                return;
            }

            const fpIdEl = popupEl.querySelector('#fxnProfileFpUserId, #fxnSpmFpUserId');
            let funpayId = fpIdEl ? fpIdEl.textContent.trim() : '';
            if (!funpayId || funpayId === '—') {
                const headerUserLink = document.querySelector('#header a[href*="/users/"], .navbar-right a[href*="/users/"]');
                const m = headerUserLink?.getAttribute('href')?.match(/\/users\/(\d+)/);
                if (m) funpayId = m[1];
            }
            if (!funpayId || funpayId === '—') {
                const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
                if (storage) {
                    const st = await storage.get(['fpCurrentUserInfo', 'foxen_user_profile']);
                    funpayId = st?.fpCurrentUserInfo?.userId || st?.foxen_user_profile?.userId || st?.foxen_user_profile?.FP_USER_ID || '';
                }
            }

            if (!funpayId || funpayId === '—') {
                if (feedbackEl) {
                    feedbackEl.textContent = 'Не удалось определить ваш FunPay ID. Пожалуйста, откройте любую страницу FunPay под своим аккаунтом.';
                    feedbackEl.className = 'fxn-license-feedback is-error';
                }
                return;
            }

            const usernameEl = popupEl.querySelector('#fxnProfileUsername, #fxnSpmUsername');
            const username = usernameEl ? usernameEl.textContent.trim() : '';

            redeemKeyBtn.disabled = true;
            redeemKeyBtn.innerHTML = '<span class="material-symbols-rounded fxn-spm-spinning">progress_activity</span><span>Активация...</span>';
            if (feedbackEl) feedbackEl.className = 'fxn-license-feedback';

            try {
                const redeemFn = window.fxnRedeemLicenseKey;
                if (typeof redeemFn !== 'function') {
                    throw new Error('Функция активации ключа не инициализирована.');
                }
                const result = await redeemFn(rawKey, funpayId, username);
                licenseInput.value = '';
                if (feedbackEl) {
                    feedbackEl.textContent = result.message || 'Лицензионный ключ успешно активирован! Foxen Premium включен 👑';
                    feedbackEl.className = 'fxn-license-feedback is-success';
                }
                if (typeof showNotification === 'function') {
                    showNotification(result.message || 'Foxen Premium успешно активирован! 👑', false);
                }
                fxnRefreshSidebarProfileData(popupEl, false);
            } catch (err) {
                if (feedbackEl) {
                    feedbackEl.textContent = err.message || 'Ошибка активации ключа. Проверьте правильность ввода.';
                    feedbackEl.className = 'fxn-license-feedback is-error';
                }
            } finally {
                redeemKeyBtn.disabled = false;
                redeemKeyBtn.innerHTML = '<span class="material-symbols-rounded">check_circle</span><span>Активировать</span>';
            }
        };

        redeemKeyBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            handleRedeem();
        });

        licenseInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleRedeem();
            }
        });
    }

    // Прокрутка к редактору кастомного ника внутри вкладки «Профиль»
    if (effectRow) {
        effectRow.addEventListener('click', (e) => {
            e.stopPropagation();
            const groupEl = popupEl.querySelector('#fxnNicknameFxGroup');
            if (groupEl) {
                groupEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    }

    // Интерактивный переход в профиль/отзывы при клике на плашки статистики
    const getResolvedUserId = () => {
        if (popupEl._fxnSpmCurrentUserId && popupEl._fxnSpmCurrentUserId !== '—') {
            return String(popupEl._fxnSpmCurrentUserId);
        }
        const text = popupEl.querySelector('#fxnProfileFpUserId, #fxnSpmFpUserId')?.textContent?.trim();
        if (text && text !== '—' && text !== '') {
            return text;
        }
        const linkHref = popupEl.querySelector('#fxnProfileFpUserLink, #fxnSpmFpUserLink')?.getAttribute('href');
        const mHref = linkHref?.match(/\/users\/(\d+)/);
        if (mHref) return mHref[1];
        const domLink = document.querySelector('.user-link[href*="/users/"], .navbar-right a[href*="/users/"]');
        const mDom = domLink?.getAttribute('href')?.match(/\/users\/(\d+)/);
        if (mDom) return mDom[1];
        const mPath = window.location.pathname.match(/\/users\/(\d+)/);
        if (mPath) return mPath[1];
        return null;
    };

    const openUserReviews = (hash = '') => {
        const userId = getResolvedUserId();
        const targetHash = hash ? (hash.startsWith('#') ? hash : '#' + hash) : '';
        if (userId) {
            if (window.location.pathname.startsWith(`/users/${userId}`) && targetHash) {
                const el = document.querySelector(targetHash) || document.querySelector('.reviews, .review-list, .user-profile-reviews');
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                    window.location.hash = targetHash.replace(/^#/, '');
                    return;
                }
            }
            const url = `https://funpay.com/users/${encodeURIComponent(userId)}/${targetHash}`;
            window.open(url, '_blank');
        } else {
            if (targetHash) {
                const el = document.querySelector(targetHash) || document.querySelector('.reviews, .review-list, .user-profile-reviews');
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                    window.location.hash = targetHash.replace(/^#/, '');
                }
            }
        }
    };

    if (ratingBox) ratingBox.addEventListener('click', () => openUserReviews('#reviews'));
    if (reviewsBox) reviewsBox.addEventListener('click', () => openUserReviews('#reviews'));
    if (lotsBox) lotsBox.addEventListener('click', () => openUserReviews(''));
    if (statsBtn) statsBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openUserReviews(''); });

    // Инициализация каталога баннеров предложений
    fxnInitLotBannersCatalog(popupEl);
}

/**
 * Отрисовка данных профиля в сайдбар и в полноценный раздел профиля & баннеров
 */
function fxnRenderSidebarProfileUI(popupEl, data) {
    if (!popupEl || !data) return;

    const username = data.username || 'Пользователь FunPay';
    const avatar = data.avatar || (typeof chrome !== 'undefined' && chrome.runtime?.getURL ? chrome.runtime.getURL('icons/icon48.png') : 'https://funpay.com/img/layout/avatar.png');
    const foxenId = data.foxenId || '—';
    const userId = data.userId || null;
    if (userId) {
        popupEl._fxnSpmCurrentUserId = userId;
    }
    const sub = data.subscription || {};

    const isActive = Boolean(sub.is_active || data.is_premium || data.isPremium);
    const hasExpiry = Boolean(sub.expires_at);
    const isExpired = hasExpiry && (new Date(sub.expires_at).getTime() <= Date.now());
    const validActive = isActive && !isExpired;
    const isLifetime = validActive && !hasExpiry && Boolean(sub.is_lifetime || sub.plan_id === 'lifetime');
    
    const tagText = validActive ? (isLifetime ? 'LIFETIME' : 'PREMIUM') : 'FREE';
    const planName = validActive ? (isLifetime ? 'LIFETIME' : 'PREMIUM') : 'FREE';

    // 1. Обновляем плашку в сайдбаре
    const sbName = popupEl.querySelector('#fxnSidebarUsername');
    if (sbName) sbName.textContent = username;

    const sbAvatar = popupEl.querySelector('#fxnSidebarAvatar');
    if (sbAvatar && avatar) sbAvatar.src = avatar;

    const sbTag = popupEl.querySelector('#fxnSidebarTag');
    if (sbTag) {
        sbTag.textContent = tagText;
        if (validActive) {
            sbTag.style.background = 'var(--fxn-text-main)';
            sbTag.style.color = 'var(--fxn-sidebar-color)';
            sbTag.style.borderColor = 'var(--fxn-text-main)';
        } else {
            sbTag.style.background = 'transparent';
            sbTag.style.color = 'var(--fxn-text-subtle)';
            sbTag.style.borderColor = 'var(--fxn-divider-color)';
        }
    }

    const sbSub = popupEl.querySelector('#fxnSidebarSub');
    if (sbSub) {
        sbSub.textContent = userId ? `ID ${userId}` : 'FunPay ID';
    }

    // 2. Обновляем раздел профиля и превью
    popupEl.querySelectorAll('#fxnProfileAvatar, #fxnSpmAvatar').forEach(el => {
        if (avatar) el.src = avatar;
    });

    popupEl.querySelectorAll('#fxnProfileUsername, #fxnSpmUsername, #fxnPreviewUserName').forEach(el => {
        el.textContent = username;
    });
    if (typeof window.__foxenScanAndApplyNicknameEffects === 'function') {
        setTimeout(() => window.__foxenScanAndApplyNicknameEffects(), 50);
    }

    popupEl.querySelectorAll('#fxnProfileFoxenId, #fxnSpmFoxenId').forEach(el => {
        el.textContent = foxenId;
    });

    popupEl.querySelectorAll('#fxnProfileFpUserId, #fxnSpmFpUserId').forEach(el => {
        if (userId) el.textContent = userId;
    });

    popupEl.querySelectorAll('#fxnProfileFpUserLink, #fxnSpmFpUserLink').forEach(el => {
        if (userId) {
            el.href = `https://funpay.com/users/${encodeURIComponent(userId)}/`;
            el.style.display = 'inline-flex';
        } else {
            el.style.display = 'none';
        }
    });

    const licFpId = popupEl.querySelector('#fxnLicenseFpId');
    if (licFpId && userId) {
        licFpId.textContent = `#${userId}`;
    }

    // Подписка: тариф и статус (стиль small caps + shimmer)
    popupEl.querySelectorAll('#fxnProfileSubPlan, #fxnSpmSubPlan').forEach(el => {
        el.textContent = planName;
        el.classList.toggle('fxn-premium-shimmer', validActive);
    });

    popupEl.querySelectorAll('#fxnProfileSubStatus, #fxnSpmSubStatus').forEach(el => {
        el.textContent = validActive ? (isLifetime ? 'Бессрочно' : 'Активна') : 'Не активна';
    });

    popupEl.querySelectorAll('.fxn-free-gift-banner').forEach(el => {
        el.style.display = validActive ? 'none' : '';
    });

    popupEl.querySelectorAll('#fxnProfileStatusDot, #fxnSpmStatusDot').forEach(el => {
        el.className = `fxn-spm-status-dot ${validActive ? 'active' : ''}`;
    });

    // Срок действия
    let expiryText = '—';
    if (validActive) {
        if (sub.expires_at) {
            try {
                const expDate = new Date(sub.expires_at);
                const now = new Date();
                const diffMs = expDate.getTime() - now.getTime();
                const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                const dateStr = expDate.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

                if (diffDays <= 0) {
                    expiryText = `До ${dateStr} (истекает сегодня)`;
                } else {
                    const mod10 = diffDays % 10;
                    const mod100 = diffDays % 100;
                    let daysWord = 'дней';
                    let ostalosWord = 'осталось';
                    if (mod10 === 1 && mod100 !== 11) {
                        daysWord = 'день';
                        ostalosWord = 'остался';
                    } else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
                        daysWord = 'дня';
                    }
                    expiryText = `До ${dateStr} (${ostalosWord} ${diffDays} ${daysWord})`;
                }
            } catch (_) {
                expiryText = String(sub.expires_at);
            }
        } else if (isLifetime) {
            expiryText = 'Бессрочно';
        } else {
            expiryText = 'Активна';
        }
    }

    popupEl.querySelectorAll('#fxnProfileSubExpiry, #fxnSpmSubExpiry').forEach(el => {
        el.textContent = expiryText;
    });

    // Экосистема: Telegram
    const spmTgUser = popupEl.querySelector('#fxnSpmTgUser');
    if (spmTgUser) {
        if (data.tgUsername) {
            const cleanTg = String(data.tgUsername).replace(/^@+/, '').trim();
            spmTgUser.textContent = cleanTg ? `@${cleanTg}` : 'Не привязан';
        } else {
            spmTgUser.textContent = 'Не привязан';
        }
    }

    const spmVerifiedText = popupEl.querySelector('#fxnSpmVerifiedText');
    if (spmVerifiedText) {
        spmVerifiedText.textContent = data.isVerified ? 'Подтверждён' : 'Базовая';
    }

    // Эффект ника
    const effectName = fxnFormatNicknameEffectName(data.nicknameEffect);
    popupEl.querySelectorAll('#fxnProfileEffectVal, #fxnSpmEffectVal').forEach(el => {
        el.textContent = effectName || 'Стандарт';
    });

    const spmCreated = popupEl.querySelector('#fxnSpmCreatedAt');
    if (spmCreated) {
        if (data.createdAt) {
            try {
                spmCreated.textContent = new Date(data.createdAt).toLocaleDateString('ru-RU');
            } catch (_) {
                spmCreated.textContent = String(data.createdAt).slice(0, 10);
            }
        } else {
            spmCreated.textContent = '—';
        }
    }

    // FunPay статистика: Рейтинг и Отзывы
    popupEl.querySelectorAll('#fxnProfileRatingVal, #fxnSpmRatingVal').forEach(el => {
        el.textContent = data.rating ? String(data.rating) : '5.0';
    });

    popupEl.querySelectorAll('#fxnProfileReviewsVal, #fxnSpmReviewsVal').forEach(el => {
        el.textContent = (data.reviewsCount !== null && data.reviewsCount !== undefined) ? String(data.reviewsCount) : '—';
    });

    popupEl.querySelectorAll('#fxnProfileLotsVal').forEach(el => {
        el.textContent = (data.lotsCount !== null && data.lotsCount !== undefined) ? String(data.lotsCount) : '—';
    });
}

/**
 * Запрос актуального статуса подписки и профиля через Cloudflare Worker / Upstash Redis + FunPay Live Stats
 */
async function fxnRefreshSidebarProfileData(popupEl, isManual = false) {
    if (!popupEl) return;

    const refreshEls = popupEl.querySelectorAll('#fxnProfileRefreshBtn .fxn-refresh-icon, #fxnSpmRefreshBtn');
    if (isManual) {
        refreshEls.forEach(el => el.classList.add('fxn-spm-spinning'));
    }

    try {
        // Определяем идентификатор пользователя (строго из шапки активного аккаунта FunPay)
        const headerUserLink = document.querySelector(
            '#header .user-link-dropdown a.user-link, ' +
            '#header .navbar-right .user-link-dropdown a, ' +
            '#header a.user-link-dropdown, ' +
            '#header .user-link[href*="/users/"], ' +
            '.navbar-right .user-link-dropdown a.user-link, ' +
            '.navbar-right a.user-link[href*="/users/"]'
        );
        let username = null;
        if (headerUserLink) {
            const nameEl = headerUserLink.querySelector('.user-link-name') || headerUserLink;
            const txt = nameEl.textContent.trim();
            if (txt && !txt.startsWith('+') && !txt.startsWith('₽') && !txt.startsWith('$') && !txt.startsWith('€')) {
                username = txt;
            }
        }
        if (!username) {
            const standaloneName = document.querySelector('#header .user-link-name, .navbar-right .user-link-name');
            if (standaloneName) username = standaloneName.textContent.trim();
        }

        let domAvatar = null;
        const avEl = document.querySelector('#header .user-link-dropdown .avatar-photo, #header .navbar-right .avatar-photo, .navbar-right .avatar-photo, #header .avatar-photo, #header .user-link img');
        if (avEl) {
            const bg = avEl.style?.backgroundImage || window.getComputedStyle(avEl).backgroundImage;
            if (bg && bg !== 'none') {
                const m = bg.match(/url\(["']?([^"')]+)["']?\)/);
                if (m) domAvatar = m[1];
            }
            if (!domAvatar && avEl.getAttribute('src')) domAvatar = avEl.getAttribute('src');
        }

        let userId = null;
        if (headerUserLink) {
            const m = headerUserLink.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) userId = m[1];
        }
        if (!userId) {
            const headerUserIdEl = document.querySelector('#header a[href*="/users/"], .navbar-right a[href*="/users/"]');
            if (headerUserIdEl) {
                const m = headerUserIdEl.getAttribute('href')?.match(/\/users\/(\d+)/);
                if (m) userId = m[1];
            }
        }

        if (!userId || !username) {
            try {
                const appDataStr = document.body?.dataset?.appData;
                if (appDataStr) {
                    const parsed = JSON.parse(appDataStr);
                    const appData = Array.isArray(parsed) ? parsed[0] : parsed;
                    if (!userId && appData?.userId) userId = String(appData.userId);
                    if (!username && (appData?.userName || appData?.username)) username = appData.userName || appData.username;
                }
            } catch (_) {}
        }

        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        let cached = null;
        let storeData = null;
        if (storage && storage.local) {
            storeData = await storage.local.get([
                'foxenUserProfileCache', 
                'foxenUserProfile', 
                'foxen_user_profile', 
                'fpCurrentUserInfo', 
                'fxn_my_nickname_effect', 
                'foxen_user_fp_stats'
            ]);
            cached = storeData?.foxenUserProfileCache?.data || storeData?.foxenUserProfile || storeData?.foxen_user_profile || null;
            if (!userId && storeData?.fpCurrentUserInfo?.userId) {
                userId = String(storeData.fpCurrentUserInfo.userId);
            }
            if (!username && storeData?.fpCurrentUserInfo?.username) {
                username = String(storeData.fpCurrentUserInfo.username);
            }
        }

        const identifier = userId || username || cached?.fp_user || cached?.username || cached?.foxen_id;
        if (!identifier) {
            if (isManual) refreshEls.forEach(el => el.classList.remove('fxn-spm-spinning'));
            return;
        }

        // Параллельно запрашиваем живую статистику FunPay (рейтинг и отзывы)
        let liveStats = storeData?.foxen_user_fp_stats || null;
        const statsPromise = userId ? fxnFetchFpUserStats(userId) : Promise.resolve(null);

        let freshProfile = null;

        // Запрос статуса подписки через Cloudflare Worker (/api/check-premium) & Upstash Redis
        if (typeof fxnCheckPremium === 'function' && userId) {
            try {
                freshProfile = await fxnCheckPremium(userId, username, { fresh: Boolean(isManual) });
            } catch (_) {}
        }
        if (!freshProfile && typeof fxnFetchProfileByFpUser === 'function') {
            try {
                freshProfile = await fxnFetchProfileByFpUser(identifier);
            } catch (_) {}
        }

        if (!freshProfile) {
            try {
                const apiRes = await fetch(`https://api.foxen.cc/api/users/${encodeURIComponent(identifier)}`, {
                    credentials: 'omit',
                    headers: { 'Accept': 'application/json' }
                });
                if (apiRes.ok) {
                    const json = await apiRes.json();
                    if (json && json.ok && json.profile) {
                        const p = json.profile;
                        freshProfile = {
                            id: p.id,
                            FP_USER: p.fp_user || username,
                            FP_USER_ID: p.fp_user_id || userId,
                            FOXEN_ID: p.foxen_id,
                            TG_USER: p.tg_username,
                            avatar_url: p.avatar_url,
                            is_fp_verified: p.is_fp_verified,
                            nickname_effect: p.nickname_effect,
                            CREATED_AT: p.created_at,
                            is_premium: Boolean(p.is_premium || p.subscription?.is_active),
                            subscription: p.subscription || {}
                        };
                    }
                }
            } catch (_) {}
        }

        // Ждем результат запроса статистики FunPay
        const fetchedStats = await statsPromise;
        if (fetchedStats) {
            liveStats = fetchedStats;
        }

        // Определяем актуальный эффект ника
        let myEff = freshProfile?.nickname_effect;
        if (!myEff && typeof window.__foxenGetMyNicknameEffect === 'function') {
            myEff = window.__foxenGetMyNicknameEffect();
        }
        if (!myEff && storeData?.fxn_my_nickname_effect) {
            myEff = storeData.fxn_my_nickname_effect;
        }
        if (!myEff && storeData?.foxen_user_profile?.nickname_effect) {
            myEff = storeData.foxen_user_profile.nickname_effect;
        }

        if (freshProfile) {
            const currentFid = String(freshProfile.FOXEN_ID || freshProfile.foxen_id || cached?.foxen_id || '').toUpperCase();
            const currentUid = String(freshProfile.FP_USER_ID || freshProfile.fp_user_id || userId || '');
            const currentUName = String(freshProfile.FP_USER || freshProfile.fp_user || username || '').toLowerCase();
            const isAdmin = ['FX-000000', 'FX-000001'].includes(currentFid) ||
                            ['15508026', '13781813'].includes(currentUid) ||
                            ['vireonshop', 'sanosenpai'].includes(currentUName);

            let assignedFoxenId = freshProfile.FOXEN_ID || freshProfile.foxen_id || cached?.foxen_id;
            if (!assignedFoxenId || assignedFoxenId === '—') {
                if (currentUid === '13781813' || currentUName === 'sanosenpai') {
                    assignedFoxenId = 'FX-000000';
                } else if (currentUid === '15508026' || currentUName === 'vireonshop') {
                    assignedFoxenId = 'FX-000001';
                } else {
                    assignedFoxenId = '—';
                }
            }

            const rawSub = freshProfile.subscription || {};
            const hasExpiry = Boolean(rawSub.expires_at);
            const isExpired = hasExpiry && (new Date(rawSub.expires_at).getTime() <= Date.now());
            const explicitlyInactive = rawSub.is_active === false;
            const isPrem = !explicitlyInactive && !isExpired && Boolean(freshProfile.is_premium || rawSub.is_active);
            const isLife = Boolean(isPrem && !hasExpiry && (rawSub.is_lifetime || rawSub.plan_id === 'lifetime'));

            const normalizedSub = {
                is_active: isPrem,
                is_lifetime: isLife,
                plan_id: isPrem ? (isLife ? 'lifetime' : (rawSub.plan_id || 'premium')) : 'free',
                status: isPrem ? 'active' : 'inactive',
                starts_at: rawSub.starts_at || null,
                expires_at: isLife ? null : (rawSub.expires_at || null)
            };

            const normalized = {
                username: freshProfile.FP_USER || freshProfile.fp_user || username || 'Пользователь FunPay',
                avatar: freshProfile.avatar_url || domAvatar || null,
                userId: freshProfile.FP_USER_ID || freshProfile.fp_user_id || userId,
                foxenId: assignedFoxenId,
                subscription: normalizedSub,
                is_premium: isPrem,
                is_admin: isAdmin,
                SUBSCRIPTION: isPrem ? (isLife ? 'lifetime' : 'premium') : 'free',
                tgUsername: freshProfile.TG_USER || freshProfile.tg_username || null,
                isVerified: Boolean(freshProfile.is_fp_verified),
                nicknameEffect: myEff || freshProfile.nickname_effect || null,
                createdAt: freshProfile.CREATED_AT || freshProfile.created_at || null,
                rating: liveStats?.rating || null,
                reviewsCount: liveStats?.reviewsCount || null,
                lotsCount: liveStats?.lotsCount ?? null
            };

            if (domAvatar && domAvatar.startsWith('http') && !domAvatar.includes('layout/avatar.png')) {
                if (freshProfile && freshProfile.avatar_url !== domAvatar) {
                    freshProfile.avatar_url = domAvatar;
                    normalized.avatar = domAvatar;
                }
            }

            fxnRenderSidebarProfileUI(popupEl, normalized);

            // Синхронизируем поля freshProfile перед записью
            freshProfile.is_premium = isPrem;
            freshProfile.has_premium = isPrem;
            freshProfile.is_admin = isAdmin;
            freshProfile.SUBSCRIPTION = isPrem ? (isLife ? 'lifetime' : 'premium') : 'free';
            freshProfile.subscription = normalizedSub;

            // Кэшируем в local storage синхронно со всеми ключами
            if (storage && storage.local) {
                storage.local.set({
                    foxenUserProfileCache: { data: freshProfile, ts: Date.now() },
                    foxen_user_profile: normalized,
                    foxen_is_premium: isPrem
                });
            }
        } else {
            // Если профиль в БД не найден — проверяем админа или локальный кэш
            const currentFid = String(cached?.foxen_id || '').toUpperCase();
            const currentUid = String(userId || cached?.fp_user_id || '');
            const currentUName = String(username || cached?.fp_user || cached?.username || '').toLowerCase();
            const isAdmin = ['FX-000000', 'FX-000001'].includes(currentFid) ||
                            ['15508026', '13781813'].includes(currentUid) ||
                            ['vireonshop', 'sanosenpai'].includes(currentUName);
            let assignedFoxenId = cached?.foxen_id;
            if (!assignedFoxenId || assignedFoxenId === '—') {
                if (currentUid === '13781813' || currentUName === 'sanosenpai') {
                    assignedFoxenId = 'FX-000000';
                } else if (currentUid === '15508026' || currentUName === 'vireonshop') {
                    assignedFoxenId = 'FX-000001';
                } else {
                    assignedFoxenId = '—';
                }
            }
            const cachedSub = cached?.subscription || {};
            const hasExpiry = Boolean(cachedSub.expires_at);
            const isExpired = hasExpiry && (new Date(cachedSub.expires_at).getTime() <= Date.now());
            const explicitlyInactive = cachedSub.is_active === false || cached?.is_premium === false;
            const isPrem = !explicitlyInactive && !isExpired && Boolean(cached?.is_premium || cachedSub.is_active);
            const isLife = isPrem && !hasExpiry && Boolean(cachedSub.is_lifetime || cachedSub.plan_id === 'lifetime');
            const normalized = {
                username: username || cached?.fp_user || cached?.username || 'Пользователь FunPay',
                avatar: domAvatar || cached?.avatar_url || null,
                userId: userId || cached?.fp_user_id || null,
                foxenId: assignedFoxenId,
                subscription: {
                    is_active: isPrem,
                    is_lifetime: isLife,
                    plan_id: isPrem ? (isLife ? 'lifetime' : 'premium') : 'free',
                    status: isPrem ? 'active' : 'inactive',
                    expires_at: isLife ? null : (cached?.subscription?.expires_at || null)
                },
                is_premium: isPrem,
                is_admin: isAdmin,
                SUBSCRIPTION: isPrem ? (isLife ? 'lifetime' : 'premium') : 'free',
                tgUsername: cached?.tg_username || null,
                isVerified: Boolean(cached?.is_fp_verified),
                nicknameEffect: myEff,
                createdAt: cached?.created_at || null,
                rating: liveStats?.rating || null,
                reviewsCount: liveStats?.reviewsCount || null,
                lotsCount: liveStats?.lotsCount ?? null
            };
            fxnRenderSidebarProfileUI(popupEl, normalized);
            if (storage && storage.local) {
                storage.local.set({
                    foxenUserProfileCache: { data: normalized, ts: Date.now() },
                    foxen_user_profile: normalized,
                    foxen_is_premium: isPrem
                });
            }
        }
    } catch (e) {
        console.warn('[Foxen Profile] Error refreshing data:', e);
    } finally {
        if (refreshEls.length) {
            setTimeout(() => {
                refreshEls.forEach(el => el.classList.remove('fxn-spm-spinning'));
            }, 300);
        }
    }
}

function makePopupInteractive(popup) {
    if (popup) initMainPopupEvents(popup);
}

async function loadLastActivePage() {
    try {
        const popup = document.querySelector('.foxen-popup');
        if (!popup) return;

        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage;
        let lastPage = null;
        if (storage && storage.local) {
            const data = await storage.local.get('foxenLastActivePage');
            lastPage = data?.foxenLastActivePage;
        }

        if (lastPage && typeof window.switchFoxenPanel === 'function') {
            window.switchFoxenPanel(lastPage);
            return;
        }

        if (typeof window.switchFoxenPanel === 'function') {
            window.switchFoxenPanel('general');
        }
    } catch (_) {}
}

// Pre-load fonts eagerly
injectFoxenFonts();

function fxnToggleFloatingHUD(forceShow) {
    let hud = document.getElementById('fxn-floating-hud');
    if (!hud) {
        hud = document.createElement('div');
        hud.id = 'fxn-floating-hud';
        hud.className = 'fxn-floating-hud';
        const logoUrl = (typeof chrome !== 'undefined' && chrome.runtime?.getURL) ? chrome.runtime.getURL('icons/icon48.png') : '';
        hud.innerHTML = `
            <div class="fxn-hud-brand">
                <img src="${logoUrl}" class="fxn-hud-logo" alt="Foxen">
                <span class="fxn-hud-title">FOXEN</span>
            </div>
            <div class="fxn-hud-actions">
                <button type="button" id="fxnHudBumpBtn" class="fxn-hud-btn" title="Авто-поднятие лотов">
                    <span class="material-icons" style="font-size:16px;">upgrade</span>
                </button>
                <button type="button" id="fxnHudReviewBtn" class="fxn-hud-btn" title="Авто-ответы">
                    <span class="material-icons" style="font-size:16px;">rate_review</span>
                </button>
                <button type="button" id="fxnHudRestoreBtn" class="fxn-hud-btn fxn-hud-btn-accent" title="Развернуть окно Foxen">
                    <span class="material-icons" style="font-size:16px;">open_in_full</span>
                </button>
                <button type="button" id="fxnHudCloseBtn" class="fxn-hud-btn fxn-hud-btn-close" title="Закрыть виджет">
                    <span class="material-icons" style="font-size:16px;">close</span>
                </button>
            </div>
        `;
        document.body.appendChild(hud);

        const updateHudStates = async () => {
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const data = await ext.storage.local.get(['foxenAutoBumpRunning', 'foxenAutoReplies']);
            const bumpBtn = hud.querySelector('#fxnHudBumpBtn');
            if (bumpBtn) bumpBtn.classList.toggle('on', !!data.foxenAutoBumpRunning);
            const reviewBtn = hud.querySelector('#fxnHudReviewBtn');
            if (reviewBtn) reviewBtn.classList.toggle('on', !!data.foxenAutoReplies?.enabled);
        };
        updateHudStates();

        hud.querySelector('#fxnHudBumpBtn')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenAutoBumpRunning } = await ext.storage.local.get('foxenAutoBumpRunning');
            const newState = !foxenAutoBumpRunning;
            if (newState) {
                if (typeof startAutoBump === 'function') startAutoBump(245);
                else ext.runtime.sendMessage({ action: 'startAutoBump', cooldownMinutes: 245 });
            } else {
                if (typeof stopAutoBump === 'function') stopAutoBump();
                else ext.runtime.sendMessage({ action: 'stopAutoBump' });
            }
            hud.querySelector('#fxnHudBumpBtn')?.classList.toggle('on', newState);
            if (typeof showNotification === 'function') showNotification(newState ? 'Авто-поднятие запущено' : 'Авто-поднятие остановлено');
        });

        hud.querySelector('#fxnHudReviewBtn')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            const ext = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenAutoReplies = {} } = await ext.storage.local.get('foxenAutoReplies');
            foxenAutoReplies.enabled = !foxenAutoReplies.enabled;
            await ext.storage.local.set({ foxenAutoReplies });
            hud.querySelector('#fxnHudReviewBtn')?.classList.toggle('on', foxenAutoReplies.enabled);
            if (typeof showNotification === 'function') showNotification(foxenAutoReplies.enabled ? 'Авто-ответы включены' : 'Авто-ответы выключены');
        });

        hud.querySelector('#fxnHudRestoreBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            hud.style.display = 'none';
            const popup = document.getElementById('foxenMainPopup');
            if (popup) popup.classList.add('active');
        });

        hud.querySelector('#fxnHudCloseBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            hud.style.display = 'none';
        });
    }

    if (forceShow !== undefined) {
        hud.style.display = forceShow ? 'flex' : 'none';
    } else {
        hud.style.display = (hud.style.display === 'none' || !hud.style.display) ? 'flex' : 'none';
    }
}

if (typeof window !== 'undefined') {
    window.createMainPopup = createMainPopup;
}
