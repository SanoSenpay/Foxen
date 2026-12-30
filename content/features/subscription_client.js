// content/features/subscription_client.js - Foxen Subscription & Premium Client
// Architecture: Upstash Redis (Source of Truth) + Cloudflare Worker & KV (Fast Cache)
// Identification: Solely by FunPay ID (funpay_id / fp_user_id)

window.FOXEN_API_BASE = (typeof window !== 'undefined' && window.FOXEN_API_BASE) || 'https://api.foxen.cc';

const FXN_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 часов TTL для локального кэша в браузере
const FXN_FORCE_COOLDOWN_MS = 15 * 1000; // 15 секунд анти-спам кулдаун на ручное обновление
const _fxnForceRefreshTs = new Map();

/**
 * Проверка принадлежности к администрации Foxen
 */
function isFoxenAdmin(profileData) {
    if (!profileData) return false;
    const fid = String(profileData.FOXEN_ID || profileData.foxen_id || profileData.foxenId || '').toUpperCase();
    const uid = String(profileData.FP_USER_ID || profileData.fp_user_id || profileData.userId || profileData.funpay_id || '');
    const uname = String(profileData.FP_USER || profileData.fp_user || profileData.username || '').toLowerCase();

    const adminIds = ['FX-000000', 'FX-000001', 'FX-774724', 'FX-15508026'];
    const adminUids = ['15508026', '13781813'];
    const adminUsers = ['vireonshop', 'sanosenpai', 'sano'];

    return adminIds.includes(fid) || adminUids.includes(uid) || adminUsers.includes(uname) || Boolean(profileData.is_admin || profileData.isAdmin);
}

/**
 * Единая верификация наличия активной подписки Foxen Premium
 * @param {Object} [profileData] Опциональный объект профиля. Если null — читается кэш из storage.
 * @returns {Promise<boolean>}
 */
async function isFoxenPremiumUser(profileData = null) {
    try {
        let p = profileData;
        if (!p) {
            p = await fxnGetCachedProfile();
        }

        if (p) {
            // Администраторам всегда доступен Premium
            if (isFoxenAdmin(p)) return true;

            const sub = p.subscription || {};
            if (sub.is_active === false) return false;
            const isLifetime = Boolean(
                p.SUBSCRIPTION === 'lifetime' || 
                p.subscription_tier === 'lifetime' ||
                sub.is_lifetime || 
                sub.plan_id === 'lifetime' ||
                p.is_lifetime
            );
            if (isLifetime) return true;

            const exp = sub.expires_at || p.expires_at;
            if (exp) {
                const expMs = new Date(exp).getTime();
                if (!isNaN(expMs) && expMs <= Date.now()) return false;
            }

            if (p.is_premium || p.has_premium || sub.is_active || (p.SUBSCRIPTION && p.SUBSCRIPTION !== 'free') || sub.status === 'active') {
                return true;
            }
        }

        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
        if (storage) {
            const st = await storage.get(['foxenUserProfileCache', 'foxen_user_profile', 'foxen_is_premium', 'cached_profile']);
            if (st) {
                const prof = st.foxen_user_profile || st.foxenUserProfileCache?.data || st.cached_profile;
                if (prof && prof !== p) {
                    return await isFoxenPremiumUser(prof);
                }
                if (st.foxen_is_premium && !p) return true;
            }
        }
    } catch (e) {
        console.warn('[Foxen] isFoxenPremiumUser verification error:', e);
    }
    return false;
}

/**
 * Проверка статуса Premium через Cloudflare Worker (/api/check-premium)
 * Источник правды: Upstash Redis (premium:list) + Edge Cache
 * @param {string|number} funpayId Числовой ID FunPay
 * @param {string} [username] Имя пользователя на FunPay
 * @param {Object} [options] { fresh?: boolean, bypassLocalCache?: boolean }
 * @returns {Promise<Object>} Нормализованный объект профиля/подписки
 */
