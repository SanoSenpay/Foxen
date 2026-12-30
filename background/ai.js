const VERCEL_API_URL = 'https://ai.foxen.cc/api/ai'; 
const API_SECRET_KEY = 'foxen_edge_client_v4_9k2m7p';

/**
 * Генерация плавающей криптографической подписи запроса (Rolling HMAC)
 * Защищает ai.foxen.cc от паразитного использования сторонними бэкендами.
 */
async function generateFoxenAiSignature(bodyStr, timestamp) {
    try {
        const timeSlot = Math.floor(timestamp / 30000);
        const salt = `fxn_ai_v4_${timeSlot}`;
        const dataToHash = `${salt}:${bodyStr.length}:${timeSlot}`;
        const enc = new TextEncoder();
        const hashBuf = await crypto.subtle.digest('SHA-256', enc.encode(dataToHash));
        const hashArr = Array.from(new Uint8Array(hashBuf));
        return hashArr.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (_) {
        return '';
    }
}

const SYSTEM_PROMPT = 'Ты — профессиональный ИИ-ассистент и опытный копирайтер для продавцов на игровой торговой площадке FunPay. Ты создаешь лаконичные, живые, грамотные и продающие тексты без рекламных клише, водянистых вступлений и фальшивого пафоса. Твои ответы звучат естественно, по делу и вызывают доверие покупателей.';

/**
 * Удаляет сторонние контакты (Telegram юзернеймы/ссылки, Discord, VK, телефоны)
 * во избежание бана аккаунта пользователя на FunPay.
 */
export function stripExternalContacts(t) {
    if (typeof t !== 'string') return t;
    return t
        // 1. Прямые ссылки t.me/..., telegram.me/..., tg://...
        .replace(/(?:https?:\/\/)?(?:t\.me|telegram\.me|tg:\/\/)[^\s\n]+/gi, '')
        // 2. Ссылки Discord, VK, WhatsApp, Viber
        .replace(/(?:https?:\/\/)?(?:discord\.(?:gg|com\/invite)|vk\.com|wa\.me|viber:\/\/)[^\s\n]+/gi, '')
        // 3. Явные призывы перейти в мессенджер (требуют слово-призыв или разделитель : / = или @username),
        //    чтобы НЕ удалять названия товаров вроде "Discord Nitro", "Telegram Stars", "VK Play", "shotgun".
        .replace(/(?<![a-zA-Zа-яА-ЯёЁ0-9_])(?:(?:связь|писать|пишите|напиши|напишите|обращаться|мой|наш)\s+(?:(?:в|через|по)\s+)?(?:тг|tg|телеграм|telegram|дискорд|discord|вк|vk|вайбер|viber|ватсап|whatsapp)\s*[:\-=]?\s*@?[a-zA-Z0-9_\.]{3,}|(?:тг|tg|телеграм|telegram|дискорд|discord|вк|vk|вайбер|viber|ватсап|whatsapp)\s*(?:[:=]\s*@?[a-zA-Z0-9_\.]{3,}|\s+@[a-zA-Z0-9_\.]{3,}))/gi, '')
        // 4. Юзернеймы Telegram вида @username (не внутри email)
        .replace(/(?<![a-zA-Z0-9_])@[a-zA-Z0-9_]{4,32}/g, '')
        // 5. Повторные пустые пробелы
        .replace(/ {2,}/g, ' ')
        .trim();
}

/**
 * Нормализация пробелов и переносов строк БЕЗ вырезания контактов/слов.
 */
export function fxnNormWhitespace(t) {
    if (typeof t !== 'string') return t;
    return t
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export function hasCyrillic(str) {
    return typeof str === 'string' && /[а-яё]/i.test(str);
}

/**
 * Проверяет, что при переводе смешанного RU+EN текста ИИ не удалил уже существовавшие английские слова.
 */
export function checkEnglishPreservation(source, translated) {
    if (!source || typeof source !== 'string') return true;
    const srcTrim = source.trim();
    if (!srcTrim) return true;
    if (!translated || typeof translated !== 'string' || !translated.trim()) return false;

    const latinWords = Array.from(new Set((srcTrim.match(/[A-Za-z]{3,}/g) || []).map(w => w.toLowerCase())));
    if (latinWords.length < 2) return true;

    const trLower = translated.toLowerCase();
    const kept = latinWords.filter(w => trLower.includes(w)).length;
    const required = latinWords.length <= 2 ? latinWords.length : Math.ceil(latinWords.length * 0.6);
    return kept >= required;
}

/**
 * Нормализация текста от ИИ: вырезает сторонние контакты, удаляет лишние пустые строки и обрезает пробелы.
 */
function fxnNorm(t) {
    if (typeof t !== 'string') return t;
    return fxnNormWhitespace(stripExternalContacts(t));
}

/**
 * Очистка сырой строки ответа ИИ от markdown-обёрток и лишнего текста вокруг JSON.
 */
function cleanJsonString(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let str = raw.trim();

    // 1. Убираем markdown code blocks (```json ... ``` или ``` ... ```)
    str = str.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // 2. Если вокруг JSON есть сопроводительный текст, извлекаем границы {...} или [...]
    const firstBrace = str.indexOf('{');
    const firstBracket = str.indexOf('[');
    let startIdx = -1;
    let endIdx = -1;

    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
        startIdx = firstBrace;
        endIdx = str.lastIndexOf('}');
    } else if (firstBracket !== -1) {
        startIdx = firstBracket;
        endIdx = str.lastIndexOf(']');
    }

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        str = str.slice(startIdx, endIdx + 1);
    }

    return str;
}

/**
 * Очистка и нормализация перевода: удаляет markdown-обёртки, случайные кавычки и вступительные фразы,
 * а также гарантирует безупречную капитализацию первых букв предложений и слов после знаков (. ! ? \n).
 */
function cleanTranslationOutput(text) {
    if (!text || typeof text !== 'string') return '';
    let res = text.trim();

    // 1. Убираем markdown code blocks (``` ... ```)
    res = res.replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/i, '').trim();

    // 2. Убираем внешние кавычки вокруг всего текста, если ИИ обернул ответ
    if ((res.startsWith('"') && res.endsWith('"')) ||
        (res.startsWith("'") && res.endsWith("'")) ||
        (res.startsWith('«') && res.endsWith('»')) ||
        (res.startsWith('“') && res.endsWith('”'))) {
        res = res.slice(1, -1).trim();
    }

    // 3. Убираем случайные вступительные префиксы
    res = res.replace(/^(?:Translation|Перевод|Translated text|Output):\s*/i, '');

    // 4. Гарантируем заглавную букву в начале текста
    res = res.replace(/^[\s\p{P}]*[\p{Ll}]/u, m => m.toUpperCase());

    // 5. Гарантируем заглавную букву после знаков завершения мысли (. ! ? \n) с пробелом
    res = res.replace(/([.!?\n]\s+[^\p{L}\p{N}]*)([\p{Ll}])/gu, (m, p1, p2) => p1 + p2.toUpperCase());

    return res.trim();
}

/**
 * Экранирует недопустимые управляющие символы (0x00..0x1F, включая сырые переносы строк \n, \r, \t)
 * внутри строковых литералов JSON.
 */
