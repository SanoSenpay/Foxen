function initializeCalculatorLogic() {
    const calculator = document.querySelector('.calculator-container');
    if (!calculator || calculator.dataset.initialized) return;

    const display = calculator.querySelector('#calcDisplay');
    const keys = calculator.querySelector('.calculator-buttons');
    const operatorKeys = keys.querySelectorAll('[data-action="add"], [data-action="subtract"], [data-action="multiply"], [data-action="divide"]');

    const operatorSymbols = {
        add: '+',
        subtract: '−',
        multiply: '×',
        divide: '÷',
    };
    
    const state = {
        displayValue: '0',
        firstOperand: null,
        operator: null,
        waitingForSecondOperand: false,
    };

    // 3.0 FIX: при огромных числах дисплей раньше скроллился/обрезался - теперь
    // шрифт автоматически уменьшается по ширине (строка одна, высота фиксирована).
    const groupSep = /\B(?=(\d{3})+(?!\d))/g;
    let lastShown = null;
    function fitFont() {
        const box = display;
        let size = 64;
        box.style.fontSize = size + 'px';
        // уменьшаем, пока строка не влезет по ширине; обычно 0-3 итерации
        let guard = 0;
        while (box.scrollWidth > box.clientWidth && size > 14 && guard < 40) {
            size -= (size > 30 ? 4 : 2);
            box.style.fontSize = size + 'px';
            guard++;
        }
    }

    function updateDisplay() {
        const firstOperandFormatted = state.firstOperand !== null
            ? String(state.firstOperand).replace(groupSep, ' ')
            : '';
        const displayValueFormatted = state.displayValue.replace(groupSep, ' ');

        let textToShow;
        if (state.operator && !state.waitingForSecondOperand) {
            textToShow = `${firstOperandFormatted} ${operatorSymbols[state.operator]} ${displayValueFormatted}`;
        } else if (state.operator && state.waitingForSecondOperand) {
            textToShow = `${firstOperandFormatted} ${operatorSymbols[state.operator]}`;
        } else {
            textToShow = displayValueFormatted;
        }
        if (textToShow === lastShown) return; // ничего не изменилось - не трогаем DOM
        lastShown = textToShow;
        display.textContent = textToShow;
        fitFont();
    }

    function resetCalculator() {
        state.displayValue = '0';
        state.firstOperand = null;
        state.operator = null;
        state.waitingForSecondOperand = false;
        operatorKeys.forEach(key => key.classList.remove('is-depressed'));
        updateDisplay();
    }

    function inputDigit(digit) {
        if (state.waitingForSecondOperand) {
            state.displayValue = digit;
            state.waitingForSecondOperand = false;
        } else {
            state.displayValue = state.displayValue === '0' ? digit : state.displayValue + digit;
        }
    }

    function inputDecimal() {
        if (state.waitingForSecondOperand) {
            state.displayValue = '0.';
            state.waitingForSecondOperand = false;
            return;
        }
        if (!state.displayValue.includes('.')) {
            state.displayValue += '.';
        }
    }

    function handleOperator(nextOperator) {
        const inputValue = parseFloat(state.displayValue);

        if (state.operator && !state.waitingForSecondOperand) {
            const result = calculate(state.firstOperand, inputValue, state.operator);
            state.displayValue = fmtResult(result);
            state.firstOperand = result;
        } else {
            state.firstOperand = inputValue;
        }

        state.waitingForSecondOperand = true;
        state.operator = nextOperator;
    }

    function calculate(first, second, op) {
        if (op === 'add') return first + second;
        if (op === 'subtract') return first - second;
        if (op === 'multiply') return first * second;
        if (op === 'divide') return first / second;
        return second;
    }

    // 3.0: безопасно превращает результат в строку. Очень большие/маленькие числа
    // (которые раньше ломали дисплей) показываем в компактном виде, без мусорных нулей.
    function fmtResult(num) {
        if (!isFinite(num)) return 'Ошибка';
        const abs = Math.abs(num);
        if (abs !== 0 && (abs >= 1e15 || abs < 1e-7)) {
            return num.toExponential(6).replace(/\.?0+e/, 'e');
        }
        return `${parseFloat(num.toFixed(7))}`;
    }

    keys.addEventListener('click', (event) => {
        const { target } = event;
        if (!target.matches('button')) return;

        if (target.dataset.key) {
            inputDigit(target.dataset.key);
            updateDisplay();
            return;
        }
        if (target.dataset.action === 'decimal') {
            inputDecimal();
            updateDisplay();
            return;
        }
        if (target.dataset.action === 'clear') {
            resetCalculator();
            return;
        }

        if (target.dataset.action === 'add' || target.dataset.action === 'subtract' || target.dataset.action === 'multiply' || target.dataset.action === 'divide') {
            handleOperator(target.dataset.action);
            operatorKeys.forEach(key => key.classList.remove('is-depressed'));
            target.classList.add('is-depressed');
            updateDisplay();
            return;
        }

        if (target.dataset.action === 'calculate') {
            if (state.operator && !state.waitingForSecondOperand) {
                const result = calculate(state.firstOperand, parseFloat(state.displayValue), state.operator);
                state.displayValue = fmtResult(result);
                state.firstOperand = null;
                state.operator = null;
                state.waitingForSecondOperand = true;
                operatorKeys.forEach(key => key.classList.remove('is-depressed'));
                updateDisplay();
            }
            return;
        }
        
        if (target.dataset.action === 'toggle-sign') {
            state.displayValue = String(parseFloat(state.displayValue) * -1);
        }

        if (target.dataset.action === 'percentage') {
            state.displayValue = String(parseFloat(state.displayValue) / 100);
        }

        updateDisplay();
    });

    calculator.querySelectorAll('.fxn-calc-preset-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const fee = parseFloat(btn.dataset.fee) || 0;
            const current = parseFloat(state.displayValue) || 0;
            if (current !== 0) {
                const net = current * (1 - (fee / 100));
                state.displayValue = fmtResult(net);
                updateDisplay();
                if (typeof showNotification === 'function') {
                    showNotification(`Вычтена комиссия ${fee}%: чистыми ${state.displayValue} ₽`);
                }
            }
        });
    });

    resetCalculator();
    calculator.dataset.initialized = 'true';

    initializeCalcSubtabs();
}

// 3.0: подвкладки калькулятора (Обычный / Временной) + «временной» режим.
// Подаётся как калькулятор: никаких упоминаний ИИ в интерфейсе.
function initializeCalcSubtabs() {
    const page = document.querySelector('.foxen-page-content[data-page="calculator"]') || document.querySelector('.fxn-subtab-content[data-subtab-page="calculator"]');
    if (!page || page.dataset.subtabsInit) return;

    const tabs = page.querySelectorAll('.calc-subtab');
    const panes = page.querySelectorAll('.calc-pane');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const mode = tab.dataset.calcMode;
            tabs.forEach(t => t.classList.toggle('is-active', t === tab));
            panes.forEach(p => { p.hidden = p.dataset.calcPane !== mode; });
        });
    });

    const input = page.querySelector('#calcTimeInput');
    const btn = page.querySelector('#calcTimeBtn');
    const resultBox = page.querySelector('#calcTimeResult');
    if (btn && input && resultBox) {
        const run = async () => {
            const text = input.value.trim();
            if (!text) { input.focus(); return; }
            btn.disabled = true;
            resultBox.hidden = false;
            resultBox.classList.remove('is-error');
            resultBox.innerHTML = '<div class="calc-time-head"><span class="calc-time-loader"></span> Считаю</div>';
            try {
                const res = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({
                    action: 'getAIProcessedText',
                    text,
                    context: '',
                    myUsername: '',
                    type: 'time_calc'
                });
                if (res && res.success) {
                    resultBox.classList.remove('is-error');
                    resultBox.innerHTML =
                        '<div class="calc-time-head"><span class="material-symbols-rounded">schedule</span> Результат</div>' +
                        '<div class="calc-time-body"></div>';
                    resultBox.querySelector('.calc-time-body').textContent = res.data;
                } else {
                    resultBox.classList.add('is-error');
                    resultBox.innerHTML =
                        '<div class="calc-time-head"><span class="material-symbols-rounded">error</span> Ошибка</div>' +
                        '<div class="calc-time-body"></div>';
                    resultBox.querySelector('.calc-time-body').textContent =
                        (res && res.error) || 'Не удалось посчитать. Попробуйте ещё раз.';
                }
            } catch (e) {
                resultBox.classList.add('is-error');
                resultBox.innerHTML =
                    '<div class="calc-time-head"><span class="material-symbols-rounded">error</span> Ошибка</div>' +
                    '<div class="calc-time-body">Не удалось посчитать. Попробуйте ещё раз.</div>';
            } finally {
                btn.disabled = false;
            }
        };
        btn.addEventListener('click', run);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
        });
    }

    page.dataset.subtabsInit = 'true';
}