async function fxnCheckPremium(funpayId, username = '', options = {}) {
    if (!funpayId) return null;
    const cleanId = String(funpayId).replace('#', '').trim();
    const { fresh = false, bypassLocalCache = false } = options || {};

    try {
        if (fresh) {
            const lastForce = _fxnForceRefreshTs.get(cleanId) || 0;
            if (Date.now() - lastForce < FXN_FORCE_COOLDOWN_MS) {
                const cached = await fxnGetCachedProfile({ ignoreTTL: true });
                if (cached && String(cached.FP_USER_ID || cached.funpay_id || '') === cleanId) {
                    return cached;
                }
            }
            _fxnForceRefreshTs.set(cleanId, Date.now());
        } else if (!bypassLocalCache) {
            const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
            if (storage) {
                const res = await storage.get(['foxenUserProfileCache']);
                const entry = res?.foxenUserProfileCache;
                if (
                    entry &&
                    entry.data &&
                    String(entry.data.FP_USER_ID || entry.data.funpay_id || '') === cleanId &&
                    entry.ts &&
                    (Date.now() - entry.ts < FXN_CACHE_TTL_MS)
                ) {
                    const exp = entry.data.subscription?.expires_at || entry.data.expires_at;
                    const isExpired = exp && (new Date(exp).getTime() <= Date.now());
                    if (!isExpired) return entry.data;
                }
            }
        }

        const url = `${window.FOXEN_API_BASE}/api/check-premium?funpay_id=${encodeURIComponent(cleanId)}${fresh ? '&fresh=1' : ''}`;
        const res = await fetch(url, {
            credentials: 'omit',
            cache: fresh ? 'no-store' : 'default',
            headers: { 'Accept': 'application/json' }
        });

        if (res.ok) {
            const json = await res.json();
            if (json && json.ok) {
                const isLife = Boolean(json.is_lifetime);
                const hasExp = Boolean(json.expires_at);
                const isExp = hasExp && (new Date(json.expires_at).getTime() <= Date.now());
                const isActive = Boolean(json.is_active && !isExp);

                const normalized = {
                    FP_USER: json.username || username || `User_${cleanId}`,
                    FP_USER_ID: cleanId,
                    funpay_id: cleanId,
                    FOXEN_ID: `FX-${cleanId}`,
                    SUBSCRIPTION: isActive ? (isLife ? 'lifetime' : 'premium') : 'free',
                    is_premium: isActive,
                    has_premium: isActive,
                    is_admin: isFoxenAdmin({ FP_USER_ID: cleanId, FP_USER: json.username || username }),
                    subscription: {
                        is_active: isActive,
                        is_lifetime: isLife,
                        plan_id: isLife ? 'lifetime' : (isActive ? 'premium' : 'free'),
                        status: isActive ? 'active' : 'inactive',
                        expires_at: isLife ? null : (json.expires_at || null)
                    }
                };

                await fxnSaveCachedProfile(normalized);
                return normalized;
            }
        }
    } catch (e) {
        console.warn('[Foxen] Failed to check premium via worker:', e);
    }

    return null;
}

/**
 * Проверить реальное наличие и доступность лицензионного ключа (READ-ONLY, без активации)
 * @param {string} key Лицензионный ключ (FXN-M01-..., FXN-M03-..., FXN-LIFE-...)
 * @param {string|number} [funpayId] Необязательный FunPay ID для проверки повторного использования
 * @returns {Promise<Object>}
 */
