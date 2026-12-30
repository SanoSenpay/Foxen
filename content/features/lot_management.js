'use strict';

function waitForProfileContainer(timeout = 8000) {
    return new Promise((resolve) => {
        const check = () => {
            const container = document.querySelector('.profile-data-container');
            if (container && container.querySelector('.offer')) return container;
            return null;
        };
        const existing = check();
        if (existing) { resolve(existing); return; }

        let resolved = false;
        const done = (el) => {
            if (resolved) return;
            resolved = true;
            clearInterval(poll);
            observer.disconnect();
            resolve(el);
        };

        // Poll every 150ms as primary mechanism (most reliable)
        const poll = setInterval(() => {
            const el = check();
            if (el) done(el);
        }, 150);

        // MutationObserver as secondary
        const observer = new MutationObserver(() => {
            const el = check();
            if (el) done(el);
        });
        observer.observe(document.body, { childList: true, subtree: true });

        setTimeout(() => done(null), timeout);
    });
}

async function displayPinnedLotsOnLoad() {
    const { foxenPinnedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenPinnedLots');
    if (foxenPinnedLots.length === 0) return;

    // Don't re-insert if already there
    if ($('#foxen-pinned-lots-container').length) return;

    // Wait for FunPay to render the profile container (it arrives after their own JS runs)
    const profileDataContainerEl = await waitForProfileContainer();
    if (!profileDataContainerEl) return;
    const profileDataContainer = $(profileDataContainerEl);

    let pinnedLotsHtml = '';
    foxenPinnedLots.forEach(lotData => {
        if (!lotData.html) return;
        const $lot = $(lotData.html);
        if (!$lot.length) return;
        $lot.attr('data-fp-tooltip', lotData.gameName);
        $lot.addClass('fp-tooltip-host');
        pinnedLotsHtml += $lot[0].outerHTML;
    });

    if (!pinnedLotsHtml) return;

    const pinnedContainer = $(`
        <div class="offer" id="foxen-pinned-lots-container">
            <div class="offer-list-title" style="display: flex; align-items: center; gap: 10px;">
                <h3>Закрепленные лоты</h3>
                <button id="foxen-edit-pinned-lots-btn" class="btn btn-default btn-xs" title="Выбрать закрепленные" style="padding: 2px 8px; font-size: 14px; line-height: 1;">✏️</button>
            </div>
            <div class="tc showcase-table tc-b-main">
                ${pinnedLotsHtml}
            </div>
        </div>
    `);

    profileDataContainer.prepend(pinnedContainer);
}


function initializeLotManagement() {
    $(function() {
        const onUsersPage = window.location.pathname.includes('/users/');
        const hasChatPanel = !!document.querySelector('.chat-profile-container');
        const isCategoryTradePage = window.location.pathname.includes('/lots/') && window.location.pathname.includes('/trade');

        // Свой профиль = страница /users/ без чат-панели (на своём чата с собой нет).
        const isOwnProfile = onUsersPage && !hasChatPanel;

        // Определяем свой userId из шапки (.user-link-dropdown) и id просматриваемого профиля.
        function getOwnUserId() {
            const a = document.querySelector('.user-link-dropdown[href*="/users/"]');
            const m = a && a.getAttribute('href') && a.getAttribute('href').match(/\/users\/(\d+)/);
            if (m) return m[1];
            try {
                const raw = document.body?.dataset?.appData;
                if (raw) { const d = JSON.parse(raw); return String((Array.isArray(d) ? d[0] : d)?.userId || '') || null; }
            } catch (_) {}
            return null;
        }
        const profileMatch = window.location.pathname.match(/\/users\/(\d+)\//);
        const profileId = profileMatch ? profileMatch[1] : null;
        const ownId = getOwnUserId();
        // Чужой профиль = /users/N/ где N ≠ мой id (есть лоты для копирования).
        const isForeignProfile = onUsersPage && profileId && ownId && profileId !== ownId;

        // Страница активируется на: своём профиле, категории-trade, ИЛИ чужом профиле.
        const isProfileSalesPage = isOwnProfile || isForeignProfile;
        if (!isProfileSalesPage && !isCategoryTradePage) return;
        if (document.getElementById('foxen-select-lots-btn')) return;

        const isForeignClone = isForeignProfile;
        window.__fptForeignClone = isForeignClone;

        if (isProfileSalesPage && !isForeignClone) {
            displayPinnedLotsOnLoad();
        }

        const SVG_ICONS = {
            checklist: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="6" height="6" rx="1.2"/><path d="m4.5 8 1.2 1.2L8 6.8"/><line x1="13" y1="8" x2="21" y2="8"/><line x1="13" y1="16" x2="21" y2="16"/><rect x="3" y="13" width="6" height="6" rx="1.2"/></svg>',
            history: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
            selectAll: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 2.5"/><path d="m8.5 12 2.5 2.5 4.8-5"/></svg>',
            play: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"/></svg>',
            trash: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
            close: '<svg class="fxn-hdr-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
        };

        const selectBtn = $(`<button type="button" class="fp-header-action-btn" id="foxen-select-lots-btn">${SVG_ICONS.checklist}<span>Выбрать</span></button>`);
        const reactivateBtn = $(`<button type="button" class="fp-header-action-btn" id="foxen-reactivate-lots-btn">${SVG_ICONS.history}<span>Включить лоты</span></button>`);

        const controlsContainer = $(`
            <div id="foxen-selection-controls">
                <button type="button" class="fp-header-action-btn" id="foxen-select-all-btn">${SVG_ICONS.selectAll}<span>Выбрать все</span></button>
                <button type="button" class="fp-header-action-btn" id="foxen-activate-all-inactive-btn" title="Включить все неактивные лоты">${SVG_ICONS.play}<span>Включить неактивные</span></button>
                <button type="button" class="fp-header-action-btn fp-btn-danger" id="foxen-delete-inactive-btn" title="Удалить неактивные лоты">${SVG_ICONS.trash}<span>Удалить неактивные</span></button>
                <button type="button" class="fp-header-action-btn" id="foxen-cancel-selection">${SVG_ICONS.close}<span>Отмена</span></button>
            </div>
        `);

        if (isForeignClone) {
            controlsContainer.find('#foxen-delete-inactive-btn, #foxen-activate-all-inactive-btn').hide();
        }

        if (isProfileSalesPage) {
            const offersHeader = $(Array.from(document.querySelectorAll('h5.mb10.text-bold')).find(h => h.textContent.trim() === 'Предложения' || h.textContent.trim() === 'Отзывы'));
            if (offersHeader.length) {
                offersHeader.addClass('fxn-profile-offers-head');
                selectBtn.removeClass('btn-block');
                const headActions = $('<span class="fxn-profile-head-actions"></span>').append(selectBtn);
                controlsContainer.addClass('foxen-selection-controls-profile');
                // На профилях кнопку «Включить лоты» не показываем — только «Выбрать» (и «Поднять все лоты» перед ней).
                offersHeader.append(headActions);
                offersHeader.after(controlsContainer.hide());
            }
        } else if (isCategoryTradePage) {
            $('body').addClass('fp-category-trade-page');
            const raiseButtonWrapper = $('.js-lot-raise').closest('[class*="col-"]');
            if (raiseButtonWrapper.length) {
                const controlsRow = raiseButtonWrapper.parent();
                controlsRow.addClass('fp-original-controls');
                
                const foxenControls = $('<div class="row row-10 foxen-offer-controls"></div>');
                const selectBtnWrapper = $('<div class="col-sm-6 mb10"></div>').append(selectBtn);
                const reactivateBtnWrapper = $('<div class="col-sm-6 mb10"></div>').append(reactivateBtn);
                
                foxenControls.append(selectBtnWrapper, reactivateBtnWrapper);
                controlsRow.before(foxenControls);
                
                controlsContainer.addClass('foxen-selection-controls-category').hide();
                controlsRow.parent().append(controlsContainer);
            }
        }
        
        createReactivationPopup();
        createPriceEditorPopup();

        selectBtn.on('click', function() {
            if(isProfileSalesPage) {
                $(this).addClass('active');
                reactivateBtn.hide();
            } else {
                 $('.foxen-offer-controls, .fp-original-controls').hide();
            }
            controlsContainer.addClass('active');
            toggleSelectionMode(true);
        });
        
        reactivateBtn.on('click', showReactivationPopup);

        controlsContainer.find('#foxen-cancel-selection').on('click', function() {
            controlsContainer.removeClass('active').hide();
            if(isProfileSalesPage) {
                selectBtn.removeClass('active').show();
                reactivateBtn.show();
            } else {
                $('.foxen-offer-controls, .fp-original-controls').show();
            }
            toggleSelectionMode(false);
            $('.actions').hide();
        });

        controlsContainer.find('#foxen-select-all-btn').on('click', function() {
            const total = $('.tc-item .lot-box input').length;
            const checked = $('.tc-item .lot-box input:checked').length;
            const shouldCheck = checked < total;
            $('.lot-box input').prop('checked', shouldCheck).trigger('change');
        });

        controlsContainer.find('#foxen-activate-all-inactive-btn').on('click', function() {
            if (typeof window.fxnOpenInactiveLotsModal !== 'function') {
                if (typeof showNotification === 'function') showNotification('Модуль неактивных лотов не загружен', true);
                return;
            }

            if (isCategoryTradePage) {
                const $allInactive = $('.tc-item.warning, .fxn-inactive-lots-table .tc-item');
                const inactiveLots = [];
                const seenIds = new Set();
                const nodeMatch = window.location.pathname.match(/\/lots\/(\d+)/);
                const pageNodeId = nodeMatch ? nodeMatch[1] : '';
                const categoryName = ($('h1.page-header .inside, h1 .inside, h1.page-header').first().text() || '').replace(/\s+/g, ' ').trim();

                $allInactive.each(function() {
                    const $item = $(this);
                    const href = $item.attr('href') || '';
                    const m = href.match(/(?:offer=|id=)(\d+)/) || ($item.data('offer') ? [null, $item.data('offer')] : null);
                    const offerId = m ? String(m[1]) : null;
                    const nm = href.match(/[?&]node=(\d+)/);
                    const nodeId = nm ? nm[1] : pageNodeId;
                    const title = ($item.find('.tc-desc-text').text() || $item.find('.tc-item-title').text() || 'Лот #' + offerId).trim();
                    const priceText = ($item.find('.tc-price').text() || '').replace(/\s+/g, ' ').trim();
                    if (offerId && !seenIds.has(offerId)) {
                        seenIds.add(offerId);
                        inactiveLots.push({ offerId, nodeId, title, categoryName, priceText });
                    }
                });

                window.fxnOpenInactiveLotsModal({ preloadedLots: inactiveLots });
                return;
            }

            // На своём профиле: сканируем все категории и открываем окно с выбором
            window.fxnOpenInactiveLotsModal();
        });

        controlsContainer.find('#foxen-delete-inactive-btn').on('click', function() {
            // Собираем все неактивные предложения
            const $allInactive = $('.tc-item.warning, .fxn-inactive-lots-table .tc-item');
            const inactiveLots = [];
            const seenIds = new Set();

            $allInactive.each(function() {
                const $item = $(this);
                const href = $item.attr('href') || '';
                const m = href.match(/(?:offer=|id=)(\d+)/) || ($item.data('offer') ? [null, $item.data('offer')] : null);
                const offerId = m ? String(m[1]) : null;
                const name = ($item.find('.tc-desc-text').text() || $item.find('.tc-item-title').text() || 'Лот #' + offerId).trim();
                if (offerId && !seenIds.has(offerId)) {
                    seenIds.add(offerId);
                    inactiveLots.push({ $el: $item, offerId, name });
                }
            });

            if (inactiveLots.length === 0) {
                if (typeof showNotification === 'function') {
                    showNotification('Не найдено неактивных предложений для удаления', false);
                } else {
                    alert('Не найдено неактивных предложений для удаления.');
                }
                return;
            }

            showDeleteInactiveWarningModal(inactiveLots);
        });

        $(document).on('click', '#foxen-edit-pinned-lots-btn', function() {
            if (!$('#foxen-selection-controls').is(':visible')) {
                $('#foxen-select-lots-btn').click();
            }
            $('.lot-box input').prop('checked', false);
            $('#foxen-pinned-lots-container .lot-box input').prop('checked', true).trigger('change');
        });

        // [ИСПРАВЛЕНО] Добавляем CSS для корректного отображения чекбокса категории и стиля кнопок выбора
        if (!$('style[data-foxen-category-selector]').length) {
            $('head').append(`
                <style data-foxen-category-selector>
                    .offer-list-title-container .offer-list-title {
                        display: flex;
                        align-items: center;
                        flex-grow: 1;
                    }
                    .offer-list-title-container .offer-list-title h3 {
                        margin: 0;
                    }
                    .foxen-category-selector {
                        margin-right: 15px;
                </style>
            `);
        }

        // Обработчик для чекбоксов категорий
        $(document).on('change', '.foxen-category-selector input', function() {
            const isChecked = $(this).prop('checked');
            $(this).closest('.offer').find('.tc-item .lot-box input').prop('checked', isChecked).trigger('change');
        });

        setupActionProcessing();
    });
}

function toggleSelectionMode(enable) {
    if (enable) {
        if ($('.tc-header').length && $('.action-lots-header-cell').length === 0) {
            $('.tc-header').prepend('<div class="action-lots-header-cell"></div>');
        }
        
        // Добавление чекбоксов для категорий
        $('.offer-list-title').each(function() {
            if ($(this).find('.foxen-category-selector').length === 0) {
                const categoryCheckbox = $(`
                    <label class="lot-box foxen-category-selector">
                        <input type="checkbox" hidden />
                        <span class="lot-mark"></span>
                    </label>
                `);
                $(this).prepend(categoryCheckbox);
            }
        });

        $('.tc-item').each(function() {
            if ($(this).find('.action-lots-checkbox-cell').length === 0) {
                const checkboxCell = $('<div class="action-lots-checkbox-cell"><label class="lot-box"><input type="checkbox" hidden /><span class="lot-mark"></span></label></div>');
                $(this).prepend(checkboxCell);
            }
        });
    } else {
        $('.lot-box input:checked').prop('checked', false).trigger('change');
        $('.action-lots-header-cell, .action-lots-checkbox-cell, .foxen-category-selector').remove();
    }
}

async function updatePinButtonsState() {
    $('.action-lot.pin-lot, .action-lot.unpin-lot').hide();
    return;

    const { foxenPinnedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenPinnedLots');
    const pinnedIds = new Set(foxenPinnedLots.map(l => l.offerId));

    let arePinnedCount = 0;
    let areNotPinnedCount = 0;

    $checked.each(function() {
        const $lotLink = $(this).closest('a.tc-item');
        const offerIdMatch = $lotLink.attr('href').match(/(?:offer=|id=)(\d+)/);
        const offerId = offerIdMatch ? offerIdMatch[1] : null;

        if (offerId) {
            if (pinnedIds.has(offerId)) {
                arePinnedCount++;
            } else {
                areNotPinnedCount++;
            }
        }
    });

    $pinBtn.show();
    $unpinBtn.show();

    if (arePinnedCount > 0 && areNotPinnedCount === 0) {
        $pinBtn.hide();
    }
    if (areNotPinnedCount > 0 && arePinnedCount === 0) {
        $unpinBtn.hide();
    }
}

// Копирование ОДНОГО чужого лота к себе (тот же конвейер, что и одиночное
// клонирование): cloneGetSource (читает лот + подбирает поля категории) → cloneCreateLot.
async function fxnCloneOneForeign(offerId) {
    const src = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'cloneGetSource', offerId });
    if (!src || !src.success) throw new Error(src?.error || 'не удалось прочитать лот');
    if (src.source?.isChips) throw new Error('лот из раздела валюты — пропущен');
    if (!src.fields) throw new Error(src.formError || 'не удалось подобрать поля категории');

    const s = src.source;
    const fields = { ...src.fields };
    fields['offer_id'] = '0';
    fields['fields[summary][ru]'] = s.summary || '';
    fields['fields[desc][ru]'] = s.description || '';
    fields['fields[summary][en]'] = (s.enDiffers && s.summary_en) ? s.summary_en : '';
    fields['fields[desc][en]'] = (s.enDiffers && s.desc_en) ? s.desc_en : '';
    // Цена: округляем до 2 знаков (FunPay не принимает длинные дроби → «Invalid price»).
    // Минимум на FunPay — 1, поэтому совсем мелкие цены поднимаем до 1.
    const fmtPrice = (v) => {
        let n = parseFloat(String(v).replace(',', '.'));
        if (Number.isNaN(n) || n <= 0) return '';
        if (n < 1) n = 1; // FunPay не даёт ставить меньше 1 в основной валюте
        return (Math.round(n * 100) / 100).toString();
    };
    let priceStr = '';
    if (s.finalPrice != null) priceStr = fmtPrice(s.finalPrice);
    if (!priceStr && s.rawPrice) priceStr = fmtPrice(s.rawPrice);
    if (priceStr) fields['price'] = priceStr;
    fields['amount'] = (s.amount && /^\d+$/.test(s.amount)) ? s.amount : (fields['amount'] || '1');
    fields['active'] = 'on';
    fields['secrets'] = fields['secrets'] || '';
    fields['fields[images]'] = fields['fields[images]'] || '';

    const res = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'cloneCreateLot', fields, location: 'trade' });
    if (!res || !res.success) throw new Error(res?.error || 'ошибка создания');
    return res.newId;
}