function escapeControlCharsInJson(str) {
    let result = '';
    let inString = false;
    let escaped = false;

    for (let i = 0; i < str.length; i++) {
        const char = str[i];

        if (inString) {
            if (escaped) {
                result += char;
                escaped = false;
            } else if (char === '\\') {
                result += char;
                escaped = true;
            } else if (char === '"') {
                inString = false;
                result += char;
            } else if (char === '\n') {
                result += '\\n';
            } else if (char === '\r') {
                if (i + 1 < str.length && str[i + 1] === '\n') {
                    continue; // Пропускаем \r в \r\n, \n будет экранирован следующим
                }
                result += '\\r';
            } else if (char === '\t') {
                result += '\\t';
            } else if (char.charCodeAt(0) < 0x20) {
                result += '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0');
            } else {
                result += char;
            }
        } else {
            if (char === '"') {
                inString = true;
            }
            result += char;
        }
    }
    return result;
}

/**
 * Удаляет висячие запятые перед закрывающими фигурными/квадратными скобками.
 */
function removeTrailingCommas(str) {
    return str.replace(/,\s*([\}\]])/g, '$1');
}

/**
 * Fallback-парсер для полей лота (title, description, buyerMessage) на случай,
 * если ИИ вернул текст с грубыми ошибками синтаксиса JSON (например, неэкранированные внутренние кавычки).
 */
function fallbackExtractLotFields(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const res = {};

    const titleMatch = raw.match(/"title"\s*:\s*"((?:\\.|[^"\\])*)"/);
    if (titleMatch) {
        res.title = titleMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }

    const bmMatch = raw.match(/"buyerMessage"\s*:\s*"([\s\S]*?)"\s*[\},]/);
    if (bmMatch) {
        res.buyerMessage = bmMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    } else {
        res.buyerMessage = '';
    }

    const descToBmMatch = raw.match(/"description"\s*:\s*"([\s\S]*?)"\s*,\s*"buyerMessage"/);
    if (descToBmMatch) {
        res.description = descToBmMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    } else {
        const descGeneralMatch = raw.match(/"description"\s*:\s*"([\s\S]*?)"\s*[\},]/);
        if (descGeneralMatch) {
            res.description = descGeneralMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
        }
    }

    if (res.title || res.description) {
        return res;
    }
    return null;
}

/**
 * Надёжный парсер JSON от ИИ с последовательным устранением типичных проблем:
 * 1. Очистка от markdown
 * 2. Экранирование сырых control characters (переносов строк \n в строках)
 * 3. Удаление висячих запятых
 * 4. Fallback-извлечение полей
 */
export function parseAIJson(rawText, fallbackFieldExtractor = null) {
    if (!rawText || typeof rawText !== 'string') {
        throw new Error('Пустой ответ от ИИ');
    }

    const cleaned = cleanJsonString(rawText);

    // Попытка 1: стандартный парсинг очищенной строки
    try {
        return JSON.parse(cleaned);
    } catch (_) {}

    // Попытка 2: экранирование управляющих символов и сырых переводов строк
    const escaped = escapeControlCharsInJson(cleaned);
    try {
        return JSON.parse(escaped);
    } catch (_) {}

    // Попытка 3: удаление висячих запятых
    const noTrailing = removeTrailingCommas(escaped);
    try {
        return JSON.parse(noTrailing);
    } catch (e) {
        // Попытка 4: fallback extractor
        if (typeof fallbackFieldExtractor === 'function') {
            const fallbackResult = fallbackFieldExtractor(rawText);
            if (fallbackResult) {
                return fallbackResult;
            }
        }
        throw e;
    }
}

// ---------------------------------------------------------------------------
// USER PROVIDER: read settings from storage
// ---------------------------------------------------------------------------
async function getUserAIProvider() {
    const { foxenAIProvider = {} } = await (typeof browser !== 'undefined' ? browser : chrome).storage.local.get('foxenAIProvider');
    return foxenAIProvider;
}

// ---------------------------------------------------------------------------
// makeAIRequestViaUserKey — direct call to user's chosen provider
// ---------------------------------------------------------------------------
// SMART MODEL CASCADE & RATE-LIMIT COOLDOWN SYSTEM
// ---------------------------------------------------------------------------

const GEMINI_CASCADE_MODELS = [
    'gemini-helium',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemma-4-31b-it',
    'gemma-4-26b-a4b-it',
    'gemini-flash-latest'
];

const OPENROUTER_CASCADE_MODELS = [
    'google/gemini-2.0-flash-exp:free',
    'google/gemini-2.5-flash:free',
    'meta-llama/llama-3.3-70b-instruct:free',
    'deepseek/deepseek-chat:free',
    'qwen/qwen-2.5-72b-instruct:free',
    'google/gemini-flash-1.5:free'
];

const OPENAI_CASCADE_MODELS = [
    'gpt-4o-mini',
    'gpt-4o',
    'chatgpt-4o-latest'
];

// In-memory model cooldown tracking (resets per browser session / expires on TTL)
// Key: `${provider}:${model}`, Value: { expiresAt: number, reason: string }
const _modelCooldowns = new Map();

function getModelCooldownKey(provider, model) {
    return `${provider}:${model}`.toLowerCase();
}

function isModelOnCooldown(provider, model) {
    const key = getModelCooldownKey(provider, model);
    const entry = _modelCooldowns.get(key);
    if (!entry) return false;
    if (Date.now() >= entry.expiresAt) {
        _modelCooldowns.delete(key);
        return false;
    }
    return true;
}

function setModelCooldown(provider, model, errorMsg = '') {
    const key = getModelCooldownKey(provider, model);
    const msg = String(errorMsg || '').toLowerCase();
    const isDaily = msg.includes('daily') || msg.includes('per day') || msg.includes('rpd');
    const isOverload = msg.includes('overload') || msg.includes('high demand') || msg.includes('503') || msg.includes('temporarily');
    const isNotFound = msg.includes('not found') || msg.includes('404') || msg.includes('is not supported') || msg.includes('no longer available') || msg.includes('deprecated') || msg.includes('limit: 0') || msg.includes('billing') || msg.includes('paid tier');

    // Кулдаун для предотвращения спама в модель с исчерпанными лимитами:
    // • Суточный лимит (RPD): 20 минут паузы
    // • Модель не найдена / устарела (404): 12 часов
    // • Перегрузка серверов Google (503): 20 секунд
    // • Минутный лимит (RPM 429): 60 секунд (период сброса квоты Google AI Studio)
    const durationMs = isNotFound ? 12 * 60 * 60 * 1000 : (isDaily ? 20 * 60 * 1000 : (isOverload ? 20 * 1000 : 60 * 1000));
    _modelCooldowns.set(key, {
        expiresAt: Date.now() + durationMs,
        reason: isDaily ? 'daily_quota' : (isNotFound ? 'unsupported' : (isOverload ? 'overload' : 'rate_limit'))
    });
    console.warn(`[Foxen AI] Модель ${provider}/${model} временно на паузе (${Math.round(durationMs / 1000)}с). Причина: ${errorMsg}`);
}

function clearModelCooldown(provider, model) {
    _modelCooldowns.delete(getModelCooldownKey(provider, model));
}

/**
 * Извлечение чистого текста из ответа Gemini API с фильтрацией внутренних мыслей (thought)
 * в моделях линейки Gemini 2.0 / 2.5 / 3.x
 */
function extractGeminiText(json) {
    const candidate = json?.candidates?.[0];
    if (!candidate?.content?.parts) return null;
    const parts = candidate.content.parts;

    // 1. Отбираем части ответа, не являющиеся скрытыми мыслями рассуждения
    const nonThoughtParts = parts
        .filter(p => !p.thought && typeof p.text === 'string')
        .map(p => p.text.trim())
        .filter(Boolean);

    if (nonThoughtParts.length > 0) {
        return nonThoughtParts.join('\n');
    }

    // 2. Резервный сбор любого текста из parts
    const allParts = parts
        .filter(p => typeof p.text === 'string')
        .map(p => p.text.trim())
        .filter(Boolean);

    return allParts.join('\n') || null;
}