async function fxnCheckLicenseKey(key, funpayId = '') {
    const cleanKey = typeof key === 'string' ? key.trim().toUpperCase() : '';
    if (!cleanKey) {
        return { ok: false, valid: false, reason: 'EMPTY_KEY' };
    }
    const cleanId = funpayId ? String(funpayId).replace(/^#/, '').replace(/^FX-/i, '').trim() : '';
    const payload = cleanId ? { key: cleanKey, funpay_id: cleanId } : { key: cleanKey };

    try {
        const res = await fetch(`${window.FOXEN_API_BASE}/api/check-key`, {
            method: 'POST',
            credentials: 'omit',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload)
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || typeof json !== 'object') {
            return { ok: false, valid: false, reason: 'HTTP_ERROR', status: res.status };
        }
        return json;
    } catch (e) {
        console.warn('[Foxen] Failed to verify license key via worker:', e);
        return { ok: false, valid: false, reason: 'NETWORK_ERROR' };
    }
}

/**
 * Активировать лицензионный ключ Foxen Premium через Cloudflare Worker (/api/redeem-key)
 * @param {string} key Лицензионный ключ (FXN-M01-..., FXN-M03-..., FXN-LIFE-...)
 * @param {string|number} funpayId Числовой ID FunPay
 * @param {string} [username] Имя пользователя FunPay
 * @returns {Promise<Object>}
 */
async function fxnRedeemLicenseKey(key, funpayId, username = '') {
    if (!key || typeof key !== 'string') {
        throw new Error('Введите лицензионный ключ.');
    }
    const cleanKey = key.trim().toUpperCase();
    if (!cleanKey) {
        throw new Error('Введен пустой ключ.');
    }
    if (!funpayId) {
        throw new Error('FunPay ID не определен. Пожалуйста, откройте страницу профиля FunPay.');
    }

    const payload = {
        funpay_id: String(funpayId).replace('#', '').trim(),
        username: String(username || '').trim(),
        license_key: cleanKey,
        key: cleanKey
    };

    const res = await fetch(`${window.FOXEN_API_BASE}/api/redeem-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
        const msg = json.error || json.message || 'Ошибка активации ключа. Попробуйте позже.';
        throw new Error(msg);
    }

    // Сохраняем обновленный статус подписки локально
    if (json.subscription) {
        const sub = json.subscription;
        const isLife = Boolean(sub.is_lifetime);
        const isActive = Boolean(sub.is_active);

        const updatedProfile = {
            FP_USER: payload.username || `User_${payload.funpay_id}`,
            FP_USER_ID: payload.funpay_id,
            funpay_id: payload.funpay_id,
            FOXEN_ID: `FX-${payload.funpay_id}`,
            SUBSCRIPTION: isActive ? (isLife ? 'lifetime' : 'premium') : 'free',
            is_premium: isActive,
            has_premium: isActive,
            is_admin: isFoxenAdmin({ FP_USER_ID: payload.funpay_id, FP_USER: payload.username }),
            subscription: {
                is_active: isActive,
                is_lifetime: isLife,
                plan_id: isLife ? 'lifetime' : 'premium',
                status: isActive ? 'active' : 'inactive',
                expires_at: isLife ? null : (sub.expires_at || null)
            }
        };

        await fxnSaveCachedProfile(updatedProfile);
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('foxen:premium-updated', { detail: updatedProfile }));
        }
    }

    return json;
}

/**
 * Пакетная проверка статуса Premium для списка FunPay ID (1 команда HMGET на сервере)
 * @param {Array<string|number>} funpayIds
 * @returns {Promise<Object>} Карта { [funpayId]: { is_active, is_lifetime, expires_at, plan, username } }
 */
async function fxnCheckPremiumBatch(funpayIds = []) {
    const cleanIds = Array.from(
        new Set(
            (Array.isArray(funpayIds) ? funpayIds : [])
                .map((id) => String(id ?? '').replace('#', '').trim())
                .filter((id) => /^\d+$/.test(id))
        )
    ).slice(0, 100);
    if (cleanIds.length === 0) return {};

    try {
        const res = await fetch(`${window.FOXEN_API_BASE}/api/check-premium/batch`, {
            method: 'POST',
            credentials: 'omit',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ funpay_ids: cleanIds })
        });
        if (res.ok) {
            const json = await res.json();
            if (json && json.ok && json.results) return json.results;
        }
    } catch (e) {
        console.warn('[Foxen] Failed batch premium check:', e);
    }
    return {};
}

/**
 * Запросить данные профиля пользователя (совместимо со всеми модулями Foxen)
 */
async function fxnFetchProfileByFpUser(identifier) {
    if (!identifier) return null;
    const cleanIdent = String(identifier).replace('#', '').trim();

    // Если это числовой FunPay ID — вызываем проверку premium в первую очередь
    if (/^\d+$/.test(cleanIdent)) {
        const p = await fxnCheckPremium(cleanIdent);
        if (p) return p;
    }

    // Запрос к универсальному эндпоинту профиля на Worker
    try {
        const url = `${window.FOXEN_API_BASE}/api/users/${encodeURIComponent(cleanIdent)}`;
        const res = await fetch(url, {
            credentials: 'omit',
            headers: { 'Accept': 'application/json' }
        });
        if (res.ok) {
            const json = await res.json();
            if (json && json.ok && json.profile) {
                const profile = json.profile;
                const sub = profile.subscription || json.subscription || {};
                const hasExpiry = Boolean(sub.expires_at);
                const isExpired = hasExpiry && (new Date(sub.expires_at).getTime() <= Date.now());
                const isSubActive = Boolean((profile.is_premium || sub.is_active) && !isExpired);
                const isLifetime = Boolean(isSubActive && !hasExpiry && (sub.is_lifetime || sub.plan_id === 'lifetime'));

                const normalized = {
                    FP_USER: profile.fp_user || cleanIdent,
                    FP_USER_ID: profile.fp_user_id || cleanIdent,
                    funpay_id: profile.fp_user_id || cleanIdent,
                    FOXEN_ID: profile.foxen_id || `FX-${cleanIdent}`,
                    TG_USER: profile.tg_username ? `@${profile.tg_username.replace(/^@/, '')}` : null,
                    SUBSCRIPTION: isSubActive ? (isLifetime ? 'lifetime' : 'premium') : 'free',
                    is_premium: isSubActive,
                    has_premium: isSubActive,
                    is_admin: isFoxenAdmin(profile),
                    subscription: {
                        is_active: isSubActive,
                        is_lifetime: isLifetime,
                        plan_id: isLifetime ? 'lifetime' : (isSubActive ? 'premium' : 'free'),
                        status: isSubActive ? 'active' : 'inactive',
                        starts_at: sub.starts_at || null,
                        expires_at: isLifetime ? null : (sub.expires_at || null)
                    },
                    avatar_url: profile.avatar_url || null,
                    nickname_effect: profile.nickname_effect || null,
                    custom_emoji: profile.custom_emoji || null
                };

                await fxnSaveCachedProfile(normalized);
                return normalized;
            }
        }
    } catch (_) {}

    return null;
}

/**
 * Сохранить кэш профиля локально в storage с полной синхронизацией всех ключей
 */
async function fxnSaveCachedProfile(profileData) {
    if (!profileData) return;
    try {
        const isAdmin = isFoxenAdmin(profileData);
        const sub = profileData.subscription || {};
        const expDate = sub.expires_at || profileData.expires_at;
        const hasExpiry = Boolean(expDate);
        const isExpired = hasExpiry && (new Date(expDate).getTime() <= Date.now());

        const isPrem = Boolean((profileData.is_premium || sub.is_active || (profileData.SUBSCRIPTION && profileData.SUBSCRIPTION !== 'free')) && !isExpired);
        const isLife = Boolean(isPrem && !hasExpiry && (sub.is_lifetime || sub.plan_id === 'lifetime' || profileData.SUBSCRIPTION === 'lifetime'));

        profileData.is_premium = isPrem;
        profileData.has_premium = isPrem;
        profileData.is_admin = isAdmin;
        profileData.SUBSCRIPTION = isPrem ? (isLife ? 'lifetime' : 'premium') : 'free';
        if (!profileData.subscription) profileData.subscription = {};
        profileData.subscription.is_active = isPrem;
        profileData.subscription.is_lifetime = isLife;
        profileData.subscription.plan_id = isPrem ? (isLife ? 'lifetime' : (sub.plan_id || 'premium')) : 'free';
        profileData.subscription.status = isPrem ? 'active' : 'inactive';
        if (isLife) profileData.subscription.expires_at = null;

        const cacheObj = {
            data: profileData,
            ts: Date.now()
        };

        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
        if (storage) {
            await storage.set({ 
                foxenUserProfileCache: cacheObj,
                foxen_user_profile: profileData,
                foxen_is_premium: isPrem
            });
        }
    } catch (_) {}
}

/**
 * Получить кэшированный профиль локально с валидацией TTL
 */
async function fxnGetCachedProfile(options = {}) {
    const { ignoreTTL = false } = options;
    try {
        const storage = (typeof browser !== 'undefined' ? browser : chrome).storage?.local;
        if (!storage) return null;
        const res = await storage.get(['foxenUserProfileCache', 'foxen_user_profile']);
        const cacheEntry = res?.foxenUserProfileCache;
        if (cacheEntry && cacheEntry.data) {
            const isExpired = !ignoreTTL && cacheEntry.ts && (Date.now() - cacheEntry.ts > FXN_CACHE_TTL_MS);
            if (!isExpired) return cacheEntry.data;
            const ident = cacheEntry.data.FP_USER_ID || cacheEntry.data.funpay_id || cacheEntry.data.FP_USER;
            if (ident && typeof fxnCheckPremium === 'function') {
                fxnCheckPremium(ident, '', { bypassLocalCache: true }).catch(() => {});
            }
            return cacheEntry.data;
        }
        if (res?.foxen_user_profile) {
            return res.foxen_user_profile;
        }
    } catch (e) {}
    return null;
}

// Экспорт глобально для всех модулей и страниц расширения Foxen
if (typeof window !== 'undefined') {
    window.FOXEN_API_BASE = window.FOXEN_API_BASE || 'https://api.foxen.cc';
    window.isFoxenAdmin = isFoxenAdmin;
    window.isFoxenPremiumUser = isFoxenPremiumUser;
    window.fxnGetCachedProfile = fxnGetCachedProfile;
    window.fxnSaveCachedProfile = fxnSaveCachedProfile;
    window.fxnCheckPremium = fxnCheckPremium;
    window.fxnCheckPremiumBatch = fxnCheckPremiumBatch;
    window.fxnCheckLicenseKey = fxnCheckLicenseKey;
    window.fxnRedeemLicenseKey = fxnRedeemLicenseKey;
    window.fxnFetchProfileByFpUser = fxnFetchProfileByFpUser;

    // Алиасы обратной совместимости
    window.fxnActivateKeyInFirebase = fxnRedeemLicenseKey;
    window.fxnActivateKeyInSupabase = fxnRedeemLicenseKey;
}
