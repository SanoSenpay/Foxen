// content/features/auto_delivery.js - Apple Liquid Glass Auto-Delivery Manager

(function () {
    'use strict';

    const ITEM_CHAR_LIMIT = 140;

    const ICONS = {
        layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 16.5 9 5 9-5"/></svg>',
        plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
        list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
        copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'
    };

    function getStorageLocal() {
        try {
            return (typeof browser !== 'undefined' ? browser : chrome)?.storage?.local || null;
        } catch (_) {
            return null;
        }
    }

    function syncBodyModalFlag() {
        const anyOpen = Boolean(document.querySelector('.fxn-ad-overlay.is-open'));
        document.body.classList.toggle('fxn-ad-modal-open', anyOpen);
    }

    function openOverlay(overlayEl) {
        if (!overlayEl) return;
        overlayEl.classList.add('is-open');
        syncBodyModalFlag();
    }

    function closeOverlay(overlayEl) {
        if (!overlayEl) return;
        overlayEl.classList.remove('is-open');
        syncBodyModalFlag();
    }

    function createAdvancedManagerModal() {
        let managerOverlay = document.getElementById('foxen-ad-manager-overlay');
        if (managerOverlay) return managerOverlay;

        managerOverlay = createElement('div', {
            id: 'foxen-ad-manager-overlay',
            class: 'fxn-ad-overlay'
        });
        managerOverlay.innerHTML = `
            <div id="foxen-ad-manager-popup" class="fxn-ad-dialog" role="dialog" aria-modal="true" aria-labelledby="ad-manager-title">
                <div class="ad-manager-popup-header">
                    <div class="ad-manager-title-group">
                        <span class="ad-manager-icon-box">${ICONS.layers}</span>
                        <h3 id="ad-manager-title">Менеджер товаров</h3>
                        <span id="ad-item-count" class="ad-count-pill">Товаров: 0</span>
                    </div>
                    <button type="button" class="ad-close-btn" id="ad-manager-close-btn" title="Закрыть (Esc)" aria-label="Закрыть">${ICONS.close}</button>
                </div>
                <div class="ad-manager-popup-body">
                    <div class="ad-manager-toolbar">
                        <div class="ad-toolbar-group">
                            <button type="button" id="ad-add-item-btn" class="ad-tb-btn is-accent">${ICONS.plus}<span>Добавить</span></button>
                            <button type="button" id="ad-mass-add-btn" class="ad-tb-btn">${ICONS.list}<span>Массово</span></button>
                            <button type="button" id="ad-duplicate-btn" class="ad-tb-btn">${ICONS.copy}<span>Дублировать</span></button>
                        </div>
                        <button type="button" id="ad-clear-all-btn" class="ad-tb-btn is-danger" disabled>${ICONS.trash}<span>Очистить</span></button>
                    </div>
                    <div class="ad-items-scroll">
                        <div class="ad-items-list" id="ad-items-list-popup"></div>
                        <div class="fxn-ad-empty" id="ad-empty-state">
                            <span class="fxn-ad-empty-icon">${ICONS.layers}</span>
                            <div class="fxn-ad-empty-title">Список товаров пуст</div>
                            <div class="fxn-ad-empty-desc">Добавьте позиции по одной или вставьте сразу списком</div>
                            <div class="fxn-ad-empty-actions">
                                <button type="button" class="ad-tb-btn is-accent" data-ad-empty-action="add">${ICONS.plus}<span>Добавить товар</span></button>
                                <button type="button" class="ad-tb-btn" data-ad-empty-action="mass">${ICONS.list}<span>Вставить списком</span></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="ad-manager-popup-footer">
                    <button type="button" id="ad-manager-cancel-btn" class="ad-foot-btn is-ghost">Отмена</button>
                    <button type="button" id="ad-manager-save-btn" class="ad-foot-btn is-primary">Сохранить и закрыть</button>
                </div>
            </div>
        `;
        document.body.appendChild(managerOverlay);

        const massAddOverlay = createElement('div', {
            id: 'ad-mass-add-overlay',
            class: 'fxn-ad-overlay fxn-ad-sub-overlay'
        });
        massAddOverlay.innerHTML = `
            <div id="ad-mass-add-popup" class="foxen-ad-popup" role="dialog" aria-modal="true" aria-labelledby="ad-mass-add-title">
                <div class="ad-manager-popup-header">
                    <h4 id="ad-mass-add-title">Массовое добавление</h4>
                    <button type="button" class="ad-close-btn" id="ad-mass-add-close" title="Закрыть" aria-label="Закрыть">${ICONS.close}</button>
                </div>
                <div class="foxen-ad-popup-body">
                    <p class="foxen-ad-popup-desc">Вставьте список товаров — каждая строка станет отдельной позицией автовыдачи.</p>
                    <textarea id="ad-mass-add-textarea" class="fxn-ad-field" rows="7" placeholder="Товар 1&#10;Товар 2&#10;Товар 3"></textarea>
                </div>
                <div class="popup-actions">
                    <button type="button" id="ad-mass-add-cancel" class="ad-foot-btn is-ghost">Отмена</button>
                    <button type="button" id="ad-mass-add-confirm" class="ad-foot-btn is-primary">Добавить</button>
                </div>
            </div>
        `;
        document.body.appendChild(massAddOverlay);

        const duplicateOverlay = createElement('div', {
            id: 'ad-duplicate-overlay',
            class: 'fxn-ad-overlay fxn-ad-sub-overlay'
        });
        duplicateOverlay.innerHTML = `
            <div id="ad-duplicate-popup" class="foxen-ad-popup" role="dialog" aria-modal="true" aria-labelledby="ad-duplicate-title">
                <div class="ad-manager-popup-header">
                    <h4 id="ad-duplicate-title">Дублирование товара</h4>
                    <button type="button" class="ad-close-btn" id="ad-duplicate-close" title="Закрыть" aria-label="Закрыть">${ICONS.close}</button>
                </div>
                <div class="foxen-ad-popup-body">
                    <p class="foxen-ad-popup-desc">Введите текст товара (можно многострочный) и количество копий.</p>
                    <textarea id="ad-duplicate-textarea" class="fxn-ad-field" rows="4" placeholder="Текст товара"></textarea>
                    <label class="fxn-ad-inline-label" for="ad-duplicate-amount">Количество копий</label>
                    <input type="number" id="ad-duplicate-amount" class="fxn-ad-field" min="1" max="500" value="10">
                </div>
                <div class="popup-actions">
                    <button type="button" id="ad-duplicate-cancel" class="ad-foot-btn is-ghost">Отмена</button>
                    <button type="button" id="ad-duplicate-confirm" class="ad-foot-btn is-primary">Создать</button>
                </div>
            </div>
        `;
        document.body.appendChild(duplicateOverlay);

        return managerOverlay;
    }

    async function initializeAutoDeliveryManager() {
        if (document.getElementById('ad-manager-placeholder')) return;

        const autoDeliveryBox = document.querySelector('.auto-delivery-box');
        const secretsTextarea = autoDeliveryBox?.querySelector('textarea.textarea-lot-secrets');
        const amountInput = document.querySelector('input[name="amount"]');
        if (!autoDeliveryBox || !secretsTextarea || !amountInput) return;

        // 1. Встраиваемая карточка менеджера на странице редактирования лота
        const placeholder = createElement('div', { id: 'ad-manager-placeholder' });
        placeholder.innerHTML = `
            <div class="ad-placeholder-info">
                <span class="ad-manager-icon-box is-sm">${ICONS.layers}</span>
                <div class="ad-placeholder-text">
                    <span class="ad-placeholder-title">Менеджер автовыдачи</span>
                    <span id="ad-item-count-display" class="ad-placeholder-count">Загружено товаров: 0</span>
                </div>
            </div>
            <div class="ad-controls-wrapper">
                <button type="button" id="ad-open-manager-btn" class="ad-foot-btn is-primary">Управлять товарами</button>
                <label id="ad-legacy-mode-toggle" class="foxen-chat-toggle fp-tooltip-host" data-fp-tooltip="Включить стандартный текстовый режим автовыдачи">
                    <input type="checkbox" id="ad-legacy-mode-checkbox">
                    <span class="foxen-chat-toggle-slider">
                        <span class="material-icons">edit_document</span>
                    </span>
                </label>
            </div>
            <div id="ad-reload-notice" style="display: none;">Перезагрузите страницу, чтобы снова включить улучшенный менеджер.</div>
        `;

        const originalHelpBlock = secretsTextarea.nextElementSibling;
        if (originalHelpBlock) originalHelpBlock.style.display = 'none';
        autoDeliveryBox.appendChild(placeholder);

        const openBtn = document.getElementById('ad-open-manager-btn');
        const toggle = document.getElementById('ad-legacy-mode-checkbox');
        const reloadNotice = document.getElementById('ad-reload-notice');
        const countDisplay = document.getElementById('ad-item-count-display');

        // 2. Инициализация модальных окон (один раз)
        let managerBound = false;
        let managerOverlay = null;

        const bindManagerOnce = () => {
            if (managerBound) return;
            managerBound = true;

            managerOverlay = createAdvancedManagerModal();
            const massAddOverlay = document.getElementById('ad-mass-add-overlay');
            const duplicateOverlay = document.getElementById('ad-duplicate-overlay');

            const popupItemList = managerOverlay.querySelector('#ad-items-list-popup');
            const popupItemCount = managerOverlay.querySelector('#ad-item-count');
            const emptyState = managerOverlay.querySelector('#ad-empty-state');
            const clearAllBtn = managerOverlay.querySelector('#ad-clear-all-btn');

            const updateItemCount = () => {
                const rows = Array.from(popupItemList.children);
                const count = rows.length;
                popupItemCount.textContent = `Товаров: ${count}`;
                if (clearAllBtn) clearAllBtn.disabled = count === 0;
                if (emptyState) emptyState.style.display = count === 0 ? 'flex' : 'none';
                popupItemList.style.display = count === 0 ? 'none' : 'flex';
                rows.forEach((row, idx) => {
                    const numEl = row.querySelector('.ad-item-index');
                    if (numEl) numEl.textContent = `#${idx + 1}`;
                });
            };

            const updateCharCounter = (inputEl, counterEl) => {
                const len = inputEl.value.replace(/\n/g, '\\n').length;
                counterEl.textContent = `${len}/${ITEM_CHAR_LIMIT}`;
                counterEl.classList.toggle('limit-exceeded', len > ITEM_CHAR_LIMIT);
            };

            const createItemRow = (content = '', shouldFocus = false) => {
                const row = createElement('div', { class: 'ad-item-row' });
                const indexBadge = createElement('span', { class: 'ad-item-index' }, {}, '#1');
                const input = createElement('textarea', {
                    class: 'ad-item-input',
                    rows: '1',
                    placeholder: 'Данные товара (ключ, login:password или инструкция)'
                });
                input.value = content;
                const autoResize = () => {
                    input.style.height = 'auto';
                    input.style.height = `${Math.max(40, input.scrollHeight)}px`;
                };
                const counter = createElement('span', { class: 'ad-char-counter' });
                const removeBtn = createElement('button', {
                    type: 'button',
                    class: 'ad-remove-item-btn',
                    title: 'Удалить позицию',
                    'aria-label': 'Удалить позицию'
                }, {}, ICONS.trash);

                input.addEventListener('input', () => {
                    autoResize();
                    updateCharCounter(input, counter);
                });
                removeBtn.addEventListener('click', () => {
                    row.remove();
                    updateItemCount();
                });

                const controls = createElement('div', { class: 'ad-item-controls' });
                controls.append(counter, removeBtn);
                row.append(indexBadge, input, controls);
                popupItemList.appendChild(row);
                autoResize();
                updateCharCounter(input, counter);
                if (shouldFocus) {
                    requestAnimationFrame(() => input.focus());
                }
            };

            const populatePopupFromOriginal = () => {
                popupItemList.innerHTML = '';
                const rawValue = secretsTextarea.value.trim();
                if (rawValue) {
                    const items = rawValue.split('\n').filter(line => line.trim() !== '');
                    items.forEach(item => createItemRow(item.replace(/\\n/g, '\n')));
                }
                updateItemCount();
            };

            const closeWithoutSaving = () => {
                closeOverlay(massAddOverlay);
                closeOverlay(duplicateOverlay);
                closeOverlay(managerOverlay);
            };

            const saveAndCloseManager = () => {
                const itemInputs = popupItemList.querySelectorAll('.ad-item-input');
                const values = Array.from(itemInputs)
                    .map(input => input.value.replace(/\n/g, '\\n'));
                secretsTextarea.value = values.join('\n');
                amountInput.value = values.length;
                countDisplay.textContent = `Загружено товаров: ${values.length}`;
                secretsTextarea.dispatchEvent(new Event('input', { bubbles: true }));
                closeWithoutSaving();
                if (typeof showNotification === 'function') {
                    showNotification('Товары обновлены. Не забудьте сохранить сам лот.', false);
                }
            };

            openBtn.addEventListener('click', () => {
                populatePopupFromOriginal();
                openOverlay(managerOverlay);
            });

            managerOverlay.addEventListener('click', (e) => {
                if (e.target === managerOverlay) closeWithoutSaving();
            });
            massAddOverlay.addEventListener('click', (e) => {
                if (e.target === massAddOverlay) closeOverlay(massAddOverlay);
            });
            duplicateOverlay.addEventListener('click', (e) => {
                if (e.target === duplicateOverlay) closeOverlay(duplicateOverlay);
            });

            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (duplicateOverlay.classList.contains('is-open')) {
                    closeOverlay(duplicateOverlay);
                } else if (massAddOverlay.classList.contains('is-open')) {
                    closeOverlay(massAddOverlay);
                } else if (managerOverlay.classList.contains('is-open')) {
                    closeWithoutSaving();
                }
            });

            const addSingleItem = () => {
                createItemRow('', true);
                updateItemCount();
            };

            managerOverlay.querySelector('#ad-add-item-btn').addEventListener('click', addSingleItem);
            managerOverlay.querySelector('[data-ad-empty-action="add"]')?.addEventListener('click', addSingleItem);
            managerOverlay.querySelector('[data-ad-empty-action="mass"]')?.addEventListener('click', () => openOverlay(massAddOverlay));

            managerOverlay.querySelector('#ad-manager-close-btn').addEventListener('click', closeWithoutSaving);
            managerOverlay.querySelector('#ad-manager-save-btn').addEventListener('click', saveAndCloseManager);
            managerOverlay.querySelector('#ad-manager-cancel-btn').addEventListener('click', closeWithoutSaving);

            clearAllBtn.addEventListener('click', () => {
                if (!popupItemList.children.length) return;
                if (confirm('Удалить все товары из списка?')) {
                    popupItemList.innerHTML = '';
                    updateItemCount();
                }
            });

            // Массовое добавление
            managerOverlay.querySelector('#ad-mass-add-btn').addEventListener('click', () => {
                openOverlay(massAddOverlay);
                requestAnimationFrame(() => document.getElementById('ad-mass-add-textarea')?.focus());
            });
            document.getElementById('ad-mass-add-close')?.addEventListener('click', () => closeOverlay(massAddOverlay));
            document.getElementById('ad-mass-add-cancel')?.addEventListener('click', () => closeOverlay(massAddOverlay));
            document.getElementById('ad-mass-add-confirm')?.addEventListener('click', () => {
                const textarea = document.getElementById('ad-mass-add-textarea');
                const lines = textarea.value.trim().split('\n').map(s => s.trim()).filter(Boolean);
                lines.forEach(line => createItemRow(line));
                updateItemCount();
                textarea.value = '';
                closeOverlay(massAddOverlay);
            });

            // Дублирование товара
            managerOverlay.querySelector('#ad-duplicate-btn').addEventListener('click', () => {
                openOverlay(duplicateOverlay);
                requestAnimationFrame(() => document.getElementById('ad-duplicate-textarea')?.focus());
            });
            document.getElementById('ad-duplicate-close')?.addEventListener('click', () => closeOverlay(duplicateOverlay));
            document.getElementById('ad-duplicate-cancel')?.addEventListener('click', () => closeOverlay(duplicateOverlay));
            document.getElementById('ad-duplicate-confirm')?.addEventListener('click', () => {
                const textarea = document.getElementById('ad-duplicate-textarea');
                const amountEl = document.getElementById('ad-duplicate-amount');
                const amount = parseInt(amountEl?.value || '0', 10);
                if (textarea.value && amount > 0) {
                    const safeAmount = Math.min(500, amount);
                    for (let i = 0; i < safeAmount; i++) createItemRow(textarea.value);
                    updateItemCount();
                }
                textarea.value = '';
                closeOverlay(duplicateOverlay);
            });
        };

        const applyMode = (isLegacy) => {
            toggle.checked = isLegacy;
            placeholder.classList.toggle('is-legacy', isLegacy);
            if (isLegacy) {
                secretsTextarea.style.display = 'block';
                openBtn.style.display = 'none';
                countDisplay.style.display = 'block';
                reloadNotice.style.display = 'none';
            } else {
                bindManagerOnce();
                secretsTextarea.style.display = 'none';
                openBtn.style.display = 'inline-flex';
                countDisplay.style.display = 'block';
                reloadNotice.style.display = 'none';
            }
        };

        toggle.addEventListener('change', async (e) => {
            const isLegacy = e.target.checked;
            const storage = getStorageLocal();
            if (storage) {
                await storage.set({ foxenLegacyADModeEnabled: isLegacy });
            }
            applyMode(isLegacy);
        });

        const storage = getStorageLocal();
        const stored = storage ? await storage.get('foxenLegacyADModeEnabled') : {};
        applyMode(Boolean(stored?.foxenLegacyADModeEnabled));

        const updateInitialCount = () => {
            const lines = secretsTextarea.value.trim().split('\n').filter(Boolean);
            countDisplay.textContent = `Загружено товаров: ${lines.length}`;
        };
        updateInitialCount();
        secretsTextarea.addEventListener('input', updateInitialCount);
    }

    // Сохраняем глобальную точку входа для совместимости с content_script.js
    window.initializeAutoDeliveryManager = initializeAutoDeliveryManager;
    window.createAdvancedManagerModal = createAdvancedManagerModal;
})();