function syncActionsTheme() {
    const isLight = document.documentElement.classList.contains('fxn-popup-theme-light')
        || document.documentElement.getAttribute('data-fxn-popup-theme') === 'light'
        || (document.querySelector('.fxn-popup.light-theme, .window.light-theme') !== null)
        || (!document.documentElement.classList.contains('fxn-popup-theme-dark') && document.documentElement.classList.contains('fxn-theme-light'));
    $('.actions').toggleClass('theme-light', !!isLight);
}

function setupActionProcessing() {
    if ($('.actions').length === 0) {
        $(`
            <div class="actions">
                <div class="actions-status">
                    <span class="log">Выберите действие</span>
                    <button type="button" class="actions-deselect-btn" title="Снять выбор" aria-label="Снять выбор">
                        <span class="material-symbols-rounded">close</span>
                    </button>
                </div>
                <div class="actions-divider"></div>
                <div class="actions-buttons-wrap">
                    <button class="action-lot export-lots" style="display:none;">Экспорт (JSON)</button>
                    <button class="action-lot price-editor">Редактор цен</button>
                    <button class="action-lot dublicate">Дублировать</button>
                    <button class="action-lot activate-lot" style="display:none;">Включить</button>
                    <button class="action-lot deactivate-lot">Отключить</button>
                    <button class="action-lot delete-lot">Удалить</button>
                </div>
            </div>
        `).appendTo('body').hide();

        syncActionsTheme();

        try {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            if (extApi?.storage?.onChanged) {
                extApi.storage.onChanged.addListener((changes, area) => {
                    if (area === 'local' && (changes.foxenPopupTheme || changes.foxenTheme)) {
                        syncActionsTheme();
                    }
                });
            }
        } catch (_) {}

        try {
            const themeObserver = new MutationObserver(() => syncActionsTheme());
            themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-fxn-popup-theme'] });
        } catch (_) {}

        $(document).on('click', '.actions-deselect-btn', function(e) {
            e.preventDefault();
            e.stopPropagation();
            $('.lot-box input:checked').prop('checked', false).trigger('change');
        });

        // В режиме копирования (чужой профиль) показываем только «Экспорт (JSON)»,
        // прячем действия над своими лотами.
        if (window.__fptForeignClone) {
            $('.actions .action-lot').not('.export-lots').hide();
            $('.actions .export-lots').show();
        }
    }

    // FIX 2.8.8 (№6): обновляет счётчики на кнопках "Включить xN" / "Отключить xN".
    // Активные лоты = .tc-item без .warning; неактивные = .tc-item.warning.
    // Кнопка "Включить" показывается только если выбран хотя бы один НЕактивный лот,
    // а "Отключить" считает только выбранные АКТИВНЫЕ (отключать уже отключённые нельзя).
    function updateActivateDeactivateCounts() {
        // На чужом профиле (режим копирования) кнопок включения/отключения нет —
        // чужие лоты трогать нельзя, показываем только «Экспорт (JSON)».
        if (window.__fptForeignClone) {
            $('.actions .action-lot').not('.export-lots').hide();
            $('.actions .export-lots').show();
            return;
        }
        let activeSel = 0, inactiveSel = 0;
        const countedOfferIds = new Set();
        $('.tc-item .lot-box input:checked').each(function() {
            const row = $(this).closest('.tc-item');
            const href = row.attr('href') || '';
            const m = href.match(/(?:offer=|id=)(\d+)/) || (row.data('offer') ? [null, row.data('offer')] : null);
            const id = m ? String(m[1]) : null;
            if (id) {
                if (countedOfferIds.has(id)) return;
                countedOfferIds.add(id);
            }
            if (row.hasClass('warning')) inactiveSel++; else activeSel++;
        });
        const $act = $('.actions .activate-lot');
        const $deact = $('.actions .deactivate-lot');
        if (inactiveSel > 0) { $act.show().text('Включить x' + inactiveSel); }
        else { $act.hide().text('Включить'); }
        if (activeSel > 0) { $deact.show().text('Отключить x' + activeSel); }
        else { $deact.hide().text('Отключить'); }
        $('.actions .export-lots').show();
    }

    $(document).on('change', '.lot-box input', function() {
        // [ИСПРАВЛЕНО] Считаем только чекбоксы лотов для общего счетчика
        const totalLots = $('.tc-item .lot-box input').length;
        const checkedLots = $('.tc-item .lot-box input:checked').length;
        const selectAllBtn = $('#foxen-select-all-btn');

        $('.actions').css('display', checkedLots > 0 ? 'flex' : 'none');
        if (checkedLots > 0) {
            syncActionsTheme();
            const curText = $('.actions .log').text();
            if (!curText || curText === 'Выберите действие' || curText.startsWith('Выбрано')) {
                $('.actions .log').text('Выбрано: ' + checkedLots);
            }
        } else {
            $('.actions .log').text('Выберите действие');
        }
        updateActivateDeactivateCounts();
        
        // Обновляем состояние кнопки "Выбрать все" / "Снять все"
        if (totalLots > 0 && selectAllBtn.length) {
            if (checkedLots === totalLots) {
                selectAllBtn.text('Снять все').addClass('active');
            } else {
                selectAllBtn.text('Выбрать все').removeClass('active');
            }
        }
        
        updatePinButtonsState();

        // [ИСПРАВЛЕНО] Логика синхронизации чекбокса категории
        const $offer = $(this).closest('.offer');
        if ($offer.length > 0) {
            const $categoryCheckbox = $offer.find('.foxen-category-selector input');
            // Считаем только лоты внутри данной категории
            const totalInCategory = $offer.find('.tc-item .lot-box input').length;
            const checkedInCategory = $offer.find('.tc-item .lot-box input:checked').length;

            if (checkedInCategory === 0) {
                $categoryCheckbox.prop('checked', false).prop('indeterminate', false);
            } else if (checkedInCategory === totalInCategory) {
                $categoryCheckbox.prop('checked', true).prop('indeterminate', false);
            } else {
                $categoryCheckbox.prop('checked', false).prop('indeterminate', true);
            }
        }
    });
    
    $(document).on('click', 'a.tc-item', function(e) {
        if (!$('#foxen-selection-controls').is(':visible')) {
            return;
        }
        if (e.target.tagName === 'A' && e.target.closest('a.tc-item') !== e.target || $(e.target).closest('.lot-box').length > 0) {
            if ($(e.target).closest('.lot-box').length > 0) {
                 const checkbox = $(this).find('input[type="checkbox"]');
                 checkbox.prop('checked', !checkbox.prop('checked'));
                 checkbox.trigger('change');
            }
            return;
        }
        e.preventDefault();
        const checkbox = $(this).find('input[type="checkbox"]');
        checkbox.prop('checked', !checkbox.prop('checked'));
        checkbox.trigger('change');
    });

    const $actionsBar = $('.actions');
    const $logElement = $actionsBar.find('.log');
    const $actionButtons = $actionsBar.find('.action-lot');

    function getCsrfToken() {
        try {
            const appDataString = document.body.getAttribute('data-app-data');
            const appData = JSON.parse(appDataString);
            return appData['csrf-token'];
        } catch (e) {
            const errorMsg = `Критическая ошибка: ${e.message}`;
            updateLog(errorMsg, true);
            if (typeof showNotification === 'function') showNotification(errorMsg, true);
            return null;
        }
    }

    function updateLog(message, isError = false) {
        $logElement.text(message).css('color', isError ? '#ff6b6b' : '#ccc');
    }

    function toggleActions(disabled) {
        $actionButtons.prop('disabled', disabled);
        $actionsBar.css('cursor', disabled ? 'wait' : 'default');
    }

    async function getLotParams(nodeId, offerId) {
        const url = `https://funpay.com/lots/offerEdit?node=${nodeId}&offer=${offerId}&location=offer`;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Ошибка сети: ${response.status}`);
            const html = await response.text();

            const doc = new DOMParser().parseFromString(html, 'text/html');
            const form = doc.querySelector(".form-offer-editor");
            if (!form) throw new Error("Форма редактирования лота не найдена.");

            const formData = new FormData(form);
            formData.delete('csrf_token');
            formData.delete('location');
            return new URLSearchParams(formData).toString();
        } catch (error) {
            throw error;
        }
    }

    async function processPinAction(isPinning) {
        const selectedCheckboxes = $('.tc-item .lot-box input:checked').get(); // [ИСПРАВЛЕНО]
        if (selectedCheckboxes.length === 0) return;
    
        toggleActions(true);
        let { foxenPinnedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenPinnedLots');
        const pinnedOfferIds = new Set(foxenPinnedLots.map(l => l.offerId));
        let changesMade = 0;
    
        for (const checkbox of selectedCheckboxes) {
            const $lotLink = $(checkbox).closest('a.tc-item');
            const offerLink = $lotLink.attr('href');
            const offerIdMatch = offerLink.match(/(?:offer=|id=)(\d+)/);
            const offerId = offerIdMatch ? offerIdMatch[1] : null;
    
            if (!offerId) continue;
    
            if (isPinning) {
                if (!pinnedOfferIds.has(offerId)) {
                    const $offerBlock = $lotLink.closest('.offer');
                    const gameName = $offerBlock.find('.offer-list-title h3 a').text().trim();
                    const nodeIdMatch = $offerBlock.find('.offer-list-title a').attr('href').match(/\/(?:lots|chips)\/(\d+)/);
                    const nodeId = nodeIdMatch ? nodeIdMatch[1] : null;
    
                    const descElement = $lotLink.find('.tc-desc');
                    const priceElement = $lotLink.find('.tc-price');

                    if (gameName && nodeId && descElement.length && priceElement.length) {
                        const cleanLotHtml = $('<a>', { href: offerLink, class: 'tc-item' })
                            .append(descElement.clone())
                            .append(priceElement.clone())
                            .prop('outerHTML');

                        foxenPinnedLots.push({
                            offerId: offerId,
                            nodeId: nodeId,
                            gameName: gameName,
                            html: cleanLotHtml
                        });
                        pinnedOfferIds.add(offerId);
                        changesMade++;
                    }
                }
            } else { 
                const initialLength = foxenPinnedLots.length;
                foxenPinnedLots = foxenPinnedLots.filter(l => l.offerId !== offerId);
                if (foxenPinnedLots.length < initialLength) {
                    changesMade++;
                }
            }
        }
    
        if (changesMade > 0) {
            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenPinnedLots });
            
            // Remove old container and rebuild
            $('#foxen-pinned-lots-container').remove();
            await displayPinnedLotsOnLoad();

            // Re-attach checkbox cells to newly inserted pinned lots
            if ($('#foxen-selection-controls').is(':visible')) {
                $('#foxen-pinned-lots-container .tc-item').each(function() {
                    if ($(this).find('.action-lots-checkbox-cell').length === 0) {
                        const checkboxCell = $('<div class="action-lots-checkbox-cell"><label class="lot-box"><input type="checkbox" hidden /><span class="lot-mark"></span></label></div>');
                        $(this).prepend(checkboxCell);
                    }
                });
            }
            
            showNotification(isPinning ? `Закреплено ${changesMade} лот(ов).` : `Откреплено ${changesMade} лот(ов).`);
        }
    
        $('.lot-box input:checked').prop('checked', false).trigger('change');
        toggleActions(false);
    }
    
    async function processSelectedLots(actionType) {
        const selectedCheckboxes = $('.tc-item .lot-box input:checked').get(); // [ИСПРАВЛЕНО]
        if (selectedCheckboxes.length === 0) return;

        const csrfToken = getCsrfToken();
        if (!csrfToken) return;

        toggleActions(true);
        let successCount = 0;
        let errorCount = 0;

        const isProfileSalesPage = window.location.pathname.includes('/users/');
        const processedOfferIds = new Set();
        
        for (const checkbox of selectedCheckboxes) {
            const $lotLink = $(checkbox).closest('a.tc-item');
            const lotName = $lotLink.find(".tc-desc-text").text().trim();
            const offerLink = $lotLink.attr('href');

            // FIX 2.8.8 (№6): по статусу строки пропускаем неприменимые лоты:
            //  - "deactivate" не трогает уже отключённые (.warning),
            //  - "activate" не трогает уже активные (без .warning).
            const isInactiveRow = $lotLink.hasClass('warning');
            if (actionType === 'deactivate' && isInactiveRow) continue;
            if (actionType === 'activate' && !isInactiveRow) continue;

            if (!offerLink) {
                errorCount++;
                continue;
            }

            const offerIdMatch = offerLink.match(/(?:offer=|id=)(\d+)/);
            const offerId = offerIdMatch ? offerIdMatch[1] : $lotLink.data('offer');

            if (!offerId || processedOfferIds.has(String(offerId))) continue;
            processedOfferIds.add(String(offerId));
            
            let nodeId;
            if (isProfileSalesPage) {
                const $offerBlock = $lotLink.closest('.offer');
                const categoryLink = $offerBlock.find('.offer-list-title a');
                if (categoryLink.length > 0) {
                    const nodeIdMatch = categoryLink.attr('href').match(/\/(?:lots|chips)\/(\d+)/);
                    nodeId = nodeIdMatch ? nodeIdMatch[1] : null;
                } else if ($offerBlock.attr('id') === 'foxen-pinned-lots-container') {
                    const { foxenPinnedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenPinnedLots');
                    const pinnedLot = foxenPinnedLots.find(l => l.offerId === offerId);
                    nodeId = pinnedLot ? pinnedLot.nodeId : null;
                }
            } else {
                const nodeIdMatch = window.location.pathname.match(/\/lots\/(\d+)/);
                nodeId = nodeIdMatch ? nodeIdMatch[1] : null;
            }

            if (!offerId || !nodeId) {
                errorCount++;
                continue;
            }

            let actionText = '';
            if (actionType === 'delete') actionText = 'Удаление';
            else if (actionType === 'duplicate') actionText = 'Дублирование';
            else if (actionType === 'deactivate') actionText = 'Отключение';
            else if (actionType === 'activate') actionText = 'Включение';
            
            updateLog(`${actionText}: ${lotName}...`);

            try {
                let response, result;
                let formData;

                if (actionType === 'delete') {
                    formData = new URLSearchParams({ 'csrf_token': csrfToken, 'offer_id': offerId, 'location': 'offer', 'deleted': '1' });
                } else {
                    const lotParams = await getLotParams(nodeId, offerId);
                    formData = new URLSearchParams(lotParams);
                    formData.set('csrf_token', csrfToken);
                    
                    if (actionType === 'duplicate') {
                        formData.set('offer_id', '0');
                        formData.set('node_id', nodeId);
                        formData.set('active', 'on');
                    } else if (actionType === 'deactivate') {
                        formData.set('active', '0'); 
                        formData.delete('deleted');
                    } else if (actionType === 'activate') {
                        formData.set('active', 'on');
                        formData.delete('deleted');
                    }
                }

                response = await fetch("https://funpay.com/lots/offerSave", {
                    method: "POST", headers: { "X-Requested-With": "XMLHttpRequest", 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: formData
                });

                if (!response.ok) throw new Error(`Ошибка сети: ${response.statusText}`);
                result = await response.json();

                if (result && (result.error === 0 || result.error === false || typeof result.error === 'undefined') && result.done !== false) {
                    successCount++;
                    
                    if (actionType === 'delete') {
                        $lotLink.fadeOut(300, function() { $(this).remove(); });
                    } else if (actionType === 'duplicate') {
                        const $clone = $lotLink.clone();
                        $clone.attr('href', '#').css('opacity', '0.7').attr('title', 'Дубликат (ID неизвестен до перезагрузки)');
                        $clone.find('input[type="checkbox"]').prop('checked', false);
                        $clone.hide().insertAfter($lotLink).fadeIn(300);
                    } else if (actionType === 'deactivate') {
                        $lotLink.css('opacity', '0.5').addClass('warning');
                        const { foxenDeactivatedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenDeactivatedLots');
                        if (!foxenDeactivatedLots.some(lot => lot.offerId === offerId)) {
                            foxenDeactivatedLots.push({ offerId, nodeId, name: lotName, deactivatedAt: Date.now() });
                            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenDeactivatedLots });
                        }
                    } else if (actionType === 'activate') {
                        // включили лот - обновляем строку и убираем его из списка отключённых
                        $lotLink.css('opacity', '1').removeClass('warning');
                        const { foxenDeactivatedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenDeactivatedLots');
                        const filtered = foxenDeactivatedLots.filter(lot => String(lot.offerId) !== String(offerId));
                        if (filtered.length !== foxenDeactivatedLots.length) {
                            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenDeactivatedLots: filtered });
                        }
                    }
                    if (actionType !== 'delete') $(checkbox).prop('checked', false).trigger('change');

                } else {
                    const errorMessage = result.msg || result.error || `Сервер вернул ошибку: ${JSON.stringify(result)}`;
                    throw new Error(errorMessage);
                }
            } catch (error) {
                updateLog(`Ошибка "${lotName}": ${error.message}`, true);
                errorCount++;
            }
            await new Promise(resolve => setTimeout(resolve, 700));
        }

        const actionTextMap = { 'delete': 'Удалено', 'duplicate': 'Дублировано', 'deactivate': 'Отключено', 'activate': 'Включено' };
        const finalText = `Завершено. ${actionTextMap[actionType]}: ${successCount}, ошибки: ${errorCount}.`;

        if (errorCount === 0) {
            updateLog(finalText);
            if (typeof showNotification === 'function') showNotification(finalText, false);
        } else {
            if (typeof showNotification === 'function') showNotification(finalText, true);
        }
        toggleActions(false);
    }
    
    async function processPriceChange(opts) {
        // Backward-compat: allow a raw string ("+10"/"-5"/"99") too.
        let mode, value, round = false, min = NaN, max = NaN;
        if (typeof opts === 'string') {
            const s = opts.trim().replace(',', '.');
            const m = s.match(/^([+-])(\d*\.?\d+)$/);
            if (m) { mode = m[1] === '+' ? 'add' : 'sub'; value = parseFloat(m[2]); }
            else if (!isNaN(parseFloat(s)) && isFinite(s)) { mode = 'set'; value = parseFloat(s); }
            else { if (typeof showNotification === 'function') showNotification('Неверный формат', true); return; }
        } else {
            ({ mode, value, round, min, max } = opts);
        }
        if (isNaN(value)) { if (typeof showNotification === 'function') showNotification('Введите число', true); return; }

        const selectedCheckboxes = $('.tc-item .lot-box input:checked').get();
        if (selectedCheckboxes.length === 0) return;

        const csrfToken = getCsrfToken();
        if (!csrfToken) return;

        toggleActions(true);
        let successCount = 0;
        let errorCount = 0;
        const isProfileSalesPage = window.location.pathname.includes('/users/');

        for (const checkbox of selectedCheckboxes) {
            const $lotLink = $(checkbox).closest('a.tc-item');
            const lotName = $lotLink.find(".tc-desc-text").text().trim();
            const offerLink = $lotLink.attr('href');

            if (!offerLink) { errorCount++; continue; }

            const offerIdMatch = offerLink.match(/(?:offer=|id=)(\d+)/);
            const offerId = offerIdMatch ? offerIdMatch[1] : $lotLink.data('offer');

            let nodeId;
            if (isProfileSalesPage) {
                const $offerBlock = $lotLink.closest('.offer');
                const categoryLink = $offerBlock.find('.offer-list-title a');
                 if (categoryLink.length > 0) {
                    const nodeIdMatch = categoryLink.attr('href').match(/\/(?:lots|chips)\/(\d+)/);
                    nodeId = nodeIdMatch ? nodeIdMatch[1] : null;
                } else if ($offerBlock.attr('id') === 'foxen-pinned-lots-container') {
                    const { foxenPinnedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenPinnedLots');
                    const pinnedLot = foxenPinnedLots.find(l => l.offerId === offerId);
                    nodeId = pinnedLot ? pinnedLot.nodeId : null;
                }
            } else {
                const nodeIdMatch = window.location.pathname.match(/\/lots\/(\d+)/);
                nodeId = nodeIdMatch ? nodeIdMatch[1] : null;
            }

            if (!offerId || !nodeId) { errorCount++; continue; }

            updateLog(`Изменение цены: ${lotName}...`);

            try {
                const lotParams = await getLotParams(nodeId, offerId);
                const formData = new URLSearchParams(lotParams);
                const currentPrice = parseFloat(formData.get('price'));
                if (isNaN(currentPrice)) throw new Error("Не удалось получить текущую цену.");

                const newPrice = computeNewPrice(currentPrice, mode, value, round, min, max);
                if (isNaN(newPrice)) throw new Error('Не удалось вычислить цену.');

                formData.set('price', newPrice.toFixed(2));
                formData.set('csrf_token', csrfToken);

                const response = await fetch("https://funpay.com/lots/offerSave", {
                    method: "POST", headers: { "X-Requested-With": "XMLHttpRequest", 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: formData
                });

                if (!response.ok) throw new Error(`Ошибка сети: ${response.statusText}`);
                const result = await response.json();

                if (result && (result.error === 0 || result.error === false)) {
                    successCount++;
                    $lotLink.find('.tc-price').text(`${newPrice.toFixed(2)} ₽`);
                } else {
                    throw new Error(result.msg || 'Ошибка API FunPay');
                }
            } catch (error) {
                updateLog(`Ошибка "${lotName}": ${error.message}`, true);
                errorCount++;
            }
            await new Promise(resolve => setTimeout(resolve, 700));
        }

        const finalText = `Завершено. Цены изменены: ${successCount}, ошибки: ${errorCount}.`;
        if (typeof showNotification === 'function') showNotification(finalText, errorCount > 0);
        updateLog(finalText, errorCount > 0);
        toggleActions(false);
    }
    
    $actionsBar.on('click', '.pin-lot', () => processPinAction(true));
    $actionsBar.on('click', '.unpin-lot', () => processPinAction(false));
    $actionsBar.on('click', '.delete-lot', () => processSelectedLots('delete'));
    $actionsBar.on('click', '.dublicate', () => processSelectedLots('duplicate'));
    $actionsBar.on('click', '.deactivate-lot', () => processSelectedLots('deactivate'));
    $actionsBar.on('click', '.activate-lot', () => processSelectedLots('activate'));


    
    $(document).on('click', '.actions .price-editor', function() {
        $('#fp-price-editor-overlay').css('display', 'flex').hide().fadeIn(200);
        if (typeof window.refreshPriceEditorPreviews === 'function') window.refreshPriceEditorPreviews();
    });
    
    $('#fp-price-editor-apply').on('click', function() {
        const mode  = $('.fp-pe-mode.active').data('mode') || 'set';
        const value = parseFloat($('#fp-price-change-input').val());
        const round = $('#fp-pe-round').is(':checked');
        const min   = parseFloat($('#fp-pe-min').val());
        const max   = parseFloat($('#fp-pe-max').val());
        if (isNaN(value)) { if (typeof showNotification === 'function') showNotification('Введите число', true); return; }
        $('#fp-price-editor-overlay').fadeOut(200);
        processPriceChange({ mode, value, round, min, max });
    });
}

async function reactivateLot(offerId, nodeId, button) {
    button.disabled = true;
    button.textContent = '...';
    
    function getCsrfToken() {
        const appData = JSON.parse(document.body.dataset.appData);
        return appData['csrf-token'];
    }
    
    try {
        const csrfToken = getCsrfToken();
        if (!csrfToken) throw new Error("Не удалось получить CSRF-токен");
        
        const lotParams = await (await fetch(`https://funpay.com/lots/offerEdit?node=${nodeId}&offer=${offerId}&location=offer`)).text();
        const doc = new DOMParser().parseFromString(lotParams, 'text/html');
        const form = doc.querySelector(".form-offer-editor");
        if (!form) throw new Error("Форма не найдена.");

        const formData = new URLSearchParams(new FormData(form));
        formData.set('csrf_token', csrfToken);
        formData.set('active', 'on');
        formData.delete('deleted');

        const response = await fetch("https://funpay.com/lots/offerSave", {
            method: "POST", headers: { "X-Requested-With": "XMLHttpRequest", 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: formData
        });

        if (!response.ok) throw new Error(`Ошибка сети: ${response.statusText}`);
        const result = await response.json();

        if (result && (result.error === 0 || result.error === false)) {
            const { foxenDeactivatedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenDeactivatedLots');
            const updatedList = foxenDeactivatedLots.filter(lot => String(lot.offerId) !== String(offerId));
            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenDeactivatedLots: updatedList });

            // если этот лот виден на странице - обновляем его строку (снимаем неактивный вид)
            document.querySelectorAll(`a.tc-item[data-offer="${offerId}"], .tc-item[data-offer="${offerId}"]`).forEach(el => {
                el.classList.remove('warning');
                el.style.opacity = '1';
            });
            $(button).closest('.fp-reactivate-item').fadeOut(300, function() { 
                $(this).remove();
                if ($('.fp-reactivate-list').children().length === 0) {
                    $('.fp-reactivate-list').html('<li style="text-align:center; color:#888;">Пока нет отключенных лотов</li>');
                }
            });
            if (typeof showNotification === 'function') showNotification('Лот включен!', false);
        } else {
            throw new Error(result.msg || 'Ошибка API FunPay');
        }
    } catch (error) {
        button.disabled = false;
        button.textContent = 'Включить';
        if (typeof showNotification === 'function') showNotification(`Ошибка: ${error.message}`, true);
    }
}

