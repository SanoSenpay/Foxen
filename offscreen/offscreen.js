// offscreen/offscreen.js

(function startOffscreenKeepalive() {
    const PING_MS = 20000; // < 30s worker idle timeout
    setInterval(() => {
        try {
            chrome.runtime.sendMessage({ target: 'background', action: 'fxnEngineKeepalive', t: Date.now() })
                .catch(() => {});
        } catch (_) {}
    }, PING_MS);
})();

function fxnCleanDescriptionHtml(rawHtml) {
    if (!rawHtml) return '';
    let html = String(rawHtml);
    // Убираем реальные переносы/табы исходника - они НЕ являются контентом.
    html = html.replace(/[\r\n\t]+/g, ' ');
    // <br> и закрытия блоков → один перенос.
    html = html.replace(/<br\s*\/?>/gi, '\n');
    html = html.replace(/<\/(p|div|li)>/gi, '\n');
    html = html.replace(/<li[^>]*>/gi, '');
    // Снимаем оставшиеся теги.
    html = html.replace(/<[^>]+>/g, '');
    // Декодируем базовые HTML-сущности.
    const ent = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
    html = html.replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/gi, m => ent[m.toLowerCase()] || m);
    return fxnNormalizeText(html);
}

// Нормализует уже готовый текст: убирает лишние пробелы в строках,
// схлопывает 2+ пустых строк в одну и обрезает края.
function fxnNormalizeText(text) {
    if (!text) return '';
    return String(text)
        .replace(/\r\n?/g, '\n')                 // CRLF → LF
        .split('\n')
        .map(l => l.trim())
        .join('\n')
        .replace(/[ \t]{2,}/g, ' ')              // двойные пробелы → один
        .replace(/\n{3,}/g, '\n\n')              // 3+ переносов → одна пустая строка (намеренные пустые строки сохраняем)
        .trim();
}

// --- КОД ДЛЯ СТАТИСТИКИ ---

const RUSSIAN_MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const EN_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const RU_SHORT = ["янв", "фев", "мар", "апр", "май", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const EN_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function findMonthIndex(str) {
    if (!str) return -1;
    const s = str.toLowerCase().trim();
    let idx = RUSSIAN_MONTHS.indexOf(s);
    if (idx !== -1) return idx;
    idx = EN_MONTHS.indexOf(s);
    if (idx !== -1) return idx;
    idx = RU_SHORT.findIndex(m => s.startsWith(m));
    if (idx !== -1) return idx;
    idx = EN_SHORT.findIndex(m => s.startsWith(m));
    if (idx !== -1) return idx;
    return -1;
}

function parseFunPayDate(dateString) {
    if (!dateString) return 0;
    const now = new Date();
    const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
    const mskNowDate = new Date(now.getTime() + MSK_OFFSET_MS); // компоненты .getUTC* = MSK
    const currentYear = mskNowDate.getUTCFullYear();
    const currentMonth = mskNowDate.getUTCMonth();
    const normalizedDate = dateString.trim().toLowerCase().replace(/\s+/g, ' ');

    // 1. Сегодня / Вчера (проверяем абсолютные даты раньше относительных)
    if (normalizedDate.includes("сегодня") || normalizedDate.includes("today")) {
        const match = normalizedDate.match(/(?:сегодня|today)[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2})/i);
        const hours = match ? parseInt(match[1], 10) : 0;
        const minutes = match ? parseInt(match[2], 10) : 0;
        return Date.UTC(currentYear, currentMonth, mskNowDate.getUTCDate(), hours, minutes) - MSK_OFFSET_MS;
    }

    if (normalizedDate.includes("вчера") || normalizedDate.includes("yesterday")) {
        const match = normalizedDate.match(/(?:вчера|yesterday)[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2})/i);
        const mskYesterday = new Date(mskNowDate.getTime() - 24 * 60 * 60 * 1000);
        const hours = match ? parseInt(match[1], 10) : 0;
        const minutes = match ? parseInt(match[2], 10) : 0;
        return Date.UTC(mskYesterday.getUTCFullYear(), mskYesterday.getUTCMonth(), mskYesterday.getUTCDate(), hours, minutes) - MSK_OFFSET_MS;
    }

    // 2. Формат "15 мая 2025, 14:30", "15 мая 2025 г., 14:30", "15 мая, 14:30", "15 мая 2025", "15 мая 2025 г."
    const textDateMatch = normalizedDate.match(/(\d{1,2})\s+([a-zа-яё.]+?)(?:\s+(\d{4}))?(?:\s*г\.?)?(?:[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2}))?(?:\s|$)/i);
    if (textDateMatch) {
        const day = parseInt(textDateMatch[1], 10);
        const mi = findMonthIndex(textDateMatch[2]);
        if (mi !== -1) {
            const y = textDateMatch[3] ? parseInt(textDateMatch[3], 10) : (mi > currentMonth ? currentYear - 1 : currentYear);
            const hours = textDateMatch[4] ? parseInt(textDateMatch[4], 10) : 0;
            const minutes = textDateMatch[5] ? parseInt(textDateMatch[5], 10) : 0;
            return Date.UTC(y, mi, day, hours, minutes) - MSK_OFFSET_MS;
        }
    }

    // 3. Цифровой формат: "15.05.2025, 14:30", "15.05.2025", "15.05.25"
    const numDateMatch = normalizedDate.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?:[,\s]+(?:в\s+|at\s+)?(\d{1,2}):(\d{2}))?/);
    if (numDateMatch) {
        const day = parseInt(numDateMatch[1], 10);
        const monthIdx = parseInt(numDateMatch[2], 10) - 1;
        if (monthIdx >= 0 && monthIdx <= 11) {
            let y = currentYear;
            if (numDateMatch[3]) {
                const rawY = parseInt(numDateMatch[3], 10);
                y = rawY < 100 ? (rawY > 50 ? 1900 + rawY : 2000 + rawY) : rawY;
            } else if (monthIdx > currentMonth) {
                y = currentYear - 1;
            }
            const hours = numDateMatch[4] ? parseInt(numDateMatch[4], 10) : 0;
            const minutes = numDateMatch[5] ? parseInt(numDateMatch[5], 10) : 0;
            return Date.UTC(y, monthIdx, day, hours, minutes) - MSK_OFFSET_MS;
        }
    }

    // 4. Относительные даты (только если нет двоеточия/точного времени)
    if (!normalizedDate.includes(':')) {
        const relMinMatch = normalizedDate.match(/(\d+)\s*(?:мин|минут\w*)\s*назад/i);
        if (relMinMatch) return now.getTime() - parseInt(relMinMatch[1], 10) * 60 * 1000;

        const relHourMatch = normalizedDate.match(/(\d+)\s*(?:ч|час\w*)\s*назад/i);
        if (relHourMatch) return now.getTime() - parseInt(relHourMatch[1], 10) * 3600 * 1000;

        const relDayMatch = normalizedDate.match(/(\d+)\s*(?:дн\w*|день|дня)\s*назад/i);
        if (relDayMatch) return now.getTime() - parseInt(relDayMatch[1], 10) * 86400 * 1000;

        const relWeekMatch = normalizedDate.match(/(\d+)\s*(?:нед\w*|недел\w*)\s*назад/i);
        if (relWeekMatch) return now.getTime() - parseInt(relWeekMatch[1], 10) * 7 * 86400 * 1000;

        const relMonthMatch = normalizedDate.match(/(?:(\d+)\s*)?(?:мес\w*|месяц\w*)\s*назад/i);
        if (relMonthMatch) {
            const count = relMonthMatch[1] ? parseInt(relMonthMatch[1], 10) : 1;
            return now.getTime() - count * 30 * 86400 * 1000;
        }

        const relYearMatch = normalizedDate.match(/(?:(\d+)\s*)?(?:год\w*|лет)\s*назад/i);
        if (relYearMatch) {
            const count = relYearMatch[1] ? parseInt(relYearMatch[1], 10) : 1;
            return now.getTime() - count * 365 * 86400 * 1000;
        }
    }

    return 0;
}

function parseFinancePage(html) {
    try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const continueInput = doc.querySelector("input[type='hidden'][name='continue']");
        const rawNext = continueInput ? (continueInput.value || "").trim() : "";
        let nextId = rawNext ? rawNext : null; // пустой continue = больше страниц нет
        const rows = doc.querySelectorAll(".tc-item[data-transaction]");
        if (!rows || rows.length === 0) return { nextId: null, txns: [] };
        const txns = [];
        rows.forEach(row => {
            try {
                const id = row.getAttribute("data-transaction") || "";
                if (!id) return;
                const title = row.querySelector(".tc-title")?.textContent.trim() || "";
                // статус: complete / cancel / waiting (по классам и тексту в строке)
                let status = "complete";
                const rowClasses = Array.from(row.classList).join(' ').toLowerCase();
                const statusText = row.querySelector(".tc-status, .tc-state")?.textContent.trim() || "";
                const fullText = (row.textContent || "").toLowerCase();

                if (
                    rowClasses.includes("transaction-status-cancel") ||
                    rowClasses.includes("transaction-status-canceled") ||
                    rowClasses.includes("transaction-status-refunded") ||
                    rowClasses.includes("cancel") ||
                    rowClasses.includes("canceled") ||
                    rowClasses.includes("refunded") ||
                    rowClasses.includes("disabled") ||
                    /\b(отменено|отменен|отмена|canceled|cancelled|refunded)\b/i.test(statusText) ||
                    (!/^Отмена вывода/i.test(title) && /\b(отменено|отменен|canceled|cancelled|refunded)\b/i.test(fullText))
                ) {
                    status = "cancel";
                } else if (
                    rowClasses.includes("transaction-status-waiting") ||
                    rowClasses.includes("waiting") ||
                    rowClasses.includes("pending") ||
                    /\b(ожидание|в обработке|waiting|pending)\b/i.test(statusText)
                ) {
                    status = "waiting";
                }
                // тип операции по тексту описания
                let type = "other";
                if (/^Заказ\s/i.test(title)) type = "order";
                else if (/^Отмена вывода/i.test(title)) type = "withdraw_cancel";
                else if (/^Вывод денег/i.test(title)) type = "withdraw";
                else if (/^Пополнение баланса/i.test(title)) type = "payment";
                // сумма и знак
                const priceEl = row.querySelector(".tc-price, .tc-item-price, [class*='price']");
                const rawPriceText = (priceEl ? priceEl.textContent : "") || "";
                const normPriceText = rawPriceText.replace(/[\u00a0\u202f\u2009\s]+/g, " ").trim();

                // Валюта: RUB по умолчанию (рубли на FunPay могут отображаться как ₽, руб, RUB или ¤)
                let currency = "RUB";
                const checkCurText = (normPriceText + " " + (row.textContent || "")).toLowerCase();
                if (normPriceText.includes("$") || /usd/i.test(checkCurText)) {
                    currency = "USD";
                } else if (normPriceText.includes("€") || /eur/i.test(checkCurText)) {
                    currency = "EUR";
                } else if (normPriceText.includes("₽") || /rub|руб|¤/i.test(checkCurText)) {
                    currency = "RUB";
                } else {
                    currency = "RUB";
                }

                // Извлечение суммы
                let amount = 0;
                if (priceEl && priceEl.getAttribute("data-s")) {
                    amount = parseFloat(priceEl.getAttribute("data-s")) || 0;
                }
                if (!amount && normPriceText) {
                    const digitsOnly = normPriceText.replace(/[^\d.,]/g, "").replace(/\s+/g, "");
                    let cleanNum = digitsOnly;
                    if (cleanNum.includes(",") && cleanNum.includes(".")) {
                        if (cleanNum.lastIndexOf(",") > cleanNum.lastIndexOf(".")) {
                            cleanNum = cleanNum.replace(/\./g, "").replace(",", ".");
                        } else {
                            cleanNum = cleanNum.replace(/,/g, "");
                        }
                    } else if (cleanNum.includes(",")) {
                        cleanNum = cleanNum.replace(",", ".");
                    }
                    const numMatch = cleanNum.match(/\d+(?:\.\d+)?/);
                    if (numMatch) {
                        amount = parseFloat(numMatch[0]) || 0;
                    }
                }

                // Знак операции: минус в строке, или класс text-danger, или тип операции
                let isNegative = /^[−\-–—]/.test(normPriceText) || /[−\-–—]/.test(normPriceText.split(/\d/)[0] || "");
                if (type === "withdraw") isNegative = true;
                if (type === "withdraw_cancel" || type === "payment") isNegative = false;
                const signed = isNegative ? -Math.abs(amount) : Math.abs(amount);

                const dateText = row.querySelector(".tc-date-time")?.textContent.trim() || "";
                const date = parseFunPayDate(dateText);
                // номер платёжной системы / реквизит (для выводов/пополнений) — необязательно
                const wallet = row.querySelector(".tc-payment-number")?.textContent.trim() || "";
                txns.push({ id, type, status, title, amount: Math.abs(amount), signed, currency, date, dateText, wallet });
            } catch (e) {
                console.error("Foxen Offscreen: ошибка парсинга финоперации:", e);
            }
        });
        // Резервный курсор: если форма не отдала continue, берём id ПОСЛЕДНЕЙ
        // операции на странице — FunPay-пагинация курсорная по id транзакции.
        if (!nextId && txns.length) {
            const lastId = txns[txns.length - 1].id;
            if (lastId) nextId = lastId;
        }
        return { nextId, txns };
    } catch (e) {
        console.error("Foxen Offscreen: глобальная ошибка парсинга финансов:", e);
        return { nextId: null, txns: [] };
    }
}