/**
 * Формирует упорядоченный список моделей для каскада:
 * Сначала модели без активного кулдауна, затем (если все исчерпаны) с наименьшим оставшимся временем кулдауна.
 */
function buildOrderedModelCascade(provider, userPreferredModel) {
    let baseList = [];
    if (provider === 'gemini') baseList = GEMINI_CASCADE_MODELS;
    else if (provider === 'openrouter') baseList = OPENROUTER_CASCADE_MODELS;
    else if (provider === 'openai') baseList = OPENAI_CASCADE_MODELS;

    const candidates = [];
    const preferred = (userPreferredModel || '').trim();
    if (preferred) {
        candidates.push(preferred);
    }
    for (const m of baseList) {
        if (!candidates.includes(m)) {
            candidates.push(m);
        }
    }

    // Разделяем на доступные и те, у которых сейчас активен Rate Limit / Cooldown
    const available = candidates.filter(m => !isModelOnCooldown(provider, m));
    const onCooldown = candidates.filter(m => isModelOnCooldown(provider, m)).sort((a, b) => {
        const tA = _modelCooldowns.get(getModelCooldownKey(provider, a))?.expiresAt || 0;
        const tB = _modelCooldowns.get(getModelCooldownKey(provider, b))?.expiresAt || 0;
        return tA - tB;
    });

    return [...available, ...onCooldown];
}

// ---------------------------------------------------------------------------
// makeAIRequestViaUserKey — direct call to user's chosen provider with SMART CASCADE
// Returns { success, data, source, usedModel } or throws on fatal error
// ---------------------------------------------------------------------------
async function makeAIRequestViaUserKey(provider, apiKey, model, finalPrompt, customSystemPrompt = null) {
    const sysPrompt = customSystemPrompt || SYSTEM_PROMPT;
    const modelsToTry = buildOrderedModelCascade(provider, model);
    const errorsCollected = [];

    // --- 1. GOOGLE GEMINI CASCADE ---
    if (provider === 'gemini') {
        for (const mdl of modelsToTry) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);

            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${apiKey}`;
                const body = {
                    system_instruction: { parts: [{ text: sysPrompt }] },
                    contents: [{ role: 'user', parts: [{ text: finalPrompt.trim() }] }]
                };

                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                    signal: controller.signal
                });

                if (!res.ok) {
                    const errJson = await res.json().catch(() => ({}));
                    const errMsg = errJson?.error?.message || `HTTP ${res.status}`;
                    const errStatus = errJson?.error?.status || '';

                    // Фатальная ошибка: недействительный API-ключ Gemini (смена модели не поможет)
                    if (
                        res.status === 400 &&
                        (errMsg.includes('API key not valid') || errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key')) &&
                        !errMsg.includes('model')
                    ) {
                        throw new Error(`Недействительный API-ключ Gemini: ${errMsg}`);
                    }
                    if (res.status === 403 && (errMsg.includes('PERMISSION_DENIED') || errMsg.includes('key has expired'))) {
                        throw new Error(`Доступ запрещен для API-ключа Gemini: ${errMsg}`);
                    }

                    // Лимит исчерпан (429 / RESOURCE_EXHAUSTED), модель перегружена (503) или недоступна (404/500):
                    // Ставим модель на кулдаун и мгновенно переключаемся на следующую модель в каскаде!
                    setModelCooldown('gemini', mdl, errMsg);
                    errorsCollected.push(`${mdl} (${res.status}): ${errMsg}`);
                    console.info(`[Foxen AI] Модель ${mdl} исчерпала лимиты или недоступна (${res.status}). Умное переключение на следующую модель...`);
                    continue;
                }

                const json = await res.json();
                const text = extractGeminiText(json);
                if (!text) {
                    errorsCollected.push(`${mdl}: пустой ответ`);
                    setModelCooldown('gemini', mdl, 'пустой ответ');
                    continue;
                }

                // Успех! Очищаем кулдаун и возвращаем результат с указанием рабочей модели
                clearModelCooldown('gemini', mdl);
                return { success: true, data: text.trim(), source: 'gemini', usedModel: mdl };

            } catch (err) {
                if (err.name === 'AbortError') {
                    errorsCollected.push(`${mdl}: таймаут (25с)`);
                    setModelCooldown('gemini', mdl, 'таймаут 25с');
                    continue;
                }
                if (err.message && (err.message.includes('Недействительный API-ключ') || err.message.includes('Доступ запрещен'))) {
                    throw err;
                }
                errorsCollected.push(`${mdl}: ${err.message}`);
                setModelCooldown('gemini', mdl, err.message);
            } finally {
                clearTimeout(timeoutId);
            }
        }

        throw new Error(`Все модели Gemini исчерпали лимиты или временно недоступны [${errorsCollected.join(' | ')}]`);
    }

    // --- 2. OPENROUTER CASCADE ---
    if (provider === 'openrouter') {
        for (const mdl of modelsToTry) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);

            try {
                const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`,
                        'HTTP-Referer': 'https://funpay.com',
                        'X-Title': 'Foxen Extension'
                    },
                    body: JSON.stringify({
                        model: mdl,
                        messages: [
                            { role: 'system', content: sysPrompt },
                            { role: 'user', content: finalPrompt.trim() }
                        ],
                        temperature: 0.7,
                        max_tokens: 2048
                    }),
                    signal: controller.signal
                });

                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    const errMsg = err?.error?.message || `HTTP ${res.status}`;

                    if (res.status === 401) {
                        throw new Error(`Недействительный API-ключ OpenRouter: ${errMsg}`);
                    }

                    // Rate limit (429) или ошибка провайдера бесплатной модели -> переключаемся на следующую
                    setModelCooldown('openrouter', mdl, errMsg);
                    errorsCollected.push(`${mdl} (${res.status}): ${errMsg}`);
                    console.info(`[Foxen AI] OpenRouter модель ${mdl} исчерпала лимиты. Пробую следующую модель в каскаде...`);
                    continue;
                }

                const json = await res.json();
                const text = json?.choices?.[0]?.message?.content;
                if (!text) {
                    errorsCollected.push(`${mdl}: пустой ответ`);
                    continue;
                }

                clearModelCooldown('openrouter', mdl);
                return { success: true, data: text.trim(), source: 'openrouter', usedModel: mdl };

            } catch (err) {
                if (err.name === 'AbortError') {
                    errorsCollected.push(`${mdl}: таймаут (25с)`);
                    setModelCooldown('openrouter', mdl, 'таймаут 25с');
                    continue;
                }
                if (err.message && err.message.includes('Недействительный API-ключ')) {
                    throw err;
                }
                errorsCollected.push(`${mdl}: ${err.message}`);
                setModelCooldown('openrouter', mdl, err.message);
            } finally {
                clearTimeout(timeoutId);
            }
        }

        throw new Error(`Все модели OpenRouter исчерпали лимиты [${errorsCollected.join(' | ')}]`);
    }

    // --- 3. OPENAI CASCADE ---
    if (provider === 'openai') {
        for (const mdl of modelsToTry) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 25000);

            try {
                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: mdl,
                        messages: [
                            { role: 'system', content: sysPrompt },
                            { role: 'user', content: finalPrompt.trim() }
                        ],
                        temperature: 0.7,
                        max_tokens: 2048
                    }),
                    signal: controller.signal
                });

                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    const errMsg = err?.error?.message || `HTTP ${res.status}`;

                    if (res.status === 401) {
                        throw new Error(`Недействительный API-ключ OpenAI: ${errMsg}`);
                    }

                    setModelCooldown('openai', mdl, errMsg);
                    errorsCollected.push(`${mdl} (${res.status}): ${errMsg}`);
                    console.info(`[Foxen AI] OpenAI модель ${mdl} вернула ошибку. Пробую следующую...`);
                    continue;
                }

                const json = await res.json();
                const text = json?.choices?.[0]?.message?.content;
                if (!text) {
                    errorsCollected.push(`${mdl}: пустой ответ`);
                    continue;
                }

                clearModelCooldown('openai', mdl);
                return { success: true, data: text.trim(), source: 'openai', usedModel: mdl };

            } catch (err) {
                if (err.name === 'AbortError') {
                    errorsCollected.push(`${mdl}: таймаут (25с)`);
                    setModelCooldown('openai', mdl, 'таймаут 25с');
                    continue;
                }
                if (err.message && err.message.includes('Недействительный API-ключ')) {
                    throw err;
                }
                errorsCollected.push(`${mdl}: ${err.message}`);
                setModelCooldown('openai', mdl, err.message);
            } finally {
                clearTimeout(timeoutId);
            }
        }

        throw new Error(`Все модели OpenAI исчерпали квоту или лимиты [${errorsCollected.join(' | ')}]`);
    }

    throw new Error('Неизвестный провайдер: ' + provider);
}