function createReactivationPopup() {
    if ($('#fp-reactivate-popup-overlay').length > 0) return;

    const popupHtml = `
        <div class="fp-reactivate-popup-overlay" id="fp-reactivate-popup-overlay">
            <div class="fp-reactivate-popup">
                <div class="fp-reactivate-popup-header">
                    <h3>Включить лоты</h3>
                    <div style="display:flex;align-items:center;gap:8px;">
                        <button type="button" class="fp-reactivate-btn" id="fp-reactivate-all-btn" style="padding:5px 12px;font-size:12px;">Включить все</button>
                        <button class="fp-reactivate-popup-close">&times;</button>
                    </div>
                </div>
                <ul class="fp-reactivate-list"></ul>
            </div>
        </div>
    `;
    $('body').append(popupHtml);

    $('#fp-reactivate-popup-overlay').on('click', function(e) {
        if ($(e.target).is('#fp-reactivate-popup-overlay') || $(e.target).is('.fp-reactivate-popup-close')) {
            $(this).fadeOut(200);
        }
    });

    $('#fp-reactivate-all-btn').on('click', async function() {
        const $allBtn = $(this);
        const $items = $('.fp-reactivate-list .fp-reactivate-item');
        if ($items.length === 0) return;
        const count = $items.length;
        if (!confirm(`Включить все отключённые лоты (${count} шт.)?`)) return;

        $allBtn.prop('disabled', true);
        let done = 0;
        for (const el of $items.toArray()) {
            const $item = $(el);
            const btn = $item.find('.fp-reactivate-btn')[0];
            const offerId = $item.attr('data-offer-id');
            const nodeId = $item.attr('data-node-id');
            if (!btn || !offerId) continue;
            done++;
            $allBtn.text(`Включение ${done}/${count}...`);
            await reactivateLot(offerId, nodeId, btn);
            await new Promise(r => setTimeout(r, 550));
        }
        $allBtn.prop('disabled', false).text('Включить все');
    });
    
    $('.fp-reactivate-list').on('click', '.fp-reactivate-btn', function() {
        const item = $(this).closest('.fp-reactivate-item');
        const offerId = item.attr('data-offer-id');
        const nodeId = item.attr('data-node-id');
        reactivateLot(offerId, nodeId, this);
    });
}