function parseSalesPage(html) {
    try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        let nextOrderId = null;
        const continueInput = doc.querySelector("input[name='continue'], [name='continue'], [data-continue]");
        if (continueInput) {
            const val = (continueInput.value || continueInput.getAttribute('data-continue') || "").trim();
            if (val) nextOrderId = val;
        }
        if (!nextOrderId) {
            const continueLink = doc.querySelector("a[href*='continue='], [data-href*='continue=']");
            if (continueLink) {
                const href = continueLink.getAttribute('href') || continueLink.getAttribute('data-href') || '';
                const m = href.match(/[?&]continue=([^&#]+)/);
                if (m) nextOrderId = decodeURIComponent(m[1]).trim();
            }
        }

        const orderRows = doc.querySelectorAll(".tc-item");
        if (!orderRows || orderRows.length === 0) {
            return { nextOrderId: null, orders: [] };
        }
        const orders = [];
        orderRows.forEach(row => {
            try {
                const classList = row.classList;
                const statusEl = row.querySelector(".tc-status");
                const statusText = (statusEl ? statusEl.textContent : row.textContent) || "";
                let orderStatus = "closed";
                if (classList.contains("warning") || statusText.includes("Возврат") || statusText.includes("Отменен") || /refund/i.test(statusText)) {
                    orderStatus = "refunded";
                } else if (classList.contains("info") || statusText.includes("Оплачен") || /paid/i.test(statusText)) {
                    orderStatus = "paid";
                } else {
                    orderStatus = "closed";
                }

                const href = row.getAttribute("href") || "";
                const idMatch = href.match(/\/orders\/([A-Za-z0-9]+)/);
                const orderId = idMatch ? idMatch[1] : (row.querySelector(".tc-order")?.textContent?.replace(/^[#\s]+/, '').trim() || "");
                if (!orderId) return;
                let description = row.querySelector(".order-desc div:not(.text-muted), .tc-desc-text")?.textContent.trim() || "";
                if (!description) {
                    const descContainer = row.querySelector(".order-desc, .tc-desc");
                    if (descContainer) {
                        const clone = descContainer.cloneNode(true);
                        clone.querySelectorAll(".text-muted").forEach(el => el.remove());
                        description = clone.textContent.trim();
                    }
                }
                const subcategoryName = row.querySelector(".text-muted")?.textContent.trim() || "";
                const priceText = row.querySelector(".tc-price")?.textContent || "";
                const cleanPrice = priceText.replace(/[\s\u00A0\u202F]/g, "").replace(",", ".");
                const pMatch = cleanPrice.match(/-?\d+(?:\.\d+)?/);
                const price = pMatch ? parseFloat(pMatch[0]) : 0;
                let currency = "RUB";
                if (priceText.includes("₽") || /rub|руб/i.test(priceText)) currency = "RUB";
                else if (priceText.includes("$") || /usd/i.test(priceText)) currency = "USD";
                else if (priceText.includes("€") || /eur/i.test(priceText)) currency = "EUR";

                const isDeal = row.classList.contains("deal") || !!row.querySelector(".deal-icon, .tc-deal");
                const paymentType = isDeal ? "deal" : "regular";
                
                // Извлечение данных покупателя/продавца: строго приоритизируем .media-user-name,
                // чтобы не захватывать статус-индикатор (.media-user-status) и аватарку из .tc-user span
                const nameContainer = row.querySelector(".media-user-name");
                let buyerEl = null;
                if (nameContainer) {
                    buyerEl = nameContainer.querySelector("span[data-href], a, .pseudo-a, span") || nameContainer;
                }
                if (!buyerEl) {
                    const userCol = row.querySelector(".tc-user");
                    if (userCol) {
                        buyerEl = userCol.querySelector("a[href*='/users/'], [data-href*='/users/'], .pseudo-a, a");
                    }
                }
                if (!buyerEl) {
                    buyerEl = row.querySelector("a[href*='/users/'], [data-href*='/users/']");
                }

                let buyerUsername = buyerEl ? buyerEl.textContent.trim() : "";
                if (!buyerUsername && nameContainer) {
                    buyerUsername = nameContainer.textContent.trim();
                }
                buyerUsername = buyerUsername.replace(/\s+/g, " ").trim();

                const rawBuyerHref = buyerEl?.getAttribute("data-href") || 
                                     buyerEl?.getAttribute("href") || 
                                     nameContainer?.querySelector("[data-href]")?.getAttribute("data-href") ||
                                     nameContainer?.querySelector("[href]")?.getAttribute("href") ||
                                     row.querySelector(".tc-user [data-href]")?.getAttribute("data-href") ||
                                     row.querySelector(".tc-user [href]")?.getAttribute("href") || "";

                const buyerIdMatch = rawBuyerHref.match(/\/users\/(\d+)/);
                const buyerId = buyerIdMatch ? buyerIdMatch[1] : (rawBuyerHref.split("/").filter(Boolean).pop() || "");
                const dtEl = row.querySelector(".tc-date-time");
                let orderDateText = "";
                if (dtEl) {
                    orderDateText = dtEl.textContent.trim();
                } else {
                    const dateContainer = row.querySelector(".tc-date");
                    if (dateContainer) {
                        const clone = dateContainer.cloneNode(true);
                        clone.querySelectorAll(".tc-date-left, .tc-date-ago, .tc-date-passed").forEach(el => el.remove());
                        orderDateText = clone.textContent.trim();
                    }
                }
                const orderDate = parseFunPayDate(orderDateText);
                orders.push({ orderId, description, subcategoryName, price, currency, buyerUsername, buyerId, orderStatus, orderDate, orderDateText, paymentType });
            } catch (e) {
                console.error("Foxen Offscreen: Ошибка при парсинге одного заказа:", e, row);
            }
        });

        // Резервный курсор: если форма/ссылка не отдали токен continue, но на странице
        // есть заказы (полная страница = 16 или >= 10), используем id последнего заказа
        if (!nextOrderId && orders.length >= 10) {
            const lastO = orders[orders.length - 1];
            if (lastO && lastO.orderId) nextOrderId = lastO.orderId;
        }

        return { nextOrderId, orders };
    } catch (e) {
        console.error("Foxen Offscreen: Глобальная ошибка парсинга страницы продаж:", e);
        return { nextOrderId: null, orders: [] };
    }
}

function parseLotEditPage(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        // Пробуем специфичные селекторы FunPay, затем fallback на любой POST-form
        let form = doc.querySelector(
            'form.form-offer-editor, form[action*="offerSave"], form[action*="offerEdit"], form#offer-edit, form.lot-edit-form'
        );
        // Fallback: берём первую POST-форму на странице (FunPay иногда меняет классы/action)
        if (!form) {
            form = doc.querySelector('form[method="post"], form[method="POST"]');
        }
        // Последний fallback: любая форма с полем csrf_token (признак формы FunPay)
        if (!form) {
            form = Array.from(doc.querySelectorAll('form')).find(f =>
                f.querySelector('input[name="csrf_token"]')
            ) || null;
        }
        if (!form) {
            // Диагностика: логируем заголовок страницы и первые формы чтобы понять что вернул FunPay
            const title = doc.querySelector('title')?.textContent || '(no title)';
            const forms = Array.from(doc.querySelectorAll('form')).map(f =>
                `action=${f.getAttribute('action')||''} method=${f.getAttribute('method')||''} class=${f.className}`
            );
            console.error('Foxen Offscreen: parseLotEditPage — форма не найдена. title:', title, 'forms:', JSON.stringify(forms));
            throw new Error(`Форма редактирования лота не найдена на странице. title="${title}" forms=${forms.join('; ')}`);
        }

        const formData = new FormData(form);
        const dataObject = {};
        
        for (const [key, value] of formData.entries()) {
            dataObject[key] = value;
        }

        // FIX 2.8.4 (№6): FormData(form) пропускает часть полей (поле цены, сообщение
        // покупателю и др. могут не попадать - readonly/динамические/вне табличной
        // раскладки), из-за чего при импорте терялись ЦЕНА и СООБЩЕНИЕ ПОКУПАТЕЛЮ.
        // Дополнительно проходим по ВСЕМ именованным полям формы и дописываем то,
        // чего нет. Так экспорт снова берёт всё, как это работало в 2.7.
        form.querySelectorAll('input[name], select[name], textarea[name]').forEach(el => {
            const name = el.getAttribute('name');
            if (!name) return;
            const type = (el.getAttribute('type') || '').toLowerCase();
            // чекбоксы/радио берём только выбранные
            if ((type === 'checkbox' || type === 'radio')) {
                if (el.checked) dataObject[name] = el.value || 'on';
                else if (!(name in dataObject)) dataObject[name] = dataObject[name] || '';
                return;
            }
            // не затираем уже собранное непустое значение
            if (dataObject[name] == null || dataObject[name] === '') {
                dataObject[name] = (el.value != null ? el.value : '');
            }
        });

        // keep csrf_token for saving; remove only location
        delete dataObject.location;

        const backLink = doc.querySelector('a.js-back-link, a[href*="/lots/"], a[href*="/chips/"]');
        if (backLink) {
            dataObject.categoryName = backLink.textContent.trim();
            const m = backLink.getAttribute('href')?.match(/\/(?:lots|chips)\/(\d+)/i);
            if (m && !dataObject.node_id) dataObject.node_id = m[1];
        }
        if (!dataObject.categoryName) {
            const pageHeader = doc.querySelector('h1.page-header, .page-header');
            if (pageHeader) dataObject.categoryName = pageHeader.textContent.trim();
        }

        if (!dataObject.node_id && dataObject.node) dataObject.node_id = dataObject.node;
        if (!dataObject.node_id && dataObject.nodeId) dataObject.node_id = dataObject.nodeId;
        if (!dataObject.node_id) {
            const nodeInp = doc.querySelector('input[name="node_id"], input[name="node"], input[name="nodeId"], [data-node-id]');
            if (nodeInp) dataObject.node_id = nodeInp.value || nodeInp.getAttribute('data-node-id') || '';
        }

        // FIX 3.2: Зависимые поля (например, "Название игры" при выборе "Прочие") 
        // подгружаются FunPay через AJAX, поэтому их нет в чистом HTML формы.
        // Вытаскиваем их из встроенного JSON или data-атрибутов.
        try {
            const processOfferData = (offerObj) => {
                if (offerObj && offerObj.fields) {
                    for (const [key, val] of Object.entries(offerObj.fields)) {
                        if (typeof val === 'object' && val !== null) {
                            for (const [lang, lval] of Object.entries(val)) {
                                const fName = `fields[${key}][${lang}]`;
                                if (!dataObject[fName] && lval != null) dataObject[fName] = String(lval);
                            }
                        } else if (val != null) {
                            const fName = `fields[${key}]`;
                            if (!dataObject[fName]) dataObject[fName] = String(val);
                        }
                    }
                }
            };

            // Проверяем data-offer на любых элементах
            const offerEl = doc.querySelector('[data-offer]');
            if (offerEl) {
                try { processOfferData(JSON.parse(offerEl.getAttribute('data-offer'))); } catch (_) {}
            }

            // Проверяем inline-скрипты с поиском полных вложенных JSON-структур
            doc.querySelectorAll('script').forEach(script => {
                const text = script.textContent;
                if (!text || !text.includes('fields')) return;

                const varMatches = text.matchAll(/(?:var|let|const)\s+(?:offer|offerData|lotData|data)\s*=\s*\{/g);
                for (const match of varMatches) {
                    const startIdx = match.index + match[0].length - 1;
                    let depth = 0;
                    let endIdx = -1;
                    let inString = false;
                    let quoteChar = '';
                    let isEscaped = false;

                    for (let i = startIdx; i < text.length; i++) {
                        const char = text[i];
                        if (isEscaped) {
                            isEscaped = false;
                            continue;
                        }
                        if (char === '\\') {
                            isEscaped = true;
                            continue;
                        }
                        if (inString) {
                            if (char === quoteChar) {
                                inString = false;
                            }
                            continue;
                        }
                        if (char === '"' || char === "'") {
                            inString = true;
                            quoteChar = char;
                            continue;
                        }
                        if (char === '{') {
                            depth++;
                        } else if (char === '}') {
                            depth--;
                            if (depth === 0) {
                                endIdx = i;
                                break;
                            }
                        }
                    }

                    if (endIdx > startIdx) {
                        try {
                            const jsonStr = text.slice(startIdx, endIdx + 1);
                            let parsed = null;
                            try {
                                parsed = JSON.parse(jsonStr);
                            } catch (_) {
                                try {
                                    // Безопасная нормализация relaxed JSON без eval / new Function
                                    const normalized = jsonStr
                                        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
                                        .replace(/'/g, '"');
                                    parsed = JSON.parse(normalized);
                                } catch (_) {}
                            }
                            if (parsed) processOfferData(parsed);
                        } catch (_) {}
                    }
                }
            });
        } catch (err) {
            console.warn('Не удалось распарсить скрытые зависимые поля:', err);
        }

        // FIX 2.8.2 (№9): надёжно вытаскиваем «сообщение покупателю» (payment_msg).
        // FormData(form) иногда не захватывает это поле (ленивая отрисовка/свёрнутый
        // блок автовыдачи) - тогда сообщение покупателю терялось при импорте.
        // Дочитываем его напрямую из textarea по всем локалям, если оно пустое.
        form.querySelectorAll('textarea[name^="fields[payment_msg]"]').forEach(ta => {
            const name = ta.getAttribute('name');
            if (name && (dataObject[name] == null || dataObject[name] === '')) {
                dataObject[name] = ta.value || '';
            }
        });
        // флаг «автоматическая выдача» (чекбокс) - тоже сохраняем явно, чтобы при
        // импорте режим автовыдачи у лота восстанавливался.
        const autoDelivToggle = form.querySelector('input[name="auto_delivery"], input[name="fields[auto_delivery]"]');
        if (autoDelivToggle) {
            dataObject[autoDelivToggle.getAttribute('name')] = autoDelivToggle.checked ? (autoDelivToggle.value || 'on') : '';
        }

        // Ensure deleted is never empty string in dataObject
        if (dataObject.deleted === '' || dataObject.deleted === '0' || !dataObject.deleted) {
            delete dataObject.deleted;
        }

        // 3.0 FIX: normalize multi-line text fields so export/import doesn't accumulate
        // spurious blank lines (FunPay textareas may store CRLF / trailing spaces).
        Object.keys(dataObject).forEach(k => {
            if (/fields\[(desc|summary|payment_msg)\]/.test(k) && typeof dataObject[k] === 'string') {
                dataObject[k] = fxnNormalizeText(dataObject[k]);
            }
        });

        return dataObject;
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseLotEditPage", e);
        return null;
    }
}

// =====================================================================================
// SERVER-SIDE LOT CLONING
//   1) parsePublicLotForClone  - читает ПУБЛИЧНУЮ страницу чужого лота (lots/offer?id=)
//      и достаёт всё, что видно: название, описание, сообщение покупателю, видимые
//      параметры категории (param-item), кол-во, цену и ID подкатегории (node).
//   2) solveCloneForm - берёт ПУСТУЮ форму offerEdit?node=<node> ИЗ НАШЕГО аккаунта
//      (валидный шаблон со всеми скрытыми полями, csrf, селектами, радио и галочками)
//      и сопоставляет видимые параметры жертвы с реальными option/radio нашей формы.
//      На выходе - готовый словарь полей для POST lots/offerSave с offer_id=0.
// =====================================================================================

// Заголовки параметров, которые НЕ являются атрибутами категории (их не сопоставляем
// и не показываем). Базовый список - как в плагине get_lot_data, плюс блоки оформления
// заказа и рейтинга, которые тоже размечены как .param-item на странице покупки.
const CLONE_EXCLUDE_HEADERS = [
    "цена", "продавец", "отзывы", "вопросы", "наличие", "количество", "тип",
    "краткое описание", "подробное описание",
    "price", "seller", "reviews", "questions", "in stock", "amount", "type",
    "short description", "detailed description"
];
// Доп. фильтр по вхождению подстроки (блоки чек-аута/рейтинга).
const CLONE_EXCLUDE_CONTAINS = [
    "с вашего баланса", "останется оплатить", "рейтинг продавца", "скидка за оплату",
    "способ оплаты", "with your balance", "left to pay", "seller rating", "payment method",
    "discount", "balance"
];
const CLONE_SUMMARY_HEADERS = ["краткое описание", "short description"];
const CLONE_DESC_HEADERS = ["подробное описание", "detailed description"];

function parsePublicLotForClone(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');

        const pageHeader = doc.querySelector('h1.page-header');
        if (pageHeader && /Предложение не найдено|Пропозицію не знайдено|Offer not found/i.test(pageHeader.textContent)) {
            return { notFound: true };
        }

        let summary = '';
        let description = '';
        const attributes = [];     // видимые значения параметров (для сопоставления селектов)
        const attributePairs = []; // {label, value} - для показа пользователю
        let images = [];

        let nodeId = null;
        let isChips = false;
        let categoryName = '';
        const backLink = doc.querySelector('a.js-back-link');
        if (backLink) {
            const href = backLink.getAttribute('href') || '';
            const m = href.match(/\/(?:lots|chips)\/(\d+)/i);
            if (m) {
                nodeId = m[1];
                isChips = href.includes('/chips/');
            }
            categoryName = backLink.textContent.trim();
        }
        // запасные селекторы, если разметка изменится
        if (!nodeId) {
            const alt = doc.querySelector('a[href*="/lots/"], a[href*="/chips/"]');
            const m = alt?.getAttribute('href')?.match(/\/(?:lots|chips)\/(\d+)/i);
            if (m) { nodeId = m[1]; isChips = (alt.getAttribute('href') || '').includes('/chips/'); categoryName = categoryName || alt.textContent.trim(); }
        }

        const SUMMARY_H = ['краткое описание', 'короткий опис', 'short description'];
        const DESC_H = ['подробное описание', 'докладний опис', 'detailed description'];
        const IMG_H = ['картинки', 'зображення', 'images'];

        doc.querySelectorAll('div.param-item').forEach(item => {
            const h5 = item.querySelector('h5');
            if (!h5) return;
            const headerRaw = h5.textContent.trim();
            const header = headerRaw.toLowerCase();
            const valDiv = item.querySelector('div');
            const value = valDiv ? valDiv.textContent.trim() : '';
            const valueHtml = valDiv ? fxnCleanDescriptionHtml(valDiv.innerHTML) : '';

            if (SUMMARY_H.includes(header)) {
                summary = fxnNormalizeText(value);
            } else if (DESC_H.includes(header)) {
                description = valueHtml;
            } else if (IMG_H.includes(header)) {
                images = Array.from(item.querySelectorAll('a.attachments-thumb')).map(a => a.getAttribute('href')).filter(Boolean);
            } else if (!CLONE_EXCLUDE_HEADERS.includes(header) &&
                       !CLONE_EXCLUDE_CONTAINS.some(s => header.includes(s))) {
                if (value) {
                    attributes.push(value.toLowerCase());
                    attributePairs.push({ label: headerRaw, value });
                }
            }
        });

        // 3) Цена и количество.
        // ЛУЧШИЙ источник на странице ПОКУПКИ — data-factors у способов оплаты:
        // формат "sellerNetPrice,commissionMultiplier,currencyRate". Первый множитель —
        // это РОВНО цена продавца (нетто) в рублях. Берём её напрямую, без пересчётов,
        // что избавляет от «Invalid price» из-за кривого деления на коэффициент.
        let price = '';
        let priceFromFactors = '';
        const methodSelect = doc.querySelector('select[name="method"]');
        if (methodSelect) {
            methodSelect.querySelectorAll('option[data-factors]').forEach(opt => {
                if (priceFromFactors) return;
                const f = (opt.getAttribute('data-factors') || '').split(',');
                if (f.length && f[0]) {
                    const v = parseFloat(f[0]);
                    if (!Number.isNaN(v) && v > 0) priceFromFactors = String(v);
                }
            });
        }
        if (priceFromFactors) {
            price = priceFromFactors; // цена продавца в рублях, точная
        }
        // На форме offerEdit (своя) цена лежит прямо в input[name="price"].
        if (!price) {
            const priceInput = doc.querySelector('input[name="price"]');
            if (priceInput) price = priceInput.getAttribute('value') || '';
        }
        if (!price) {
            const dp = doc.querySelector('[data-price]');
            if (dp) price = dp.getAttribute('data-price') || '';
        }
        // Последний (ненадёжный) запасной вариант — только если совсем ничего нет.
        if (!price) {
            const pm = doc.body.textContent.match(/(\d[\d\s]*[.,]?\d*)\s*(₽|руб|грн|\$|€|USD|EUR|RUB|UAH)/i);
            if (pm) price = pm[1].replace(/\s/g, '').replace(',', '.');
        }
        // валюта: data-factors всегда в рублях; иначе пытаемся по символу
        let priceCurrencyHint = priceFromFactors ? 'rub' : '';

        let amount = '';
        const amountInput = doc.querySelector('input[name="amount"]');
        if (amountInput) amount = amountInput.getAttribute('value') || '';
        if (!amount) {
            doc.querySelectorAll('div.param-item').forEach(item => {
                const h = item.querySelector('h5')?.textContent.trim().toLowerCase();
                if (['количество', 'наличие', 'кількість', 'amount', 'in stock'].includes(h)) {
                    const v = item.querySelector('div')?.textContent.trim().match(/\d+/);
                    if (v) amount = v[0];
                }
            });
        }

        // Продавец: сначала из data-seller на блоке чата, потом из ссылки.
        let sellerName = '';
        let sellerId = '';
        const chatBox = doc.querySelector('[data-seller]');
        if (chatBox) sellerId = chatBox.getAttribute('data-seller') || '';
        const sellerLink = doc.querySelector('.chat-header .media-user-name a, .media-user-name a');
        if (sellerLink) {
            sellerName = sellerLink.textContent.trim();
            if (!sellerId) {
                const sm = sellerLink.getAttribute('href')?.match(/\/users\/(\d+)/);
                if (sm) sellerId = sm[1];
            }
        }

        const pageTitle = pageHeader ? pageHeader.textContent.trim() : '';
        if (!summary && pageTitle) summary = pageTitle;

        return {
            summary, description, attributes, attributePairs, images,
            nodeId, categoryName, isChips, price, amount,
            sellerName, sellerId, title: pageTitle,
            // priceIsSellerNet: цена уже нетто (из data-factors/offerEdit) — НЕ пересчитывать комиссию
            priceIsSellerNet: !!(priceFromFactors),
            priceCurrencyHint
        };
    } catch (e) {
        console.error("Foxen Offscreen: Error in parsePublicLotForClone", e);
        return null;
    }
}

// Парсит список лотов продавца (users/{id}/) и находит цену конкретного оффера -
// ровно тот источник цены, что использует плагин: tc-price[data-s] + валюта из span.unit.
// Возвращает { price, currency } для нужного offerId, либо null.
// Парсит цену прямо из формы редактирования лота (offerEdit) — input[name="price"].
// Используется как fallback для СВОИХ лотов, где на странице покупки нет блока продавца.
// Также достаёт node_id формы: ссылка-«Назад» (js-back-link) на странице лота может
// указывать на ДРУГУЮ подкатегорию, чем реальный node редактирования (например у Acrobat
// back-link=3037, а offerEdit node=3022) — из-за чего форма категории строилась не та и
// FunPay ругался «Please fill out this field». node из offerEdit — самый точный.
function parseOfferEditPrice(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const form = doc.querySelector('form.form-offer-editor, form[action*="offerSave"], form[action*="offerEdit"], form#offer-edit, form.lot-edit-form');
        if (!form) return null;
        const priceInput = form.querySelector('input[name="price"]');
        const nodeInput = form.querySelector('input[name="node_id"], input[name="node"], input[name="nodeId"]');
        const nodeId = nodeInput ? (nodeInput.getAttribute('value') || '') : '';
        let price = priceInput ? (priceInput.getAttribute('value') || '').trim().replace(/\s/g, '').replace(',', '.') : '';
        // валюта из подписи рядом с полем цены (₽ / $ / €)
        let currency = '';
        if (priceInput) {
            const feedback = priceInput.closest('.form-group')?.querySelector('.form-control-feedback');
            const u = feedback ? feedback.textContent.trim() : '';
            if (u.includes('₽') || /руб/i.test(u)) currency = 'rub';
            else if (u.includes('$')) currency = 'usd';
            else if (u.includes('€')) currency = 'eur';
        }
        if (!price && !nodeId) return null;
        return { price, currency, nodeId };
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseOfferEditPrice", e);
        return null;
    }
}

function parseSellerLotPrice(html, offerId) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const oid = String(offerId);
        const offers = doc.querySelectorAll('a.tc-item');
        for (const a of offers) {
            const href = a.getAttribute('href') || '';
            // Совпадение по offerId: на ЧУЖОМ профиле ссылки вида lots/offer?id=NNN,
            // а на СВОЁМ — lots/offerEdit?node=...&offer=NNN (без id=). Раньше искали
            // только 'id='+oid → для своих лотов цена не находилась → «Please specify
            // the price» при копировании. Теперь матчим и по offer=, и по data-offer.
            const matchesId = new RegExp('[?&]id=' + oid + '(?:\\D|$)').test(href);
            const matchesOffer = new RegExp('[?&]offer=' + oid + '(?:\\D|$)').test(href);
            const matchesAttr = (a.getAttribute('data-offer') || '') === oid;
            if (!matchesId && !matchesOffer && !matchesAttr) continue;
            const tcPrice = a.querySelector('.tc-price');
            if (!tcPrice) return null;
            let price = tcPrice.getAttribute('data-s');
            if (!price) {
                const t = tcPrice.textContent.trim().match(/[\d\s.,]+/);
                if (t) price = t[0].replace(/\s/g, '').replace(',', '.');
            }
            let currency = '';
            const unit = tcPrice.querySelector('span.unit');
            if (unit) {
                const u = unit.textContent.trim();
                if (u.includes('₽') || /руб/i.test(u)) currency = 'rub';
                else if (u.includes('$')) currency = 'usd';
                else if (u.includes('€')) currency = 'eur';
            }
            return { price: price ? String(price).replace(',', '.') : '', currency };
        }
        return null;
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseSellerLotPrice", e);
        return null;
    }
}

// Сопоставляет видимые параметры жертвы с полями НАШЕЙ пустой формы offerEdit?node=...
// Логика повторяет solve_form из официального плагина AutoCopy, но аккуратнее с радио/чекбоксами.
function solveCloneForm(html, attributes, attributePairs) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const form = doc.querySelector('form.form-offer-editor, form[action*="offerSave"], form[action*="offerEdit"], form#offer-edit, form.lot-edit-form');
        if (!form) {
            const isLogin = doc.querySelector('input[name="login"], form.form-signin, a[href*="/account/login"]');
            if (isLogin) {
                throw new Error('Сессия не авторизована на FunPay (перенаправление на страницу входа). Проверьте golden_key.');
            }
            throw new Error('Форма создания лота не найдена (offerEdit).');
        }

        const attrs = (attributes || []).map(a => String(a).toLowerCase());
        // Пары «заголовок параметра → значение» с публичной страницы лота
        // (напр. {label:"Уровень аккаунта", value:"1"}). Нужны, чтобы заполнять
        // СВОБОДНЫЕ текстовые поля категории (там нет списка опций для matchText).
        const pairs = (attributePairs || []).map(p => ({
            label: String(p.label || '').trim().toLowerCase(),
            value: String(p.value || '').trim()
        })).filter(p => p.label && p.value);
        const valueByLabel = (labelText) => {
            const lt = String(labelText || '').trim().toLowerCase();
            if (!lt) return '';
            // точное совпадение заголовка, затем частичное
            let hit = pairs.find(p => p.label === lt);
            if (!hit) hit = pairs.find(p => (lt.length > 2 && p.label.includes(lt)) || (p.label.length > 2 && lt.includes(p.label)));
            return hit ? hit.value : '';
        };
        const data = {};

        // 1) Скрытые поля + csrf - берём как есть.
        form.querySelectorAll('input[type="hidden"]').forEach(i => {
            const name = i.getAttribute('name');
            if (name) data[name] = i.getAttribute('value') || '';
        });

        const matchText = (txt) => {
            if (!txt) return false;
            if (attrs.includes(txt)) return true;
            for (const a of attrs) {
                if ((txt.length > 2 && a.includes(txt)) || (a.length > 2 && txt.includes(a))) return true;
            }
            return false;
        };

        // Конфиг полей категории: какие поля зависят от значения других (conditions).
        // Напр. region показывается только если method ∈ [подарком, ...], а region2 —
        // если method = цифровой ключ. Чтобы не заполнять неактуальные поля (и не оставлять
        // пустыми актуальные), считаем, какие field-id «активны» при выбранном method.
        let fieldDefs = [];
        try {
            const lf = form.querySelector('.lot-fields[data-fields]');
            if (lf) fieldDefs = JSON.parse(lf.getAttribute('data-fields') || '[]');
        } catch (_) { fieldDefs = []; }
        // выбранное значение method (по тексту) — для проверки conditions
        const chosenTextByFieldId = {}; // id -> выбранный текст option (lower)
        const fieldIdActive = (fid) => {
            const def = fieldDefs.find(d => d.id === fid);
            if (!def || !def.conditions || !def.conditions.length) return true;
            // все conditions должны выполняться (как у FunPay — AND по списку)
            return def.conditions.every(c => {
                const depText = chosenTextByFieldId[c.id];
                if (depText == null) return false;
                const list = (c.list || []).map(x => String(x).toLowerCase());
                return list.some(v => depText.includes(v) || v.includes(depText));
            });
        };
        const fieldIdOf = (name) => {
            const m = String(name || '').match(/^fields\[([^\]]+)\]/);
            return m ? m[1] : null;
        };

        // 2) Селекты: пытаемся выбрать option, текст которого совпадает с параметром жертвы.
        //    history хранит выбранный индекс по «базовому» имени, чтобы согласованно
        //    заполнять связанные (зависимые) селекты с тем же префиксом.
        const history = {};
        const selects = Array.from(form.querySelectorAll('select'));

        selects.forEach(s => {
            const name = s.getAttribute('name');
            if (!name) return;
            const opts = Array.from(s.querySelectorAll('option'));
            let chosen = null, idx = -1;
            for (let i = 0; i < opts.length; i++) {
                const val = opts[i].getAttribute('value');
                const txt = opts[i].textContent.trim().toLowerCase();
                if (!val || val === '0') continue;
                if (matchText(txt)) { chosen = val; idx = i; break; }
            }
            if (chosen !== null) {
                data[name] = chosen;
                history[name.replace(/\d+$/, '')] = { val: chosen, idx };
                const fid = fieldIdOf(name);
                if (fid) chosenTextByFieldId[fid] = opts[idx].textContent.trim().toLowerCase();
            }
        });

        // зависимые селекты по базовому имени
        selects.forEach(s => {
            const name = s.getAttribute('name');
            if (!name || data[name] !== undefined) return;
            const base = name.replace(/\d+$/, '');
            if (history[base]) {
                const opts = Array.from(s.querySelectorAll('option'));
                const t = history[base];
                if (t.idx >= 0 && t.idx < opts.length && opts[t.idx].getAttribute('value')) {
                    data[name] = opts[t.idx].getAttribute('value');
                } else {
                    for (const o of opts) {
                        if (o.getAttribute('value') === t.val) { data[name] = t.val; break; }
                    }
                }
            }
        });

        // если селект обязателен, но ничего не подобрали - берём первый непустой option,
        // иначе FunPay вернёт ошибку валидации.
        selects.forEach(s => {
            const name = s.getAttribute('name');
            if (!name || data[name] !== undefined) return;
            const required = s.hasAttribute('required') || (s.closest('.form-group')?.querySelector('.required'));
            if (required) {
                const opt = Array.from(s.querySelectorAll('option')).find(o => {
                    const v = o.getAttribute('value');
                    return v && v !== '0';
                });
                if (opt) data[name] = opt.getAttribute('value');
            }
        });

        // КРИТИЧНО: «Тип издания», «Платформа» (server_id) и прочие селекты категории —
        // это поля лота (.lot-field-input) или server_id. FunPay их ТРЕБУЕТ, но на странице
        // лота-источника значение может вообще отсутствовать (напр. у лота нет «Тип издания»),
        // поэтому matchText ничего не находит и поле остаётся пустым → ошибка
        // «Please fill out this field». Для таких ОБЯЗАТЕЛЬНЫХ полей категории берём первый
        // непустой option как разумный дефолт, чтобы лот вообще создался.
        const isCategoryField = (s) => {
            const name = s.getAttribute('name') || '';
            if (name === 'server_id') return true;            // Платформа — всегда требуется
            if (s.classList.contains('lot-field-input')) {     // поля лота вида fields[...]
                const fid = fieldIdOf(name);
                // заполняем только если поле АКТИВНО при выбранном method (по conditions),
                // иначе неактуальные зависимые поля (region2 при «подарком») трогать нельзя
                if (fid && !fieldIdActive(fid)) return false;
                return true;
            }
            return false;
        };
        selects.forEach(s => {
            const name = s.getAttribute('name');
            if (!name || data[name] !== undefined) return;
            if (!isCategoryField(s)) return;
            const opt = Array.from(s.querySelectorAll('option')).find(o => {
                const v = o.getAttribute('value');
                return v && v !== '0';
            });
            if (opt) data[name] = opt.getAttribute('value');
        });

        // ПОСЛЕДНИЙ РУБЕЖ: любой ещё пустой select-поле лота (.lot-field-input) с непустыми
        // опциями заполняем первой опцией — даже если по conditions поле «неактивно».
        // Причина: condition-логика может ошибиться (напр. method не подобрался по тексту),
        // и тогда обязательное поле вроде fields[level] остаётся пустым → FunPay ругается
        // «Please fill out this field». Лучше отдать валидное значение, чем уронить создание.
        selects.forEach(s => {
            const name = s.getAttribute('name');
            if (!name || data[name] !== undefined) return;
            if (name !== 'server_id' && !s.classList.contains('lot-field-input')) return;
            const opt = Array.from(s.querySelectorAll('option')).find(o => {
                const v = o.getAttribute('value');
                return v && v !== '0';
            });
            if (opt) data[name] = opt.getAttribute('value');
        });

        // 3) Радио и чекбоксы.
        const radios = {};
        form.querySelectorAll('input').forEach(inp => {
            const n = inp.getAttribute('name');
            const t = (inp.getAttribute('type') || 'text').toLowerCase();
            if (!n) return;
            // эти поля задаём отдельно при сохранении - пропускаем
            if (['offer_id', 'active', 'price', 'amount', 'location', 'csrf_token', 'secrets', 'fields[images]', 'query'].includes(n)) return;
            if (data[n] !== undefined) return;

            if (t === 'radio') {
                if (!radios[n]) radios[n] = [];
                let label = '';
                const lab = inp.closest('label') || inp.parentElement;
                if (lab) label = lab.textContent.trim().toLowerCase();
                radios[n].push({ value: inp.getAttribute('value') || '', label });
                if (inp.hasAttribute('checked')) data[n] = inp.getAttribute('value') || '';
            } else if (t === 'checkbox') {
                if (inp.hasAttribute('checked')) data[n] = inp.getAttribute('value') || 'on';
            } else if (t === 'text' || t === 'number') {
                const v = inp.getAttribute('value') || '';
                if (v) return; // уже есть значение в форме
                // Поля категории (.lot-field-input) вроде «Уровень аккаунта» — это
                // СВОБОДНЫЙ ТЕКСТ без списка опций. FunPay их требует, даже если нет
                // атрибута required. Заполняем значением соответствующего параметра
                // жертвы по совпадению ЗАГОЛОВКА (label) поля и параметра.
                if (inp.classList.contains('lot-field-input')) {
                    const fid = fieldIdOf(n);
                    // summary/desc/payment_msg задаются отдельно при сохранении — не трогаем
                    if (['summary', 'desc', 'payment_msg'].includes(fid)) return;
                    // не трогаем неактивные по conditions зависимые поля
                    if (fid && !fieldIdActive(fid)) return;
                    // ищем label поля
                    let labelText = '';
                    const grp = inp.closest('.lot-field, .form-group');
                    if (grp) {
                        const lab = grp.querySelector('label.control-label, label');
                        if (lab) labelText = lab.textContent.trim();
                    }
                    const byLabel = valueByLabel(labelText);
                    if (byLabel) { data[n] = byLabel; return; }
                    // запасной вариант: если поле обязательное, чтобы лот вообще создался
                    if (inp.hasAttribute('required')) { data[n] = '1'; return; }
                    // последний рубеж: непустое категорийное текстовое поле обязательно
                    // для FunPay даже без required → ставим "1", иначе «Please fill out
                    // this field» (как у поля level в Аккаунтах ARC Raiders).
                    data[n] = '1';
                    return;
                }
                // обычное (не категорийное) обязательное текстовое поле = "1"
                if (inp.hasAttribute('required')) data[n] = '1';
            }
        });

        Object.entries(radios).forEach(([n, opts]) => {
            if (data[n] !== undefined) return;
            for (const o of opts) {
                if (matchText(o.label)) { data[n] = o.value; break; }
            }
        });

        return data;
    } catch (e) {
        console.error("Foxen Offscreen: Error in solveCloneForm", e);
        return null;
    }
}