function initializeToolsPopup() {
    const popup = document.querySelector('.foxen-popup');
    if (!popup || popup.dataset.initialized === 'true') {
        return;
    }
    const closeBtn = popup.querySelector('.close-btn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            popup.classList.remove('active');
        });
    }
    const saveAllPopupSettings = async (silent = false) => {
        try {
            const selectedSound = document.querySelector('input[name="notificationSound"]:checked');
            
            // --- Считывание настроек авто-ответов ---
            const reviewTemplates = {
                '5': document.getElementById('fxn-review-5')?.value || '',
                '4': document.getElementById('fxn-review-4')?.value || '',
                '3': document.getElementById('fxn-review-3')?.value || '',
                '2': document.getElementById('fxn-review-2')?.value || '',
                '1': document.getElementById('fxn-review-1')?.value || ''
            };

            // helper: read attached images from a textarea (stored on dataset by the chip UI)
            const readImgs = (id) => {
                const el = document.getElementById(id);
                if (!el || !el.dataset.fxnImages) return [];
                try { return JSON.parse(el.dataset.fxnImages) || []; } catch (_) { return []; }
            };
            // helper: read the per-field send order (text→image vs image→text)
            const readOrder = (id) => {
                const el = document.getElementById(id);
                return (el && el.dataset.fxnSendOrder === 'image_first') ? 'image_first' : 'text_first';
            };
            const reviewTemplateImages = {
                '5': readImgs('fxn-review-5'), '4': readImgs('fxn-review-4'),
                '3': readImgs('fxn-review-3'), '2': readImgs('fxn-review-2'), '1': readImgs('fxn-review-1')
            };

            const sndSelect = document.getElementById('notificationSound');
            const soundVal = sndSelect ? sndSelect.value : (selectedSound ? selectedSound.value : 'default');

            const settingsToSave = {
                // Общие настройки
                showSalesStats: document.getElementById('showSalesStatsCheckbox')?.checked !== false,
                showFinanceStats: document.getElementById('showFinanceStatsCheckbox')?.checked !== false,
                hideBalance: document.getElementById('hideBalanceCheckbox')?.checked ?? false,
                viewSellersPromo: document.getElementById('viewSellersPromoCheckbox')?.checked !== false,
                notificationSound: soundVal,
                notificationVolume: (function(){ const v = document.getElementById('notificationVolume'); return v ? (parseInt(v.value,10)/100) : 1; })(),

                // Авто-поднятие
                autoBumpEnabled: document.getElementById('autoBumpEnabled')?.checked ?? false,
                autoBumpCooldown: parseInt(document.getElementById('autoBumpCooldown')?.value, 10) || 245,
                foxenSelectiveBumpEnabled: document.getElementById('selectiveBumpEnabled')?.checked ?? false,
                foxenBumpOnlyAutoDelivery: document.getElementById('bumpOnlyAutoDelivery')?.checked ?? false,
                foxenSmartBumpEnabled: document.getElementById('foxenSmartBumpEnabled')?.checked ?? false,

                // Авто-ответы
                autoReviewEnabled: document.getElementById('autoReviewEnabled')?.checked ?? false,
                reviewTemplates: reviewTemplates,
                reviewTemplateImages: reviewTemplateImages,
                greetingEnabled: document.getElementById('greetingEnabled')?.checked ?? false,
                greetingText: document.getElementById('greetingText')?.value || '',
                greetingImages: readImgs('greetingText'),
                greetingSendOrder: readOrder('greetingText'),
                keywordsEnabled: document.getElementById('keywordsEnabled')?.checked ?? false,

                // Торговля, чат & Identifier
                foxenIdentifierEnabled: document.getElementById('fxnIdentifierEnabled')?.checked !== false,
                foxenBuyerHistory:     document.getElementById('foxenBuyerHistory')?.checked !== false,
                foxenShowPaymentType:  document.getElementById('foxenShowPaymentType')?.checked !== false,
                foxenShowUnconfirmed:  document.getElementById('foxenShowUnconfirmed')?.checked !== false,
                foxenOrderTimer:       document.getElementById('foxenOrderTimer')?.checked !== false,
                foxenLotCopy:          document.getElementById('foxenLotCopy')?.checked !== false,
                foxenBuyerRatings:     document.getElementById('foxenBuyerRatings')?.checked !== false,
                foxenInlinePriceEditor:document.getElementById('foxenInlinePriceEditor')?.checked !== false,
                foxenSectionCommission:document.getElementById('foxenSectionCommission')?.checked !== false,
                foxenChatReply:        document.getElementById('foxenChatReply')?.checked !== false,
                foxenChatLotNotes:     document.getElementById('foxenChatLotNotes')?.checked !== false,
                foxenQuickLotSearch:   document.getElementById('foxenQuickLotSearch')?.checked !== false,

                // Экранные частицы
                foxenParticleEnabled:     document.getElementById('foxenParticleEnabled')?.classList.contains('on') || document.getElementById('foxenParticleEnabled')?.checked || false,
                foxenParticlePreset:      document.getElementById('foxenParticlePreset')?.value || 'snow',
                foxenParticleIntensity:   document.querySelector('#foxenParticleIntensityGroup .fxn-particle-pill.active')?.dataset.intensity || 'custom',
                foxenParticleStyle:       document.querySelector('#foxenParticleStyleGroup .fxn-particle-pill.active')?.dataset.style || 'warm',
                foxenParticleCount:       Number(document.getElementById('foxenParticleCount')?.value) || 40,
                foxenParticleWind:        document.getElementById('foxenParticleWind') ? Number(document.getElementById('foxenParticleWind').value) : 0.4,
                foxenParticleSpeed:       Number(document.getElementById('foxenParticleSpeed')?.value) || 1.0,
                foxenParticleBokeh:       document.getElementById('foxenParticleBokeh') ? Number(document.getElementById('foxenParticleBokeh').value) : 75,
                foxenParticleScale:       document.getElementById('foxenParticleScale') ? Number(document.getElementById('foxenParticleScale').value) : 1.0,
                foxenParticleOpacity:     document.getElementById('foxenParticleOpacity') ? Number(document.getElementById('foxenParticleOpacity').value) : 90,
                foxenParticleParallax:    document.getElementById('foxenParticleParallax') ? (document.getElementById('foxenParticleParallax').classList.contains('on') || !!document.getElementById('foxenParticleParallax').checked) : true,
                foxenParticleExtra:       document.getElementById('foxenParticleExtra') ? (document.getElementById('foxenParticleExtra').classList.contains('on') || !!document.getElementById('foxenParticleExtra').checked) : true,
                foxenParticleInteractive: document.getElementById('foxenParticleInteractive') ? (document.getElementById('foxenParticleInteractive').classList.contains('on') || !!document.getElementById('foxenParticleInteractive').checked) : true
            };

            // Extended autoresponder settings
            const existingAR = (await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenAutoReplies')).foxenAutoReplies || {};
            const arExtras = {
                ...existingAR,
                newOrderReplyEnabled:    document.getElementById('newOrderReplyEnabled')?.checked ?? false,
                newOrderReplyText:       document.getElementById('newOrderReplyText')?.value || '',
                newOrderReplyImages:     readImgs('newOrderReplyText'),
                newOrderReplySendOrder:  readOrder('newOrderReplyText'),
                orderConfirmReplyEnabled: document.getElementById('orderConfirmReplyEnabled')?.checked ?? false,
                orderConfirmReplyText:   document.getElementById('orderConfirmReplyText')?.value || '',
                orderConfirmReplyImages: readImgs('orderConfirmReplyText'),
                orderConfirmReplySendOrder: readOrder('orderConfirmReplyText'),
                typingDelay:             document.getElementById('typingDelay')?.checked ?? false,
                onlyNewChats:            document.getElementById('onlyNewChats')?.checked ?? false,
                ignoreSystemMessages:    document.getElementById('ignoreSystemMessages')?.checked ?? false,
                greetingCooldownDays:    parseFloat(document.getElementById('greetingCooldownDays')?.value || '0'),
            };
            chrome.storage.local.set({ foxenAutoReplies: arExtras });

            // Auto-restore/disable, review request template
            const reviewTpl = document.getElementById('reviewRequestTemplate')?.value || '';
            chrome.storage.local.set({
                foxenAutoRestoreEnabled: document.getElementById('fpAutoRestoreEnabled')?.checked ?? false,
                foxenAutoDisableEnabled: document.getElementById('fpAutoDisableEnabled')?.checked ?? false,
                foxenReviewRequestTemplate: reviewTpl
            });

            // Save review request template separately
            const rrTemplate = document.getElementById('fp-review-request-template')?.value?.trim();
            if (rrTemplate !== undefined) {
                const { foxenAutoReplies: curAR = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenAutoReplies');
                curAR.reviewRequestTemplate = rrTemplate;
                await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenAutoReplies: curAR });
            }

            settingsToSave.foxenDiscord = {
                enabled: document.getElementById('discordLogEnabled')?.checked ?? false,
                webhookUrl: document.getElementById('discordWebhookUrl')?.value?.trim() || '',
                pingEveryone: document.getElementById('discordPingEveryone')?.checked ?? false,
                pingHere: document.getElementById('discordPingHere')?.checked ?? false
            };
            
            await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set(settingsToSave);

            applyNotificationSound();

            if (settingsToSave.autoBumpEnabled) {
                chrome.runtime.sendMessage({ action: 'startAutoBump', cooldown: settingsToSave.autoBumpCooldown });
            } else {
                chrome.runtime.sendMessage({ action: 'stopAutoBump' });
            }
            
            // Перезапускаем мониторинг отзывов, если настройка изменилась
            if (typeof initializeAutoReview === 'function') {
                initializeAutoReview();
            }

            // 3.0: silent autosave must NOT close the menu or spam notifications.
            if (!silent) {
                popup.classList.remove('active');
                showNotification('Настройки сохранены!');
            }
        } catch (error) {
            console.error('Foxen: Ошибка при сохранении настроек:', error);
            if (!silent) showNotification('Ошибка при сохранении настроек.', true);
        }
    };

    const saveBtn = document.getElementById('saveSettings');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => saveAllPopupSettings(false));
    }

    // 3.0: GLOBAL AUTOSAVE. The save footer is removed; every change in the popup now persists
    // automatically (debounced). We listen at the popup root via delegation so dynamically
    // added controls are covered too.
    const popupRoot = document.querySelector('.foxen-popup');
    if (popupRoot && !popupRoot.dataset.fxnAutosave) {
        popupRoot.dataset.fxnAutosave = '1';
        let autosaveTimer = null;
        const queueAutosave = () => {
            if (!fxnExtAlive || fxnExtAlive()) {
                if (autosaveTimer) clearTimeout(autosaveTimer);
                autosaveTimer = setTimeout(() => { saveAllPopupSettings(true); }, 500);
            }
        };
        // 'change' covers checkboxes/radios/selects/color inputs; 'input' covers text/textarea/range.
        popupRoot.addEventListener('change', queueAutosave, true);
        popupRoot.addEventListener('input', queueAutosave, true);
        popupRoot.addEventListener('fxn-attachment-changed', queueAutosave, true);
    }
    
    const bgInfoToggle = document.getElementById('bgImageInfoToggle');
    if (bgInfoToggle) {
        bgInfoToggle.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            
            const content = document.getElementById('bgImageInfoContent');
            if (content) {
                const isVisible = content.style.display === 'block';
                content.style.display = isVisible ? 'none' : 'block';
            }
        });
    }

    const resetThemeBtn = document.getElementById('resetThemeBtn');
    if (resetThemeBtn) {
        resetThemeBtn.addEventListener('click', async () => {
            if (confirm('Вы уверены, что хотите сбросить все настройки темы и оформления?')) {
                await (typeof browser !== 'undefined' ? browser : chrome).storage.local.remove('foxenTheme');
                await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ enableRedesignedHomepage: true });
                applyCustomTheme();
                applyHeaderPosition();
                await updateThemePreview();
                showNotification('Настройки темы сброшены. Страница будет перезагружена.');
                setTimeout(() => window.location.reload(), 1500);
            }
        });
    }
    
    const resetCursorFxBtn = document.getElementById('resetCursorFxBtn');
    if (resetCursorFxBtn) {
        resetCursorFxBtn.addEventListener('click', async () => {
             if (confirm('Вы уверены, что хотите сбросить настройки эффектов курсора?')) {
                await (typeof browser !== 'undefined' ? browser : chrome).storage.local.remove('foxenCursorFx');
                await loadSavedSettings();
                showNotification('Настройки эффектов курсора сброшены.');
            }
        });
    }

    const configureBtn = document.getElementById('configureSelectiveBumpBtn');
    const modalOverlay = document.getElementById('autobump-category-modal-overlay');

    if (configureBtn && modalOverlay) {
        configureBtn.addEventListener('click', async () => {
            modalOverlay.style.display = 'flex';
            const listContainer = document.getElementById('autobump-category-list');
            if (listContainer) listContainer.innerHTML = '<div class="fp-import-loader"></div>';

            try {
                const response = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'getUserCategories' });
                if (!response.success) throw new Error(response.error);
                const categories = response.data;
                const { foxenSelectedBumpCategories = [] } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenSelectedBumpCategories');
                
                if (listContainer) {
                    if (categories && categories.length > 0) {
                        listContainer.innerHTML = categories.map(cat => `
                            <label class="autobump-category-item">
                                <input type="checkbox" data-id="${cat.id}" ${foxenSelectedBumpCategories.includes(cat.id) ? 'checked' : ''}>
                                <span>${cat.name}</span>
                            </label>
                        `).join('');
                    } else {
                        listContainer.innerHTML = '<div class="fp-import-empty">Не найдено категорий на вашем профиле.</div>';
                    }
                }
            } catch (error) {
                if (listContainer) listContainer.innerHTML = `<div class="fp-import-empty">Ошибка загрузки: ${error.message}</div>`;
            }
        });

        modalOverlay.querySelector('.foxen-modal-close')?.addEventListener('click', () => {
            modalOverlay.style.display = 'none';
        });
    }

    document.getElementById('autobump-select-all')?.addEventListener('click', () => {
        const firstVisibleCheckbox = document.querySelector('#autobump-category-list .autobump-category-item:not([style*="display: none"]) input');
        if (!firstVisibleCheckbox) return;
        const isChecked = !firstVisibleCheckbox.checked;
        document.querySelectorAll('#autobump-category-list input[type="checkbox"]').forEach(cb => {
            if (cb.closest('.autobump-category-item').style.display !== 'none') {
                cb.checked = isChecked;
            }
        });
    });

    document.getElementById('autobump-category-search')?.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        document.querySelectorAll('.autobump-category-item').forEach(item => {
            const name = item.querySelector('span')?.textContent.toLowerCase() || '';
            item.style.display = name.includes(query) ? 'flex' : 'none';
        });
    });

    document.getElementById('autobump-category-save')?.addEventListener('click', async () => {
        const selectedIds = Array.from(document.querySelectorAll('#autobump-category-list input:checked'))
                                .map(cb => cb.dataset.id);
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenSelectedBumpCategories: selectedIds });
        if (modalOverlay) modalOverlay.style.display = 'none';
        showNotification('Список категорий для поднятия сохранен!', false);
    });

    // --- Исключения авто-поднятия (только категории) ---
    const excludeBtn = document.getElementById('configureExcludedBumpBtn');
    const excludeOverlay = document.getElementById('autobump-exclude-modal-overlay');
    const escAttr = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const updateExcludedCountBadge = (cats) => {
        const badge = document.getElementById('fxnBumpExcludedCount');
        if (!badge) return;
        const c = Array.isArray(cats) ? cats.length : 0;
        badge.textContent = c ? `(исключено: ${c})` : '';
    };

    if (excludeBtn && excludeOverlay) {
        excludeBtn.addEventListener('click', async () => {
            excludeOverlay.style.display = 'flex';
            const listContainer = document.getElementById('autobump-exclude-list');
            if (listContainer) listContainer.innerHTML = '<div class="fp-import-loader"></div>';

            try {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                const response = await extApi.runtime.sendMessage({ action: 'getUserCategories' });
                if (!response?.success) throw new Error(response?.error || 'Ошибка загрузки');
                const categories = Array.isArray(response.data) ? response.data : [];
                const stored = await extApi.storage.local.get(['foxenExcludedBumpCategories']);
                const exclCats = new Set((stored.foxenExcludedBumpCategories || []).map(String));

                if (!listContainer) return;
                if (!categories.length) {
                    listContainer.innerHTML = '<div class="fp-import-empty">Не найдено категорий на вашем профиле.</div>';
                    return;
                }

                listContainer.innerHTML = categories.map(cat => {
                    const catId = String(cat.id || '');
                    const catName = cat.name || catId;
                    const lotCount = Array.isArray(cat.lots) ? cat.lots.length : 0;
                    return `
                        <label class="autobump-category-item" data-cat-name="${escAttr(catName.toLowerCase())}">
                            <input type="checkbox" data-id="${escAttr(catId)}" ${exclCats.has(catId) ? 'checked' : ''}>
                            <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escAttr(catName)}</span>
                            <span style="font-size:11px;color:var(--fxn-text-desc);flex-shrink:0;">(${lotCount} лотов)</span>
                        </label>
                    `;
                }).join('');
            } catch (error) {
                if (listContainer) listContainer.innerHTML = `<div class="fp-import-empty">Ошибка загрузки: ${escAttr(error.message)}</div>`;
            }
        });

        excludeOverlay.querySelector('.foxen-modal-close')?.addEventListener('click', () => {
            excludeOverlay.style.display = 'none';
        });
        excludeOverlay.addEventListener('click', (e) => {
            if (e.target === excludeOverlay) excludeOverlay.style.display = 'none';
        });
    }

    document.getElementById('autobump-exclude-clear')?.addEventListener('click', () => {
        document.querySelectorAll('#autobump-exclude-list input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });
    });

    document.getElementById('autobump-exclude-search')?.addEventListener('input', (e) => {
        const query = e.target.value.trim().toLowerCase();
        document.querySelectorAll('#autobump-exclude-list .autobump-category-item').forEach(item => {
            const name = item.dataset.catName || item.querySelector('span')?.textContent.toLowerCase() || '';
            item.style.display = (!query || name.includes(query)) ? 'flex' : 'none';
        });
    });

    document.getElementById('autobump-exclude-save')?.addEventListener('click', async () => {
        const excludedCats = Array.from(document.querySelectorAll('#autobump-exclude-list input[type="checkbox"]:checked'))
            .map(cb => cb.dataset.id)
            .filter(Boolean);
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({
            foxenExcludedBumpCategories: excludedCats,
            foxenExcludedBumpLots: []
        });
        updateExcludedCountBadge(excludedCats);
        if (excludeOverlay) excludeOverlay.style.display = 'none';
        showNotification(excludedCats.length ? `Исключено категорий: ${excludedCats.length}` : 'Список исключений очищен', false);
    });
    
    if (typeof renderCustomTemplatesList === 'function') renderCustomTemplatesList();
    if (typeof setupThemeCustomizationHandlers === 'function') setupThemeCustomizationHandlers();
    if (typeof updateThemePreview === 'function') updateThemePreview();
    if (typeof setupCursorFxHandlers === 'function') setupCursorFxHandlers();
    if (typeof renderAccountsList === 'function') renderAccountsList();
    
    if (typeof setupAccountManagementHandlers === 'function') setupAccountManagementHandlers();

    if (typeof setupTemplateSettingsHandlers === 'function') setupTemplateSettingsHandlers();
    if (typeof setupPopupNavigation === 'function') setupPopupNavigation();
    if (typeof initializeCalculatorLogic === 'function') initializeCalculatorLogic();
    if (typeof initializeNotes === 'function') initializeNotes();

    popup.dataset.initialized = 'true';
    console.log('Foxen Popup Initialized.');
}