function createPriceEditorPopup() {
    if ($('#fp-price-editor-overlay').length > 0) return;
    const popupHtml = `
        <div id="fp-price-editor-overlay">
            <div id="fp-price-editor-popup">
                <div class="fp-pe-head">
                    <h3>Редактор цен</h3>
                    <button id="fp-price-editor-close" class="fp-pe-x">&times;</button>
                </div>
                <p class="fp-pe-sub">Применится ко всем выбранным лотам.</p>

                <label class="fp-pe-label">Что сделать с ценой</label>
                <div class="fp-pe-modes">
                    <button class="fp-pe-mode active" data-mode="set">Установить =</button>
                    <button class="fp-pe-mode" data-mode="add">Прибавить +</button>
                    <button class="fp-pe-mode" data-mode="sub">Вычесть −</button>
                    <button class="fp-pe-mode" data-mode="pct_up">Поднять %</button>
                    <button class="fp-pe-mode" data-mode="pct_down">Снизить %</button>
                </div>

                <div class="fp-pe-row">
                    <input type="number" step="0.01" id="fp-price-change-input" placeholder="0">
                    <span class="fp-pe-unit" id="fp-pe-unit">₽</span>
                </div>

                <div class="fp-pe-opts">
                    <label class="fp-pe-check"><input type="checkbox" id="fp-pe-round"> Округлять до целого</label>
                    <label class="fp-pe-minmax">не ниже <input type="number" step="0.01" id="fp-pe-min" placeholder="-"></label>
                    <label class="fp-pe-minmax">не выше <input type="number" step="0.01" id="fp-pe-max" placeholder="-"></label>
                </div>

                <div class="fp-pe-preview-head">Предпросмотр (<span id="fp-pe-sel-count">0</span> выбрано):</div>
                <div class="fp-pe-preview-list" id="fp-pe-preview-list"></div>

                <div class="price-editor-actions">
                    <button id="fp-price-editor-cancel">Отмена</button>
                    <button id="fp-price-editor-apply">Применить</button>
                </div>
            </div>
        </div>
    `;
    $('body').append(popupHtml);

    const recalcPreview = () => {
        const mode = $('.fp-pe-mode.active').data('mode') || 'set';
        const v = parseFloat($('#fp-price-change-input').val());
        const round = $('#fp-pe-round').is(':checked');
        const mn = parseFloat($('#fp-pe-min').val());
        const mx = parseFloat($('#fp-pe-max').val());
        $('#fp-pe-unit').text((mode === 'pct_up' || mode === 'pct_down') ? '%' : '₽');

        const selected = $('.tc-item .lot-box input:checked').get();
        $('#fp-pe-sel-count').text(selected.length);
        const $list = $('#fp-pe-preview-list').empty();

        if (selected.length === 0) {
            $list.html('<div class="fp-pe-preview-empty">Лоты не выбраны - выберите лоты на странице.</div>');
            return;
        }

        selected.forEach((checkbox) => {
            const $lotLink = $(checkbox).closest('a.tc-item');
            const name = ($lotLink.find('.tc-desc-text').text().trim()) || 'Лот';
            const priceText = $lotLink.find('.tc-price').first().text().replace(/\s+/g, ' ').trim();
            const m = priceText.match(/([\d.,]+)/);
            const current = m ? parseFloat(m[1].replace(',', '.')) : NaN;

            let out = computeNewPrice(current, mode, v, round, mn, mx);
            const curStr = isNaN(current) ? '-' : current;
            const outStr = isNaN(out) ? (isNaN(current) ? '-' : current) : out;
            const changed = !isNaN(current) && !isNaN(out) && out !== current;

            const row = $(`
                <div class="fp-pe-preview-row">
                    <span class="fp-pe-preview-name"></span>
                    <span class="fp-pe-preview-prices">
                        <span class="fp-pe-old">${curStr} ₽</span>
                        <span class="fp-pe-arrow">→</span>
                        <b class="fp-pe-new ${changed ? 'fp-pe-new-changed' : ''}">${outStr} ₽</b>
                    </span>
                </div>
            `);
            row.find('.fp-pe-preview-name').text(name);
            $list.append(row);
        });
    };
    // Allow the open handler to refresh previews against the current selection.
    window.refreshPriceEditorPreviews = recalcPreview;

    $('#fp-price-editor-overlay').on('click', '.fp-pe-mode', function () {
        $('.fp-pe-mode').removeClass('active');
        $(this).addClass('active');
        recalcPreview();
    });
    $('#fp-price-editor-overlay').on('input', '#fp-price-change-input, #fp-pe-min, #fp-pe-max', recalcPreview);
    $('#fp-price-editor-overlay').on('change', '#fp-pe-round', recalcPreview);

    $('#fp-price-editor-overlay').on('click', function(e) {
        if ($(e.target).is('#fp-price-editor-overlay')) $(this).fadeOut(200);
    });
    $('#fp-price-editor-cancel, #fp-price-editor-close').on('click', function() {
        $('#fp-price-editor-overlay').fadeOut(200);
    });
    recalcPreview();
}