function parseChatList(html) {
    try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const chatItems = doc.querySelectorAll('a.contact-item');
        const BOT_MARKER = '\u2061';
        const OLD_BOT_MARKER = '\u2064';
        return Array.from(chatItems).map(item => {
            const nameEl = item.querySelector('.media-user-name');
            const avatarEl = item.querySelector('.avatar-photo');
            const nodeMsg = parseInt(item.dataset.nodeMsg, 10);   // last message id in the chat
            const userMsg = parseInt(item.dataset.userMsg, 10);   // last message id the user has read
            const rawMsg = item.querySelector('.contact-item-message')?.textContent || '';
            const authorEl = item.querySelector('.contact-item-author, .author, span.contact-item-author');
            const authorText = authorEl ? authorEl.textContent.trim() : '';
            const hasAuthorMe = /^(?:Вы|You)\b/i.test(authorText);
            const lastByBot = rawMsg.includes(BOT_MARKER) || rawMsg.includes(OLD_BOT_MARKER);
            // strip marker + zero-width chars for clean text used in matching
            const cleanMsg = rawMsg.replace(/[\u200B-\u200D\uFEFF\u2060\u2061\u2064]/g, '').trim();
            // lastByMe: true when the last message was sent BY the current user (manual or bot).
            const isOutPrefix = hasAuthorMe || /^(?:Вы|You)\s*:/i.test(cleanMsg) || /^\s*(?:Вы|You)\s*:/i.test(rawMsg);
            const lastByMe = lastByBot || isOutPrefix;
            const nodeMsgVal = Number.isNaN(nodeMsg) ? null : nodeMsg;
            const userMsgVal = Number.isNaN(userMsg) ? null : userMsg;
            const href = item.getAttribute('href') || '';
            const mNode = href.match(/[?&]node=([^&#\s]+)/);
            const resolvedNode = mNode ? decodeURIComponent(mNode[1]) : (item.dataset.node || item.dataset.id);
            return {
                chatId: resolvedNode,
                userId: item.dataset.id,
                chatName: nameEl ? nameEl.textContent.trim() : 'Unknown',
                msgId: item.dataset.nodeMsg,
                nodeMsg: nodeMsgVal,
                userMsg: userMsgVal,
                messageText: cleanMsg.replace(/^(?:Вы|You)\s*:\s*/i, '').trim(),
                lastByBot,
                lastByMe,
                isUnread: item.classList.contains('unread'),
                avatarUrl: avatarEl ? avatarEl.style.backgroundImage.slice(5, -2) : null
            };
        });
    } catch (e) {
        console.error("Foxen Offscreen: Error parsing chat list.", e);
        return [];
    }
}

function parseUserLotsList(html) {
    try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const allLots = [];
        const lotRows = doc.querySelectorAll("a.tc-item");

        lotRows.forEach(row => {
            const offerBlock = row.closest('.offer');
            if (!offerBlock) return;
            const categoryLink = offerBlock.querySelector('.offer-list-title a');
            const categoryName = categoryLink?.textContent.trim() || "Без категории";
            const nodeIdMatch = categoryLink?.getAttribute('href')?.match(/\/(?:lots|chips)\/(\d+)/);
            const nodeId = nodeIdMatch ? nodeIdMatch[1] : null;

            if (!nodeId) return;

            const title = row.querySelector(".tc-desc-text")?.textContent?.trim() || "Без названия";
            const idMatch = row.getAttribute('href')?.match(/(?:offer=|id=)(\d+)/);
            const id = idMatch ? idMatch[1] : null;

            if (id) {
                allLots.push({ id, title, nodeId, categoryName });
            }
        });
        
        return allLots;
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseUserLotsList", e);
        return [];
    }
}

function parseGameSearchResults(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const items = doc.querySelectorAll('.promo-game-item');
        return Array.from(items).map(item => {
            const link = item.querySelector('.game-title a');
            const img = item.querySelector('img');
            return {
                name: link ? link.textContent.trim() : 'Unknown',
                url: link ? link.href : '#',
                img: img ? img.src : ''
            };
        });
    } catch (e) {
        return [];
    }
}

