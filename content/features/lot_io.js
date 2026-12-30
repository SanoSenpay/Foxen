// content/features/lot_io.js

const IMPORT_PROCESS_KEY = 'foxenLotImportProcess'; // <-- ДОБАВЛЕНА ЭТА СТРОКА

// --- Функции для управления UI прогресс-бара экспорта ---

function createExportProgressBar() {
    // Удаляем старый бар, если он вдруг остался
    document.getElementById('foxen-export-progress-bar')?.remove();

    const bar = createElement('div', { id: 'foxen-export-progress-bar' });
    bar.innerHTML = `
        <div class="progress-bar-fill"></div>
        <div class="progress-bar-text">Подготовка к экспорту...</div>
    `;
    document.body.appendChild(bar);

    // Небольшая задержка перед анимацией появления
    requestAnimationFrame(() => {
        bar.style.transform = 'translateY(0)';
    });
}

function updateExportProgressBar(current, total, lotTitle) {
    const bar = document.getElementById('foxen-export-progress-bar');
    if (!bar) return;

    const fill = bar.querySelector('.progress-bar-fill');
    const text = bar.querySelector('.progress-bar-text');
    const percentage = total > 0 ? (current / total) * 100 : 0;

    fill.style.width = `${percentage}%`;
    text.textContent = `Экспорт [${current}/${total}]: ${lotTitle}`;
}

function removeExportProgressBar() {
    const bar = document.getElementById('foxen-export-progress-bar');
    if (!bar) return;
    
    // Анимация исчезновения
    bar.style.transform = 'translateY(100%)';
    // Удаляем элемент из DOM после завершения анимации
    setTimeout(() => bar.remove(), 500);
}


function initializeLotIO() {
    // Проверяем наличие страницы Экспорт / Импорт или Управление лотами
    const page = document.querySelector('.foxen-page-content[data-page="settings_io"]') || document.querySelector('.foxen-page-content[data-page="lot_io"]');
    if (!page || page.dataset.lotIoInitialized) return;

    const exportBtn = document.getElementById('lot-io-export-btn');
    const importBtn = document.getElementById('lot-io-import-btn');
    const hiddenFileInput = document.getElementById('lot-io-import-file');
    const convertBtn = document.getElementById('convert-cardinal-lots-btn');

    if (exportBtn && !exportBtn.dataset.bound) {
        exportBtn.dataset.bound = '1';
        exportBtn.addEventListener('click', (e) => {
            e.preventDefault();
            showExportModal();
        });
    }
    if (importBtn && !importBtn.dataset.bound) {
        importBtn.dataset.bound = '1';
        importBtn.addEventListener('click', (e) => {
            e.preventDefault();
            hiddenFileInput?.click();
        });
    }
    if (hiddenFileInput && !hiddenFileInput.dataset.bound) {
        hiddenFileInput.dataset.bound = '1';
        hiddenFileInput.addEventListener('change', handleFileImport);
    }

    if (convertBtn && !convertBtn.dataset.bound) {
        convertBtn.dataset.bound = '1';
        convertBtn.addEventListener('click', (e) => {
            e.preventDefault();
            window.open(chrome.runtime.getURL('background/remake.html'));
        });
    }

    page.dataset.lotIoInitialized = 'true';

    // Слушатель событий импорта от background.js
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'lotImportProgressUpdate') {
            updateImportProgressUI(request.data);
            return;
        }

    });

    // Восстанавливаем окно прогресса, если процесс импорта уже выполняется в фоне
    (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(IMPORT_PROCESS_KEY, (res) => {
        const proc = res && res[IMPORT_PROCESS_KEY];
        if (proc && proc.state === 'running' && !proc.finished) {
            updateImportProgressUI(proc);
        }
    });

    renderPendingImports();

    // Кнопка «Выбрать и включить неактивные лоты» в панели Управление лотами
    const activateAllBtn = document.getElementById('fp-activate-all-inactive-btn');
    if (activateAllBtn && !activateAllBtn.dataset.bound) {
        activateAllBtn.dataset.bound = '1';
        activateAllBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.fxnOpenInactiveLotsModal === 'function') {
                window.fxnOpenInactiveLotsModal();
            }
        });
    }

    page.dataset.initialized = 'true';
}