// ---------------------------------------------------------------------------
// makeAIRequest — main entry point. Tries user key first, falls back to Foxen
// ---------------------------------------------------------------------------
async function makeAIRequest(finalPrompt, customSystemPrompt = null) {
    // 1. Try user's own API key if configured
    const userProv = await getUserAIProvider();
    if (userProv.provider && userProv.apiKey) {
        try {
            const result = await makeAIRequestViaUserKey(
                userProv.provider, userProv.apiKey, userProv.model || '', finalPrompt, customSystemPrompt
            );
            return result; // { success, data, source: 'gemini'/'openai'/'openrouter' }
        } catch (e) {
            console.warn(`Foxen AI: ошибка провайдера ${userProv.provider}: ${e.message}. Переключаюсь на Foxen-сервер.`);
            // fall through to Foxen server
        }
    }

    // 2. Fallback: Foxen server (current behaviour)
    if (VERCEL_API_URL.includes('YOUR_VERCEL_PROJECT_NAME')) {
        return { success: false, error: "URL сервера не настроен в background/ai.js" };
    }

    const sysPrompt = customSystemPrompt || SYSTEM_PROMPT;

    const payload = {
        messages: [{ role: "system", content: sysPrompt }, { role: "user", content: finalPrompt.trim() }],
        modelName: "ChatGPT 4o",
        currentPagePath: "/chatgpt-4o"
    };

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 45000);
        let response;
        try {
            const bodyStr = JSON.stringify(payload);
            const now = Date.now();
            const sign = await generateFoxenAiSignature(bodyStr, now);

            response = await fetch(VERCEL_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${API_SECRET_KEY}`,
                    'X-Foxen-Time': String(now),
                    'X-Foxen-Sign': sign
                },
                body: bodyStr,
                signal: controller.signal
            });
        } finally {
            clearTimeout(timeoutId);
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const rawDetails = errorData.details || errorData.error || '';
            const details = errorData.error || errorData.details || `HTTP ${response.status} ${response.statusText}`;
            console.error(`AI Server Error:`, response.status, errorData);

            if (
                response.status === 429 ||
                response.status === 503 ||
                String(rawDetails).includes('daily free allocation') ||
                String(rawDetails).includes('rate limit') ||
                String(rawDetails).includes('plan limits') ||
                String(rawDetails).includes('Rate limit')
            ) {
                return {
                    success: false,
                    isRateLimit: true,
                    error: `Лимит общего сервера ИИ временно исчерпан (HTTP 429 Rate Limit). Чтобы ИИ работал всегда, мгновенно и без ограничений, подключите свой бесплатный API-ключ Gemini или OpenRouter в Настройках Foxen (раздел «Нейросеть (ИИ)» → «API ключи»).`
                };
            }
            
            if (response.status >= 500) {
                 return { 
                    success: false, 
                    error: `Сервер ИИ временно перегружен (${details}). Вы можете указать свой ключ в Настройках Foxen → Нейросеть (ИИ).` 
                };
            }
            return { success: false, error: `Ошибка ИИ: ${details}` };
        }

        const result = await response.json();
        
        if (result && result.response) {
            return { success: true, data: result.response.trim(), source: 'foxen' };
        } else {
            return { success: false, error: 'AI response format is incorrect or empty.' };
        }

    } catch (error) {
        if (error.name === 'AbortError') {
            console.error('AI request timed out');
            return { success: false, error: 'ИИ не ответил вовремя (таймаут). Попробуйте ещё раз.' };
        }
        console.error(`Network error during AI request: ${error.message}`);
        return { success: false, error: `Сетевая ошибка: ${error.message}. Проверьте подключение к интернету.` };
    }
}

// ---------------------------------------------------------------------------
// Public API — unchanged signatures, source field added to return value
// ---------------------------------------------------------------------------

export async function fetchAIResponse(textForAI, context, myUsername, type = "rewrite") {
    let finalPrompt;

    if (type === 'time_calc') {
        // Token-light: краткий промпт, краткий ответ. Подаётся как «калькулятор».
        finalPrompt = `Реши задачу на расчёт времени. Сложи/вычти интервалы по описанию и дай короткий понятный ответ на русском (1-3 предложения, без лишних слов, без markdown). Если есть диапазон - укажи диапазон.\n\nЗадача: ${textForAI}`;

    } else if (type === 'review_reply') {
        const lotName = textForAI;
        const reviewText = context;

        finalPrompt = `
Ты — вежливый, позитивный продавец "${myUsername}" на бирже FunPay. Покупатель оставил отзыв.
Товар: ${lotName}
Отзыв покупателя: "${reviewText}"

Напиши короткий, теплый и искренний ответ на отзыв (ровно 1-2 коротких предложения).
ПРАВИЛА:
1. Поблагодари за покупку и доверие.
2. Пожелай приятной игры / удачного использования.
3. Добавь 1-2 уместных эмодзи (🎮, ✨, 😊, 👍).
4. Обязательно упомяни название товара: ${lotName}
5. Без клише вроде "Спасибо за покупку нашего товара", пиши живо и по-человечески.
6. Без Markdown, без кавычек, без лишних вступлений.

ГОТОВЫЙ ТЕКСТ:`;

    } else if (type === 'feature_match') {
        // textForAI = freeform user request ("что мне не нужно")
        // context   = JSON string array of { id, label, desc }
        finalPrompt = `
Ты - помощник внутри браузерного расширения Foxen. Пользователь описывает своими словами, какие функции/кнопки расширения ему НЕ нужны и он хочет их отключить.

Вот полный список доступных функций (JSON, поля: id, label, desc):
${context}

Запрос пользователя: "${textForAI}"

Твоя задача: определить, какие функции из списка пользователь, вероятно, хочет ОТКЛЮЧИТЬ, исходя из его запроса. Сопоставляй по смыслу (label + desc), а не только по точным словам.

Верни СТРОГО валидный JSON-массив объектов, без какого-либо текста вокруг, без Markdown, без \`\`\`. Формат каждого объекта:
{"id": "<id функции из списка>", "confidence": <число 0..1>, "reason": "<очень короткое пояснение на русском, почему подходит>"}

Правила:
1. Включай только функции, которые реально соответствуют запросу. Если пользователь явно назвал что-то - confidence ближе к 1. Если только косвенно подразумевается - ниже.
2. Не выдумывай id, которых нет в списке.
3. Если ничего не подходит - верни пустой массив [].
4. Никаких комментариев, только JSON-массив.

JSON:`;

    } else if (type === 'translate_to_russian') {
        const translateSysPrompt = `Ты — профессиональный лингвист и игровой переводчик для торговой биржи FunPay. Твоя задача: делать безупречный, живой, вежливый и грамматически точный перевод на русский язык с соблюдением правил пунктуации и регистра (заглавные буквы в начале предложений и после знаков . ! ?).`;
        finalPrompt = `Переведи следующий текст на русский язык.

ПРАВИЛА КАЧЕСТВА:
1. ПУНКТУАЦИЯ И РЕГИСТР: Каждое предложение ОБЯЗАТЕЛЬНО начинай с заглавной буквы. После знаков завершения мысли (. ! ?) следующее слово ВСЕГДА пиши с заглавной буквы (например: "Привет! как твои дела?" -> "Привет! Как твои дела?"). Исправляй небрежный строчный регистр оригинала при необходимости.
2. ЕСТЕСТВЕННЫЙ ЖИВОЙ ТОН: Перевод должен звучать органично и вежливо для общения покупателя и продавца на торговой бирже FunPay.
3. ИГРОВОЙ КОНТЕКСТ: Сохраняй игровую терминологию, сленг, эмодзи, ссылки, теги, числа и переносы строк.
4. ЧИСТЫЙ ВЫВОД: Верни ТОЛЬКО готовый переведённый текст без каких-либо вводных слов, пояснений, кавычек или markdown-блоков.

Оригинальный текст:
${textForAI}`;

        const res = await makeAIRequest(finalPrompt, translateSysPrompt);
        if (res && res.success && typeof res.data === 'string') {
            res.data = cleanTranslationOutput(res.data);
        }
        return res;

    } else if (type === 'translate') {
        const targetLangCode = (context || 'en').toLowerCase().trim();
        const LANG_NAMES = {
            'en': 'английский (English)',
            'ru': 'русский (Russian)',
            'es': 'испанский (Español)',
            'de': 'немецкий (Deutsch)',
            'zh': 'китайский (Chinese)',
            'tr': 'турецкий (Türkçe)',
            'fr': 'французский (Français)',
            'it': 'итальянский (Italiano)',
            'pl': 'польский (Polski)',
            'uk': 'украинский (Ukrainian)',
            'pt': 'португальский (Português)',
            'ja': 'японский (Japanese)'
        };
        const langName = LANG_NAMES[targetLangCode] || targetLangCode;
        const translateSysPrompt = `Ты — высококлассный профессиональный переводчик для международной торговой биржи FunPay. Твоя цель — делать живой, естественный, вежливый и грамматически безупречный перевод на ${langName}. Ты строго соблюдаешь типографику и правила пунктуации целевого языка (заглавные буквы в начале предложений и после знаков . ! ?), даже если в исходном сообщении пользователя были опечатки или строчный регистр.`;

        finalPrompt = `Переведи следующее сообщение на язык: ${langName}.

СТРОГИЕ ПРАВИЛА КАЧЕСТВА:
1. ПУНКТУАЦИЯ И РЕГИСТР: Каждое новое предложение ОБЯЗАНО начинаться с заглавной буквы. После знаков завершения мысли (. ! ?) следующее предложение ВСЕГДА начинается с заглавной буквы (строгий пример: "Привет! как твои дела?" -> "Hi! How are you?", а НЕ "Hi! how are you?"). Автоматически исправляй небрежный строчный регистр оригинала.
2. ЕСТЕСТВЕННЫЙ СТИЛЬ: Перевод должен звучать естественно, чисто и вежливо для носителя языка, избегай топорного машинного подстрочника.
3. ИГРОВОЙ КОНТЕКСТ: Сохраняй терминологию биржи FunPay (аккаунт, логин, пароль, почта, привязка/перепривязка, код подтверждения, гарантия, передача товара, лот, подтверждение заказа, отзыв и т.д.).
4. СОХРАННОСТЬ ДАННЫХ: Не изменяй эмодзи, ссылки, спецсимволы, цены, числа, коды и структуру переносов строк.
5. ТОЛЬКО ГОТОВЫЙ ТЕКСТ: Верни ИСКЛЮЧИТЕЛЬНО переведённый текст. Категорически запрещены любые вступительные фразы ("Перевод:", "Translation:"), комментарии, кавычки вокруг текста и markdown-блоки.

Оригинальный текст:
${textForAI}`;

        const res = await makeAIRequest(finalPrompt, translateSysPrompt);
        if (res && res.success && typeof res.data === 'string') {
            res.data = cleanTranslationOutput(res.data);
        }
        return res;

    } else if (type === 'generate_messages_config') {
        let opts = {};
        try {
            if (context) opts = typeof context === 'string' ? JSON.parse(context) : context;
        } catch (_) {}

        const rawUserStyle = textForAI || 'Вежливо, коротко и по делу';
        const sellerName = myUsername || opts.sellerName || 'Foxen Seller';
        const useVars = opts.useVars !== false;
        const noEmoji = opts.noEmoji !== undefined ? !!opts.noEmoji : (opts.useEmoji !== undefined ? !opts.useEmoji : true);
        const useSpintax = !!opts.useSpintax;
        const requestedBlocks = Array.isArray(opts.blocks) && opts.blocks.length ? opts.blocks : ['reviews', 'autoReplies', 'bonus', 'templates', 'reviewRequest'];

        // Очищаем противоречия: если эмодзи разрешены тумблером, убираем из стиля застрявшие "строго без эмодзи"
        let cleanUserStyle = rawUserStyle;
        if (!noEmoji) {
            cleanUserStyle = cleanUserStyle.replace(/строго\s+без\s+эмодзи[.,]?/gi, '').replace(/без\s+эмодзи[.,]?/gi, '').trim() || 'Дружелюбно, вежливо и по делу';
        }

        const emojiInstruction = noEmoji
            ? 'КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО использовать любые эмодзи, смайлы и значки. Пиши строго чистым текстом и стандартными знаками препинания.'
            : 'РАЗРЕШЕНО добавить ровно 1 уместный эмодзи (👍, ⭐, 🤝, ✨, 🎮, 📦) в позитивные сообщения (5 звезд, приветствие, подтверждение заказа). ВНИМАНИЕ: на негативные отзывы (1 и 2 звезды) смайлики и эмодзи СТРОГО ЗАПРЕЩЕНЫ даже в этом режиме!';

        const toneRules = `
СТРОГИЕ ПРАВИЛА ТОНАЛЬНОСТИ И СООТВЕТСТВИЯ СИТУАЦИИ:
1. НА ОТЗЫВЫ 1 И 2 ЗВЕЗДЫ — ЮМОР, ШУТКИ, САРКАЗМ И ЭМОДЗИ СТРОГО ЗАПРЕЩЕНЫ:
   - Даже если в индивидуальном стиле запрошены "шутки", "юмор" или "креатив", на 1 и 2 звезды тон ОБЯЗАН быть исключительно серьезным, вежливым и ориентированным на решение проблемы.
   - ЗАПРЕЩЕН любой нейросетевой кринж и клоунада вроде: "Ой, кажется наш сервис застрял в лобби 😅", "исправим быстрее, чем вы скажете глюк" и т.п. Это возмущает покупателей!
   - Правильная реакция на 1-2 звезды: искренне признать проблему, попросить покупателя немедленно написать в чат заказа и гарантировать замену товара или полный возврат средств.
2. НА ОТЗЫВ 3 ЗВЕЗДЫ: Спокойный, конструктивный тон. Уточнить, что пошло не так, и предложить оперативную помощь.
3. НА ОТЗЫВ 4 ЗВЕЗДЫ: Вежливая благодарность, предложение обратиться в чат при любых вопросах.
4. НА ОТЗЫВ 5 ЗВЕЗД: Искренняя человеческая благодарность. Здесь уместен легкий позитивный тон/юмор (если запрошен стиль с юмором), пожелание отличной игры и легких побед.
5. ЗАПРЕТ РОБОТИЗИРОВАННОГО КАНЦЕЛЯРИТА: Пиши как реальный опытный продавец FunPay, а не автоответчик сотового оператора. Без слащавых фальшивых восторгов ("Мы безмерно ценим ваше доверие", "В знак глубочайшего признания").
6. ЗАПРЕТ ВНЕШНИХ КОНТАКТОВ: Никаких ссылок на Telegram, Discord, VK и телефонные номера (строго запрещено правилами FunPay).`;

        const sysPrompt = `Ты — эксперт по деловой коммуникации и поддержке клиентов для продавцов на FunPay.
Твоя задача — сгенерировать готовые естественные тексты шаблонов и автоответов для продавца "${sellerName}" в соответствии с выбранным стилем и параметрами (${noEmoji ? 'строго без эмодзи' : 'с аккуратными эмодзи'}, ${useVars ? 'с переменными FunPay' : 'без переменных'}, ${useSpintax ? 'со Spintax' : 'без Spintax'}).

${toneRules}

Ответ ДОЛЖЕН быть строго в формате JSON без кавычек и markdown вокруг него.`;

        const varsRule = useVars
            ? `1. Переменные FunPay: активно используй теги FunPay там, где это уместно:
   - {buyername} — имя покупателя в чате
   - {sellername} — ник продавца
   - {lotname} — название товара
   - {orderid} — номер заказа
   - {orderlink} — ссылка на заказ
   - {welcome} — приветствие по времени суток (Доброе утро/день/вечер)
   - {date} — текущая дата`
            : `1. БЕЗ ПЕРЕМЕННЫХ: КАТЕГОРИЧЕСКИ НЕ используй теги в фигурных скобках ({buyername}, {lotname}, {welcome}, {orderlink} и т.д.). Пиши готовый универсальный текст без переменных и без фигурных скобок (например, вместо "{welcome}, {buyername}!" пиши "Здравствуйте!").`;

        const emojiRule = `2. Эмодзи: ${emojiInstruction} (Приоритет этого правила абсолютен)`;
        const spintaxRule = `3. Spintax: ${useSpintax ? 'ОБЯЗАТЕЛЬНО используй spintax {вариант 1|вариант 2} для ключевых фраз (приветствий, благодарностей, подтверждений) для анти-спама и разнообразия сообщений' : 'без spintax (пиши цельный текст без фигурных скобок spintax)'}`;

        finalPrompt = `Сгенерируй тексты сообщений для FunPay для продавца "${sellerName}".

ИНДИВИДУАЛЬНЫЙ СТИЛЬ:
"${cleanUserStyle}"

ЗАПРОШЕННЫЕ БЛОКИ:
${requestedBlocks.join(', ')}

ПРАВИЛА И ТРЕБОВАНИЯ:
${varsRule}
${emojiRule}
${spintaxRule}
${toneRules}

Верни СТРОГО валидный JSON-объект следующей структуры:

{
  "reviews": {
    "5": "текст авто-ответа на отзыв 5 звезд",
    "4": "текст на 4 звезды",
    "3": "текст на 3 звезды",
    "2": "текст на 2 звезды",
    "1": "текст на 1 звезду"
  },
  "bonus": {
    "singleBonusText": "текст подарка/промокода/бонуса за отзыв 5 звезд"
  },
  "autoReplies": {
    "greetingText": "авто-приветствие в чате",
    "newOrderReplyText": "сообщение при оплате нового заказа",
    "orderConfirmReplyText": "сообщение при подтверждении заказа"
  },
  "templates": {
    "greeting": "быстрый шаблон: Приветствие",
    "completed": "быстрый шаблон: Заказ выполнен",
    "review": "быстрый шаблон: Просьба оставить отзыв",
    "thanks": "быстрый шаблон: Спасибо за заказ",
    "custom": [
      { "label": "Инструкция", "text": "шаблон с краткой инструкцией по получению товара" },
      { "label": "Ожидание", "text": "шаблон при задержке/подготовке" },
      { "label": "Гарантия", "text": "шаблон с напоминанием о гарантии" }
    ]
  },
  "reviewRequest": "шаблон просьбы об отзыве для кнопки в карточке заказа"
}

ТОЛЬКО JSON:`;

        return makeAIRequest(finalPrompt, sysPrompt);

    } else if (type === 'lot_audit_raw') {
        // Pass the full constructed prompt directly - no wrapping
        finalPrompt = textForAI;

    } else if (type === 'lot_audit') {
        // For lot_audit, context contains the full system prompt, textForAI is the user message
        // Build multi-turn conversation from context
        finalPrompt = `${context}\n\nСообщение продавца: ${textForAI}\n\nОтветь на русском языке кратко и по существу.`;

    } else { // Логика по умолчанию для переписывания текста в чате
        finalPrompt = `
Ты — опытный продавец "${myUsername}" на игровой бирже FunPay. Твоя задача — улучшить черновик сообщения продавца, сделав его грамотным, вежливым, уверенным и кристально понятным покупателю.

--- ПРАВИЛА УЛУЧШЕНИЯ ---
1. СОХРАНЯЙ СМЫСЛ: Передай ровно ту мысль и факты, которые написал продавец. Не придумывай ничего от себя.
2. ЕСТЕСТВЕННЫЙ ЖИВОЙ ТОН: Забудь роботизированные фразы ("Уведомляю вас", "Доброго времени суток", "В ответ на ваше обращение"). Пиши как реальный вежливый человек.
3. ЛАКОНИЧНОСТЬ: Если черновик короткий — ответ должен быть коротким. Не лей воду.
4. ЭМОДЗИ: Добавь 1 уместный эмодзи (👍, 🤝, 😊, ⚡) для дружелюбия, если уместно.
5. БЕЗ ЛИШНЕГО: Не добавляй стандартные прощания "С уважением" или "Если будут вопросы", если их не было в черновике.
6. ТОЛЬКО ГОТОВЫЙ ТЕКСТ: Никаких кавычек, пояснений, вариантов. Только готовое сообщение для чата.

Контекст переписки:
${context || 'Начало диалога'}

Черновик продавца (${myUsername}): "${textForAI}"

ГОТОВЫЙ ТЕКСТ:`;
    }

    return makeAIRequest(finalPrompt);
}