function parseCategoryPage(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const items = doc.querySelectorAll('.counter-item');
        return Array.from(items).map(item => {
            const url = item.href;
            const nodeIdMatch = url.match(/\/lots\/(\d+)/);
            return {
                name: item.querySelector('.counter-param')?.textContent.trim() || 'Unknown',
                count: item.querySelector('.counter-value')?.textContent.trim() || '0',
                url: url,
                nodeId: nodeIdMatch ? nodeIdMatch[1] : null
            };
        });
    } catch (e) {
        return [];
    }
}

function parseLotListPage(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const items = doc.querySelectorAll('a.tc-item');
        return Array.from(items).map(item => {
            const offerIdMatch = item.getAttribute('href')?.match(/id=(\d+)/);
            return {
                offerId: offerIdMatch ? offerIdMatch[1] : null,
                description: item.querySelector('.tc-desc-text')?.textContent.trim() || 'No description',
                seller: item.querySelector('.media-user-name span')?.textContent.trim() || 'Unknown',
                price: item.querySelector('.tc-price div')?.textContent.trim() || 'N/A'
            };
        });
    } catch (e) {
        return [];
    }
}

function parseInactiveLotsFromTradePage(html, fallbackNodeId = '') {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const categoryName = (
            doc.querySelector('h1.page-header .inside, h1 .inside, .page-header, h1')?.textContent || ''
        ).replace(/\s+/g, ' ').trim();
        const lots = [];
        const seen = new Set();

        doc.querySelectorAll('.tc-item.warning').forEach(row => {
            const href = row.getAttribute('href') || '';
            const offerMatch = href.match(/(?:offer=|id=)(\d+)/);
            const offerId = offerMatch ? offerMatch[1] : (row.getAttribute('data-offer') || '');
            if (!offerId || seen.has(String(offerId))) return;
            seen.add(String(offerId));

            const nodeMatch = href.match(/[?&]node=(\d+)/);
            const nodeId = nodeMatch ? nodeMatch[1] : (row.getAttribute('data-node') || String(fallbackNodeId || ''));
            const title = (row.querySelector('.tc-desc-text, .tc-item-title')?.textContent || '').trim() || `Лот #${offerId}`;
            const priceText = (row.querySelector('.tc-price')?.textContent || '').replace(/\s+/g, ' ').trim();
            lots.push({
                offerId: String(offerId),
                nodeId: String(nodeId || ''),
                title,
                categoryName,
                priceText
            });
        });
        return lots;
    } catch (e) {
        console.error('Foxen Offscreen: Error in parseInactiveLotsFromTradePage', e);
        return [];
    }
}