// Shared price math for editor + preview.
function computeNewPrice(current, mode, value, round, min, max) {
    if (isNaN(value)) return NaN;
    let np;
    switch (mode) {
        case 'set':      np = value; break;
        case 'add':      np = current + value; break;
        case 'sub':      np = current - value; break;
        case 'pct_up':   np = current * (1 + value / 100); break;
        case 'pct_down': np = current * (1 - value / 100); break;
        default:         np = value;
    }
    np = Math.max(0, np);
    if (!isNaN(min)) np = Math.max(min, np);
    if (!isNaN(max)) np = Math.min(max, np);
    return round ? Math.round(np) : Math.round(np * 100) / 100;
}

async function showReactivationPopup() {
    let { foxenDeactivatedLots = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenDeactivatedLots');

    // FIX 2.8.8 (№6): синхронизация со статусом на странице. Если лот, который мы
    // когда-то отключали через расширение, сейчас ВИДЕН на странице и АКТИВЕН
    // (строка .tc-item без класса .warning) - значит пользователь включил его сам
    // на FunPay. Убираем такой лот из списка отключённых, чтобы он не висел в меню.
    const activeOnPage = new Set();
    document.querySelectorAll('a.tc-item[data-offer], .tc-item[data-offer]').forEach(el => {
        const oid = el.getAttribute('data-offer');
        if (oid && !el.classList.contains('warning')) activeOnPage.add(String(oid));
    });
    const cleaned = foxenDeactivatedLots.filter(l => !(l && activeOnPage.has(String(l.offerId))));
    if (cleaned.length !== foxenDeactivatedLots.length) {
        foxenDeactivatedLots = cleaned;
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenDeactivatedLots: cleaned });
    }

    const list = $('.fp-reactivate-list');
    list.empty();

    // Собираем: отключённые через расширение + все неактивные (.warning) на странице.
    const merged = new Map(); // offerId -> { offerId, nodeId, name, deactivatedAt }

    foxenDeactivatedLots.forEach(lot => {
        if (lot && lot.offerId != null) merged.set(String(lot.offerId), { ...lot });
    });

    document.querySelectorAll('a.tc-item.warning[data-offer], .tc-item.warning[data-offer]').forEach(el => {
        const offerId = el.getAttribute('data-offer');
        if (!offerId) return;
        const href = el.getAttribute('href') || '';
        const nodeMatch = href.match(/[?&]node=(\d+)/);
        const nodeId = nodeMatch ? nodeMatch[1] : (el.getAttribute('data-node') || '');
        const name = (el.querySelector('.tc-desc-text')?.textContent || '').trim() || ('Лот #' + offerId);
        if (!merged.has(String(offerId))) {
            merged.set(String(offerId), { offerId, nodeId, name, deactivatedAt: null });
        } else {
            const ex = merged.get(String(offerId));
            if (!ex.name) ex.name = name;
            if (!ex.nodeId) ex.nodeId = nodeId;
        }
    });

    const items = Array.from(merged.values());

    if (items.length === 0) {
        list.html('<li style="text-align:center; color:#888;">Пока нет отключенных лотов</li>');
    } else {
        items.sort((a, b) => (b.deactivatedAt || 0) - (a.deactivatedAt || 0));
        items.forEach(lot => {
            const dateLine = lot.deactivatedAt
                ? `Отключен: ${new Date(lot.deactivatedAt).toLocaleString()}`
                : 'Неактивен на FunPay';
            const itemHtml = `
                <li class="fp-reactivate-item" data-offer-id="${lot.offerId}" data-node-id="${lot.nodeId || ''}">
                    <div class="fp-reactivate-info">
                        <div class="name">${lot.name}</div>
                        <div class="date">${dateLine}</div>
                    </div>
                    <button class="fp-reactivate-btn">Включить</button>
                </li>
            `;
            list.append(itemHtml);
        });
    }

    // центрируем (overlay - flex-контейнер; fadeIn ставил display:block и окно
    // уезжало в левый верхний угол).
    $('#fp-reactivate-popup-overlay').css('display', 'flex').hide().fadeIn(200);
}