function fxnEnsureInactiveLotsModal() {
    let overlay = document.getElementById('fp-activate-inactive-modal-overlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.className = 'foxen-modal-overlay';
    overlay.id = 'fp-activate-inactive-modal-overlay';
    overlay.style.cssText = 'display:none;z-index:20000000;';
    overlay.innerHTML = `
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
    `;
    document.body.appendChild(overlay);
    return overlay;
}

window.fxnOpenInactiveLotsModal = async function (options = {}) {
    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    const overlay = fxnEnsureInactiveLotsModal();
    const listEl = overlay.querySelector('#fp-inactive-list');
    const searchEl = overlay.querySelector('#fp-inactive-search');
    const selectAllBtn = overlay.querySelector('#fp-inactive-select-all');
    const countEl = overlay.querySelector('#fp-inactive-count');
    const confirmBtn = overlay.querySelector('#fp-inactive-confirm-btn');
    const closeBtn = overlay.querySelector('#fp-inactive-close-btn');
    const xBtn = overlay.querySelector('.foxen-modal-close');
    const progBox = overlay.querySelector('#fp-inactive-progress');
    const progBar = overlay.querySelector('#fp-inactive-progress-bar');
    const progText = overlay.querySelector('#fp-inactive-progress-text');

    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    let isRunning = false;
    let currentLots = [];

    const closeModal = () => {
        if (isRunning) return;
        overlay.style.display = 'none';
    };

    const getCheckboxes = () => Array.from(listEl.querySelectorAll('.fp-inactive-lot-cb:not(:disabled)'));
    const updateCounts = () => {
        const all = listEl.querySelectorAll('.fp-inactive-lot-cb:not(:disabled)').length;
        const checked = listEl.querySelectorAll('.fp-inactive-lot-cb:checked:not(:disabled)').length;
        if (countEl) countEl.textContent = `Найдено: ${all} • Выбрано: ${checked}`;
        if (confirmBtn) {
            confirmBtn.textContent = `Включить выбранные (${checked})`;
            confirmBtn.disabled = isRunning || checked === 0;
        }
        const visible = Array.from(listEl.querySelectorAll('.fp-inactive-row')).filter(r => r.style.display !== 'none');
        const visCbs = visible.map(r => r.querySelector('.fp-inactive-lot-cb:not(:disabled)')).filter(Boolean);
        const allVisChecked = visCbs.length > 0 && visCbs.every(cb => cb.checked);
        if (selectAllBtn) selectAllBtn.textContent = allVisChecked ? 'Снять все' : 'Выбрать все';
    };

    const renderLots = (lots) => {
        currentLots = Array.isArray(lots) ? lots : [];
        if (!currentLots.length) {
            listEl.innerHTML = '<div class="fp-import-empty">Неактивных лотов не найдено.</div>';
            updateCounts();
            return;
        }
        listEl.innerHTML = currentLots.map(lot => {
            const oid = String(lot.offerId || lot.id || '');
            const nid = String(lot.nodeId || '');
            const title = lot.title || lot.name || `Лот #${oid}`;
            const cat = lot.categoryName || '';
            const price = lot.priceText || '';
            const editUrl = nid
                ? `https://funpay.com/lots/offerEdit?node=${encodeURIComponent(nid)}&offer=${encodeURIComponent(oid)}`
                : `https://funpay.com/lots/offerEdit?offer=${encodeURIComponent(oid)}`;
            const searchKey = `${title} ${cat} ${oid}`.toLowerCase();
            return `
                <div class="fp-inactive-row" data-offer-id="${esc(oid)}" data-search="${esc(searchKey)}" style="display:flex;align-items:flex-start;gap:10px;padding:9px 10px;margin-bottom:6px;border-radius:10px;border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));background:var(--fxn-card-color,rgba(255,255,255,0.03));">
                    <input type="checkbox" class="fp-inactive-lot-cb" data-offer-id="${esc(oid)}" data-node-id="${esc(nid)}" style="margin-top:3px;flex-shrink:0;">
                    <div style="flex:1;min-width:0;">
                        <div style="display:flex;align-items:center;gap:6px;">
                            <span class="fp-inactive-title" style="font-size:13px;font-weight:600;color:var(--fxn-text-main);line-height:1.35;word-break:break-word;">${esc(title)}</span>
                            <a href="${esc(editUrl)}" target="_blank" title="Открыть редактирование лота" style="color:var(--fxn-text-desc);text-decoration:none;font-size:12px;flex-shrink:0;">↗</a>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px;font-size:11px;color:var(--fxn-text-desc);">
                            <span>#${esc(oid)}</span>
                            ${cat ? `<span style="padding:1px 6px;border-radius:5px;border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.1));">${esc(cat)}</span>` : ''}
                            ${price ? `<span>${esc(price)}</span>` : ''}
                            <span class="fp-inactive-status" style="font-weight:600;"></span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        listEl.querySelectorAll('.fp-inactive-lot-cb').forEach(cb => {
            cb.addEventListener('change', updateCounts);
        });
        updateCounts();
    };

    // Bind handlers cleanly (overwrite onclick so re-opening doesn't duplicate listeners)
    if (xBtn) xBtn.onclick = closeModal;
    if (closeBtn) closeBtn.onclick = closeModal;
    overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };

    if (searchEl) {
        searchEl.value = '';
        searchEl.oninput = () => {
            const q = searchEl.value.trim().toLowerCase();
            listEl.querySelectorAll('.fp-inactive-row').forEach(row => {
                row.style.display = (!q || (row.dataset.search || '').includes(q)) ? 'flex' : 'none';
            });
            updateCounts();
        };
    }

    if (selectAllBtn) {
        selectAllBtn.onclick = () => {
            const visible = Array.from(listEl.querySelectorAll('.fp-inactive-row')).filter(r => r.style.display !== 'none');
            const visCbs = visible.map(r => r.querySelector('.fp-inactive-lot-cb:not(:disabled)')).filter(Boolean);
            const shouldCheck = !visCbs.every(cb => cb.checked);
            visCbs.forEach(cb => { cb.checked = shouldCheck; });
            updateCounts();
        };
    }

    if (confirmBtn) {
        confirmBtn.onclick = async () => {
            if (isRunning) return;
            const checkedCbs = Array.from(listEl.querySelectorAll('.fp-inactive-lot-cb:checked:not(:disabled)'));
            if (!checkedCbs.length) return;

            const selectedIds = new Set(checkedCbs.map(cb => String(cb.dataset.offerId)));
            const selectedLots = currentLots.filter(l => selectedIds.has(String(l.offerId || l.id)));
            if (!selectedLots.length) return;

            isRunning = true;
            confirmBtn.disabled = true;
            if (closeBtn) closeBtn.disabled = true;
            if (selectAllBtn) selectAllBtn.disabled = true;
            if (progBox) progBox.style.display = 'block';
            if (progBar) progBar.style.width = '0%';
            if (progText) progText.textContent = `Запуск включения (${selectedLots.length} шт.)...`;

            const onProgress = (msg) => {
                if (!msg || msg.action !== 'fxnActivateInactiveProgress') return;
                const pct = msg.total > 0 ? Math.round((msg.current / msg.total) * 100) : 0;
                if (progBar) progBar.style.width = `${pct}%`;
                if (progText) progText.textContent = `Включение ${msg.current}/${msg.total}: ${msg.title || ''}`;

                const row = listEl.querySelector(`.fp-inactive-row[data-offer-id="${CSS.escape(String(msg.offerId))}"]`);
                const badge = row?.querySelector('.fp-inactive-status');
                const cb = row?.querySelector('.fp-inactive-lot-cb');
                if (badge) {
                    if (msg.status === 'working') {
                        badge.style.color = '#fbbf24';
                        badge.textContent = 'Включение...';
                    } else if (msg.status === 'ok') {
                        badge.style.color = '#4ade80';
                        badge.textContent = '✓ Включён';
                        if (cb) { cb.checked = false; cb.disabled = true; }
                        if (row) row.style.opacity = '0.65';
                    } else if (msg.status === 'error') {
                        badge.style.color = '#f87171';
                        badge.textContent = `✗ ${msg.error || 'Ошибка'}`;
                    }
                }
            };

            extApi.runtime.onMessage.addListener(onProgress);
            try {
                const actRes = await extApi.runtime.sendMessage({ action: 'activateAllInactiveLots', lots: selectedLots });
                if (!actRes || !actRes.success) throw new Error(actRes?.error || 'Ошибка включения лотов');

                (actRes.activatedIds || []).forEach(id => {
                    document.querySelectorAll(`a.tc-item[data-offer="${id}"], .tc-item[data-offer="${id}"], a.tc-item[href*="offer=${id}"], a.tc-item[href*="id=${id}"]`).forEach(el => {
                        el.classList.remove('warning');
                        el.style.opacity = '1';
                    });
                });
                if (typeof separateInactiveLots === 'function') separateInactiveLots();

                if (progBar) progBar.style.width = '100%';
                const summary = `Готово. Включено: ${actRes.ok} из ${actRes.total}${actRes.fail ? `, ошибок: ${actRes.fail}` : ''}.`;
                if (progText) {
                    progText.style.color = actRes.fail ? '#fbbf24' : '#4ade80';
                    progText.textContent = summary;
                }
                if (typeof showNotification === 'function') showNotification(summary, actRes.fail > 0);
            } catch (err) {
                if (progText) {
                    progText.style.color = '#f87171';
                    progText.textContent = `Ошибка: ${err.message}`;
                }
                if (typeof showNotification === 'function') showNotification(`Ошибка: ${err.message}`, true);
            } finally {
                try { extApi.runtime.onMessage.removeListener(onProgress); } catch (_) {}
                isRunning = false;
                if (closeBtn) closeBtn.disabled = false;
                if (selectAllBtn) selectAllBtn.disabled = false;
                updateCounts();
            }
        };
    }

    if (progBox) progBox.style.display = 'none';
    if (progText) progText.style.color = '';
    overlay.style.display = 'flex';

    if (Array.isArray(options.preloadedLots)) {
        renderLots(options.preloadedLots);
        return;
    }

    listEl.innerHTML = '<div class="fp-import-loader"></div>';
    if (confirmBtn) confirmBtn.disabled = true;
    try {
        const scanRes = await extApi.runtime.sendMessage({ action: 'getAllInactiveLots' });
        if (!scanRes || !scanRes.success) throw new Error(scanRes?.error || 'Не удалось получить список неактивных лотов');
        renderLots(scanRes.lots || []);
    } catch (err) {
        listEl.innerHTML = `<div class="fp-import-empty">Ошибка загрузки: ${esc(err.message)}</div>`;
    }
};

async function showExportModal() {
    const modal = document.getElementById('lot-io-export-modal');
    const listContainer = modal.querySelector('.lot-io-category-list');
    modal.style.display = 'flex';
    modal.style.zIndex = '20000000';
    listContainer.innerHTML = '<div class="fp-import-loader"></div>';

    try {
        const response = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({ action: 'getUserCategories' });
        if (!response.success) throw new Error(response.error);

        const categories = response.data;
        if (categories && categories.length > 0) {
            listContainer.innerHTML = categories.map(cat => `
                <label class="lot-io-category-item">
                    <input type="checkbox" data-id="${cat.id}">
                    <span class="lot-io-cat-name">${cat.name}</span>
                    <span class="lot-io-cat-count">${cat.lots ? cat.lots.length : 0} лотов</span>
                </label>
            `).join('');

            modal.querySelector('#lot-io-select-all').onclick = () => {
                const firstCheckbox = listContainer.querySelector('input');
                if (!firstCheckbox) return;
                const isChecked = firstCheckbox.checked;
                listContainer.querySelectorAll('input').forEach(cb => cb.checked = !isChecked);
            };

            modal.querySelector('#lot-io-export-confirm').onclick = async () => {
                if (isLotIoExportRunning) {
                    showNotification('Экспорт лотов уже выполняется...', true);
                    return;
                }
                const selectedCategoryIds = Array.from(listContainer.querySelectorAll('input:checked')).map(cb => cb.dataset.id);
                if (selectedCategoryIds.length === 0) {
                    showNotification('Выберите хотя бы одну категорию для экспорта.', true);
                    return;
                }
                modal.style.display = 'none';
                await startExportProcess(categories, selectedCategoryIds);
            };

        } else {
            listContainer.innerHTML = '<div class="fp-import-empty">Не найдено категорий на вашем профиле.</div>';
        }
    } catch (error) {
        listContainer.innerHTML = `<div class="fp-import-empty">Ошибка загрузки категорий: ${error.message}</div>`;
    }

    modal.querySelector('.foxen-modal-close').onclick = () => modal.style.display = 'none';
}

let isLotIoExportRunning = false;

async function startExportProcess(allCategories, selectedCategoryIds) {
    if (isLotIoExportRunning) {
        showNotification('Экспорт лотов уже выполняется...', true);
        return;
    }
    isLotIoExportRunning = true;

    try {
        const lotsToExport = [];
        const seenLotIds = new Set();
        allCategories.forEach(cat => {
            if (selectedCategoryIds.includes(String(cat.id))) {
                (cat.lots || []).forEach(lot => {
                    const lotIdStr = String(lot.id);
                    if (!seenLotIds.has(lotIdStr)) {
                        seenLotIds.add(lotIdStr);
                        lotsToExport.push(lot);
                    }
                });
            }
        });
        
        if (lotsToExport.length === 0) {
            showNotification('В выбранных категориях нет лотов для экспорта.', true);
            return;
        }

        createExportProgressBar();

        const exportedData = [];
        const exportedLotIds = new Set();
        let processedCount = 0;
        const totalLots = lotsToExport.length;

        for (const lot of lotsToExport) {
            const lotIdStr = String(lot.id);
            if (exportedLotIds.has(lotIdStr)) continue;

            processedCount++;
            updateExportProgressBar(processedCount, totalLots, lot.title);

            let attempts = 0;
            let success = false;
            while (attempts < 2 && !success) {
                attempts++;
                try {
                    const response = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({
                        action: 'getLotForExport',
                        offerId: lot.id,
                        nodeId: lot.nodeId
                    });
                    if (response && response.success) {
                        if (!exportedLotIds.has(lotIdStr)) {
                            exportedLotIds.add(lotIdStr);
                            exportedData.push({
                                sourceTitle: lot.title,
                                sourceCategory: lot.categoryName || '',
                                data: response.data
                            });
                        }
                        success = true;
                    } else {
                        throw new Error(response?.error || 'Не удалось получить данные лота');
                    }
                } catch (e) {
                    if (String(e.message || e).includes('429')) {
                        console.warn(`[Lot IO Export] 429 rate limit on lot "${lot.title}", waiting 10s...`);
                        await new Promise(resolve => setTimeout(resolve, 10000));
                    } else {
                        console.error(`Ошибка при экспорте лота "${lot.title}": ${e.message}`);
                        break;
                    }
                }
            }
            await new Promise(resolve => setTimeout(resolve, 300)); // Задержка между запросами
        }

        if (exportedData.length > 0) {
            const blob = new Blob([JSON.stringify(exportedData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `funpay_lots_export_${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showNotification(`Экспорт ${exportedData.length} лотов завершен!`, false);
        } else {
            showNotification('Не удалось экспортировать ни одного лота.', true);
        }
    } finally {
        isLotIoExportRunning = false;
        removeExportProgressBar();
    }
}


function handleFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const lots = JSON.parse(e.target.result);
            if (!Array.isArray(lots) || lots.length === 0) {
                throw new Error("Файл пуст или имеет неверный формат (ожидается массив лотов).");
            }
            if (confirm(`Вы уверены, что хотите импортировать ${lots.length} лотов? Это действие создаст новые предложения на вашем аккаунте.`)) {
                // Сразу открываем модальное окно прогресса
                const initialProcess = {
                    name: file.name || `Импорт от ${new Date().toLocaleString()}`,
                    state: 'running',
                    lots: lots.map(lot => ({
                        sourceTitle: lot.sourceTitle || lot.title || (lot.data && (lot.data['fields[summary][ru]'] || lot.data['fields[name][ru]'])) || `Лот #${lot.id || ''}`,
                        status: 'pending',
                        retries: 0,
                        error: null
                    })),
                    currentIndex: 0
                };
                updateImportProgressUI(initialProcess);

                const resp = await (typeof browser !== 'undefined' ? browser : chrome).runtime.sendMessage({
                    action: 'startLotImport',
                    lots: lots,
                    fileName: file.name
                });
                if (resp && !resp.success) {
                    throw new Error(resp.error || 'Не удалось запустить процесс импорта');
                }
            }
        } catch (error) {
            showNotification(`Ошибка импорта лотов: ${error.message}`, true);
        }
    };
    reader.readAsText(file);
    event.target.value = ''; // Сбрасываем input
}