function safeParseAIJson(rawStr) {
    if (!rawStr || typeof rawStr !== 'string') return null;
    let text = rawStr.trim();
    
    // Срезаем markdown-обёртку ```json ... ``` если модель её вернула
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // 1. Попытка стандартного парсинга
    try {
        return JSON.parse(text);
    } catch (e) {}

    // 2. Извлечение JSON объекта подстрокой
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
        try {
            return JSON.parse(match[0]);
        } catch (e) {}

        // 3. Исправление неэкранированных переносов строк внутри строковых литералов
        try {
            const sanitized = match[0].replace(/"((?:[^"\\]|\\.)*)"/gs, (m, p1) => {
                return '"' + p1.replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t') + '"';
            });
            return JSON.parse(sanitized);
        } catch (e) {}
    }

    // 4. Резервное извлечение по регулярным выражениям
    try {
        const extractField = (name) => {
            const r = new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's');
            const m = text.match(r);
            if (m) return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
            return null;
        };

        const title = extractField('title');
        const description = extractField('description');
        const buyerMessage = extractField('buyerMessage');

        if (title || description) {
            return {
                title: title || '',
                description: description || '',
                buyerMessage: buyerMessage || ''
            };
        }
    } catch (e) {}

    return null;
}

let _cachedLotPresets = null;