function logToAutoBumpConsole(message) {
    const consoleEl = document.getElementById('autoBumpConsole');
    if(consoleEl) {
        const logEntry = document.createElement('p');
        logEntry.textContent = message;
        consoleEl.prepend(logEntry);
        while (consoleEl.children.length > 100) {
            consoleEl.removeChild(consoleEl.lastChild);
        }
    }
}

async function initializeQuickGamesMenu() {
    const navMenu = document.querySelector('#navbar > .nav.navbar-nav');
    if (!navMenu || document.querySelector('.menu-item-fp-games')) {
        return;
    }

    const gameDropdownItem = createElement('li', { class: 'dropdown menu-item-fp-games' });
    gameDropdownItem.innerHTML = `
        <a href="#" class="dropdown-toggle" data-toggle="dropdown" role="button" aria-haspopup="true" aria-expanded="false">
            Игры <span class="caret"></span>
        </a>
        <ul class="dropdown-menu">
            <li class="info-text">Вставьте ссылку на категорию игры, и она добавится в этот список для быстрого доступа.</li>
            <li class="input-container">
                <input type="text" id="quickGameUrlInput" placeholder="https://funpay.com/lots/..."/>
            </li>
            <li role="separator" class="divider"></li>
            <div id="quickGamesListContainer"></div>
        </ul>
    `;

    const style = createElement('style', {}, {}, `
        .dropdown-menu .info-text { padding: 8px 15px; font-size: 12px; color: #999; white-space: normal; }
        .dropdown-menu .input-container { padding: 5px 15px; }
        #quickGameUrlInput { width: 100%; padding: 5px 8px; border: 1px solid #555; background-color: #333; color: #fff; border-radius: 4px; box-sizing: border-box; }
        #quickGamesListContainer a { color: #c3c3c3 !important; font-size: 13px !important; padding: 6px 15px !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
        #quickGamesListContainer a:hover { color: #fff !important; }
        #quickGamesListContainer .divider { height: 1px; margin: 4px 0 !important; overflow: hidden; background-color: #444 !important; }
    `);
    document.head.appendChild(style);

    navMenu.appendChild(gameDropdownItem);

    const listContainer = gameDropdownItem.querySelector('#quickGamesListContainer');
    const inputField = gameDropdownItem.querySelector('#quickGameUrlInput');

    const getSavedGames = async () => {
        const data = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenQuickGames');
        return data.foxenQuickGames || [];
    };

    const saveGames = async (games) => {
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenQuickGames: games });
    };

    const renderList = (games) => {
        listContainer.innerHTML = '';
        if (games.length === 0) {
            const emptyLi = createElement('li', { class: 'info-text' }, { padding: '8px 15px' }, 'Список пуст');
            listContainer.appendChild(emptyLi);
        } else {
            games.forEach((game, index) => {
                const gameLi = createElement('li');
                const gameLink = createElement('a', { href: game.url, target: '_blank', title: game.title });
                gameLink.textContent = game.title;

                gameLink.addEventListener('contextmenu', async (e) => {
                    e.preventDefault();
                    if (confirm(`Удалить "${game.title}" из быстрых игр?`)) {
                        const currentGames = await getSavedGames();
                        const updatedGames = currentGames.filter(g => g.url !== game.url);
                        await saveGames(updatedGames);
                        renderList(updatedGames);
                    }
                });
                gameLi.appendChild(gameLink);
                listContainer.appendChild(gameLi);

                if (index < games.length - 1) {
                    const divider = createElement('li', { role: 'separator', class: 'divider' });
                    listContainer.appendChild(divider);
                }
            });
        }
    };

    const addGame = async (url) => {
        const urlRegex = /^https:\/\/funpay\.com\/(lots|chips)\/\d+\/?$/;
        if (!urlRegex.test(url)) {
            showNotification('Неверная ссылка. Пример: https://funpay.com/lots/123/', true);
            return;
        }

        inputField.disabled = true;
        inputField.value = 'Загрузка...';

        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Сетевая ошибка');
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            
            let title;
            const titleElement = doc.querySelector('.promo-game-item.active .game-title a, .nav-header .inside, h1.page-header .inside');
            
            if (titleElement) {
                title = titleElement.textContent.trim().replace('/ FunPay', '').trim();
            } else {
                const mainTitleElement = doc.querySelector('title');
                if (mainTitleElement) {
                    title = mainTitleElement.textContent.trim().replace('на FunPay', '').trim();
                } else {
                    throw new Error('Не удалось найти заголовок');
                }
            }
            
            const games = await getSavedGames();
            if (games.some(g => g.url === url)) {
                showNotification('Эта игра уже добавлена', true);
            } else {
                games.push({ title, url });
                await saveGames(games);
                renderList(games);
                showNotification(`Игра "${title}" добавлена!`);
            }
        } catch (error) {
            console.error('Ошибка при добавлении быстрой игры:', error);
            showNotification('Не удалось добавить игру. Проверьте ссылку и попробуйте снова.', true);
        } finally {
            inputField.disabled = false;
            inputField.value = '';
        }
    };

    inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addGame(inputField.value.trim());
        }
    });

    inputField.addEventListener('paste', (e) => {
        e.preventDefault();
        const pastedText = (e.clipboardData || window.clipboardData).getData('text');
        addGame(pastedText.trim());
    });

    const initialGames = await getSavedGames();
    renderList(initialGames);
} 

