// content/features/ai_lot_audit.js - Foxen 4.x
// Полный аудит всех лотов:
//   1) Детерминированный локальный анализ (дубли, длина/неясные названия, аномалии цен, черновики).
//   2) ИИ-разбор всего каталога + последние отзывы с конкретными рекомендациями (один клик).
//   3) Опциональный интерактивный аудит с уточняющими вопросами.

function robustExtractJSON(text) {
    if (!text) return null;
    text = String(text).replace(/^```(?:json)?\s*/im, '').replace(/\s*```\s*$/im, '').trim();
    const firstBracket = Math.min(
        text.indexOf('[') === -1 ? Infinity : text.indexOf('['),
        text.indexOf('{') === -1 ? Infinity : text.indexOf('{')
    );
    const lastArray  = text.lastIndexOf(']');
    const lastObject = text.lastIndexOf('}');
    if (firstBracket === Infinity) return null;

    const isArray  = text[firstBracket] === '[';
    const lastChar = isArray ? lastArray : lastObject;
    if (lastChar === -1 || lastChar < firstBracket) return null;

    let candidate = text.slice(firstBracket, lastChar + 1);
    candidate = candidate.replace(/,(\s*[}\]])/g, '$1');
    candidate = candidate.replace(/'([^']+)'(\s*:)/g, '"$1"$2');
    candidate = candidate.replace(/:\s*'([^']*)'/g, ': "$1"');
    return candidate;
}