async function getLotPresetById(presetId) {
    if (!presetId) return null;
    const targetId = String(presetId).trim();

    // 1. Попытка загрузить из кэша
    if (_cachedLotPresets && Array.isArray(_cachedLotPresets)) {
        const found = _cachedLotPresets.find(p => String(p.id) === targetId);
        if (found) return found;
    }

    // 2. Попытка загрузить свежий каталог с сервера / GitHub
    try {
        const res = await fetch('https://api.foxen.cc/catalog/lot-presets', { cache: 'no-cache' });
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.presets)) {
                _cachedLotPresets = data.presets;
                const found = data.presets.find(p => String(p.id) === targetId);
                if (found) return found;
            }
        }
    } catch (e) {}

    // 3. Резервный файл из локального пакета расширения
    try {
        const url = (typeof browser !== 'undefined' ? browser : chrome).runtime.getURL('content/lot-presets-catalog.json');
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.presets)) {
                _cachedLotPresets = data.presets;
                return data.presets.find(p => String(p.id) === targetId) || null;
            }
        }
    } catch (e) {}

    return null;
}

export async function fetchAILotGeneration(data) {
    const { promptTitle, promptDesc, genBuyerMsg, styleExamples, gameCategory, presetId } = data;

    const matchedPreset = presetId ? await getLotPresetById(presetId) : null;

    let presetPromptSection = '';
    if (matchedPreset) {
        presetPromptSection = `
--- 🎯 ТЫ ОБЯЗАН СТРОГО СЛЕДОВАТЬ ШАБЛОНУ ПРЕСЕТА (ID: ${matchedPreset.id} - ${matchedPreset.title}) ---
ШАБЛОН ЗАГОЛОВКА:
${matchedPreset.title_template || matchedPreset.preview_title}

ШАБЛОН ОФОРМЛЕНИЯ ОПИСАНИЯ:
${matchedPreset.description_template}

${matchedPreset.buyer_message_template ? `ШАБЛОН СООБЩЕНИЯ АВТОВЫДАЧИ:\n${matchedPreset.buyer_message_template}\n` : ''}
Сформируй заголовок и описание лота точно по структуре, эмодзи, скобкам и маркерам этого пресета, подставив данные товара "${promptTitle}" и "${promptDesc}".
--------------------------------------------------------------------------------`;
    } else {
        presetPromptSection = `
--- 🎨 1. СТИЛЬ ЗАГОЛОВКА (КРАТКОЕ ОПИСАНИЕ) ---
- Сделай заголовок ярким, визуально заметным в таблице лотов.
- Используй красивые декоративные скобки: 〖 ... 〗, 【 ... 】, 〔 ... 〕 или [ ... ].
- Добавляй гармоничные тематические эмодзи в начале и в конце, подходящие под товар (например, для огня/доната: 🔥🧡, для скинов/рангов: 💎💙, для красной темы: ❤️🔴🧧, для Discord/Nitro: 🚀💜, для аниме: 🌸✨).
- Выделяй ключевые фичи КАПСОМ внутри скобок (например: 〖 АВТОВЫДАЧА 24/7 〗, 〖 1000+ ШТУК 〗, 〖 ПОЛНЫЙ ДОСТУП 〗, 〖 БЕЗ БАНА 〗).
- Длина: от 40 до 95 символов.
- Пример:
  ❤️🔴🧧〖 Готовый пак эмодзи 〗〖 +1000 штук 〗〖 АВТОВЫДАЧА 24/7 〗🧧🔴❤️

--- 📝 2. СТИЛЬ ПОДРОБНОГО ОПИСАНИЯ ---
- Никакого Markdown (запрещены ** и *, так как FunPay их не поддерживает).
- Оформляй смысловые блоки стильными маркерами-плашками:
  ⚡] или 📦] Информация о товаре / выдаче
  ❇️] или 📌] Что входит в покупку / Процесс получения
  🛡️] или 💎] Гарантии и качество
  ✅] или 🤝] Поддержка и готовность ответить на вопросы
- Обязательно разделяй блоки пустыми строками (\\n\\n).
- Используй списки через маркер • для легкого чтения.
- Текст должен быть живым, вежливым, уверенным и вызывать максимальное доверие.
`;
    }

    const finalPrompt = `
Ты — топовый креативный продавец и копирайтер на бирже FunPay. Твоя цель — создать яркий, стильный, сочный и привлекающий внимание лот (заголовок и описание), оформленный в лучших традициях топовых продавцов FunPay с использованием красивых Unicode-символов и тематических эмодзи.

Товар / идея: "${promptTitle}"
Детали и особенности: "${promptDesc}"
Категория: ${gameCategory || "Игры"}
${presetId ? `Выбранный пресет: ID ${presetId}` : ''}

${presetPromptSection}

--- ✉️ 3. СООБЩЕНИЕ ПОКУПАТЕЛЮ ПОСЛЕ ОПЛАТЫ ---
${genBuyerMsg ? 'Напиши стильное авто-сообщение покупателю с эмодзи, шаблоном [ДАННЫЕ ТОВАРА], краткой инструкцией и пожеланием приятной игры.' : 'Сообщение покупателю генерировать НЕ нужно (оставь строку пустой).'}

--- ОБЩИЕ ИНСТРУКЦИИ ---
1.  **Анализ стиля:** Внимательно изучи примеры названий и описаний лотов пользователя. Узнай его примерный стиль, его манеру оформления, используемые эмодзи, символы и разделители.
2.  Краткое описание: Создай яркий заголовок в стиле пользователя на основе идеи: "${promptTitle}".
3.  Подробное описание: Напиши подробное, структурированное описание на основе деталей: "${promptDesc}", следуя всем правилам "живого" стиля.
4.  Сообщение покупателю: ${genBuyerMsg ? 'Напиши короткое, дружелюбное сообщение для покупателя после оплаты в том же стиле.' : 'Сообщение покупателю генерировать НЕ нужно.'}
5.  Формат ответа: Твой ответ должен быть СТРОГО в формате валидного JSON. Без лишних слов, без markdown (без кодовых блоков). Все переносы строк внутри строковых значений обязательно экранируй как \\n.

--- ПРИМЕРЫ СТИЛЯ ПОЛЬЗОВАТЕЛЯ (для анализа) ---
${styleExamples}
--- КОНЕЦ ПРИМЕРОВ ---

ЗАПРОС ПОЛЬЗОВАТЕЛЯ:
- Идея для заголовка: "${promptTitle}"
- Детали для описания: "${promptDesc}"

Ожидаемый формат ответа (только валидный JSON, переносы строк внутри кавычек экранированы):

{
  "title": "Красивый заголовок с эмодзи и скобками",
  "description": "Стильное описание с плашками и переносами строк...",
  "buyerMessage": "${genBuyerMsg ? 'Сообщение покупателю с эмодзи...' : ''}"
}
`;
    const result = await makeAIRequest(finalPrompt);
    if (!result.success) return result;

    const _cleanGen = (obj) => {
        if (obj && typeof obj === 'object') {
            if (obj.title) obj.title = fxnNorm(obj.title);
            if (obj.description) obj.description = fxnNorm(obj.description);
            if (obj.buyerMessage) obj.buyerMessage = fxnNorm(obj.buyerMessage);
        }
        return obj;
    };

try {
    const parsed = parseAIJson(result.data, fallbackExtractLotFields);
    return { success: true, data: _cleanGen(parsed), source: result.source };
} catch (e) {
    return { success: false, error: `AI returned invalid JSON: ${e.message}` };

    }

    return { 
        success: false, 
        error: `Не удалось прочитать ответ ИИ как JSON. Сырой ответ: ${result.data ? result.data.substring(0, 150) : 'пусто'}` 
    };
}