// =========================================================================
// Foxen: Предупреждение и массовое удаление неактивных лотов
// =========================================================================
function getFunPayCsrfToken() {
    try {
        const appDataString = document.body.getAttribute('data-app-data');
        if (appDataString) {
            const appData = JSON.parse(appDataString);
            if (appData && appData['csrf-token']) return appData['csrf-token'];
        }
    } catch (_) {}
    try {
        const meta = document.querySelector('meta[name="csrf-token"]');
        if (meta && meta.content) return meta.content;
    } catch (_) {}
    return null;
}

function showDeleteInactiveWarningModal(inactiveLots) {
    $('#foxen-delete-warning-modal-overlay').remove();

    const count = inactiveLots.length;
    const modalHtml = `
        <div class="fp-reactivate-popup-overlay" id="foxen-delete-warning-modal-overlay" style="display:flex; z-index:2147483640;">
            <div class="foxen-delete-warning-box">
                <div class="foxen-delete-warning-icon">
                    <span class="material-symbols-rounded">delete_sweep</span>
                </div>
                <div class="foxen-delete-warning-content">
                    <h3 class="foxen-delete-warning-title">Удаление неактивных лотов</h3>
                    <p class="foxen-delete-warning-desc">
                        Вы действительно хотите безвозвратно удалить все неактивные предложения (<b class="foxen-delete-count">${count}</b> шт.)?
                        <br>
                        <span class="foxen-delete-sub-warning">Это действие необратимо и лоты будут полностью удалены.</span>
                    </p>
                </div>
                <div class="foxen-delete-warning-actions">
                    <button type="button" class="fp-header-action-btn" id="foxen-cancel-delete-warning-btn">
                        <span class="material-symbols-rounded" style="font-size:18px;">close</span>
                        <span>Отмена</span>
                    </button>
                    <button type="button" class="fp-header-action-btn fp-btn-danger" id="foxen-confirm-delete-warning-btn">
                        <span class="material-symbols-rounded" style="font-size:18px;">delete_forever</span>
                        <span>Удалить (${count})</span>
                    </button>
                </div>
            </div>
        </div>
    `;

    $('body').append(modalHtml);

    const $overlay = $('#foxen-delete-warning-modal-overlay');
    const $confirmBtn = $overlay.find('#foxen-confirm-delete-warning-btn');
    const $cancelBtn = $overlay.find('#foxen-cancel-delete-warning-btn');

    $cancelBtn.on('click', () => $overlay.fadeOut(150, () => $overlay.remove()));
    $overlay.on('click', (e) => {
        if ($(e.target).is('#foxen-delete-warning-modal-overlay')) {
            $overlay.fadeOut(150, () => $overlay.remove());
        }
    });

    $confirmBtn.on('click', async function() {
        $confirmBtn.prop('disabled', true).addClass('loading').html('<span class="material-symbols-rounded" style="font-size:18px;">progress_activity</span><span>Удаление...</span>');
        $cancelBtn.prop('disabled', true).hide();

        const csrfToken = getFunPayCsrfToken();
        if (!csrfToken) {
            $overlay.remove();
            if (typeof showNotification === 'function') {
                showNotification('Ошибка: не удалось получить CSRF-токен', true);
            }
            return;
        }

        let successCount = 0;
        let errorCount = 0;

        for (let i = 0; i < inactiveLots.length; i++) {
            const item = inactiveLots[i];
            $confirmBtn.html(`<span class="material-symbols-rounded" style="font-size:18px;">progress_activity</span><span>Удаление ${i + 1}/${count}...</span>`);
            try {
                const formData = new URLSearchParams({
                    'csrf_token': csrfToken,
                    'offer_id': item.offerId,
                    'location': 'offer',
                    'deleted': '1'
                });

                const response = await fetch("https://funpay.com/lots/offerSave", {
                    method: "POST",
                    headers: {
                        "X-Requested-With": "XMLHttpRequest",
                        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
                    },
                    body: formData
                });

                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const result = await response.json();
                if (result && (result.error === 0 || result.error === false || typeof result.error === 'undefined') && result.done !== false) {
                    successCount++;
                    item.$el.fadeOut(250, function() {
                        $(this).remove();
                        const remaining = $('.fxn-inactive-lots-table .tc-item').length;
                        if (remaining === 0) {
                            $('.fxn-inactive-lots-separator').remove();
                            $('.fxn-inactive-lots-table').remove();
                        }
                    });
                } else {
                    errorCount++;
                }
            } catch (err) {
                console.warn('[Foxen] Ошибка удаления лота #' + item.offerId, err);
                errorCount++;
            }
            await new Promise(r => setTimeout(r, 60));
        }

        try {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            const { foxenDeactivatedLots = [] } = await extApi.storage.local.get('foxenDeactivatedLots');
            const deletedSet = new Set(inactiveLots.map(l => String(l.offerId)));
            const updatedDeactivated = foxenDeactivatedLots.filter(l => !deletedSet.has(String(l.offerId)));
            await extApi.storage.local.set({ foxenDeactivatedLots: updatedDeactivated });
        } catch (_) {}

        $overlay.fadeOut(150, () => $overlay.remove());

        if (typeof showNotification === 'function') {
            if (errorCount === 0) {
                showNotification(`Успешно удалено неактивных лотов: ${successCount}`);
            } else {
                showNotification(`Удалено лотов: ${successCount}, ошибок: ${errorCount}`, true);
            }
        }
    });
}