function parseLotEditFormEntries(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        let form = doc.querySelector(
            'form.form-offer-editor, form[action*="offerSave"], form[action*="offerEdit"], form#offer-edit, form.lot-edit-form'
        );
        if (!form) form = doc.querySelector('form[method="post"], form[method="POST"]');
        if (!form) form = Array.from(doc.querySelectorAll('form')).find(f => f.querySelector('input[name="csrf_token"]')) || null;
        if (!form) return null;

        const entries = [];
        const fd = new FormData(form);
        for (const [k, v] of fd.entries()) {
            // Skip File instances if any file input is present
            if (typeof v === 'object' && v !== null && 'name' in v && 'size' in v) continue;
            entries.push([String(k), String(v)]);
        }

        const nodeId = form.querySelector('input[name="node_id"], input[name="node"], input[name="nodeId"]')?.value || '';
        const offerId = form.querySelector('input[name="offer_id"], input[name="offer"]')?.value || '';
        return { entries, nodeId: String(nodeId), offerId: String(offerId) };
    } catch (e) {
        console.error('Foxen Offscreen: Error in parseLotEditFormEntries', e);
        return null;
    }
}

// --- ИСПРАВЛЕННАЯ ФУНКЦИЯ ---
function parseUserCategories(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const categories = [];
        const seenCatIds = new Set();
        const offerBlocks = doc.querySelectorAll('.offer');
        
        offerBlocks.forEach((block, idx) => {
            if (block.id === 'foxen-pinned-lots-container') return;

            // Ищем правильную ссылку для поднятия (`.../trade`)
            const tradeLink = block.querySelector('a[href*="/trade"]');
            const managementLink = tradeLink || block.querySelector('a.btn-plus') || block.querySelector('a.edit');
            // Ищем ссылку с названием для отображения
            let titleLink = block.querySelector('.offer-list-title h3 a');
            // Если ссылка не внутри h3, ищем просто в заголовке
            if (!titleLink) titleLink = block.querySelector('.offer-list-title a[href*="/lots/"], .offer-list-title a[href*="/chips/"]');

            if (managementLink && titleLink) {
                const name = titleLink.textContent.trim();
                const url = new URL(managementLink.href, 'https://funpay.com/');
                
                const lotItems = block.querySelectorAll('.tc-item');
                const publicUrl = new URL(titleLink.href, 'https://funpay.com/');
                const nodeIdMatch = publicUrl.pathname.match(/\/(?:lots|chips)\/(\d+)/);

                // Формируем уникальный и валидный URL категории для поднятия и идентификации
                let catId;
                if (tradeLink) {
                    catId = tradeLink.getAttribute('href');
                } else if (nodeIdMatch) {
                    catId = `${publicUrl.pathname.replace(/\/+$/, '')}/trade`;
                } else {
                    catId = url.pathname + (url.search || `?idx=${idx}`);
                }

                if (seenCatIds.has(catId)) return;
                seenCatIds.add(catId);

                const seenLotsInCat = new Set();
                const lots = [];
                lotItems.forEach(item => {
                    if (item.classList.contains('fp-pinned-row')) return;
                    const href = item.getAttribute('href') || '';
                    const idMatch = href.match(/[?&]id=(\d+)/) || href.match(/offer=(\d+)/) || (item.getAttribute('data-offer') ? [null, item.getAttribute('data-offer')] : null);
                    if (!idMatch || !idMatch[1]) return;
                    const lotId = String(idMatch[1]);
                    if (seenLotsInCat.has(lotId)) return;
                    seenLotsInCat.add(lotId);

                    const lotHasAutoDelivery = !!item.querySelector('i.auto-dlv-icon, .sc-auto-delivery, [class*="auto-dlv"]');
                    const lotTitle = item.querySelector('.tc-desc-text, .tc-title')?.textContent.trim() || `Лот #${lotId}`;
                    lots.push({
                        id: lotId,
                        nodeId: nodeIdMatch ? nodeIdMatch[1] : (url.searchParams.get('node') || null),
                        categoryName: name,
                        title: lotTitle,
                        hasAutoDelivery: lotHasAutoDelivery
                    });
                });

                // category has auto-delivery only if AT LEAST ONE lot has it
                const categoryHasAutoDelivery = lots.some(l => l.hasAutoDelivery);
                
                categories.push({ id: catId, name: name, lots: lots, hasAutoDelivery: categoryHasAutoDelivery });
            }
        });
        return categories;
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseUserCategories", e);
        return [];
    }
}
// --- КОНЕЦ ИСПРАВЛЕНИЯ ---