const LOT_TRANSLATE_SYSTEM_PROMPT = 'You are a precise gaming marketplace translator (Russian to English). Translate ONLY Russian (Cyrillic) text into natural English. STRICTLY PRESERVE ALL existing English words, product names, brands, game titles, server names, abbreviations, numbers, emojis, brackets, and line structure verbatim. Never delete, drop, or omit any English words that were already in the input. Output strictly valid JSON only.';

export async function fetchAITranslation(data, fallbackTranslateFn = null) {
    const srcTitle = String(data?.title || '');
    const srcDesc = String(data?.description || '');
    const srcMsg = String(data?.buyerMessage || '');

    const out = {
        title: srcTitle.trim(),
        description: srcDesc.trim(),
        buyerMessage: srcMsg.trim()
    };

    const toTranslate = {};
    if (out.title && hasCyrillic(out.title)) toTranslate.title = out.title;
    if (out.description && hasCyrillic(out.description)) toTranslate.description = out.description;
    if (out.buyerMessage && hasCyrillic(out.buyerMessage)) toTranslate.buyerMessage = out.buyerMessage;

    // Если кириллицы нет ни в одном поле — оставляем английский текст как есть, ничего не удаляя
    if (Object.keys(toTranslate).length === 0) {
        return { success: true, data: out, source: 'passthrough' };
    }

    const inputPayload = JSON.stringify(toTranslate, null, 2);

    const prompt = `
Translate ONLY the Russian (Cyrillic) parts of the following gaming marketplace JSON fields into natural-sounding, grammatically correct English.

STRICT RULES:
1. KEEP ALL existing English words, phrases, brand names (e.g. Discord Nitro, Telegram Premium, Steam, VK Play, ChatGPT, Minecraft, CS2, Roblox), game terms, server names, abbreviations, and codes EXACTLY as written — NEVER remove or omit them!
2. Ensure proper punctuation and capitalization (begin sentences and words after . ! ? with capital letters).
3. Preserve all emojis, brackets, special symbols, and the exact same line structure — do NOT add extra empty lines.
4. Your response MUST be strictly a valid JSON object with the exact same keys as Input JSON, no markdown fences, and no surrounding text.
5. CRITICAL: Escape all line breaks inside string values as \\n.

Input JSON:
${inputPayload}

Output JSON:
`;

    const applyFallbackForField = async (key) => {
        if (typeof fallbackTranslateFn !== 'function') return null;
        try {
            const fbRes = await fallbackTranslateFn(toTranslate[key]);
            if (fbRes && fbRes.success && typeof fbRes.text === 'string' && fbRes.text.trim()) {
                return cleanTranslationOutput(fxnNormWhitespace(fbRes.text));
            }
        } catch (_) {}
        return null;
    };

    const result = await makeAIRequest(prompt, LOT_TRANSLATE_SYSTEM_PROMPT);
    if (!result.success) {
        if (typeof fallbackTranslateFn === 'function') {
            for (const key of Object.keys(toTranslate)) {
                const fbText = await applyFallbackForField(key);
                if (fbText) out[key] = fbText;
            }
            return { success: true, data: out, source: 'fallback_translate' };
        }
        return result;
    }

    try {
        const aiJson = parseAIJson(result.data, fallbackExtractLotFields);
        if (!aiJson || typeof aiJson !== 'object') {
            throw new Error('Empty parsed object');
        }
        let usedFallback = false;
        for (const key of Object.keys(toTranslate)) {
            const candidateRaw = aiJson[key];
            const cleaned = (typeof candidateRaw === 'string' && candidateRaw.trim())
                ? cleanTranslationOutput(fxnNormWhitespace(candidateRaw))
                : '';

            if (!cleaned || !checkEnglishPreservation(toTranslate[key], cleaned)) {
                const fbText = await applyFallbackForField(key);
                if (fbText) {
                    out[key] = fbText;
                    usedFallback = true;
                } else if (cleaned) {
                    out[key] = cleaned;
                } else {
                    out[key] = toTranslate[key];
                }
            } else {
                out[key] = cleaned;
            }
        }
        return { success: true, data: out, source: usedFallback ? `${result.source}+fallback` : result.source };
    } catch (e) {
        if (typeof fallbackTranslateFn === 'function') {
            for (const key of Object.keys(toTranslate)) {
                const fbText = await applyFallbackForField(key);
                if (fbText) out[key] = fbText;
            }
            return { success: true, data: out, source: 'fallback_translate' };
        }
        return { success: false, error: `AI returned invalid JSON for translation: ${e.message}` };
    }
}