// =========================================================================
// Foxen: Разделение неактивных предложений на отдельный блок с разделителем
// =========================================================================
let _fxnSeparatingLots = false;

async function separateInactiveLots() {
    if (_fxnSeparatingLots) return;
    _fxnSeparatingLots = true;
    try {
        const extApi = typeof browser !== 'undefined' ? browser : chrome;
        const res = await extApi.storage.local.get('separateInactiveLots');
        const isEnabled = res.separateInactiveLots !== false;

        const tables = document.querySelectorAll('.tc.showcase-table:not(.fxn-inactive-lots-table), .tc.table-hover:not(.fxn-inactive-lots-table)');
        if (!tables.length) return;

        tables.forEach(table => {
            const allItems = Array.from(table.children).filter(el => el.classList && el.classList.contains('tc-item'));
            const inactiveItems = allItems.filter(el => el.classList.contains('warning'));
            const activeItems = allItems.filter(el => !el.classList.contains('warning'));

            let separator = table.nextElementSibling;
            let inactiveTable = null;
            if (separator && separator.classList.contains('fxn-inactive-lots-separator')) {
                inactiveTable = separator.nextElementSibling;
            } else {
                separator = null;
            }

            if (!isEnabled) {
                if (inactiveTable && inactiveTable.classList.contains('fxn-inactive-lots-table')) {
                    const itemsToRestore = Array.from(inactiveTable.querySelectorAll('.tc-item'));
                    itemsToRestore.forEach(item => table.appendChild(item));
                    separator?.remove();
                    inactiveTable.remove();
                }
                return;
            }

            if (inactiveItems.length === 0) {
                if (inactiveTable && inactiveTable.classList.contains('fxn-inactive-lots-table')) {
                    const restoredItems = Array.from(inactiveTable.children).filter(el => el.classList && el.classList.contains('tc-item') && !el.classList.contains('warning'));
                    restoredItems.forEach(item => table.appendChild(item));

                    const remainingInactive = inactiveTable.querySelectorAll('.tc-item.warning').length;
                    if (remainingInactive === 0) {
                        separator?.remove();
                        inactiveTable.remove();
                    }
                }
                return;
            }

            if (activeItems.length > 0) {
                if (!inactiveTable || !inactiveTable.classList.contains('fxn-inactive-lots-table')) {
                    separator = document.createElement('div');
                    separator.className = 'fxn-inactive-lots-separator';
                    separator.innerHTML = `
                        <div class="fxn-inactive-line-left" style="flex:1;height:1.5px;background:linear-gradient(to left, rgba(255,255,255,0.45), rgba(255,255,255,0) 100%);box-shadow:0 1px 2px rgba(0,0,0,0.35);"></div>
                        <span class="fxn-inactive-title" style="color:rgba(255,255,255,0.72);font-size:12.5px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap;padding:0 16px;text-shadow:0 1px 4px rgba(0,0,0,0.7);">Неактивные предложения</span>
                        <div class="fxn-inactive-line-right" style="flex:1;height:1.5px;background:linear-gradient(to right, rgba(255,255,255,0.45), rgba(255,255,255,0) 100%);box-shadow:0 1px 2px rgba(0,0,0,0.35);"></div>
                    `;

                    inactiveTable = document.createElement('div');
                    inactiveTable.className = table.className + ' fxn-inactive-lots-table';
                    if (table.hasAttribute('data-section-type')) {
                        inactiveTable.setAttribute('data-section-type', table.getAttribute('data-section-type'));
                    }

                    const header = table.querySelector('.tc-header');
                    if (header) {
                        const clonedHeader = header.cloneNode(true);
                        clonedHeader.querySelectorAll('.sort').forEach(s => s.classList.remove('desc', 'asc'));
                        inactiveTable.appendChild(clonedHeader);
                    }

                    table.after(separator);
                    separator.after(inactiveTable);
                }

                // Перемещаем неактивные лоты во второй блок
                inactiveItems.forEach(item => {
                    inactiveTable.appendChild(item);
                });
            }
        });
    } catch (e) {
        console.warn('[Foxen] Ошибка разделения неактивных предложений:', e);
    } finally {
        _fxnSeparatingLots = false;
    }
}