// FIX 2.8: returns { stars, lotName } so auto-replies can use {lotname} variable
function parseOrderPageForReview(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');

        // --- Detect if this review was written by the current user (skip own reviews) ---
        // FIX: Use more reliable selector - the profile link in the order page header
        const reviewAuthorLink = doc.querySelector('.review-item-head .media-user-name a');
        const reviewAuthorId = reviewAuthorLink
            ? reviewAuthorLink.href.split('/').filter(Boolean).pop()
            : null;

        // Current user's profile link appears in the page header as a dropdown trigger
        const currentUserLink = doc.querySelector('a.user-link-dropdown, a[href*="/users/"].user-link-dropdown');
        // Fallback: any link with /users/ in the top nav
        const currentUserFallback = doc.querySelector('.navbar-right a[href*="/users/"]');
        const currentUserHref = (currentUserLink || currentUserFallback)?.href || '';
        const currentUserId = currentUserHref.split('/').filter(Boolean).pop();

        if (reviewAuthorId && currentUserId && reviewAuthorId === currentUserId) {
            return null; // Own review, skip
        }

        // --- Stars ---
        let stars = null;
        const ratingDiv = doc.querySelector('.order-review .rating > div, .review-item .rating > div, .rating > div, [class*="rating"] > div');
        if (ratingDiv) {
            const ratingClass = Array.from(ratingDiv.classList).find(c => /^rating\d+$/.test(c));
            if (ratingClass) stars = parseInt(ratingClass.replace('rating', ''), 10);
        }
        if (stars == null) {
            const directRating = doc.querySelector('.rating1, .rating2, .rating3, .rating4, .rating5');
            if (directRating) {
                const match = directRating.className.match(/rating(\d)/);
                if (match) stars = parseInt(match[1], 10);
            }
        }
        if (stars == null || isNaN(stars)) return null;

        // --- Lot name (NEW in 2.8) ---
        // Try different selectors that FunPay uses for lot/product name on order page
        let lotName = '';
        const shortDescHeader = Array.from(doc.querySelectorAll('.param-item h5'))
            .find(h => h.textContent.trim() === 'Краткое описание');
        if (shortDescHeader) {
            lotName = shortDescHeader.nextElementSibling?.textContent.trim() || '';
        }
        if (!lotName) {
            lotName = doc.querySelector('.order-desc-title, .tc-desc-text, .order-title')?.textContent.trim() || '';
        }

        return { stars, lotName };
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseOrderPageForReview", e);
        return null;
    }
}



// 2.9: Parse unconfirmed (pending) balance from the header/balance page
function parseUnconfirmedBalance(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        // Unconfirmed orders: status "info" (paid but not yet confirmed)
        const pendingRows = doc.querySelectorAll('a.tc-item.info');
        let total = 0;
        let currency = 'RUB';
        pendingRows.forEach(row => {
            const priceText = row.querySelector('.tc-price')?.textContent || '';
            const price = parseFloat(priceText.replace(/\s/g, '').replace(',', '.')) || 0;
            total += price;
            if (priceText.includes('$')) currency = 'USD';
            else if (priceText.includes('€')) currency = 'EUR';
        });
        return { total: Math.round(total * 100) / 100, currency, count: pendingRows.length };
    } catch (e) {
        return { total: 0, currency: 'RUB', count: 0 };
    }
}

// 2.9: Parse buyer purchase history from trade page
// buyerUsername is passed for safety but server already pre-filters by username
function parseBuyerHistory(html, buyerUsername) {
    // Safety net: never return results if buyer is unknown
    if (!buyerUsername) return [];
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const orders = [];
        doc.querySelectorAll('a.tc-item').forEach(row => {
            // Server pre-filters by username - just parse all returned rows
            const orderId = row.querySelector('.tc-order')?.textContent?.trim().replace(/^#/, '');
            const desc    = row.querySelector('.order-desc div, .tc-desc-text')?.textContent.trim() || '';
            const price   = row.querySelector('.tc-price')?.textContent.trim() || '';
            const date    = row.querySelector('.tc-date-time')?.textContent.trim() || '';
            if (orderId) orders.push({ orderId, desc, price, date });
        });
        return orders.slice(0, 30);
    } catch (e) {
        return [];
    }
}

// FIX 2.8.2 (№12): определяет, являюсь ли Я продавцом в этом заказе.
// Нужно, чтобы автоответы/автовыдача НЕ срабатывали на МОИ СОБСТВЕННЫЕ покупки
// (когда я покупаю у другого продавца, системное сообщение про оплату заказа
// тоже попадает в мой список чатов).
function parseOrderParticipants(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');

        // текущий пользователь (я) - из data-app-data или из ссылки в шапке
        let myId = null;
        let myName = '';
        const appDataRaw = doc.querySelector('body')?.getAttribute('data-app-data');
        if (appDataRaw) {
            try {
                const d = JSON.parse(appDataRaw.replace(/&quot;/g, '"'));
                const u = Array.isArray(d) ? d[0] : d;
                myId = String(u.userId || u.id || '') || null;
                myName = String(u.userName || u.username || '') || '';
            } catch (_) {}
        }
        if (!myId || !myName) {
            const meLink = doc.querySelector('a.user-link-dropdown[href*="/users/"], .navbar-right a[href*="/users/"]');
            const m = meLink?.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) myId = m[1];
            const nameEl = doc.querySelector('.user-link-name, a.user-link-dropdown .user-link-name');
            if (nameEl) myName = nameEl.textContent.trim();
        }

        // на странице заказа стороны размечены как «Продавец» и «Покупатель».
        let sellerId = null, buyerId = null, sellerName = '', buyerName = '';
        doc.querySelectorAll('.param-item, .order-property, div.row, dl').forEach(item => {
            const label = (item.querySelector('h5, .param-title, dt, label')?.textContent || '').trim().toLowerCase();
            const a = item.querySelector('a[href*="/users/"]');
            if (!a) return;
            const idm = a.getAttribute('href')?.match(/\/users\/(\d+)/);
            const id = idm ? idm[1] : null;
            const name = a.textContent.trim();
            if (/продавец|seller/.test(label)) { sellerId = id; sellerName = name; }
            else if (/покупатель|buyer/.test(label)) { buyerId = id; buyerName = name; }
        });

        if (!sellerId) {
            const sl = doc.querySelector('.order-seller a[href*="/users/"], [data-seller] a[href*="/users/"]');
            const m = sl?.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) { sellerId = m[1]; sellerName = sl.textContent.trim(); }
        }
        if (!buyerId) {
            const bl = doc.querySelector('.order-buyer a[href*="/users/"], [data-buyer] a[href*="/users/"]');
            const m = bl?.getAttribute('href')?.match(/\/users\/(\d+)/);
            if (m) { buyerId = m[1]; buyerName = bl.textContent.trim(); }
        }

        let iAmSeller = null;
        if (myId && sellerId) iAmSeller = (myId === sellerId);
        else if (myId && buyerId) iAmSeller = (myId !== buyerId);
        else if (myName && sellerName) iAmSeller = (myName.toLowerCase() === sellerName.toLowerCase());
        else if (myName && buyerName) iAmSeller = (myName.toLowerCase() !== buyerName.toLowerCase());

        return { myId, myName, sellerId, buyerId, sellerName, buyerName, iAmSeller };
    } catch (e) {
        console.error("Foxen Offscreen: Error in parseOrderParticipants", e);
        return { iAmSeller: null };
    }
}

// 3.0: Parse order page for auto-delivery - get secrets, lotId, chatId
function parseOrderPageForDelivery(html) {
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');

        // Get secrets (the goods that were delivered / in order-secrets-box)
        const secretsBox = doc.querySelector('.order-secrets-box, .order-secrets-list');
        const secrets = secretsBox?.textContent.trim() || null;

        // Get lot ID from the order page
        const lotLink = doc.querySelector('.order-desc a[href*="lots/offer"], a[href*="id="]');
        const lotIdMatch = lotLink?.getAttribute('href')?.match(/id=(\d+)/);
        const lotId = lotIdMatch ? lotIdMatch[1] : null;

        // Node ID from lot link
        const nodeIdMatch = lotLink?.getAttribute('href')?.match(/node=(\d+)/);
        const nodeId = nodeIdMatch ? nodeIdMatch[1] : null;

        // Buyer chat ID
        const chatLink = doc.querySelector('.order-user a[href*="/chat/?node="], a[href*="chat/?node="]');
        const chatIdMatch = chatLink?.getAttribute('href')?.match(/node=(\d+)/);
        const buyerChatId = chatIdMatch ? chatIdMatch[1] : null;

        // Buyer username
        const buyerLink = doc.querySelector('.media-user-name a[href*="/users/"]');
        const buyerUsername = buyerLink?.textContent.trim() || null;

        // Short description of lot (for variables)
        const shortDescHeader = Array.from(doc.querySelectorAll('.param-item h5'))
            .find(h => h.textContent.trim() === 'Краткое описание');
        const lotName = shortDescHeader?.nextElementSibling?.textContent.trim() || '';

        // Game / category
        const categoryEl = doc.querySelector('.order-category, .order-subcategory');
        const category = categoryEl?.textContent.trim() || '';

        return { secrets, lotId, nodeId, buyerChatId, buyerUsername, lotName, category };
    } catch (e) {
        console.error('Foxen Offscreen: Error in parseOrderPageForDelivery', e);
        return null;
    }
}


