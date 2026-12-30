// background/autobump.js
import { getAuthDetailsForBackground, fetchWithTabFallback } from './auth_helper.js';
import { parseHtmlViaOffscreen } from './offscreen_helper.js';

export const BUMP_ALARM_NAME = 'foxenAutoBump';

async function logToConsole(message) {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(`[Foxen AutoBump] ${logMessage}`);
    try {
        const tabs = await (typeof browser !== 'undefined' ? browser : chrome).tabs.query({ url: "*://*.funpay.com/*" });
        if (tabs.length > 0) {
            tabs.forEach(tab => {
                try {
                    (typeof browser !== 'undefined' ? browser : chrome).tabs.sendMessage(tab.id, {
                        action: 'logToAutoBumpConsole',
                        message: logMessage
                    }, () => { let err = chrome.runtime.lastError; });
                } catch(e) {}
            });
        }
    } catch (error) {
        console.error("Error sending log message to content script:", error);
    }
}

// parseHtmlViaOffscreen imported from ./offscreen_helper.js

async function getAuthDetails() {
    const auth = await getAuthDetailsForBackground();
    if (!auth || (!auth.userId && !auth.golden_key)) {
        throw new Error('Не удалось получить данные сессии FunPay. Вы вошли в свой аккаунт FunPay? Откройте страницу сайта.');
    }
    const cookies = (auth.golden_key && auth.golden_key !== 'active_session')
        ? (auth.phpsessid ? `golden_key=${auth.golden_key}; PHPSESSID=${auth.phpsessid};` : `golden_key=${auth.golden_key};`)
        : '';
    const csrfToken = auth.csrf_token || auth.csrfToken;
    const userId = auth.userId;
    if (!userId || !csrfToken) {
        throw new Error('Не удалось получить userId или csrfToken. Откройте вкладку FunPay или войдите заново.');
    }
    return { cookies, userId, csrfToken, golden_key: auth.golden_key, phpsessid: auth.phpsessid };
}

export function extractNodeIdFromCatId(catId) {
    const m = String(catId || '').match(/\/(?:lots|chips)\/(\d+)/);
    return m ? m[1] : null;
}

export function filterBumpCategories(categories, opts = {}) {
    const {
        foxenSelectiveBumpEnabled = false,
        foxenSelectedBumpCategories = [],
        foxenBumpOnlyAutoDelivery = false,
        foxenExcludedBumpCategories = []
    } = opts;

    const excludedCatSet = new Set((foxenExcludedBumpCategories || []).map(String));
    const selectedCatSet = new Set((foxenSelectedBumpCategories || []).map(String));

    let list = Array.isArray(categories) ? categories.slice() : [];
    const excludedNodeIds = new Set();

    // Собираем node_id исключённых категорий
    for (const catId of excludedCatSet) {
        const nid = extractNodeIdFromCatId(catId);
        if (nid) excludedNodeIds.add(nid);
    }

    if (foxenBumpOnlyAutoDelivery) {
        list = list.filter(cat => cat.hasAutoDelivery);
    }

    let allowedNodeIds = null;
    if (foxenSelectiveBumpEnabled) {
        if (selectedCatSet.size === 0) {
            return { filtered: [], excludedNodeIds, allowedNodeIds: new Set(), selectiveEmpty: true };
        }
        allowedNodeIds = new Set();
        for (const catId of selectedCatSet) {
            const nid = extractNodeIdFromCatId(catId);
            if (nid) allowedNodeIds.add(nid);
        }
        list = list.filter(cat => selectedCatSet.has(String(cat.id)));
    }

    const filtered = list.filter(cat => !excludedCatSet.has(String(cat.id || '')));

    return { filtered, excludedNodeIds, allowedNodeIds, selectiveEmpty: false };
}

export function filterModalNodeIds(nodeIds, excludedNodeIds, allowedNodeIds) {
    return (Array.isArray(nodeIds) ? nodeIds : []).filter(id => {
        const sid = String(id);
        if (excludedNodeIds && excludedNodeIds.has(sid)) return false;
        if (allowedNodeIds && !allowedNodeIds.has(sid)) return false;
        return true;
    });
}