function initializeMarkAllAsRead() {
    const observer = new MutationObserver(async (mutationsList, obs) => {
        const header = document.querySelector('.chat-full-header');
        if (!header || document.getElementById('foxen-chat-options-btn') || document.getElementById('foxen-read-all-btn')) {
            return;
        }

        const actionsWrap = createElement('div', {
            class: 'foxen-chat-header-actions'
        });

        const dropdownWrap = createElement('div', {
            class: 'fxn-chat-dropdown-wrap'
        });

        const optionsBtn = createElement('button', {
            id: 'foxen-chat-options-btn',
            class: 'fxn-chat-action-btn',
            title: 'Опции диалогов',
            type: 'button',
            'aria-haspopup': 'true',
            'aria-expanded': 'false'
        });
        optionsBtn.innerHTML = '<span class="material-icons">more_vert</span><span class="fxn-chat-active-dot"></span>';

        const dropdownMenu = createElement('div', {
            class: 'fxn-chat-header-dropdown',
            role: 'menu'
        });

        dropdownMenu.innerHTML = `
            <label class="fxn-chat-dd-item fxn-chat-dd-row">
                <span class="material-icons fxn-chat-dd-ico">blur_on</span>
                <span class="fxn-chat-dd-text">Размытие чатов</span>
                <span class="fxn-mini-switch">
                    <input type="checkbox" id="foxen-chat-blur-checkbox">
                    <span class="fxn-mini-slider"></span>
                </span>
            </label>
            <label class="fxn-chat-dd-item fxn-chat-dd-row">
                <span class="material-icons fxn-chat-dd-ico">label</span>
                <span class="fxn-chat-dd-text">Только помеченные</span>
                <span class="fxn-mini-switch">
                    <input type="checkbox" id="filter-marked-checkbox">
                    <span class="fxn-mini-slider"></span>
                </span>
            </label>
            <div class="fxn-chat-dd-divider"></div>
            <button type="button" class="fxn-chat-dd-item fxn-chat-dd-action" id="foxen-chat-settings-btn">
                <span class="material-icons fxn-chat-dd-ico">tune</span>
                <span class="fxn-chat-dd-text">Настройки чата</span>
            </button>
            <button type="button" class="fxn-chat-dd-item fxn-chat-dd-action" id="foxen-restore-hidden-dialogs-btn" style="display:none;">
                <span class="material-icons fxn-chat-dd-ico">visibility</span>
                <span class="fxn-chat-dd-text">Скрытые диалоги <span class="fxn-hidden-count"></span></span>
            </button>
            <button type="button" class="fxn-chat-dd-item fxn-chat-dd-action" id="foxen-read-all-btn">
                <span class="material-icons fxn-chat-dd-ico">done_all</span>
                <span class="fxn-chat-dd-text">Прочитать все</span>
            </button>
        `;

        dropdownWrap.appendChild(optionsBtn);
        dropdownWrap.appendChild(dropdownMenu);
        actionsWrap.appendChild(dropdownWrap);
        header.appendChild(actionsWrap);

        const blurCheckbox = dropdownMenu.querySelector('#foxen-chat-blur-checkbox');
        const filterCheckbox = dropdownMenu.querySelector('#filter-marked-checkbox');
        const readAllBtn = dropdownMenu.querySelector('#foxen-read-all-btn');

        const updateIndicator = () => {
            const hasActive = (blurCheckbox && blurCheckbox.checked) || (filterCheckbox && filterCheckbox.checked);
            optionsBtn.classList.toggle('fxn-has-active', hasActive);
        };

        // Open/close dropdown
        optionsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = dropdownWrap.classList.toggle('open');
            optionsBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });

        // Close on click outside
        document.addEventListener('click', (e) => {
            const targetEl = e.target instanceof Element ? e.target : e.target?.parentElement;
            if (!targetEl?.closest?.('.fxn-chat-dropdown-wrap')) {
                dropdownWrap.classList.remove('open');
                optionsBtn.setAttribute('aria-expanded', 'false');
            }
        });

        // --- 1. Размытие чатов (режим стримера) ---
        const applyBlur = (enabled) => {
            if (blurCheckbox) blurCheckbox.checked = !!enabled;
            document.documentElement.classList.toggle('fxn-blur-chats', !!enabled);
            document.body?.classList.toggle('fxn-blur-chats', !!enabled);
            try {
                sessionStorage.setItem('foxen_blur_chat_contacts', enabled ? '1' : '0');
                localStorage.setItem('foxen_blur_chat_contacts', enabled ? '1' : '0');
            } catch (_) {}
            const popupSwitch = document.getElementById('foxenBlurChatContacts');
            if (popupSwitch) {
                popupSwitch.classList.toggle('on', !!enabled);
            }
            updateIndicator();
        };

        blurCheckbox?.addEventListener('change', async (e) => {
            e.stopPropagation();
            const isChecked = blurCheckbox.checked;
            applyBlur(isChecked);
            window.dispatchEvent(new CustomEvent('foxen_blur_chat_changed', { detail: { enabled: isChecked } }));
            if (fxnExtAlive()) {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                await fxnSafe(() => extApi.storage.local.set({ foxen_blur_chat_contacts: isChecked }));
            }
        });

        // --- 2. Фильтр только помеченные ---
        const applyMarkedFilter = () => {
            const isFilterActive = filterCheckbox ? filterCheckbox.checked : false;
            const contactItems = document.querySelectorAll('.contact-list .contact-item');
            
            contactItems.forEach(item => {
                const hasMark = item.querySelector('.foxen-user-status[data-fp-tooltip]');
                if (isFilterActive) {
                    item.style.display = hasMark ? '' : 'none';
                } else {
                    item.style.display = '';
                }
            });
            updateIndicator();
        };

        filterCheckbox?.addEventListener('change', async (e) => {
            e.stopPropagation();
            applyMarkedFilter();
            if (fxnExtAlive()) {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                await fxnSafe(() => extApi.storage.local.set({ foxenIsMarkedFilterActive: filterCheckbox.checked }));
            }
        });

        const chatSettingsBtn = dropdownMenu.querySelector('#foxen-chat-settings-btn');
        chatSettingsBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdownWrap.classList.remove('open');
            optionsBtn.setAttribute('aria-expanded', 'false');
            if (typeof openFoxenChatSettingsModal === 'function') {
                openFoxenChatSettingsModal();
            }
        });

        const restoreHiddenBtn = dropdownMenu.querySelector('#foxen-restore-hidden-dialogs-btn');
        restoreHiddenBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdownWrap.classList.remove('open');
            optionsBtn.setAttribute('aria-expanded', 'false');
            if (typeof fxnRestoreHiddenDialogs === 'function') {
                fxnRestoreHiddenDialogs();
            }
        });

        readAllBtn?.addEventListener('click', async (e) => {
            e.stopPropagation();
            dropdownWrap.classList.remove('open');
            optionsBtn.setAttribute('aria-expanded', 'false');

            const unreadItems = Array.from(document.querySelectorAll('.contact-list .contact-item.unread, .contact-item.unread'));
            if (unreadItems.length === 0) {
                showNotification('Нет непрочитанных сообщений.', false);
                return;
            }

            readAllBtn.classList.add('loading');
            readAllBtn.disabled = true;

            const nodeIdsToRead = [];
            unreadItems.forEach(item => {
                const nodeId = item.dataset.id;
                if (nodeId) {
                    nodeIdsToRead.push(nodeId);
                }
                item.classList.remove('unread');
            });

            const counter = document.querySelector('.chat-full-header .badge');
            if (counter) {
                counter.textContent = '0';
                counter.style.display = 'none';
            }
            
            showNotification(`Начинаю отмечать ${unreadItems.length} диалогов как прочитанные...`, false);

            let processedCount = 0;
            const intervalId = setInterval(async () => {
                if (nodeIdsToRead.length === 0) {
                    clearInterval(intervalId);
                    readAllBtn.classList.remove('loading');
                    readAllBtn.disabled = false;
                    showNotification(`Завершено: ${processedCount} диалогов отмечены прочитанными.`, false);
                    return;
                }

                const nodeId = nodeIdsToRead.shift();
                const chatUrl = `https://funpay.com/chat/?node=${nodeId}`;

                try {
                    await fetch(chatUrl);
                    processedCount++;
                } catch (error) {
                    console.error(`Foxen: Ошибка при посещении чата ${nodeId} для прочтения`, error);
                }

            }, 800);
        });

        // Немедленная инициализация из локального кэша
        const cachedBlur = (function() {
            try {
                return sessionStorage.getItem('foxen_blur_chat_contacts') === '1' || localStorage.getItem('foxen_blur_chat_contacts') === '1';
            } catch (_) { return false; }
        })();
        if (cachedBlur) {
            applyBlur(true);
        }

        // Инициализация сохраненных состояний из storage
        if (fxnExtAlive()) {
            const extApi = typeof browser !== 'undefined' ? browser : chrome;
            fxnSafe(() => extApi.storage.local.get(['foxen_blur_chat_contacts', 'foxenIsMarkedFilterActive']), {}).then(data => {
                if (data) {
                    if (data.foxen_blur_chat_contacts) {
                        applyBlur(true);
                    }
                    if (data.foxenIsMarkedFilterActive) {
                        if (filterCheckbox) filterCheckbox.checked = true;
                        applyMarkedFilter();
                    }
                }
            });
        }

        // Синхронизация при внешних изменениях storage (например, из настроек Foxen)
        if (fxnExtAlive() && typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
            chrome.storage.onChanged.addListener((changes, area) => {
                if (area !== 'local') return;
                if (changes.foxen_blur_chat_contacts) {
                    applyBlur(!!changes.foxen_blur_chat_contacts.newValue);
                }
                if (changes.foxenIsMarkedFilterActive) {
                    if (filterCheckbox) filterCheckbox.checked = !!changes.foxenIsMarkedFilterActive.newValue;
                    applyMarkedFilter();
                }
            });
        }

        window.addEventListener('foxen_blur_chat_changed', (e) => {
            if (typeof e.detail?.enabled === 'boolean') {
                applyBlur(e.detail.enabled);
            }
        });
        
        const contactList = document.querySelector('.contact-list');
        if (contactList) {
            const filterObserver = new MutationObserver(() => {
                setTimeout(applyMarkedFilter, 100); 
            });
            filterObserver.observe(contactList, { childList: true, subtree: true });
        }

        obs.disconnect();
    });

    observer.observe(document.body, { childList: true, subtree: true });
}