function parseSupportTickets(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tickets = [];
    doc.querySelectorAll('a.ticket-item, .ticket-item, .ticket-list a[href*="/tickets/"]').forEach(item => {
        const href = item.getAttribute('href') || item.querySelector('a')?.getAttribute('href') || '';
        const m = href.match(/\/tickets\/(\d+)/);
        const id = m ? m[1] : (href.replace(/\/$/, '').split('/').pop());
        if (!id || !/^\d+$/.test(id)) return;

        const titleEl = item.querySelector('.col-12.mt-2') || item.querySelector('.col-12') || item.querySelector('.ticket-title');
        const title = (titleEl?.textContent || '').trim() || `Заявка #${id}`;

        const dateEl = item.querySelector('.text-secondary, .ticket-date');
        const date = (dateEl?.textContent || '').trim();

        const badge = item.querySelector('.badge, [class*="badge"]');
        const badgeText = badge ? badge.textContent.trim() : '';
        const status = badgeText ? badgeText
            : !badge ? 'Неизвестен'
            : badge.classList.contains('bg-danger') ? 'Открыта'
            : badge.classList.contains('bg-warning') ? 'В ожидании'
            : badge.classList.contains('bg-success') ? 'Решена'
            : badge.classList.contains('bg-secondary') ? 'Закрыта'
            : 'Неизвестен';

        tickets.push({ id, title, status, lastUpdate: date, sortKey: parseInt(id, 10) });
    });
    return tickets;
}

function parseSupportCategories(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const categories = [];
    doc.querySelectorAll('select#ticket_select_form option').forEach(opt => {
        const v = opt.value, t = opt.textContent.trim();
        if (v && !t.includes('Выберите')) categories.push({ id: v, name: t });
    });
    return categories;
}

function parseSupportFields(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const fields = [];
    const seenNames = new Set();

    doc.querySelectorAll("input[name^='ticket[fields]'], select[name^='ticket[fields]'], textarea[name^='ticket[comment]']").forEach(el => {
        const fname = el.getAttribute('name') || '';
        if (!fname || fname.includes('_token') || fname.includes('attachments')) return;

        const tag = el.tagName.toLowerCase();
        const inputType = el.getAttribute('type') || '';

        // --- radio: группируем все radios с одним name через fieldset ---
        if (inputType === 'radio') {
            if (seenNames.has(fname)) return;
            seenNames.add(fname);
            const fieldset = el.closest('fieldset');
            const container = fieldset || el.closest('.mb-3');
            if (!container) return;
            const legend = container.querySelector('legend') || container.querySelector('label');
            const labelText = (legend?.textContent || '').replace('*','').trim();
            const isRequired = !!(legend?.classList.contains('required') || labelText.includes('*'));
            const condition = container.getAttribute('data-condition') || null;
            const allRadios = container.querySelectorAll(`input[name='${CSS.escape(fname)}']`);
            const options = [];
            allRadios.forEach(radio => {
                const lbl = container.querySelector(`label[for='${radio.id}']`);
                const txt = (lbl?.textContent || '').replace('*','').trim();
                const val = radio.getAttribute('value') || '';
                if (val && txt) options.push({ value: val, text: txt });
            });
            fields.push({ id: fname, name: labelText || fname, type: 'radio', required: isRequired, options, condition, defaultValue: '' });
            return;
        }

        if (seenNames.has(fname)) return;
        seenNames.add(fname);

        const container = el.closest('.mb-3') || el.closest('fieldset');
        if (!container) return;
        const labelEl = container.querySelector(`label[for='${el.id}']`) || container.querySelector('label') || container.querySelector('legend');
        const labelText = (labelEl?.textContent || '').replace('*','').trim();
        const isRequired = !!(labelEl?.classList.contains('required') || labelText.includes('*'));
        const condition = container.getAttribute('data-condition') || null;

        let type = tag === 'textarea' ? 'textarea' : tag === 'select' ? 'select' : 'text';
        const options = [];
        if (type === 'select') {
            el.querySelectorAll('option').forEach(opt => {
                if (opt.value && !opt.textContent.includes('Выберите')) options.push({ value: opt.value, text: opt.textContent.trim() });
            });
        }

        // Пропускаем textarea с data-controller только если это НЕ поле комментария
        if (type === 'textarea' && el.hasAttribute('data-controller') && !fname.includes('comment')) return;

        const name = (fname.includes('comment') && type === 'textarea') ? 'Сообщение' : (labelText || fname);
        fields.push({ id: fname, name, type, required: isRequired, options, condition, defaultValue: '' });
    });
    return fields;
}

function parseSupportFormToken(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.querySelector("input[name='ticket[_token]']")?.value || null;
}

function parseSupportFormInfo(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const form = doc.querySelector("form[name='ticket']") || doc.querySelector("form:not([action='/search'])") || doc.querySelector("form");
    const formAction = form?.getAttribute('action') || '';
    const token = doc.querySelector("input[name='ticket[_token]']")?.value || null;
    let csrfToken = null;
    const bodyCfg = doc.body?.getAttribute('data-app-config');
    if (bodyCfg) {
        try { csrfToken = JSON.parse(bodyCfg)?.csrfToken; } catch (_) {}
    }
    return { formAction, token, csrfToken };
}

function parseOrdersPage(html, ageHours = 24) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const ids = [];
    const minAgeHours = Number(ageHours) > 0 ? Number(ageHours) : 24;
    const minAgeMs = minAgeHours * 3600 * 1000;
    const now = Date.now();

    const rows = doc.querySelectorAll('.tc-item');
    rows.forEach(row => {
        const statusEl = row.querySelector('.tc-status, .tc-state');
        const statusText = (statusEl?.textContent || '').trim().toLowerCase();

        // 1. Проверяем, что заказ действительно НЕ подтверждён / ОПЛАЧЕН
        const rowText = (row.textContent || '').toLowerCase();

        // Исключаем закрытые, завершённые, отменённые, возвращённые или подтверждённые заказы
        const isClosed = statusText.includes('закрыт') || 
                         statusText.includes('заверш') || 
                         statusText.includes('подтвержд') || 
                         statusText.includes('возврат') || 
                         statusText.includes('отмен') || 
                         rowText.includes('закрыт') ||
                         rowText.includes('завершен') ||
                         rowText.includes('завершён') ||
                         rowText.includes('подтвержден') ||
                         rowText.includes('подтверждён') ||
                         rowText.includes('возврат') ||
                         rowText.includes('отменен') ||
                         rowText.includes('отменён') ||
                         row.classList.contains('warning');

        if (isClosed) return;

        // Оплаченные заказы на FunPay помечаются классом "info" или статусом "оплачен"
        const isPaid = row.classList.contains('info') || 
                       statusText.includes('оплачен') || 
                       statusText.includes('не подтвержден') ||
                       rowText.includes('оплачен');

        if (!isPaid) return;

        // 2. Проверяем возраст заказа (должен быть >= ageHours, по умолчанию 24 ч.)
        const dtEl = row.querySelector('.tc-date-time');
        let dateText = dtEl?.textContent?.trim() || '';
        if (!dateText) {
            const dateContainer = row.querySelector('.tc-date');
            if (dateContainer) {
                const clone = dateContainer.cloneNode(true);
                clone.querySelectorAll('.tc-date-left, .tc-date-ago, .tc-date-passed').forEach(el => el.remove());
                dateText = clone.textContent.trim();
            }
        }

        if (dateText) {
            const orderTs = parseFunPayDate(dateText);
            const ageMs = now - orderTs;
            // Если заказ моложе указанного возраста, пропускаем
            if (ageMs < minAgeMs) return;
        }

        // 3. Извлекаем ID заказа (например #ABC12345)
        const href = row.getAttribute('href') || row.querySelector('a')?.getAttribute('href') || '';
        const m = href.match(/\/orders\/([A-Z0-9]{8})/i);
        let orderId = m ? m[1].toUpperCase() : null;
        if (!orderId) {
            const orderText = row.querySelector('.tc-order')?.textContent?.trim().replace(/^#/, '');
            if (orderText && /^[A-Z0-9]{8}$/i.test(orderText)) orderId = orderText.toUpperCase();
        }

        if (orderId && !ids.includes(orderId)) {
            ids.push(orderId);
        }
    });

    return ids;
}

// Detailed parse of the sales/orders list (used by Telegram notifications + /orders).
function parseOrdersDetailed(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const orders = [];
    doc.querySelectorAll('a.tc-item[href*="/orders/"]').forEach(row => {
        const href = row.getAttribute('href') || '';
        const m = href.match(/\/orders\/([A-Z0-9]{8})/);
        const id = m ? m[1] : '';
        if (!id) return;
        const title = (row.querySelector('.tc-desc-text') || row.querySelector('.order-desc') || {}).textContent || '';
        const buyer = (row.querySelector('.media-user-name') || row.querySelector('.tc-user') || {}).textContent || '';
        const price = (row.querySelector('.tc-price') || {}).textContent || '';
        const status = (row.querySelector('.tc-status') || {}).textContent || '';
        orders.push({
            id,
            link: href.startsWith('http') ? href : ('https://funpay.com' + href),
            title: (title || '').replace(/\s+/g, ' ').trim(),
            buyer: (buyer || '').replace(/\s+/g, ' ').trim(),
            price: (price || '').replace(/\s+/g, ' ').trim(),
            status: (status || '').replace(/\s+/g, ' ').trim()
        });
    });
    return orders;
}

// Parse basic profile info (username + balance) from the FunPay homepage HTML.
// Извлекает userId и csrf-token из data-app-data главной страницы.
// Используется фоном (autobump), когда нет открытой вкладки FunPay.
function parseAuthData(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const raw = doc.querySelector('body')?.getAttribute('data-app-data');
    const out = { userId: null, csrfToken: null, username: '' };
    if (raw) {
        try {
            const d = JSON.parse(raw.replace(/&quot;/g, '"'));
            const u = Array.isArray(d) ? d[0] : d;
            out.userId = u.userId || u.id || null;
            out.csrfToken = u['csrf-token'] || null;
            out.username = u.userName || '';
        } catch (_) {}
    }
    return out;
}

function parseProfileInfo(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let username = '';
    const userLink = doc.querySelector('.user-link-name, .menu-item-night + * .user-link-name');
    if (userLink) username = userLink.textContent.trim();
    if (!username) {
        const appData = doc.querySelector('body')?.getAttribute('data-app-data');
        if (appData) {
            try {
                const d = JSON.parse(appData.replace(/&quot;/g, '"'));
                const u = Array.isArray(d) ? d[0] : d;
                username = u.userName || '';
            } catch (_) {}
        }
    }
    let balance = '';
    const balEl = doc.querySelector('.badge-balance, .menu-item-balance, .user-link-balance');
    if (balEl) {
        balance = balEl.textContent.replace(/\s+/g, ' ').replace(/^(?:Финансы|Finance)\s*/i, '').trim();
    }
    return { username, balance };
}