function updateImportProgressUI(processData) {
    if (!processData || !processData.lots) return;
    const modal = document.getElementById('lot-io-import-progress-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    modal.style.zIndex = '20000000';

    const closeBtn = modal.querySelector('.foxen-modal-close');
    if (closeBtn) {
        closeBtn.onclick = () => {
            if (processData.finished || processData.state === 'postponed') {
                modal.style.display = 'none';
            } else if (confirm('Закрыть окно прогресса? Процесс импорта продолжит выполняться в фоне.')) {
                modal.style.display = 'none';
            }
        };
    }

    const listContainer = modal.querySelector('.lot-io-progress-list');
    const summary = modal.querySelector('#lot-io-progress-summary');
    const continueBtn = modal.querySelector('#lot-io-continue-btn');
    const cancelBtn = modal.querySelector('#lot-io-cancel-btn');
    const postponeControls = modal.querySelector('#lot-io-postpone-controls');

    let html = '';
    let successCount = 0;
    let pendingCount = 0;
    let errorCount = 0;
    let skippedCount = 0;

    const escapeText = (str) => {
        if (!str) return '';
        return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    };

    processData.lots.forEach((lot, index) => {
        let statusClass = '';
        let statusBadgeText = '';
        let iconName = '';
        let skipButton = '';
        let errorDetail = '';

        switch (lot.status) {
            case 'success':
                statusClass = 'status-success';
                statusBadgeText = 'Готово';
                iconName = 'check_circle';
                successCount++;
                if (lot.newId) {
                    errorDetail = `<div class="progress-item-success-link" style="margin-top:3px;"><a href="https://funpay.com/lots/offerEdit?offer=${lot.newId}" target="_blank" style="color:var(--fxn-primary,#a855f7); font-size:11px; text-decoration:underline;">Лот #${lot.newId} ↗</a></div>`;
                }
                break;
            case 'pending':
                statusClass = 'status-pending';
                statusBadgeText = lot.retries > 0 ? `Попытка ${lot.retries}` : 'В очереди';
                iconName = 'hourglass_top';
                pendingCount++;
                if (lot.error) {
                    errorDetail = `<div class="progress-item-error-msg" style="color:var(--fxn-warning,#f59e0b); font-size:11px; margin-top:3px;" title="${escapeText(lot.error)}">${escapeText(lot.error)}</div>`;
                }
                skipButton = `<button class="btn-lot-skip skip-lot-btn" data-index="${index}" title="Пропустить этот лот" type="button"><span class="material-symbols-rounded">skip_next</span></button>`;
                break;
            case 'error':
                statusClass = 'status-error';
                statusBadgeText = 'Ошибка';
                iconName = 'error';
                errorCount++;
                errorDetail = `<div class="progress-item-error-msg" title="${escapeText(lot.error)}">${escapeText(lot.error)}</div>`;
                skipButton = `<button class="btn-lot-skip skip-lot-btn" data-index="${index}" title="Пропустить этот лот" type="button"><span class="material-symbols-rounded">skip_next</span></button>`;
                break;
            case 'skipped':
                statusClass = 'status-skipped';
                statusBadgeText = 'Пропущено';
                iconName = 'redo';
                skippedCount++;
                break;
        }

        const title = escapeText(lot.sourceTitle || 'Лот без названия');

        html += `
            <div class="lot-io-progress-item ${statusClass}">
                <div class="progress-item-icon ${statusClass}">
                    <span class="material-symbols-rounded">${iconName}</span>
                </div>
                <div class="progress-item-info">
                    <div class="progress-item-title" title="${title}">${title}</div>
                    ${errorDetail}
                </div>
                <div class="progress-item-status-wrapper">
                    <span class="progress-item-badge ${statusClass}">${statusBadgeText}</span>
                    ${skipButton}
                </div>
            </div>
        `;
    });
    listContainer.innerHTML = html;

    const totalLots = processData.lots.length;
    const processedCount = successCount + errorCount + skippedCount;
    const progressPercent = totalLots > 0 ? Math.round((processedCount / totalLots) * 100) : 0;

    summary.innerHTML = `
        <div class="lot-io-progress-header">
            <div class="lot-io-progress-meta">
                <span class="lot-io-progress-title">${escapeText(processData.name || 'Импорт предложений')}</span>
                <span class="lot-io-progress-percent">${progressPercent}%</span>
            </div>
            <div class="lot-io-progress-track">
                <div class="lot-io-progress-bar" style="width: ${progressPercent}%;"></div>
            </div>
            <div class="lot-io-stats-chips">
                <div class="lot-io-chip chip-success" title="Успешно создано">
                    <span class="material-symbols-rounded">check_circle</span>
                    <span>${successCount} Готово</span>
                </div>
                <div class="lot-io-chip chip-pending" title="В очереди">
                    <span class="material-symbols-rounded">hourglass_top</span>
                    <span>${pendingCount} В очереди</span>
                </div>
                <div class="lot-io-chip chip-error" title="Ошибки">
                    <span class="material-symbols-rounded">error</span>
                    <span>${errorCount} Ошибок</span>
                </div>
                <div class="lot-io-chip chip-skipped" title="Пропущено">
                    <span class="material-symbols-rounded">redo</span>
                    <span>${skippedCount} Пропущено</span>
                </div>
                <div class="lot-io-chip chip-total" title="Всего в файле">
                    <span class="material-symbols-rounded">inventory_2</span>
                    <span>${totalLots} Всего</span>
                </div>
            </div>
            ${processData.finished ? `
                <div class="lot-io-finish-banner">
                    <span class="material-symbols-rounded">task_alt</span>
                    <div>
                        <strong>Импорт успешно завершен!</strong>
                        <p>Успешно: ${successCount} · Ошибок: ${errorCount} · Пропущено: ${skippedCount}</p>
                    </div>
                </div>
            ` : ''}
        </div>
    `;
    
    if (errorCount > 0 && pendingCount === 0 && !processData.finished && processData.state !== 'running') {
        continueBtn.style.display = 'inline-flex';
    } else {
        continueBtn.style.display = 'none';
    }
    
    if (processData.state === 'postponed' || processData.finished) {
        postponeControls.style.display = 'none';
    } else {
        postponeControls.style.display = 'block';
    }

    if (processData.finished) {
        continueBtn.style.display = 'none';
        cancelBtn.textContent = 'Закрыть';
        cancelBtn.onclick = () => modal.style.display = 'none';
    } else {
        cancelBtn.textContent = 'Отменить';
        cancelBtn.onclick = () => {
            if (confirm('Вы уверены, что хотите отменить импорт? Уже созданные лоты останутся.')) {
                chrome.runtime.sendMessage({ action: 'cancelLotImport' });
                modal.style.display = 'none';
            }
        };
        continueBtn.onclick = () => {
            chrome.runtime.sendMessage({ action: 'resumeLotImport' });
            continueBtn.style.display = 'none';
        };
    }

    // Обработчики для кнопок пропуска
    listContainer.querySelectorAll('.skip-lot-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index, 10);
            chrome.runtime.sendMessage({ action: 'skipLotImportItem', index });
        });
    });

    const postponeBtn = document.getElementById('lot-io-postpone-btn');
    if (postponeBtn) {
        postponeBtn.onclick = () => {
            if (confirm('Если процесс импорта завис на 5-й попытке, возможно, FunPay выдал лимит на создание лотов. Отложить импорт на 24 часа?')) {
                const extApi = typeof browser !== 'undefined' ? browser : chrome;
                extApi.runtime.sendMessage({ action: 'postponeLotImport' }, () => {
                    modal.style.display = 'none';
                    showNotification('Импорт отложен. Вы можете возобновить его на этой же вкладке.', false);
                    renderPendingImports();
                });
            }
        };
    }
}