// ==========================================================================
// Foxen Chat Custom Styles & Settings Modal
// ==========================================================================
const DEFAULT_FOXEN_CHAT_STYLE = {
    borderRadius: 16,
    glowEnabled: false,
    glowMode: 'glow',      // 'glow' | 'shadow'
    glowColor: '#a855f7',
    glowBlur: 24,
    glowSpread: 0,
    glowOpacity: 50,
    modalBackdropBlur: true
};

function hexToRgbaChat(hex, alpha) {
    let cleanHex = (hex || '#a855f7').replace('#', '').trim();
    if (cleanHex.length === 3) {
        cleanHex = cleanHex.split('').map(c => c + c).join('');
    }
    const num = parseInt(cleanHex, 16);
    if (isNaN(num)) return `rgba(168, 85, 247, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function computeChatShadow(settings) {
    if (!settings || !settings.glowEnabled) {
        return 'none';
    }
    const color = settings.glowColor || '#a855f7';
    const opacity = Math.min(1, Math.max(0.05, (parseInt(settings.glowOpacity, 10) || 50) / 100));
    const rgba = hexToRgbaChat(color, opacity);
    const blur = parseInt(settings.glowBlur, 10) || 0;
    const spread = parseInt(settings.glowSpread, 10) || 0;

    if (settings.glowMode === 'shadow') {
        return `0 12px ${blur}px ${spread}px ${rgba}`;
    }
    // High-fidelity multi-layer neon glow: core beam + outer radiance + ambient soft wash
    const softAlpha = Math.max(0.08, opacity * 0.55);
    const wideAlpha = Math.max(0.04, opacity * 0.28);
    const softRgba = hexToRgbaChat(color, softAlpha);
    const wideRgba = hexToRgbaChat(color, wideAlpha);
    const outerBlur = Math.max(14, Math.round(blur * 1.5));
    const wideBlur = Math.max(24, Math.round(blur * 2.4));
    const outerSpread = Math.max(0, spread + 2);
    const wideSpread = Math.max(0, spread + 4);
    return `0 0 ${blur}px ${spread}px ${rgba}, 0 0 ${outerBlur}px ${outerSpread}px ${softRgba}, 0 0 ${wideBlur}px ${wideSpread}px ${wideRgba}`;
}

function applyFoxenChatCustomStyles(settings) {
    const s = { ...DEFAULT_FOXEN_CHAT_STYLE, ...(settings || {}) };
    const radius = Math.min(60, Math.max(0, parseInt(s.borderRadius, 10) || 0));
    const shadow = computeChatShadow(s);

    if (document.documentElement) {
        document.documentElement.style.setProperty('--fxn-chat-border-radius', `${radius}px`);
        document.documentElement.style.setProperty('--fxn-chat-box-shadow', shadow);
    }

    let styleTag = document.getElementById('foxen-chat-custom-style-tag');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'foxen-chat-custom-style-tag';
        (document.head || document.documentElement).appendChild(styleTag);
    }

    const borderGlow = s.glowEnabled
        ? `border: 1px solid ${hexToRgbaChat(s.glowColor, Math.min(0.85, (s.glowOpacity / 100) * 0.75 + 0.15))} !important;`
        : 'border: none !important;';

    styleTag.textContent = `
        :root {
            --fxn-chat-border-radius: ${radius}px !important;
            --fxn-chat-box-shadow: ${shadow} !important;
        }
        .chat-full,
        .chat-full.chat-bookmarks-nonempty,
        .chat.chat-float:not(.chat-full *):not(.chat-full),
        .chat:not(.chat-full *):not(.chat-full):not(.affix):not(.affix-bottom):not(.chat-float):not(:has(~ .chat-detail)):not(:has(~ .chat-detail-list)):not(.chat-contacts ~ .chat),
        .chat-promo {
            border-radius: var(--fxn-chat-border-radius, ${radius}px) !important;
            overflow: hidden !important;
            ${s.glowEnabled ? `box-shadow: ${shadow} !important;` : ''}
            ${s.glowEnabled ? borderGlow : ''}
        }
        /* Блок переписки посередине: убираем свечение, тени и рамки */
        .chat-full .chat,
        .chat-full.chat-bookmarks-nonempty .chat,
        .chat-contacts ~ .chat,
        .chat-contacts + .chat,
        .chat:has(~ .chat-detail),
        .chat:has(~ .chat-detail-list),
        body.funpay-redesigned .chat-full .chat,
        body.funpay-redesigned .chat-contacts ~ .chat,
        body.funpay-redesigned .chat:has(~ .chat-detail),
        body.funpay-redesigned .chat:has(~ .chat-detail-list) {
            box-shadow: none !important;
            border: none !important;
            border-left: none !important;
            border-right: none !important;
            border-top: none !important;
            border-bottom: none !important;
            outline: none !important;
        }
        .chat-full .chat,
        .chat-full .chat-contacts,
        .chat-full .chat-detail,
        .chat-full .chat-bookmarks,
        .chat-full .chat-header,
        .chat-full .chat-full-header,
        .chat-full.chat-bookmarks-nonempty .chat,
        .chat-full.chat-bookmarks-nonempty .chat-contacts,
        .chat-full.chat-bookmarks-nonempty .chat-detail,
        .chat-full.chat-bookmarks-nonempty .chat-bookmarks,
        body.funpay-redesigned .chat-full .chat,
        body.funpay-redesigned .chat-full .chat-header {
            border-radius: 0 !important;
        }
    `;

    try {
        localStorage.setItem('foxen_chat_custom_style', JSON.stringify(s));
        sessionStorage.setItem('foxen_chat_custom_style', JSON.stringify(s));
    } catch (_) {}
}

function initFoxenChatCustomStyles() {
    let localData = null;
    try {
        const cached = localStorage.getItem('foxen_chat_custom_style') || sessionStorage.getItem('foxen_chat_custom_style');
        if (cached) {
            localData = JSON.parse(cached);
        }
    } catch (_) {}

    if (localData) {
        applyFoxenChatCustomStyles(localData);
    } else {
        applyFoxenChatCustomStyles(DEFAULT_FOXEN_CHAT_STYLE);
    }

    const extApi = (typeof browser !== 'undefined' && browser?.storage) ? browser : (typeof chrome !== 'undefined' ? chrome : null);
    if (extApi && extApi.storage?.local) {
        try {
            Promise.resolve(extApi.storage.local.get('foxen_chat_custom_style'))
                .then((res) => {
                    if (res && res.foxen_chat_custom_style) {
                        applyFoxenChatCustomStyles(res.foxen_chat_custom_style);
                    } else if (localData) {
                        // Seed storage.local with existing local data so settings never get erased
                        try { Promise.resolve(extApi.storage.local.set({ foxen_chat_custom_style: localData })).catch(() => {}); } catch (_) {}
                    }
                })
                .catch(() => {});
        } catch (_) {}

        try {
            extApi.storage.onChanged?.addListener((changes, area) => {
                if (area === 'local' && changes.foxen_chat_custom_style) {
                    applyFoxenChatCustomStyles(changes.foxen_chat_custom_style.newValue);
                }
            });
        } catch (_) {}
    }
}

function openFoxenChatSettingsModal() {
    let overlay = document.getElementById('foxen-chat-settings-modal');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'foxen-chat-settings-modal';
        overlay.className = 'foxen-modal-overlay';
        overlay.style.display = 'none';

        overlay.innerHTML = `
            <div class="foxen-modal-content fxn-chat-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="fxn-cs-modal-title">
                <div class="foxen-modal-header fxn-chat-settings-header">
                    <div class="fxn-chat-settings-title-wrap">
                        <span class="material-icons fxn-cs-header-icon">tune</span>
                        <div>
                            <h3 id="fxn-cs-modal-title">Настройки чата</h3>
                            <p class="fxn-cs-header-desc">Скругление углов, свечение и эффекты оформления</p>
                        </div>
                    </div>
                    <div class="fxn-cs-header-actions">
                        <!-- Тумблер отключения блюра за модалкой -->
                        <div class="fxn-cs-blur-switch-pill" id="fxn-cs-blur-switch-wrap" title="Включить / выключить размытие фона за модальным окном">
                            <span class="material-icons" style="font-size:15px; opacity:0.85;">blur_on</span>
                            <span>Блюр фона</span>
                            <label class="fxn-mini-switch" for="fxn-cs-modal-blur-toggle">
                                <input type="checkbox" id="fxn-cs-modal-blur-toggle" checked>
                                <span class="fxn-mini-slider"></span>
                            </label>
                        </div>
                        <button type="button" class="foxen-modal-close" id="fxn-cs-close-btn" aria-label="Закрыть">
                            <span class="material-icons" style="font-size:18px;">close</span>
                        </button>
                    </div>
                </div>

                <div class="foxen-modal-body fxn-chat-settings-body">
                    <!-- 1. Скругление углов -->
                    <div class="fxn-cs-card">
                        <div class="fxn-cs-row-between">
                            <div class="fxn-cs-row-title">
                                <span class="material-icons">rounded_corner</span>
                                <div>
                                    <span>Скругление углов</span>
                                    <div class="fxn-cs-row-sub">Радиус внешнего контейнера чата</div>
                                </div>
                            </div>
                            <span class="fxn-cs-badge" id="fxn-cs-radius-val">16 px</span>
                        </div>
                        <input type="range" class="fxn-cs-slider" id="fxn-cs-radius-slider" min="0" max="40" step="1" value="16">
                        <div class="fxn-cs-presets" id="fxn-cs-radius-presets">
                            <button type="button" class="fxn-cs-pill-btn" data-val="0">0 px (Острые)</button>
                            <button type="button" class="fxn-cs-pill-btn" data-val="8">8 px</button>
                            <button type="button" class="fxn-cs-pill-btn" data-val="16">16 px (Стандарт)</button>
                            <button type="button" class="fxn-cs-pill-btn" data-val="24">24 px</button>
                            <button type="button" class="fxn-cs-pill-btn" data-val="32">32 px (Круглые)</button>
                        </div>
                    </div>

                    <!-- 2. Свечение / Тень -->
                    <div class="fxn-cs-card">
                        <div class="fxn-cs-row-between fxn-cs-row-clickable" id="fxn-cs-glow-row">
                            <div class="fxn-cs-row-title">
                                <span class="material-icons">auto_awesome</span>
                                <div>
                                    <span>Свечение / Тень</span>
                                    <div class="fxn-cs-row-sub">Неоновая подсветка или глубокая объемная тень</div>
                                </div>
                            </div>
                            <label class="fxn-mini-switch" for="fxn-cs-glow-toggle" style="cursor: pointer;">
                                <input type="checkbox" id="fxn-cs-glow-toggle">
                                <span class="fxn-mini-slider"></span>
                            </label>
                        </div>

                        <!-- Выпадающая плашка настроек свечения / тени -->
                        <div class="fxn-cs-subpanel fxn-hidden" id="fxn-cs-subpanel">
                            <!-- Сегментированный переключатель режима -->
                            <div class="fxn-cs-segmented">
                                <button type="button" class="fxn-cs-mode-btn active" data-mode="glow" id="fxn-cs-mode-glow">
                                    <span class="material-icons" style="font-size:16px;">flare</span> Неоновое свечение
                                </button>
                                <button type="button" class="fxn-cs-mode-btn" data-mode="shadow" id="fxn-cs-mode-shadow">
                                    <span class="material-icons" style="font-size:16px;">layers</span> Объемная тень
                                </button>
                            </div>

                            <!-- Цвет эффекта с кастомной палитрой Foxen -->
                            <div class="fxn-cs-color-section">
                                <div class="fxn-cs-row-between">
                                    <span style="font-size:12px; font-weight:600; color:var(--fxn-text-main);">Цвет подсветки</span>
                                    <button type="button" class="fxn-cs-color-btn" id="fxn-cs-custom-color-btn" title="Открыть кастомную палитру Foxen">
                                        <span class="fxn-cs-color-swatch-dot" id="fxn-cs-color-swatch-dot" style="background:#A855F7;"></span>
                                        <span class="fxn-cs-color-val" id="fxn-cs-color-val-label">#A855F7</span>
                                        <span class="material-icons" style="font-size:15px; opacity:0.75;">colorize</span>
                                    </button>
                                </div>
                                <!-- Быстрые пресеты цветов с идеальным выравниванием -->
                                <div class="fxn-cs-quick-palette" id="fxn-cs-quick-palette">
                                    <button type="button" class="fxn-cs-palette-chip active" style="background:#a855f7;" data-color="#a855f7" title="Фиолетовый"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#3b82f6;" data-color="#3b82f6" title="Синий"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#06b6d4;" data-color="#06b6d4" title="Бирюзовый"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#10b981;" data-color="#10b981" title="Изумрудный"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#f59e0b;" data-color="#f59e0b" title="Янтарный"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#ef4444;" data-color="#ef4444" title="Коралловый"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#ffffff; border:1px solid rgba(255,255,255,0.4);" data-color="#ffffff" title="Белый"></button>
                                    <button type="button" class="fxn-cs-palette-chip" style="background:#000000; border:1px solid rgba(255,255,255,0.25);" data-color="#000000" title="Глубокий черный"></button>
                                </div>
                            </div>

                            <!-- Сила / Blur -->
                            <div>
                                <div class="fxn-cs-row-between">
                                    <span style="font-size:12px; font-weight:600; color:var(--fxn-text-main);">Сила свечения (Размытие)</span>
                                    <span class="fxn-cs-badge" id="fxn-cs-blur-val">24 px</span>
                                </div>
                                <input type="range" class="fxn-cs-slider" id="fxn-cs-blur-slider" min="0" max="80" step="1" value="24">
                            </div>

                            <!-- Дальность / Spread -->
                            <div>
                                <div class="fxn-cs-row-between">
                                    <span style="font-size:12px; font-weight:600; color:var(--fxn-text-main);">Дальность (Радиус охвата)</span>
                                    <span class="fxn-cs-badge" id="fxn-cs-spread-val">0 px</span>
                                </div>
                                <input type="range" class="fxn-cs-slider" id="fxn-cs-spread-slider" min="-10" max="40" step="1" value="0">
                            </div>

                            <!-- Непрозрачность / Opacity -->
                            <div>
                                <div class="fxn-cs-row-between">
                                    <span style="font-size:12px; font-weight:600; color:var(--fxn-text-main);">Яркость (Непрозрачность)</span>
                                    <span class="fxn-cs-badge" id="fxn-cs-opacity-val">50 %</span>
                                </div>
                                <input type="range" class="fxn-cs-slider" id="fxn-cs-opacity-slider" min="10" max="100" step="1" value="50">
                            </div>

                            <!-- Живой интерактивный макет чата (Mock Chat) -->
                            <div class="fxn-cs-mock-stage">
                                <div class="fxn-cs-mock-window" id="fxn-cs-mock-window">
                                    <div class="fxn-cs-mock-header">
                                        <div class="fxn-cs-mock-dots">
                                            <span class="fxn-cs-mock-dot red"></span>
                                            <span class="fxn-cs-mock-dot yellow"></span>
                                            <span class="fxn-cs-mock-dot green"></span>
                                        </div>
                                        <span class="fxn-cs-mock-title">Foxen Chat</span>
                                        <div class="fxn-cs-mock-actions">
                                            <span class="material-icons" style="font-size:13px; opacity:0.6;">tune</span>
                                        </div>
                                    </div>
                                    <div class="fxn-cs-mock-body">
                                        <div class="fxn-cs-mock-bubble in">
                                            <span class="fxn-cs-mock-avatar"></span>
                                            <div class="fxn-cs-mock-lines">
                                                <div class="fxn-cs-mock-line" style="width: 75px;"></div>
                                                <div class="fxn-cs-mock-line" style="width: 110px;"></div>
                                            </div>
                                        </div>
                                        <div class="fxn-cs-mock-bubble out">
                                            <div class="fxn-cs-mock-lines">
                                                <div class="fxn-cs-mock-line out" style="width: 95px;"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="foxen-modal-footer">
                    <button type="button" class="btn btn-ghost" id="fxn-cs-reset-btn" style="padding: 8px 16px; font-size: 13px;">Сбросить</button>
                    <button type="button" class="btn btn-solid" id="fxn-cs-save-btn" style="padding: 8px 22px; font-size: 13px;">Готово</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
    }

    let currentSettings = { ...DEFAULT_FOXEN_CHAT_STYLE };
    try {
        const stored = localStorage.getItem('foxen_chat_custom_style') || sessionStorage.getItem('foxen_chat_custom_style');
        if (stored) currentSettings = { ...currentSettings, ...JSON.parse(stored) };
    } catch (_) {}

    const radiusSlider = overlay.querySelector('#fxn-cs-radius-slider');
    const radiusVal = overlay.querySelector('#fxn-cs-radius-val');
    const radiusPresets = overlay.querySelectorAll('#fxn-cs-radius-presets .fxn-cs-pill-btn');
    const glowToggle = overlay.querySelector('#fxn-cs-glow-toggle');
    const subpanel = overlay.querySelector('#fxn-cs-subpanel');
    const modeGlowBtn = overlay.querySelector('#fxn-cs-mode-glow');
    const modeShadowBtn = overlay.querySelector('#fxn-cs-mode-shadow');
    const customColorBtn = overlay.querySelector('#fxn-cs-custom-color-btn');
    const colorSwatchDot = overlay.querySelector('#fxn-cs-color-swatch-dot');
    const colorValLabel = overlay.querySelector('#fxn-cs-color-val-label');
    const colorChips = overlay.querySelectorAll('#fxn-cs-quick-palette .fxn-cs-palette-chip');
    const blurSlider = overlay.querySelector('#fxn-cs-blur-slider');
    const blurVal = overlay.querySelector('#fxn-cs-blur-val');
    const spreadSlider = overlay.querySelector('#fxn-cs-spread-slider');
    const spreadVal = overlay.querySelector('#fxn-cs-spread-val');
    const opacitySlider = overlay.querySelector('#fxn-cs-opacity-slider');
    const opacityVal = overlay.querySelector('#fxn-cs-opacity-val');
    const mockWindow = overlay.querySelector('#fxn-cs-mock-window');
    const modalBlurToggle = overlay.querySelector('#fxn-cs-modal-blur-toggle');
    const resetBtn = overlay.querySelector('#fxn-cs-reset-btn');
    const saveBtn = overlay.querySelector('#fxn-cs-save-btn');
    const closeBtn = overlay.querySelector('#fxn-cs-close-btn');

    let _persistDebounceTimer = null;
    const persistAndNotify = (immediate = false) => {
        applyFoxenChatCustomStyles(currentSettings);
        try {
            localStorage.setItem('foxen_chat_custom_style', JSON.stringify(currentSettings));
            sessionStorage.setItem('foxen_chat_custom_style', JSON.stringify(currentSettings));
        } catch (_) {}

        const saveToExtStorage = () => {
            const extApi = (typeof browser !== 'undefined' && browser?.storage) ? browser : (typeof chrome !== 'undefined' ? chrome : null);
            if (extApi && extApi.storage?.local) {
                try {
                    extApi.storage.local.set({ foxen_chat_custom_style: currentSettings });
                } catch (_) {}
            }
        };

        if (immediate) {
            clearTimeout(_persistDebounceTimer);
            saveToExtStorage();
        } else {
            clearTimeout(_persistDebounceTimer);
            _persistDebounceTimer = setTimeout(saveToExtStorage, 100);
        }
    };

    const updateModalBackdrop = (blurEnabled) => {
        const isEnabled = blurEnabled !== false;
        overlay.classList.toggle('no-backdrop-blur', !isEnabled);
        if (modalBlurToggle) modalBlurToggle.checked = isEnabled;
    };

    const updateUI = () => {
        if (radiusSlider) radiusSlider.value = currentSettings.borderRadius;
        if (radiusVal) radiusVal.textContent = `${currentSettings.borderRadius} px`;
        radiusPresets.forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.val, 10) === currentSettings.borderRadius);
        });

        if (glowToggle) glowToggle.checked = !!currentSettings.glowEnabled;
        if (subpanel) {
            subpanel.classList.toggle('fxn-hidden', !currentSettings.glowEnabled);
        }

        const isGlow = currentSettings.glowMode !== 'shadow';
        modeGlowBtn?.classList.toggle('active', isGlow);
        modeShadowBtn?.classList.toggle('active', !isGlow);

        const safeColor = (currentSettings.glowColor || '#a855f7').toUpperCase();
        if (colorSwatchDot) colorSwatchDot.style.background = safeColor;
        if (colorValLabel) colorValLabel.textContent = safeColor;

        colorChips.forEach(chip => {
            chip.classList.toggle('active', (chip.dataset.color || '').toLowerCase() === safeColor.toLowerCase());
        });

        if (blurSlider) blurSlider.value = currentSettings.glowBlur;
        if (blurVal) blurVal.textContent = `${currentSettings.glowBlur} px`;

        if (spreadSlider) spreadSlider.value = currentSettings.glowSpread;
        if (spreadVal) spreadVal.textContent = `${currentSettings.glowSpread} px`;

        if (opacitySlider) opacitySlider.value = currentSettings.glowOpacity;
        if (opacityVal) opacityVal.textContent = `${currentSettings.glowOpacity} %`;

        if (mockWindow) {
            const previewRadius = Math.min(22, Math.max(0, Math.round(currentSettings.borderRadius * 0.75)));
            mockWindow.style.borderRadius = `${previewRadius}px`;
            if (currentSettings.glowEnabled) {
                const shadow = computeChatShadow(currentSettings);
                mockWindow.style.boxShadow = shadow;
                const borderAlpha = Math.min(0.85, (currentSettings.glowOpacity / 100) * 0.75 + 0.15);
                mockWindow.style.borderColor = hexToRgbaChat(currentSettings.glowColor, borderAlpha);
            } else {
                mockWindow.style.boxShadow = 'none';
                mockWindow.style.borderColor = 'rgba(255, 255, 255, 0.12)';
            }
        }

        updateModalBackdrop(currentSettings.modalBackdropBlur);
        persistAndNotify(false);
    };

    // Safe per-event rebind to prevent listener clobbering
    const rebind = (el, event, handler) => {
        if (!el) return;
        const key = '_fxnHandler_' + event;
        if (el[key]) el.removeEventListener(event, el[key]);
        el[key] = handler;
        el.addEventListener(event, handler);
    };

    rebind(radiusSlider, 'input', (e) => {
        currentSettings.borderRadius = parseInt(e.target.value, 10) || 0;
        updateUI();
    });

    radiusPresets.forEach(btn => {
        rebind(btn, 'click', (e) => {
            e.preventDefault();
            currentSettings.borderRadius = parseInt(btn.dataset.val, 10) || 0;
            updateUI();
        });
    });

    const toggleGlowState = (forcedVal) => {
        const nextVal = (typeof forcedVal === 'boolean') ? forcedVal : !currentSettings.glowEnabled;
        currentSettings.glowEnabled = nextVal;
        if (glowToggle) {
            glowToggle.checked = nextVal;
        }
        updateUI();
    };

    const glowRow = overlay.querySelector('#fxn-cs-glow-row');
    rebind(glowRow, 'click', (e) => {
        if (e.target.closest('.fxn-mini-switch')) {
            return; // Let label/input change handler manage it
        }
        toggleGlowState();
    });

    rebind(glowToggle, 'change', (e) => {
        toggleGlowState(e.target.checked);
    });

    rebind(modeGlowBtn, 'click', (e) => {
        e.preventDefault();
        currentSettings.glowMode = 'glow';
        updateUI();
    });

    rebind(modeShadowBtn, 'click', (e) => {
        e.preventDefault();
        currentSettings.glowMode = 'shadow';
        updateUI();
    });

    // Custom Foxen Pro Color Picker
    rebind(customColorBtn, 'click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.foxenOpenColorPicker === 'function') {
            window.foxenOpenColorPicker(customColorBtn, currentSettings.glowColor, (newHex, isFinal) => {
                currentSettings.glowColor = newHex;
                updateUI();
                if (isFinal) {
                    persistAndNotify(true);
                }
            });
        }
    });

    colorChips.forEach(chip => {
        rebind(chip, 'click', (e) => {
            e.preventDefault();
            currentSettings.glowColor = chip.dataset.color;
            updateUI();
        });
    });

    rebind(blurSlider, 'input', (e) => {
        currentSettings.glowBlur = parseInt(e.target.value, 10) || 0;
        updateUI();
    });

    rebind(spreadSlider, 'input', (e) => {
        currentSettings.glowSpread = parseInt(e.target.value, 10) || 0;
        updateUI();
    });

    rebind(opacitySlider, 'input', (e) => {
        currentSettings.glowOpacity = parseInt(e.target.value, 10) || 50;
        updateUI();
    });

    rebind(modalBlurToggle, 'change', (e) => {
        currentSettings.modalBackdropBlur = e.target.checked;
        updateModalBackdrop(currentSettings.modalBackdropBlur);
        persistAndNotify(true);
    });

    rebind(resetBtn, 'click', (e) => {
        e.preventDefault();
        currentSettings = { ...DEFAULT_FOXEN_CHAT_STYLE };
        updateUI();
        persistAndNotify(true);
        if (typeof showNotification === 'function') {
            showNotification('Настройки чата сброшены по умолчанию', false);
        }
    });

    const closeModal = () => {
        overlay.style.display = 'none';
        document.querySelector('.fxn-pro-color-picker')?.remove();
        document.removeEventListener('keydown', handleEsc);
    };

    const handleEsc = (e) => {
        if (e.key === 'Escape') closeModal();
    };

    rebind(saveBtn, 'click', (e) => {
        e.preventDefault();
        persistAndNotify(true);
        closeModal();
        if (typeof showNotification === 'function') {
            showNotification('Настройки чата сохранены', false);
        }
    });

    rebind(closeBtn, 'click', (e) => {
        e.preventDefault();
        closeModal();
    });

    rebind(overlay, 'click', (e) => {
        if (e.target === overlay) closeModal();
    });

    updateUI();
    overlay.style.display = 'flex';
    document.addEventListener('keydown', handleEsc);
}

// Initialize chat styles early and on DOM ready
initFoxenChatCustomStyles();
if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFoxenChatCustomStyles);
}