export async function fetchAIImageGeneration(prompt) {
    const finalPrompt = `
You are a creative assistant that generates parameters for an image canvas based on a user's text description.
Your response MUST be a single, valid JSON object and nothing else.

--- JSON STRUCTURE ---
{
  "bgColor1": "#RRGGBB",
  "bgColor2": "#RRGGBB",
  "text1": "UPPERCASE TITLE",
  "text1Color": "#RRGGBB",
  "text1Size": 48,
  "text2": "Subtitle text",
  "text2Color": "#RRGGBB",
  "text2Size": 24,
  "text3": "Additional text",
  "text3Color": "#RRGGBB",
  "text3Size": 20,
  "icon": "icon_name",
  "iconColor": "#RRGGBB",
  "iconSize": 100
}

--- INSTRUCTIONS ---
1.  Analyze the user's prompt and creatively translate it into the JSON parameters.
2.  Choose contrasting and harmonious colors.
3.  Pick a suitable Google Material Icon if the prompt suggests one. If not, choose a relevant one or leave it as an empty string.
4.  Extract key text for text1, text2, and text3 fields. Keep them concise.
5.  Your entire response is ONLY the JSON object. No explanations, no markdown, no comments.

--- USER PROMPT ---
"${prompt}"

--- YOUR JSON OUTPUT ---
`;
    const result = await makeAIRequest(finalPrompt);
    if (!result.success) return result;

    try {
        const aiJson = parseAIJson(result.data);
        return { success: true, data: aiJson, source: result.source };
    } catch (e) {
        return { success: false, error: `AI returned invalid JSON for image generation: ${e.message}` };
    }
}

// ---------------------------------------------------------------------------
// Test connectivity for a provider — used by the settings UI
// ---------------------------------------------------------------------------
export async function testAIProviderKey(provider, apiKey, model) {
    try {
        const result = await makeAIRequestViaUserKey(provider, apiKey, model, 'Reply with exactly: ok');
        if (result.success) return { success: true, source: result.source, model: result.usedModel };
        return { success: false, error: result.error || 'Нет ответа' };
    } catch (e) {
        return { success: false, error: e.message };
    }
}