async function raiseCategory(categoryData, auth, filterSets = {}) {
    const { cookies, csrfToken } = auth;
    const { gameId, nodeId, categoryName } = categoryData;
    const { excludedNodeIds = null, allowedNodeIds = null } = filterSets;
    
    const initialData = new URLSearchParams({ game_id: gameId, node_id: nodeId });
    const headers = {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Csrf-Token': csrfToken
    };
    if (cookies) {
        headers['Cookie'] = cookies;
    }

    let response = await fetchWithTabFallback('https://funpay.com/lots/raise', {
        method: 'POST',
        headers: headers,
        body: initialData.toString(),
        credentials: 'include'
    });
    let responseText = await response.text();

    try {
        const jsonResponse = JSON.parse(responseText);
        if (jsonResponse.modal) {
            const modalHtml = jsonResponse.modal;
            
            const checkboxRegex = /<div class="checkbox"[^>]*>.*?<input[^>]*value="(\d+)"/g;
            const rawNodeIds = Array.from(modalHtml.matchAll(checkboxRegex), match => match[1]);
            const nodeIds = filterModalNodeIds(rawNodeIds, excludedNodeIds, allowedNodeIds);

            if (nodeIds.length > 0) {
                const multiRaiseData = new URLSearchParams();
                multiRaiseData.append('game_id', gameId);
                multiRaiseData.append('node_id', nodeId);
                nodeIds.forEach(id => multiRaiseData.append('node_ids[]', id));
                
                response = await fetchWithTabFallback('https://funpay.com/lots/raise', {
                    method: 'POST',
                    headers: headers,
                    body: multiRaiseData.toString(),
                    credentials: 'include'
                });
                responseText = await response.text();

            } else {
                const reason = rawNodeIds.length > 0
                    ? 'Все подкатегории исключены настройками пользователя.'
                    : 'Модальное окно не содержит подкатегорий для поднятия.';
                await logToConsole(`Не поднято: ${categoryName}. Причина: ${reason}`);
                return false;
            }
        }
    } catch (e) { }
    
    if (responseText.includes('подняты') || responseText.includes('raised')) {
        await logToConsole(`Поднято: ${categoryName}`);
        return true;
    } else {
        let errorMsg = responseText;
        try {
            const errJson = JSON.parse(responseText);
            errorMsg = errJson.msg || JSON.stringify(errJson);
        } catch(e) {
            errorMsg = responseText.replace(/<[^>]*>/g, '').trim();
        }
        await logToConsole(`Не поднято: ${categoryName}. Причина: ${errorMsg}`);
        return false;
    }
}

// --- ИЗМЕНЕННАЯ ФУНКЦИЯ ---
let _isBumpCycleRunning = false;