function robustParseArray(text) {
    const candidate = robustExtractJSON(text);
    if (!candidate || candidate[0] !== '[') return null;
    try {
        const parsed = JSON.parse(candidate);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch (_) { return null; }
}

function robustParseObject(text) {
    const candidate = robustExtractJSON(text);
    if (!candidate || candidate[0] !== '{') return null;
    try {
        const parsed = JSON.parse(candidate);
        return typeof parsed === 'object' && parsed !== null ? parsed : null;
    } catch (_) { return null; }
}

function auditEscHtml(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const AUDIT_SAVED_KEY    = 'foxenLastLotAudit';
const AUDIT_COOLDOWN_KEY = 'fpAuditLastRun';
const AUDIT_COOLDOWN_MS  = 60 * 1000; // 60 секунд антиспам-пауза (ставится только после успеха)

let _auditData = null;   // { lots, reviews, username, userId }
let _auditLocal = null;  // результат auditComputeLocalFindings
let _questions  = [];
let _answers    = {};
let _currentQ   = 0;

function auditGetExtApi() {
    return (typeof browser !== 'undefined' ? browser : chrome);
}

// ── Детерминированный локальный анализ лотов ─────────────────────────────────
function auditComputeLocalFindings(lots) {
    const list = Array.isArray(lots) ? lots : [];
    const categoriesSet = new Set();
    const shortTitles = [];
    const longTitles = [];
    const suspiciousTitles = [];
    const titleCounts = new Map();
    const byCategoryPrices = new Map();
    let inactiveCount = 0;

    const suspiciousRe = /(?:^|[^\p{L}])(тест|test|старый|old|draft|черновик|копир)/iu;

    for (const lot of list) {
        const title = String(lot.title || '').trim();
        const cat = String(lot.categoryName || 'Без категории').trim();
        const server = String(lot.server || '').trim();
        categoriesSet.add(cat);

        if (lot.active === false) inactiveCount++;
        if (title.length > 0 && title.length < 10) shortTitles.push(lot);
        if (title.length > 105) longTitles.push(lot);
        if (suspiciousRe.test(title)) suspiciousTitles.push(lot);

        const normKey = `${cat.toLowerCase()}::${server.toLowerCase()}::${title.toLowerCase().replace(/\s+/g, ' ')}`;
        if (title) {
            const arr = titleCounts.get(normKey) || [];
            arr.push(lot);
            titleCounts.set(normKey, arr);
        }

        const priceNum = Number(lot.priceNum);
        if (Number.isFinite(priceNum) && priceNum > 0) {
            const pArr = byCategoryPrices.get(cat) || [];
            pArr.push({ lot, price: priceNum });
            byCategoryPrices.set(cat, pArr);
        }
    }

    const duplicates = [];
    for (const [, arr] of titleCounts.entries()) {
        if (arr.length > 1) {
            const prices = [...new Set(arr.map(x => Number(x.priceNum)).filter(p => Number.isFinite(p) && p > 0))];
            duplicates.push({
                title: arr[0].title,
                count: arr.length,
                categories: [...new Set(arr.map(x => x.categoryName || ''))],
                server: arr[0].server || '',
                differentPrices: prices.length > 1
            });
        }
    }

    const priceOutliers = [];
    for (const [cat, items] of byCategoryPrices.entries()) {
        if (items.length < 4) continue;
        const sorted = items.map(i => i.price).sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        if (!median || median <= 0) continue;
        for (const it of items) {
            if (it.price > median * 10 || it.price < median * 0.1) {
                priceOutliers.push({
                    title: it.lot.title,
                    categoryName: cat,
                    price: it.price,
                    median: Math.round(median * 100) / 100,
                    kind: it.price > median ? 'high' : 'low'
                });
            }
        }
    }

    return {
        totalLots: list.length,
        totalCategories: categoriesSet.size,
        inactiveCount,
        shortTitles: shortTitles.slice(0, 15).map(l => ({ title: l.title, categoryName: l.categoryName })),
        shortTitlesCount: shortTitles.length,
        longTitles: longTitles.slice(0, 15).map(l => ({ title: l.title, len: l.title.length, categoryName: l.categoryName })),
        longTitlesCount: longTitles.length,
        suspiciousTitles: suspiciousTitles.slice(0, 10).map(l => ({ title: l.title, categoryName: l.categoryName })),
        suspiciousCount: suspiciousTitles.length,
        duplicates: duplicates.slice(0, 15),
        duplicatesCount: duplicates.length,
        priceOutliers: priceOutliers.slice(0, 12),
        priceOutliersCount: priceOutliers.length
    };
}

function auditBuildLocalFallbackRecs(local, aiErrorMsg = '') {
    const critical = [];
    const titles = [];
    const pricing = [];
    const visibility = [];

    if (local.suspiciousCount > 0) {
        const sample = local.suspiciousTitles.slice(0, 3).map(l => `«${l.title}»`).join(', ');
        critical.push(`Найдены лоты с тестовыми/устаревшими словами (${local.suspiciousCount} шт.): ${sample}. Проверьте, актуальны ли они.`);
    }
    if (local.duplicatesCount > 0) {
        const sample = local.duplicates.slice(0, 3).map(d => `«${d.title}» (×${d.count}${d.differentPrices ? ', разные цены' : ''})`).join(', ');
        critical.push(`Обнаружены полностью одинаковые названия в одной категории/сервере (${local.duplicatesCount} групп): ${sample}. Добавьте отличия (объём, срок, особенности).`);
    }
    if (local.shortTitlesCount > 0) {
        const sample = local.shortTitles.slice(0, 4).map(l => `«${l.title}»`).join(', ');
        titles.push(`Слишком короткие/неконкретные названия (${local.shortTitlesCount} шт.): ${sample}. Добавьте ключевые слова, по которым ищут покупатели.`);
    }
    if (local.longTitlesCount > 0) {
        const sample = local.longTitles.slice(0, 4).map(l => `«${l.title}» (${l.len} симв.)`).join(', ');
        titles.push(`Сверхдлинные названия >105 символов (${local.longTitlesCount} шт.): ${sample}. Уберите лишний шум и оставьте суть предложения.`);
    }
    if (local.priceOutliersCount > 0) {
        local.priceOutliers.slice(0, 4).forEach(o => {
            const label = o.kind === 'high' ? 'более чем в 10 раз выше медианы' : 'более чем в 10 раз ниже медианы';
            pricing.push(`Лот «${o.title}» [${o.categoryName}]: цена ${o.price} (${label} ${o.median}). Проверьте, нет ли опечатки в нулях или валюте.`);
        });
    }

    const penalty = Math.min(55, local.suspiciousCount * 6 + local.duplicatesCount * 5 + local.shortTitlesCount * 4 + local.longTitlesCount * 2 + local.priceOutliersCount * 5);
    const score = Math.max(40, 100 - penalty);

    const summary = aiErrorMsg
        ? `Локальная проверка ${local.totalLots} лотов завершена (ИИ-часть временно недоступна: ${aiErrorMsg}). Вы можете повторить попытку позже.`
        : (critical.length || titles.length || pricing.length || visibility.length)
            ? `Локальный аудит ${local.totalLots} лотов в ${local.totalCategories} категориях завершён.`
            : `Каталог из ${local.totalLots} лотов в ${local.totalCategories} категориях выглядит аккуратно — явных технических проблем не обнаружено.`;

    return { score, summary, critical, titles, pricing, visibility };
}

function auditFormatLocalSummary(local) {
    const lines = [
        `Всего лотов: ${local.totalLots}, категорий: ${local.totalCategories}`,
        `Неактивных лотов: ${local.inactiveCount || 0}`,
        `Слишком коротких названий (<10 симв.): ${local.shortTitlesCount}`,
        `Сверхдлинных названий (>105 симв.): ${local.longTitlesCount}`,
        `Дубликатов названий (в одной категории/сервере): ${local.duplicatesCount}`,
        `Подозрительных слов (тест/старый/old/draft): ${local.suspiciousCount}`,
        `Резких ценовых аномалий (>10x от медианы): ${local.priceOutliersCount}`
    ];
    if (local.duplicates.length) {
        lines.push('Примеры дублей: ' + local.duplicates.slice(0, 5).map(d => `"${d.title}" x${d.count}${d.differentPrices ? ' (разные цены)' : ''}`).join('; '));
    }
    if (local.priceOutliers.length) {
        lines.push('Примеры ценовых аномалий: ' + local.priceOutliers.slice(0, 5).map(o => `"${o.title}" [${o.categoryName}]=${o.price} vs медиана ${o.median}`).join('; '));
    }
    return lines.join('\n');
}

// ── Парсинг отзывов со страницы профиля / AJAX ответа / живого DOM ──────────
function auditParseReviewsFromDoc(doc) {
    if (!doc) return [];
    const seenEls = new Set();
    const nodes = [];
    doc.querySelectorAll('.review-container, .review-item').forEach(el => {
        if (el.classList.contains('review-item') && el.closest('.review-container')) return;
        if (seenEls.has(el)) return;
        seenEls.add(el);
        nodes.push(el);
    });

    const reviews = [];
    const ratingRe = /(?:^|\s)(?:rating|stars?)[-_]?([1-5])(?:\s|$)/i;

    for (const el of nodes) {
        let stars = 0;
        const candidates = [el, ...el.querySelectorAll('.rating > div, [class*="rating"], [class*="star"]')];
        for (const node of candidates) {
            const cls = typeof node.className === 'string' ? node.className : '';
            const m = cls.match(ratingRe);
            if (m) {
                stars = parseInt(m[1], 10);
                break;
            }
            const dv = node.getAttribute?.('data-rating') || node.getAttribute?.('data-stars');
            if (dv && /^[1-5]$/.test(dv.trim())) {
                stars = parseInt(dv.trim(), 10);
                break;
            }
        }

        const textEl = el.querySelector('.review-item-text, .review-text, blockquote');
        const text = (textEl?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        const lotEl = el.querySelector('.review-item-detail, .review-item-lot, .review-lot-title');
        const lot = (lotEl?.textContent || '').replace(/\s+/g, ' ').trim();
        const dateEl = el.querySelector('.review-item-date');
        const date = (dateEl?.textContent || '').replace(/\s+/g, ' ').trim();

        reviews.push({ stars, text, lot, date });
    }
    return reviews;
}

function auditParseProfileReviewStats(doc) {
    let totalReviewsCount = 0;
    let profileRating = '';
    if (!doc) return { totalReviewsCount, profileRating };

    const countSelectors = ['.rating-full-count', '.reviews-count', 'a[href*="#reviews"]', '.text-mini.text-light'];
    for (const sel of countSelectors) {
        const el = doc.querySelector(sel);
        const raw = (el?.textContent || '').trim();
        if (!raw) continue;
        const m = raw.match(/(\d[\d\s]*)\s*(?:отзыв|review)/i) || (sel === '.rating-full-count' ? raw.match(/(\d[\d\s]*)/) : null);
        if (m) {
            const n = parseInt(m[1].replace(/\s+/g, ''), 10);
            if (Number.isFinite(n) && n > totalReviewsCount) {
                totalReviewsCount = n;
                break;
            }
        }
    }

    const ratingSelectors = ['.rating-value .big', '.big-stars .big', '.rating-value', '.big'];
    for (const sel of ratingSelectors) {
        const el = doc.querySelector(sel);
        const raw = (el?.textContent || '').trim();
        const m = raw.match(/([1-5](?:[.,]\d+)?)/);
        if (m) {
            profileRating = m[1].replace(',', '.');
            break;
        }
    }

    return { totalReviewsCount, profileRating };
}

function auditBuildReviewsSummary(data) {
    const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
    const totalCount = Math.max(Number(data?.totalReviewsCount) || 0, reviews.length);
    const rated = reviews.filter(r => r.stars >= 1 && r.stars <= 5);
    const avgFromList = rated.length
        ? (rated.reduce((s, r) => s + r.stars, 0) / rated.length).toFixed(1)
        : '';
    const ratingStr = data?.profileRating || avgFromList;

    if (!totalCount && !reviews.length) {
        return 'Отзывов не найдено.';
    }

    const headerParts = [`Всего отзывов: ${totalCount}`];
    if (ratingStr) headerParts.push(`рейтинг: ${ratingStr}/5`);
    if (reviews.length) headerParts.push(`проанализировано последних: ${reviews.length}`);
    const lines = [headerParts.join(', ') + '.'];

    const lowRated = reviews.filter(r => r.stars >= 1 && r.stars <= 4 && r.text);
    const withText = reviews.filter(r => r.stars === 5 || !r.stars).filter(r => r.text);
    const sample = [...lowRated, ...withText].slice(0, 15);
    if (sample.length) {
        lines.push('Выдержка отзывов:');
        sample.forEach((r, idx) => {
            const starLabel = r.stars ? `${r.stars}★` : '★?';
            const lotLabel = r.lot ? ` [${r.lot}]` : '';
            lines.push(`${idx + 1}. ${starLabel}${lotLabel}: "${r.text}"`);
        });
    }
    return lines.join('\n');
}

// ── Phase 1: Load user data (enriched with price, active status, auto-delivery, reviews) ─
async function auditLoadData() {
    const raw = document.body?.dataset?.appData;
    if (!raw) throw new Error('Нет данных авторизации');
    const d = JSON.parse(raw);
    const u = Array.isArray(d) ? d[0] : d;
    const userId   = u?.userId;
    const username = u?.userName || 'Продавец';
    if (!userId) throw new Error('Нет userId');

    const lotsMap = new Map();

    // 1) Читаем профиль напрямую (цены, автовыдача, статус active/inactive, категории, отзывы)
    let reviews = [];
    let totalReviewsCount = 0;
    let profileRating = '';
    try {
        const res = await fetch(`https://funpay.com/users/${userId}/`, { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
            const html = await res.text();
            const doc  = new DOMParser().parseFromString(html, 'text/html');

            doc.querySelectorAll('.offer').forEach(block => {
                if (block.id === 'foxen-pinned-lots-container') return;
                const catLink = block.querySelector('.offer-list-title h3 a, .offer-list-title a[href*="/lots/"], .offer-list-title a[href*="/chips/"]');
                const categoryName = catLink?.textContent.trim() || 'Без категории';
                const nodeMatch = catLink?.getAttribute('href')?.match(/\/(?:lots|chips)\/(\d+)/);
                const nodeId = nodeMatch ? nodeMatch[1] : '';

                block.querySelectorAll('a.tc-item').forEach(row => {
                    if (row.classList.contains('fp-pinned-row')) return;
                    const href = row.getAttribute('href') || '';
                    const idMatch = href.match(/(?:offer=|id=)(\d+)/) || (row.getAttribute('data-offer') ? [null, row.getAttribute('data-offer')] : null);
                    const id = idMatch ? String(idMatch[1]) : '';
                    if (!id || lotsMap.has(id)) return;

                    const title = (row.querySelector('.tc-desc-text, .tc-title')?.textContent || '').trim() || `Лот #${id}`;
                    const server = (row.querySelector('.tc-server')?.textContent || '').replace(/\s+/g, ' ').trim();
                    const amount = (row.querySelector('.tc-amount')?.textContent || '').replace(/\s+/g, ' ').trim();
                    const priceEl = row.querySelector('.tc-price');
                    const priceText = (priceEl?.textContent || '').replace(/\s+/g, ' ').trim();
                    let priceNum = parseFloat(priceEl?.getAttribute('data-s') || '');
                    if (!Number.isFinite(priceNum)) {
                        const pm = priceText.replace(/\s/g, '').replace(',', '.').match(/\d+(?:\.\d+)?/);
                        priceNum = pm ? parseFloat(pm[0]) : NaN;
                    }
                    const active = !row.classList.contains('warning');

                    lotsMap.set(id, { id, nodeId, title, server, amount, categoryName, priceText, priceNum, active });
                });
            });

            reviews = auditParseReviewsFromDoc(doc).slice(0, 30);
            const stats = auditParseProfileReviewStats(doc);
            totalReviewsCount = stats.totalReviewsCount;
            profileRating = stats.profileRating;
        }
    } catch (_) {}

    // 2) AJAX fallback: POST https://funpay.com/users/reviews если в HTML профиля отзывов не было
    if (reviews.length === 0) {
        try {
            const ajaxRes = await fetch('https://funpay.com/users/reviews', {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: new URLSearchParams({ user_id: String(userId), continue: '', filter: '' })
            });
            if (ajaxRes.ok) {
                const ajaxHtml = await ajaxRes.text();
                const ajaxDoc = new DOMParser().parseFromString(ajaxHtml, 'text/html');
                reviews = auditParseReviewsFromDoc(ajaxDoc).slice(0, 30);
            }
        } catch (_) {}
    }

    // 3) Live DOM fallback: если открыт собственный профиль в текущей вкладке
    if (reviews.length === 0 && window.location.pathname.includes('/users/' + userId)) {
        reviews = auditParseReviewsFromDoc(document).slice(0, 30);
        if (!totalReviewsCount || !profileRating) {
            const liveStats = auditParseProfileReviewStats(document);
            if (!totalReviewsCount) totalReviewsCount = liveStats.totalReviewsCount;
            if (!profileRating) profileRating = liveStats.profileRating;
        }
    }

    totalReviewsCount = Math.max(totalReviewsCount, reviews.length);

    // 4) Fallback/обогащение лотов через getUserCategories
    if (lotsMap.size === 0) {
        const extApi = auditGetExtApi();
        const catRes = await new Promise((resolve) => {
            extApi.runtime.sendMessage({ action: 'getUserCategories' }, (res) => {
                if (extApi.runtime.lastError) resolve(null);
                else resolve(res);
            });
        });
        if (catRes?.success && Array.isArray(catRes.data)) {
            for (const cat of catRes.data) {
                for (const lot of (cat.lots || [])) {
                    const id = String(lot.id);
                    if (lotsMap.has(id)) continue;
                    lotsMap.set(id, {
                        id,
                        nodeId: String(lot.nodeId || ''),
                        title: lot.title || `Лот #${id}`,
                        server: '',
                        amount: '',
                        categoryName: cat.name || lot.categoryName || 'Без категории',
                        priceText: '',
                        priceNum: NaN,
                        active: true
                    });
                }
            }
        }
    }

    const lots = Array.from(lotsMap.values());
    if (!lots.length) throw new Error('На вашем профиле не найдено ни одного лота.');
    return { lots, reviews, totalReviewsCount, profileRating, username, userId };
}

function auditFormatLotLine(l, i) {
    const parts = [];
    if (l.server) parts.push(`Сервер: ${l.server}`);
    if (l.amount) parts.push(`Наличие: ${l.amount}`);
    if (l.priceText) parts.push(l.priceText);
    if (l.active === false) parts.push('НЕАКТИВЕН');
    const meta = parts.length ? ` | ${parts.join(' | ')}` : '';
    return `${i + 1}. [${l.categoryName || '-'}] "${l.title}"${meta}`;
}

function auditCleanRecList(arr) {
    if (!Array.isArray(arr)) return [];
    return arr
        .filter(x => typeof x === 'string' && x.trim())
        .map(x => x.trim())
        .filter(x => !/автовыдач/i.test(x));
}

// ── Phase 2A: One-click full automatic audit ─────────────────────────────────
async function auditRunFullAuto(data, localFindings) {
    const sampleLots = data.lots.slice(0, 120);
    const lotsText = sampleLots.map((l, i) => auditFormatLotLine(l, i)).join('\n');

    const reviewsSummary = auditBuildReviewsSummary(data);

    const prompt = `Ты — опытный аналитик продаж на FunPay.com.
Проведи практичный и честный аудит каталога продавца на основе реальных лотов и отзывов ниже.

СВОДКА ЛОКАЛЬНОЙ ПРОВЕРКИ:
${auditFormatLocalSummary(localFindings)}
${reviewsSummary}

КАТАЛОГ ЛОТОВ (показаны ${sampleLots.length} из ${data.lots.length}):
${lotsText}

ЖЁСТКИЕ ЗАПРЕТЫ (НАРУШАТЬ НЕЛЬЗЯ):
- ЗАПРЕЩЕНО упоминать автовыдачу или советовать её включать! На FunPay многие услуги, донат, буст, подарки, аренда и ручные товары принципиально выдаются вручную.
- ЗАПРЕЩЕНО критиковать нормальную длину названия (50–100 символов — это норма для FunPay). Предлагай правку названия ТОЛЬКО если оно непонятное, дублируется или содержит мусор — и обязательно в формате "Было → Стало".
- ЗАПРЕЩЕНО называть ошибкой разную цену на разные пакеты/объёмы/версии одного товара.
- ЗАПРЕЩЕНО выдумывать проблемы ради заполнения разделов и писать общие советы ("улучшите описания", "будьте вежливы", "поднимайте чаще").
- Если по конкретному разделу реальных существенных проблем нет — ОБЯЗАТЕЛЬНО верни пустой массив [].

НА ЧЁМ СФОКУСИРОВАТЬСЯ:
- Конкретные отзывы покупателей (особенно ≤4★ и повторяющиеся вопросы, задержки или сильные стороны, которые можно вынести в заголовки).
- Полные дубли, черновики/устаревшие лоты и неясные названия (что именно дописать: регион, платформу, срок, объём).
- Очевидные опечатки в ценах (не путать с разными тарифами/пакетами).
- Практичные идеи по линейке лотов именно в играх и категориях этого продавца.

Верни СТРОГО валидный JSON (без markdown и лишнего текста):
{
  "score": 88,
  "summary": "2-3 предложения: честная оценка каталога с учётом отзывов, главная реальная точка роста (или подтверждение, что критичных проблем нет)",
  "critical": ["Только реально критичная проблема с конкретным лотом/отзывом, либо пусто []"],
  "titles": ["Лот \"X\": Было → Стало (только если реально нужно улучшение)"],
  "pricing": ["Только очевидные аномалии/опечатки цен или конкретное предложение по линейке"],
  "visibility": ["Конкретные идеи по структуре категорий, линейке товаров и работе с отзывами"]
}`;

    const extApi = auditGetExtApi();
    const res = await new Promise((resolve) => {
        extApi.runtime.sendMessage({
            action: 'getAIProcessedText',
            text: prompt,
            context: '',
            myUsername: data.username,
            type: 'lot_audit_raw'
        }, (r) => {
            if (extApi.runtime.lastError) resolve({ success: false, error: extApi.runtime.lastError.message });
            else resolve(r);
        });
    });

    if (!res?.success) {
        return { recs: auditBuildLocalFallbackRecs(localFindings, res?.error || 'ошибка ИИ'), aiFailed: true };
    }

    const parsed = robustParseObject(res.data);
    if (!parsed) {
        return { recs: auditBuildLocalFallbackRecs(localFindings, 'некорректный ответ ИИ'), aiFailed: true };
    }

    const fallback = auditBuildLocalFallbackRecs(localFindings);
    return {
        recs: {
            score: Number.isFinite(Number(parsed.score)) ? Math.max(0, Math.min(100, Math.round(Number(parsed.score)))) : fallback.score,
            summary: typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim() : fallback.summary,
            critical: auditCleanRecList(parsed.critical),
            titles: auditCleanRecList(parsed.titles),
            pricing: auditCleanRecList(parsed.pricing),
            visibility: auditCleanRecList(parsed.visibility)
        },
        aiFailed: false
    };
}

// ── Phase 2B: Interactive survey mode (6–8 focused questions) ────────────────
async function auditGenerateQuestions(data, localFindings) {
    const realLots = data.lots.slice(0, 60);
    const lotsText = realLots.map((l, i) => auditFormatLotLine(l, i)).join('\n');

    const reviewsSummary = auditBuildReviewsSummary(data);
    const prompt = `Ты — аналитик продаж на FunPay.com.
Сводка проверки:
${auditFormatLocalSummary(localFindings)}
${reviewsSummary}

ЛОТЫ ПРОДАВЦА (${realLots.length} из ${data.lots.length}):
${lotsText}

ЗАДАЧА: Сгенерируй от 6 до 8 конкретных и полезных вопросов строго по реальным лотам, нише и отзывам продавца (спрос, маржа, узкие места при выдаче, позиционирование, повторяющиеся вопросы покупателей).
ЗАПРЕЩЕНО: спрашивать про автовыдачу, критиковать нормальные названия длиной 50–100 символов, придумывать несуществующие лоты или задавать пустые вопросы.

Формат — ТОЛЬКО JSON-массив без markdown:
[
  {"id":1,"q":"Вопрос про конкретный лот или категорию?","type":"yesno"},
  {"id":2,"q":"Вопрос с вариантами?","type":"choice","opts":["А","Б","В"]},
  {"id":3,"q":"Открытый вопрос?","type":"text"}
]`;

    const extApi = auditGetExtApi();
    const res = await new Promise((resolve) => {
        extApi.runtime.sendMessage({
            action: 'getAIProcessedText',
            text: prompt,
            context: '',
            myUsername: data.username,
            type: 'lot_audit_raw'
        }, (r) => {
            if (extApi.runtime.lastError) resolve({ success: false, error: extApi.runtime.lastError.message });
            else resolve(r);
        });
    });

    if (!res?.success) throw new Error(res?.error || 'Ошибка ИИ при генерации вопросов');
    const questions = robustParseArray(res.data);
    if (!questions) throw new Error('ИИ вернул некорректный формат вопросов. Попробуйте ещё раз.');
    return questions.filter(q => !/автовыдач/i.test(String(q?.q || ''))).slice(0, 8);
}

async function auditGenerateRecommendations(data, questions, answers, localFindings) {
    const qaText = questions.map((q, i) => `Q${i + 1}: ${q.q}\nA: ${answers[i] || '(не ответил)'}`).join('\n\n');
    const lotsText = data.lots.slice(0, 60).map((l, i) => auditFormatLotLine(l, i)).join('\n');

    const reviewsSummary = auditBuildReviewsSummary(data);
    const prompt = `Ты — аналитик продаж FunPay.
СВОДКА: ${auditFormatLocalSummary(localFindings)}
${reviewsSummary}
ЛОТЫ:
${lotsText}

ОТВЕТЫ ПРОДАВЦА:
${qaText}

Дай практичные, честные рекомендации с привязкой к конкретным лотам и ответам продавца.
ЗАПРЕЩЕНО: упоминать автовыдачу или советовать её включать; критиковать нормальную длину названий (50–100 символов); выдумывать проблемы ради заполнения разделов (если замечаний нет — возвращай []).
Формат — ТОЛЬКО JSON без markdown:
{
  "score": 85,
  "summary": "1-2 предложения: главная точка роста на основе ответов и отзывов",
  "critical": [],
  "titles": [],
  "pricing": [],
  "visibility": []
}`;

    const extApi = auditGetExtApi();
    const res = await new Promise((resolve) => {
        extApi.runtime.sendMessage({
            action: 'getAIProcessedText',
            text: prompt,
            context: '',
            myUsername: data.username,
            type: 'lot_audit_raw'
        }, (r) => {
            if (extApi.runtime.lastError) resolve({ success: false, error: extApi.runtime.lastError.message });
            else resolve(r);
        });
    });

    if (!res?.success) return auditBuildLocalFallbackRecs(localFindings, res?.error || 'ошибка ИИ');
    const parsed = robustParseObject(res.data);
    if (!parsed) return auditBuildLocalFallbackRecs(localFindings, 'некорректный ответ ИИ');
    return {
        score: Number.isFinite(Number(parsed.score)) ? Math.max(0, Math.min(100, Math.round(Number(parsed.score)))) : 80,
        summary: String(parsed.summary || '').trim(),
        critical: auditCleanRecList(parsed.critical),
        titles: auditCleanRecList(parsed.titles),
        pricing: auditCleanRecList(parsed.pricing),
        visibility: auditCleanRecList(parsed.visibility)
    };
}

// ── UI helpers ───────────────────────────────────────────────────────────────
function auditSetState(state) {
    const map = {
        start:      document.getElementById('fp-audit-start-wrap'),
        loading:    document.getElementById('fp-audit-loading'),
        survey:     document.getElementById('fp-audit-survey'),
        processing: document.getElementById('fp-audit-processing'),
        results:    document.getElementById('fp-audit-results')
    };
    Object.values(map).forEach(el => { if (el) el.style.display = 'none'; });
    if (map[state]) map[state].style.display = 'block';
}

function auditRenderQuestion(index) {
    const q = _questions[index];
    if (!q) return;
    _currentQ = index;

    const container = document.getElementById('fp-audit-q-container');
    if (!container) return;

    const progress = Math.round((index / Math.max(1, _questions.length)) * 100);
    const bar = document.getElementById('fp-audit-progress-bar');
    const num = document.getElementById('fp-audit-q-num');
    if (bar) bar.style.width = progress + '%';
    if (num) num.textContent = `Вопрос ${index + 1} из ${_questions.length}`;

    container.innerHTML = '';

    const qText = document.createElement('div');
    qText.style.cssText = 'font-size:14px;color:var(--fxn-text-main,#eceef6);margin-bottom:14px;line-height:1.5;font-weight:500;';
    qText.textContent = q.q;
    container.appendChild(qText);

    let getValue = () => '';

    const makeOptionBtn = (label) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.dataset.val = label;
        btn.className = 'fp-audit-opt';
        btn.style.cssText = 'padding:10px 14px;border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.12));border-radius:8px;background:var(--fxn-card-color,rgba(255,255,255,0.03));color:var(--fxn-text-main,#e2e8f0);cursor:pointer;font-size:13px;text-align:left;font-family:inherit;transition:all .15s;';
        return btn;
    };

    if (q.type === 'yesno' || q.type === 'choice') {
        const opts = q.type === 'yesno' ? ['Да', 'Нет'] : (Array.isArray(q.opts) ? q.opts : ['Да', 'Нет']);
        const wrap = document.createElement('div');
        wrap.style.cssText = q.type === 'yesno' ? 'display:flex;gap:10px;' : 'display:flex;flex-direction:column;gap:8px;';
        opts.forEach(opt => {
            const btn = makeOptionBtn(opt);
            if (q.type === 'yesno') { btn.style.flex = '1'; btn.style.textAlign = 'center'; }
            btn.addEventListener('click', () => {
                wrap.querySelectorAll('.fp-audit-opt').forEach(b => {
                    b.style.borderColor = 'var(--fxn-divider-color,rgba(255,255,255,0.12))';
                    b.style.background = 'var(--fxn-card-color,rgba(255,255,255,0.03))';
                    b.dataset.selected = '0';
                });
                btn.style.borderColor = 'var(--fxn-accent,#c026d3)';
                btn.style.background = 'var(--fxn-accent-soft,rgba(192,38,211,0.16))';
                btn.dataset.selected = '1';
            });
            wrap.appendChild(btn);
        });
        getValue = () => wrap.querySelector('[data-selected="1"]')?.dataset.val || '';
        container.appendChild(wrap);
    } else {
        const ta = document.createElement('textarea');
        ta.placeholder = 'Ваш ответ...';
        ta.style.cssText = 'width:100%;height:84px;background:var(--fxn-input-bg,rgba(255,255,255,0.04));border:1px solid var(--fxn-input-border,rgba(255,255,255,0.12));border-radius:8px;padding:10px;color:var(--fxn-text-main,#e2e8f0);font-size:13px;resize:vertical;outline:none;font-family:inherit;box-sizing:border-box;';
        getValue = () => ta.value.trim();
        container.appendChild(ta);
        setTimeout(() => ta.focus(), 40);
    }

    const prev = _answers[index];
    if (prev !== undefined) {
        if (q.type === 'yesno' || q.type === 'choice') {
            container.querySelectorAll('.fp-audit-opt').forEach(btn => {
                if (btn.dataset.val === prev) btn.click();
            });
        } else {
            const ta = container.querySelector('textarea');
            if (ta) ta.value = prev;
        }
    }

    container._getValue = getValue;
    const nextBtn = document.getElementById('fp-audit-next-btn');
    if (nextBtn) nextBtn.textContent = index >= _questions.length - 1 ? 'Завершить' : 'Далее →';
}

function auditBuildReportHtml(recs, local, ts, aiFailed = false) {
    const score = Number.isFinite(Number(recs?.score)) ? Math.round(Number(recs.score)) : null;
    const scoreColor = score === null ? 'var(--fxn-accent,#c026d3)'
        : score >= 80 ? '#4ade80' : score >= 55 ? '#fbbf24' : '#f87171';

    const metricCard = (label, value, warn = false) => `
        <div style="background:var(--fxn-card-color,rgba(255,255,255,0.03));border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));border-radius:10px;padding:10px 12px;text-align:center;">
            <div style="font-size:18px;font-weight:700;color:${warn ? '#fbbf24' : 'var(--fxn-text-main,#fff)'};">${auditEscHtml(value)}</div>
            <div style="font-size:11px;color:var(--fxn-text-desc,#94a3b8);margin-top:2px;">${auditEscHtml(label)}</div>
        </div>
    `;

    const section = (title, items, color) => {
        if (!Array.isArray(items) || !items.length) return '';
        return `
            <div style="margin-bottom:14px;">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:${color};margin-bottom:8px;">${auditEscHtml(title)}</div>
                ${items.map(it => `
                    <div style="background:var(--fxn-card-color,rgba(255,255,255,0.03));border:1px solid var(--fxn-divider-color,rgba(255,255,255,0.08));border-left:3px solid ${color};border-radius:0 8px 8px 0;padding:9px 12px;margin-bottom:6px;font-size:13px;color:var(--fxn-text-main,#e2e8f0);line-height:1.45;">
                        ${auditEscHtml(it)}
                    </div>
                `).join('')}
            </div>
        `;
    };

    const issuesTotal = local
        ? (local.duplicatesCount + local.shortTitlesCount + local.longTitlesCount + local.suspiciousCount + local.priceOutliersCount)
        : 0;
    const hasRecs = (Array.isArray(recs?.critical) && recs.critical.length)
        || (Array.isArray(recs?.titles) && recs.titles.length)
        || (Array.isArray(recs?.pricing) && recs.pricing.length)
        || (Array.isArray(recs?.visibility) && recs.visibility.length);
    const dateStr = ts ? new Date(ts).toLocaleString('ru-RU') : '';

    return `
        <div class="group" style="padding:16px 18px;margin-bottom:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
                <div style="flex:1;min-width:200px;">
                    <div style="font-size:14px;font-weight:700;color:var(--fxn-text-main,#fff);margin-bottom:4px;">Результаты аудита${dateStr ? ` <span style="font-size:11px;font-weight:500;color:var(--fxn-text-desc,#94a3b8);">(${auditEscHtml(dateStr)})</span>` : ''}</div>
                    <div style="font-size:12.5px;color:var(--fxn-text-desc,#cbd5e1);line-height:1.5;">${auditEscHtml(recs?.summary || '')}</div>
                </div>
                ${score !== null ? `
                    <div style="min-width:66px;height:66px;border-radius:14px;border:2px solid ${scoreColor};background:var(--fxn-card-color,rgba(255,255,255,0.03));display:flex;flex-direction:column;align-items:center;justify-content:center;">
                        <span style="font-size:22px;font-weight:800;color:${scoreColor};line-height:1;">${score}</span>
                        <span style="font-size:10px;color:var(--fxn-text-desc,#94a3b8);">из 100</span>
                    </div>
                ` : ''}
            </div>

            ${local ? `
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-bottom:12px;">
                    ${metricCard('Всего лотов', local.totalLots)}
                    ${metricCard('Категорий', local.totalCategories)}
                    ${metricCard('Отзывов', local.totalReviewsCount ?? 0)}
                    ${metricCard('Дублей', local.duplicatesCount, local.duplicatesCount > 0)}
                    ${metricCard('Названия', local.shortTitlesCount + local.longTitlesCount, (local.shortTitlesCount + local.longTitlesCount) > 0)}
                    ${metricCard('Цены', local.priceOutliersCount, local.priceOutliersCount > 0)}
                    ${metricCard('Замечаний', issuesTotal, issuesTotal > 0)}
                </div>
            ` : ''}

            ${aiFailed ? `
                <div style="padding:8px 12px;border-radius:8px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);font-size:12px;color:#fbbf24;margin-bottom:12px;">
                    Показан локальный анализ. Нажмите «Обновить аудит», чтобы повторить расширенный разбор через ИИ.
                </div>
            ` : ''}

            ${section('Критично — исправить первым делом', recs?.critical, '#f87171')}
            ${section('Названия и описания', recs?.titles, '#fb923c')}
            ${section('Цены и линейка', recs?.pricing, '#fbbf24')}
            ${section('Структура и отзывы', recs?.visibility, 'var(--fxn-accent,#c026d3)')}

            ${!hasRecs ? `
                <div style="padding:12px 14px;border-radius:10px;background:rgba(74,222,128,0.08);border:1px solid rgba(74,222,128,0.28);font-size:13px;color:#4ade80;margin-bottom:12px;">
                    Существенных проблем в каталоге не найдено.
                </div>
            ` : ''}

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                <button type="button" class="btn btn-solid" id="fp-audit-copy-btn">Копировать отчёт</button>
                <button type="button" class="btn btn-ghost" id="fp-audit-restart-btn">Обновить аудит</button>
            </div>
        </div>
    `;
}

function auditFormatPlainText(recs, local) {
    const lines = [];
    lines.push(`Аудит лотов Foxen${recs?.score != null ? ` — Оценка: ${recs.score}/100` : ''}`);
    if (local) {
        const revPart = local.totalReviewsCount != null ? ` | Отзывов: ${local.totalReviewsCount}` : '';
        lines.push(`Лотов: ${local.totalLots} | Категорий: ${local.totalCategories}${revPart} | Дублей: ${local.duplicatesCount} | Ценовых аномалий: ${local.priceOutliersCount || 0}`);
    }
    if (recs?.summary) lines.push('\nРезюме: ' + recs.summary);
    const addSec = (title, items) => {
        if (!Array.isArray(items) || !items.length) return;
        lines.push(`\n${title}:`);
        items.forEach(it => lines.push(`- ${it}`));
    };
    addSec('Критично', recs?.critical);
    addSec('Названия и описания', recs?.titles);
    addSec('Цены и линейка', recs?.pricing);
    addSec('Структура и отзывы', recs?.visibility);
    return lines.join('\n');
}

function auditShowResults(recs, local = null, ts = Date.now(), aiFailed = false) {
    auditSetState('results');
    const el = document.getElementById('fp-audit-results');
    if (!el) return;

    el.innerHTML = auditBuildReportHtml(recs, local, ts, aiFailed);

    el.querySelector('#fp-audit-copy-btn')?.addEventListener('click', async () => {
        const text = auditFormatPlainText(recs, local);
        try {
            await navigator.clipboard.writeText(text);
            if (typeof showNotification === 'function') showNotification('Отчёт скопирован в буфер обмена', false);
        } catch (_) {
            if (typeof showNotification === 'function') showNotification('Не удалось скопировать отчёт', true);
        }
    });

    el.querySelector('#fp-audit-restart-btn')?.addEventListener('click', () => {
        auditSetState('start');
    });
}

// ── Main init ────────────────────────────────────────────────────────────────
function initializeAILotAudit() {
    const page = document.querySelector('.foxen-page-content[data-page="ai_audit"]');
    if (!page || page.dataset.initialized) return;
    page.dataset.initialized = 'true';

    const quickBtn = document.getElementById('fp-audit-quick-btn');
    const startBtn = document.getElementById('fp-audit-start-btn');
    const nextBtn  = document.getElementById('fp-audit-next-btn');
    const prevBtn  = document.getElementById('fp-audit-prev-btn');
    const savedWrap = document.getElementById('fp-audit-saved-wrap');
    const extApi = auditGetExtApi();

    async function auditCheckCooldown() {
        const d = await extApi.storage.local.get(AUDIT_COOLDOWN_KEY);
        const last = d[AUDIT_COOLDOWN_KEY] || 0;
        const elapsed = Date.now() - last;
        return { allowed: elapsed >= AUDIT_COOLDOWN_MS, remainSec: Math.ceil((AUDIT_COOLDOWN_MS - elapsed) / 1000) };
    }

    async function renderSavedAuditBanner() {
        if (!savedWrap) return;
        try {
            const stored = await extApi.storage.local.get(AUDIT_SAVED_KEY);
            const saved = stored?.[AUDIT_SAVED_KEY];
            if (!saved || !saved.recs) {
                savedWrap.innerHTML = '';
                return;
            }
            savedWrap.innerHTML = auditBuildReportHtml(saved.recs, saved.localFindings || null, saved.ts || 0, !!saved.aiFailed);
            savedWrap.querySelector('#fp-audit-copy-btn')?.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(auditFormatPlainText(saved.recs, saved.localFindings || null));
                    if (typeof showNotification === 'function') showNotification('Отчёт скопирован в буфер обмена', false);
                } catch (_) {}
            });
            savedWrap.querySelector('#fp-audit-restart-btn')?.addEventListener('click', () => {
                quickBtn?.click();
            });
        } catch (_) {}
    }

    renderSavedAuditBanner();

    async function setCooldownUI() {
        const { allowed, remainSec } = await auditCheckCooldown();
        const cooldownMsg = document.getElementById('fp-audit-cooldown-msg');
        if (!allowed && cooldownMsg) {
            cooldownMsg.style.display = 'block';
            cooldownMsg.textContent = `Повторный запуск будет доступен через ${remainSec} сек.`;
        } else if (cooldownMsg) {
            cooldownMsg.style.display = 'none';
        }
    }
    setCooldownUI();

    const saveAuditReport = async (recs, localFindings, aiFailed) => {
        const payload = {
            ts: Date.now(),
            lotsCount: localFindings?.totalLots || 0,
            localFindings,
            recs,
            aiFailed: !!aiFailed
        };
        try {
            await extApi.storage.local.set({ [AUDIT_SAVED_KEY]: payload, [AUDIT_COOLDOWN_KEY]: Date.now() });
        } catch (_) {}
        return payload;
    };

    // Основной режим: полный автоматический аудит всех лотов в 1 клик
    if (quickBtn) {
        quickBtn.addEventListener('click', async () => {
            const { allowed, remainSec } = await auditCheckCooldown();
            if (!allowed) {
                if (typeof showNotification === 'function') showNotification(`Подождите ${remainSec} сек. перед повторным аудитом.`, true);
                return;
            }
            auditSetState('loading');
            const loadingEl = document.getElementById('fp-audit-loading');
            try {
                if (loadingEl) loadingEl.textContent = 'Сканируем все ваши лоты, цены, структуру каталога и отзывы...';
                _auditData = await auditLoadData();
                _auditLocal = auditComputeLocalFindings(_auditData.lots);
                _auditLocal.totalReviewsCount = _auditData.totalReviewsCount || _auditData.reviews.length;

                if (loadingEl) loadingEl.textContent = `Загружено ${_auditData.lots.length} лотов в ${_auditLocal.totalCategories} категориях, ${_auditData.reviews.length} отзывов (всего ${_auditLocal.totalReviewsCount}).\nАнализируем и формируем рекомендации...`;
                const { recs, aiFailed } = await auditRunFullAuto(_auditData, _auditLocal);
                const saved = await saveAuditReport(recs, _auditLocal, aiFailed);
                auditShowResults(recs, _auditLocal, saved.ts, aiFailed);
                renderSavedAuditBanner();
                setCooldownUI();
            } catch (e) {
                auditSetState('start');
                if (typeof showNotification === 'function') showNotification(`Ошибка аудита: ${e.message}`, true);
            }
        });
    }

    // Опциональный режим: интерактивный аудит с 10 вопросами
    if (startBtn) {
        startBtn.addEventListener('click', async () => {
            const { allowed, remainSec } = await auditCheckCooldown();
            if (!allowed) {
                if (typeof showNotification === 'function') showNotification(`Подождите ${remainSec} сек. перед повторным аудитом.`, true);
                return;
            }
            auditSetState('loading');
            _answers = {};
            _questions = [];
            _currentQ = 0;

            const loadingEl = document.getElementById('fp-audit-loading');
            try {
                if (loadingEl) loadingEl.textContent = 'Загружаем лоты и отзывы...';
                _auditData = await auditLoadData();
                _auditLocal = auditComputeLocalFindings(_auditData.lots);
                _auditLocal.totalReviewsCount = _auditData.totalReviewsCount || _auditData.reviews.length;

                if (loadingEl) loadingEl.textContent = `Загружено ${_auditData.lots.length} лотов, ${_auditData.reviews.length} отзывов (всего ${_auditLocal.totalReviewsCount}).\nГенерируем уточняющие вопросы...`;
                _questions = await auditGenerateQuestions(_auditData, _auditLocal);

                auditSetState('survey');
                auditRenderQuestion(0);
            } catch (e) {
                auditSetState('start');
                if (typeof showNotification === 'function') showNotification(`Ошибка: ${e.message}`, true);
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', async () => {
            const container = document.getElementById('fp-audit-q-container');
            _answers[_currentQ] = container?._getValue?.() ?? '';

            if (_currentQ >= _questions.length - 1) {
                auditSetState('processing');
                try {
                    const recs = await auditGenerateRecommendations(_auditData, _questions, _answers, _auditLocal);
                    const saved = await saveAuditReport(recs, _auditLocal, false);
                    auditShowResults(recs, _auditLocal, saved.ts, false);
                    renderSavedAuditBanner();
                    setCooldownUI();
                } catch (e) {
                    auditSetState('survey');
                    if (typeof showNotification === 'function') showNotification(`Ошибка: ${e.message}`, true);
                }
            } else {
                auditRenderQuestion(_currentQ + 1);
            }
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (_currentQ > 0) {
                const container = document.getElementById('fp-audit-q-container');
                _answers[_currentQ] = container?._getValue?.() ?? '';
                auditRenderQuestion(_currentQ - 1);
            }
        });
    }
}