// Снимок аккаунта для вкладки мультиаккаунтов: имя, аватар, баланс, непрочитанные.
function parseAccountSnapshot(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const out = { username: '', avatar: '', balance: '', unread: 0, loggedIn: false };

    // имя + userId из app-data
    let userId = null;
    const appDataRaw = doc.querySelector('body')?.getAttribute('data-app-data');
    if (appDataRaw) {
        try {
            const d = JSON.parse(appDataRaw.replace(/&quot;/g, '"'));
            const u = Array.isArray(d) ? d[0] : d;
            out.username = u.userName || '';
            userId = u.userId || u.id || null;
        } catch (_) {}
    }
    const nameEl = doc.querySelector('.user-link-name');
    if (!out.username && nameEl) out.username = nameEl.textContent.trim();
    out.loggedIn = !!out.username;

    // аватар: .user-link-photo background-image или img
    const photo = doc.querySelector('.user-link-photo, .avatar-photo');
    if (photo) {
        const style = photo.getAttribute('style') || '';
        const m = style.match(/url\(([^)]+)\)/);
        if (m) out.avatar = m[1].replace(/['"]/g, '');
        if (!out.avatar) {
            const img = photo.querySelector('img');
            if (img) out.avatar = img.getAttribute('src') || '';
        }
        if (out.avatar && out.avatar.startsWith('/')) {
            out.avatar = 'https://funpay.com' + out.avatar;
        }
    }

    // баланс
    const balEl = doc.querySelector('.badge-balance, .menu-item-balance, .user-link-balance');
    if (balEl) {
        out.balance = balEl.textContent.replace(/\s+/g, ' ').replace(/^(?:Финансы|Finance)\s*/i, '').trim();
    }

    // непрочитанные сообщения: бейдж на иконке чата
    const unreadEl = doc.querySelector('.menu-icon-chat .badge, .badge-chat, .menu-item-chat .badge, .chat-counter');
    if (unreadEl) {
        const n = parseInt((unreadEl.textContent || '').replace(/\D/g, ''), 10);
        if (!isNaN(n)) out.unread = n;
    }
    // запасной источник: app-data.userBadges / counters
    if (!out.unread && appDataRaw) {
        try {
            const d = JSON.parse(appDataRaw.replace(/&quot;/g, '"'));
            const u = Array.isArray(d) ? d[0] : d;
            const c = (u.counters && (u.counters.chat || u.counters.messages)) || (u.badges && u.badges.chat);
            if (c) { const n = parseInt(c, 10); if (!isNaN(n)) out.unread = n; }
        } catch (_) {}
    }

    if (out.avatar) {
        if (out.avatar.startsWith('//')) out.avatar = 'https:' + out.avatar;
        else if (out.avatar.startsWith('/')) out.avatar = 'https://funpay.com' + out.avatar;
    }

    return out;
}

// Детальный профиль пользователя с https://funpay.com/users/ID/ для Telegram-бота
function parseUserProfileFull(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const out = {
        username: '',
        userId: null,
        avatar: '',
        rating: '',
        reviewsCount: 0,
        yearsOnSite: '',
        onlineStatus: '',
        lotsCount: 0,
        categoriesCount: 0
    };

    // 1. Имя пользователя
    const nameEl = doc.querySelector('.header-descr-title, .user-link-name, h1');
    if (nameEl) out.username = nameEl.textContent.trim();

    // 2. Аватар (высокое разрешение со страницы профиля)
    const photoEl = doc.querySelector('.avatar-photo, .profile-avatar, .user-link-photo, .avatar');
    if (photoEl) {
        const style = photoEl.getAttribute('style') || photoEl.querySelector('.avatar-photo')?.getAttribute('style') || '';
        const m = style.match(/url\(([^)]+)\)/);
        if (m) out.avatar = m[1].replace(/['"]/g, '').replace(/&quot;/g, '').trim();
        if (!out.avatar || out.avatar.includes('layout/avatar.png')) {
            const img = photoEl.querySelector('img:not([src*="layout/avatar.png"])') || photoEl.querySelector('img');
            if (img) out.avatar = img.getAttribute('src') || '';
        }
    }
    if (out.avatar) {
        if (out.avatar.startsWith('//')) out.avatar = 'https:' + out.avatar;
        else if (out.avatar.startsWith('/')) out.avatar = 'https://funpay.com' + out.avatar;
    }
    if (out.avatar && /(?:layout\/avatar\.png|default-avatar)/i.test(out.avatar)) {
        out.avatar = '';
    }

    // 3. Рейтинг и отзывы
    const ratingEl = doc.querySelector('.rating, .big-stars, .rating-stars');
    if (ratingEl) {
        const valEl = ratingEl.querySelector('.rating-value, .big, span');
        if (valEl) out.rating = valEl.textContent.trim();
        else {
            const m = ratingEl.textContent.match(/[\d.]+/);
            if (m) out.rating = m[0];
        }
    }
    const reviewsEl = doc.querySelector('.reviews-count, a[href*="reviews"], .review-item-list');
    if (reviewsEl) {
        const m = reviewsEl.textContent.match(/(\d+)\s*(?:отзыв|review)/i);
        if (m) out.reviewsCount = parseInt(m[1], 10);
    }
    if (!out.reviewsCount) {
        const allReviews = doc.querySelectorAll('.review-item');
        if (allReviews.length) out.reviewsCount = allReviews.length;
    }

    // 4. Время на сайте и онлайн
    const descrDivs = doc.querySelectorAll('.header-descr div, .user-status');
    descrDivs.forEach(div => {
        const t = div.textContent.trim();
        if (/на сайте|years|months|days|года|лет|месяц/i.test(t)) {
            out.yearsOnSite = t.replace(/\s+/g, ' ');
        }
        if (/онлайн|был в сети|online|offline|last seen/i.test(t)) {
            out.onlineStatus = t.replace(/\s+/g, ' ');
        }
    });

    // 5. Лоты и категории
    const offerBlocks = doc.querySelectorAll('.offer');
    out.categoriesCount = offerBlocks.length;
    const lotRows = doc.querySelectorAll('a.tc-item');
    out.lotsCount = lotRows.length;

    return out;
}


function parseTicketDetails(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const title = doc.querySelector('.breadcrumb-item.active')?.textContent.replace(/Заявка #\d+/, '').trim() || '';
    const badge = doc.querySelector('.ticket-info-panel .badge');
    const status = !badge ? (doc.querySelector('.btn-outline-secondary') ? 'Открыт' : 'Закрыт')
        : badge.classList.contains('bg-danger') ? 'Открыт'
        : badge.classList.contains('bg-warning') ? 'В ожидании'
        : badge.classList.contains('bg-success') ? 'Решена' : 'Закрыт';

    const comments = [];
    doc.querySelectorAll('.ticket-comment').forEach(c => {
        const author = c.querySelector('.username')?.textContent.trim() || 'Неизвестно';
        const text = c.querySelector('.comment-text')?.innerHTML || '';
        const ts = (c.querySelector('.comment-username span:nth-child(2)') || c.querySelector('.d-sm-none span:nth-child(2)'))?.textContent.trim() || '';
        const avatarStyle = c.querySelector('.comment-avatar')?.getAttribute('style') || '';
        const avatarMatch = avatarStyle.match(/url\(['"']?([^'"')]+)['"']?\)/);
        const avatarUrl = avatarMatch ? (avatarMatch[1].startsWith('http') ? avatarMatch[1] : 'https://funpay.com' + avatarMatch[1]) : '';
        comments.push({ author, text, timestamp: ts, avatarUrl });
    });

    const token = doc.querySelector("input[name='add_comment[_token]']")?.value || '';
    const canReply = !!doc.querySelector("textarea[name*='comment'], form[action*='comment'] textarea");
    return { title, status, comments, token, canReply };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.target !== 'offscreen') return;
    
    switch (message.action) {
        case 'parseSalesPage':
            sendResponse(parseSalesPage(message.html));
            break;
        case 'parseFinancePage':
            sendResponse(parseFinancePage(message.html));
            break;
        case 'parseLotEditPage':
            sendResponse(parseLotEditPage(message.html));
            break;
        case 'parsePublicLotForClone':
            sendResponse(parsePublicLotForClone(message.html));
            break;
        case 'parseSellerLotPrice':
            sendResponse(parseSellerLotPrice(message.html, message.offerId));
            break;
        case 'parseOfferEditPrice':
            sendResponse(parseOfferEditPrice(message.html));
            break;
        case 'solveCloneForm':
            sendResponse(solveCloneForm(message.html, message.attributes, message.attributePairs));
            break;
        case 'parseChatList':
            sendResponse(parseChatList(message.html));
            break;
        case 'parseUserLotsList':
            sendResponse(parseUserLotsList(message.html));
            break;
        case 'parseGameSearchResults':
            sendResponse(parseGameSearchResults(message.html));
            break;
        case 'parseCategoryPage':
            sendResponse(parseCategoryPage(message.html));
            break;
        case 'parseLotListPage':
            sendResponse(parseLotListPage(message.html));
            break;
        case 'parseUserCategories':
            sendResponse(parseUserCategories(message.html));
            break;
        case 'parseInactiveLotsFromTradePage':
            sendResponse(parseInactiveLotsFromTradePage(message.html, message.fallbackNodeId));
            break;
        case 'parseLotEditFormEntries':
            sendResponse(parseLotEditFormEntries(message.html));
            break;
        case 'parseOrderPageForReview':
            sendResponse(parseOrderPageForReview(message.html));
            break;
        case 'parseUnconfirmedBalance':
            sendResponse(parseUnconfirmedBalance(message.html));
            break;
        case 'parseBuyerHistory':
            sendResponse(parseBuyerHistory(message.html, message.buyerUserId));
            break;
        case 'parseOrderPageForDelivery':
            sendResponse(parseOrderPageForDelivery(message.html));
            break;
        case 'parseOrderParticipants':
            sendResponse(parseOrderParticipants(message.html));
            break;
        case 'parseSupportTickets':
            sendResponse(parseSupportTickets(message.html));
            break;
        case 'parseSupportCategories':
            sendResponse(parseSupportCategories(message.html));
            break;
        case 'parseSupportFields':
            sendResponse(parseSupportFields(message.html));
            break;
        case 'parseSupportFormToken':
            sendResponse(parseSupportFormToken(message.html));
            break;
        case 'parseSupportFormInfo':
            sendResponse(parseSupportFormInfo(message.html));
            break;
        case 'parseOrdersPage':
            sendResponse(parseOrdersPage(message.html, message.ageHours));
            break;
        case 'parseOrdersDetailed':
            sendResponse(parseOrdersDetailed(message.html));
            break;
        case 'parseProfileInfo':
            sendResponse(parseProfileInfo(message.html));
            break;
        case 'parseAuthData':
            sendResponse(parseAuthData(message.html));
            break;
        case 'parseAccountSnapshot':
            sendResponse(parseAccountSnapshot(message.html));
            break;
        case 'parseUserProfileFull':
            sendResponse(parseUserProfileFull(message.html));
            break;
        case 'parseTicketDetails':
            sendResponse(parseTicketDetails(message.html));
            break;
        case 'keepalivePing':
            // 3.0: offscreen → worker keepalive. Just acknowledge; the act of receiving
            // a message resets the service worker's idle timer.
            sendResponse({ alive: true, t: Date.now() });
            break;
    }

    return true; 
});

// Expose parsers globally for Firefox background module/page environments
const _fxnParsers = {
    parseSalesPage,
    parseFinancePage,
    parseLotEditPage,
    parsePublicLotForClone,
    parseSellerLotPrice,
    parseOfferEditPrice,
    solveCloneForm,
    parseChatList,
    parseUserLotsList,
    parseGameSearchResults,
    parseCategoryPage,
    parseLotListPage,
    parseUserCategories,
    parseInactiveLotsFromTradePage,
    parseLotEditFormEntries,
    parseOrderPageForReview,
    parseUnconfirmedBalance,
    parseBuyerHistory,
    parseOrderPageForDelivery,
    parseOrderParticipants,
    parseSupportTickets,
    parseSupportCategories,
    parseSupportFields,
    parseSupportFormToken,
    parseSupportFormInfo,
    parseOrdersPage,
    parseOrdersDetailed,
    parseProfileInfo,
    parseAuthData,
    parseAccountSnapshot,
    parseUserProfileFull,
    parseTicketDetails
};
for (const [name, fn] of Object.entries(_fxnParsers)) {
    if (typeof globalThis !== 'undefined') globalThis[name] = fn;
    if (typeof window !== 'undefined') window[name] = fn;
}