export async function runBumpCycle() {
    if (_isBumpCycleRunning) return { raised: 0, errors: 0, skipped: 0, raisedNames: [], skippedNames: [] };
    _isBumpCycleRunning = true;
    const summary = { raised: 0, errors: 0, skipped: 0, raisedNames: [], skippedNames: [] };
    try {
        const storageOpts = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get([
            'foxenSelectiveBumpEnabled',
            'foxenSelectedBumpCategories',
            'foxenBumpOnlyAutoDelivery',
            'foxenExcludedBumpCategories'
        ]);

        const auth = await getAuthDetails();
        const userUrl = `https://funpay.com/users/${auth.userId}/`;
        const userHeaders = auth.cookies ? { 'Cookie': auth.cookies } : {};
        const userPageResponse = await fetchWithTabFallback(userUrl, { credentials: 'include', cache: 'no-store', headers: userHeaders });
        const userPageHtml = await userPageResponse.text();

        // Получаем структурированный список категорий
        const rawCategories = await parseHtmlViaOffscreen(userPageHtml, 'parseUserCategories');

        if (storageOpts.foxenBumpOnlyAutoDelivery) {
            await logToConsole(`Режим "Только автовыдача" активен. Фильтрация...`);
        }
        if (storageOpts.foxenSelectiveBumpEnabled && storageOpts.foxenSelectedBumpCategories?.length) {
            await logToConsole(`Режим выборочного поднятия активен. Выбрано категорий: ${storageOpts.foxenSelectedBumpCategories.length}.`);
        }
        if ((storageOpts.foxenExcludedBumpCategories?.length || 0) > 0) {
            await logToConsole(`Исключено категорий: ${storageOpts.foxenExcludedBumpCategories.length}.`);
        }

        const { filtered: categories, excludedNodeIds, allowedNodeIds, selectiveEmpty } = filterBumpCategories(rawCategories, storageOpts);
        if (selectiveEmpty) {
            await logToConsole("Выборочное поднятие включено, но категории не выбраны. Ничего не будет поднято.");
            return summary;
        }
        
        // Преобразуем отфильтрованный список в URL
        let categoryUrls = categories.map(cat => new URL(cat.id, 'https://funpay.com/'));

        if (categoryUrls.length === 0) {
            await logToConsole("Нет категорий для поднятия (согласно настройкам).");
            return summary;
        }
        
        const categoryUrlHrefs = categoryUrls.map(url => url.href);

        for (const categoryUrl of categoryUrlHrefs) {
            const catHeaders = auth.cookies ? { 'Cookie': auth.cookies } : {};
            const categoryPageResponse = await fetchWithTabFallback(categoryUrl, { credentials: 'include', cache: 'no-store', headers: catHeaders });
            
            const urlParts = categoryUrl.split('/');
            const guessedName = urlParts.length > 2 ? urlParts[urlParts.length - 2] : 'Неизвестная категория';
            
            if (!categoryPageResponse.ok) {
                await logToConsole(`Не поднято: ${guessedName}. Причина: Ошибка загрузки страницы ${categoryPageResponse.status}.`);
                summary.errors++;
                continue;
            }
            
            const categoryPageHtml = await categoryPageResponse.text();
            
            const categoryNameMatch = categoryPageHtml.match(/<span class="inside">([^<]+)<\/span>/);
            const categoryName = categoryNameMatch ? categoryNameMatch[1].trim() : guessedName;

            const raiseButtonRegex = /<button[^>]+class="[^"]*js-lot-raise[^"]*"[^>]*data-game="(\d+)"[^>]*data-node="([^"]+)"/;
            const raiseButtonMatch = categoryPageHtml.match(raiseButtonRegex);

            if (raiseButtonMatch) {
                const categoryData = { 
                    gameId: raiseButtonMatch[1], 
                    nodeId: raiseButtonMatch[2],
                    categoryName: categoryName
                };
                const ok = await raiseCategory(categoryData, auth, { excludedNodeIds, allowedNodeIds });
                if (ok) {
                    summary.raised++;
                    summary.raisedNames.push(categoryName);
                } else {
                    summary.skipped++;
                    summary.skippedNames.push(categoryName);
                }
            } else {
                await logToConsole(`Не поднято: ${categoryName}. Причина: Не найдена кнопка поднятия.`);
                summary.skipped++;
                summary.skippedNames.push(categoryName);
            }
            await new Promise(resolve => setTimeout(resolve, 4500)); // 2.9: increased to 4.5s to avoid rate limiting
        }
        return summary;
    } catch (error) {
        await logToConsole(`Не поднято: [Системная ошибка]. Причина: ${error.message}`);
        summary.errors++;
        throw error;
    } finally {
        _isBumpCycleRunning = false;
        await (typeof browser !== 'undefined' ? browser : chrome).storage.local.set({ foxenLastAutoBumpTime: Date.now() });
    }
}

export async function startAutoBump(cooldownMinutes) {
    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    // Жёстко ограничиваем минимальный интервал до 10 минут для защиты от спама
    let interval = parseInt(cooldownMinutes, 10);
    if (isNaN(interval) || interval < 10) {
        interval = 10;
    }

    await extApi.storage.local.set({ 
        foxenBumpInterval: interval,
        foxenAutoBumpRunning: true,
        foxenLastAutoBumpTime: 0 // Сбрасываем время для немедленного запуска
    });
    // Сохраняем будильник как запасной вариант (fallback)
    await extApi.alarms.create(BUMP_ALARM_NAME, { delayInMinutes: 1, periodInMinutes: interval });
    await runBumpCycle();
}

export async function stopAutoBump() {
    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    await extApi.storage.local.set({ foxenAutoBumpRunning: false });
    await extApi.alarms.clear(BUMP_ALARM_NAME);
}

// Прослушивание пингов со страницы для стабильного интервала (как в AutoRaise.js)
(typeof browser !== 'undefined' ? browser : chrome).runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'fxnAutobumpPing') {
        handleAutobumpPing();
    }
});

async function handleAutobumpPing() {
    const extApi = typeof browser !== 'undefined' ? browser : chrome;
    const { foxenAutoBumpRunning, foxenBumpInterval, autoBumpCooldown, foxenLastAutoBumpTime } = await extApi.storage.local.get([
        'foxenAutoBumpRunning', 'foxenBumpInterval', 'autoBumpCooldown', 'foxenLastAutoBumpTime'
    ]);
    
    if (!foxenAutoBumpRunning) return;
    
    const minutes = parseInt(autoBumpCooldown, 10) || parseInt(foxenBumpInterval, 10) || 245;
    const intervalMs = Math.max(10, minutes) * 60 * 1000;
    const last = foxenLastAutoBumpTime || 0;
    const diff = intervalMs - (Date.now() - last);
    
    // Если время вышло и цикл ещё не запущен, стартуем его
    if (diff <= 0 && !_isBumpCycleRunning) {
        await extApi.storage.local.set({ foxenLastAutoBumpTime: Date.now() });
        runBumpCycle();
    }
}