async function renderPendingImports() {
    const container = document.getElementById('lot-io-pending-imports-list');
    if (!container) return;

    try {
        const { [IMPORT_PROCESS_KEY]: process } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get(IMPORT_PROCESS_KEY);

        if (process && process.state === 'postponed') {
            const pendingLots = (process.lots || []).filter(l => l.status === 'pending' || l.status === 'error').length;
            container.innerHTML = `
                <div class="lot-io-pending-card">
                    <div class="lot-io-pending-icon">
                        <span class="material-symbols-rounded">pause_circle</span>
                    </div>
                    <div class="lot-io-pending-details">
                        <div class="pending-import-name">${process.name || 'Отложенный импорт'}</div>
                        <div class="pending-import-sub">Осталось обработать: ${pendingLots} из ${process.lots?.length || 0} лотов. Процесс приостановлен из-за лимитов FunPay.</div>
                    </div>
                    <div class="pending-import-actions">
                        <button class="btn btn-solid btn-sm resume-import-btn" type="button">
                            <span class="material-symbols-rounded" style="font-size:16px;">play_arrow</span>
                            <span>Продолжить</span>
                        </button>
                        <button class="btn btn-ghost btn-sm delete-import-btn" type="button" title="Удалить отложенный импорт">
                            <span class="material-symbols-rounded" style="font-size:16px;">delete</span>
                        </button>
                    </div>
                </div>
            `;
        } else {
            container.innerHTML = `
                <div class="lot-io-pending-empty">
                    <span class="material-symbols-rounded">schedule</span>
                    <span>Нет активных отложенных процессов импорта</span>
                </div>
            `;
        }
        
        container.querySelector('.resume-import-btn')?.addEventListener('click', () => {
            chrome.runtime.sendMessage({ action: 'resumeLotImport' });
            container.innerHTML = `
                <div class="lot-io-pending-empty">
                    <span class="material-symbols-rounded">autorenew</span>
                    <span>Возобновление процесса...</span>
                </div>
            `;
        });
        
        container.querySelector('.delete-import-btn')?.addEventListener('click', () => {
            if (confirm('Удалить этот отложенный импорт?')) {
                chrome.runtime.sendMessage({ action: 'cancelLotImport' });
                renderPendingImports();
            }
        });

    } catch (error) {
        container.innerHTML = `
            <div class="lot-io-pending-empty">
                <span class="material-symbols-rounded">error</span>
                <span>Ошибка загрузки отложенных импортов: ${error.message}</span>
            </div>
        `;
    }
}