window.separateInactiveLots = separateInactiveLots;

// Запуск при загрузке DOM и реакция на изменения
(function initInactiveLotsSeparation() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(separateInactiveLots, 50));
    } else {
        setTimeout(separateInactiveLots, 50);
    }

    try {
        const extApi = typeof browser !== 'undefined' ? browser : chrome;
        extApi.storage?.onChanged?.addListener((changes, area) => {
            if (area === 'local' && changes.separateInactiveLots) {
                separateInactiveLots();
            }
        });
    } catch (_) {}

    // Следим за изменениями таблицы лотов (поднятие, восстановление, переключение)
    let _observerTimer = null;
    const observer = new MutationObserver((mutations) => {
        if (_fxnSeparatingLots) return;
        let shouldCheck = false;
        for (const m of mutations) {
            if (m.type === 'childList' && (m.addedNodes.length > 0 || m.removedNodes.length > 0)) {
                for (const node of m.addedNodes) {
                    if (node.nodeType === 1 && (node.classList?.contains('tc-item') || node.querySelector?.('.tc-item'))) {
                        shouldCheck = true;
                        break;
                    }
                }
            }
            if (shouldCheck) break;
        }
        if (shouldCheck) {
            clearTimeout(_observerTimer);
            _observerTimer = setTimeout(separateInactiveLots, 150);
        }
    });

    const targetNode = document.getElementById('content') || document.body;
    if (targetNode) {
        observer.observe(targetNode, { childList: true, subtree: true });
    }
})();