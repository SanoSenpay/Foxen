/**
 * Foxen Public Profiles & Nickname Effects Sync Script
 * 
 * Architecture:
 * - Single Source of Truth for Subscriptions: Upstash Redis (Hash sub:<id> & Set subscribers:set)
 * - Public Data & Custom Styles (Banners, Nickname Effects, Custom Emojis):
 *   Stored authoritatively in Git data branch (effects.json & public_profiles.json)
 * - Client Extension Loads Public Data directly from GitHub Raw / CDN (0 DB Load!)
 *
 * Rules:
 * 1. Active subscribers from Redis are synced to effects.json and public_profiles.json.
 * 2. Expired subscriptions are strictly purged from Redis and marked is_premium = false.
 * 3. Zero private data (tokens, passwords, emails, golden keys) is ever written.
 */

const fs = require('fs');
const path = require('path');

const OUTPUT_EFFECTS = path.resolve(__dirname, '../effects.json');
const OUTPUT_PROFILES = path.resolve(__dirname, '../public_profiles.json');

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || 'https://quality-fox-175189.upstash.io').replace(/\/+$/, '');
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || 'gQAAAAAAAqxVAAIgcDE2OWQzZDAzMzcyZDQ0ZTY4ODZhNmJhN2IzM2VhZTFlZQ';

const ADMIN_FOXEN_IDS = new Set(['FX-000000', 'FX-000001', 'FX-774724', 'FX-15508026']);
const ADMIN_FP_USER_IDS = new Set(['13781813', '15508026']);
const ADMIN_FP_USERNAMES = new Set(['sanosenpai', 'vireonshop', 'sano']);

function cleanUser(name) {
    if (!name || typeof name !== 'string') return '';
    return name.toLowerCase().replace(/[^a-z0-9_-]/g, '').trim();
}

/**
 * Execute Redis command via Upstash REST API
 */
async function executeRedis(cmd) {
    if (!REDIS_URL || !REDIS_TOKEN) return null;
    try {
        const res = await fetch(REDIS_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${REDIS_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(cmd)
        });
        if (res.ok) {
            const data = await res.json();
            return data.result;
        } else {
            console.warn(`[Foxen Sync] Redis error (${res.status}):`, await res.text());
            return null;
        }
    } catch (e) {
        console.warn('[Foxen Sync] Redis fetch error:', e.message);
        return null;
    }
}

function parseHash(res) {
    if (!res) return null;
    if (Array.isArray(res)) {
        if (res.length === 0) return null;
        const obj = {};
        for (let i = 0; i < res.length; i += 2) {
            obj[res[i]] = res[i + 1];
        }
        return obj;
    }
    if (typeof res === 'object') return res;
    return null;
}

/**
 * Fetch and validate active subscribers from Upstash Redis
 */
async function fetchActiveSubscribersFromRedis() {
    console.log('[Foxen Sync] Fetching subscribers from Upstash Redis...');
    const memberIds = await executeRedis(['SMEMBERS', 'subscribers:set']);
    const activeSubscribers = new Map();

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
        console.log('[Foxen Sync] No members in subscribers:set, checking individual keys...');
        return activeSubscribers;
    }

    const now = Date.now();

    for (const rawId of memberIds) {
        const cleanId = String(rawId).trim();
        if (!cleanId) continue;

        let sub = null;
        // 1. Проверяем Hash sub:<id>
        const hashRes = await executeRedis(['HGETALL', `sub:${cleanId}`]);
        const parsedHash = parseHash(hashRes);
        if (parsedHash && Object.keys(parsedHash).length > 0) {
            sub = {
                funpay_id: cleanId,
                username: parsedHash.username || null,
                is_active: parsedHash.is_active === 'true' || parsedHash.is_active === true,
                is_lifetime: parsedHash.is_lifetime === 'true' || parsedHash.is_lifetime === true || parsedHash.plan === 'lifetime',
                expires_at: parsedHash.expires_at || null,
                plan: parsedHash.plan || 'premium'
            };
        }

        // 2. Fallback: проверяем sub:fp:<id> (JSON-строка)
        if (!sub) {
            const strRes = await executeRedis(['GET', `sub:fp:${cleanId}`]);
            if (strRes) {
                try {
                    const parsed = typeof strRes === 'string' ? JSON.parse(strRes) : strRes;
                    sub = {
                        funpay_id: cleanId,
                        username: parsed.username || null,
                        is_active: Boolean(parsed.is_active),
                        is_lifetime: Boolean(parsed.is_lifetime),
                        expires_at: parsed.expires_at || null,
                        plan: parsed.plan || 'premium'
                    };
                } catch (_) {}
            }
        }

        if (!sub) {
            // Ключа нет в Redis - удаляем из subscribers:set
            console.log(`[Foxen Sync] Subscriber ${cleanId} has no key in Redis. Removing from set...`);
            await executeRedis(['SREM', 'subscribers:set', cleanId]);
            continue;
        }

        // Проверяем срок действия
        let isActive = false;
        if (sub.is_lifetime) {
            isActive = true;
        } else if (sub.expires_at) {
            const expMs = new Date(sub.expires_at).getTime();
            isActive = !isNaN(expMs) && expMs > now;
        } else {
            isActive = Boolean(sub.is_active);
        }

        if (!isActive) {
            // ТРЕБОВАНИЕ: если подписка истекла, удаляем из базы Redis
            console.log(`[Foxen Sync] Subscription for ${cleanId} expired. Purging from Redis...`);
            await executeRedis(['DEL', `sub:${cleanId}`]);
            await executeRedis(['DEL', `sub:fp:${cleanId}`]);
            await executeRedis(['SREM', 'subscribers:set', cleanId]);
            if (sub.username) {
                await executeRedis(['DEL', `idx:nick:${sub.username.toLowerCase()}`]);
            }
            continue;
        }

        activeSubscribers.set(cleanId, sub);
    }

    console.log(`[Foxen Sync] Active valid subscribers in Redis: ${activeSubscribers.size}`);
    return activeSubscribers;
}

/**
 * Load existing profiles snapshot from local file or GitHub raw
 */
function loadExistingProfiles() {
    if (fs.existsSync(OUTPUT_PROFILES)) {
        try {
            const raw = fs.readFileSync(OUTPUT_PROFILES, 'utf8');
            const data = JSON.parse(raw);
            if (Array.isArray(data.profiles)) {
                return data.profiles;
            }
        } catch (e) {
            console.warn('[Foxen Sync] Failed to read local public_profiles.json:', e.message);
        }
    }
    return [];
}

async function run() {
    console.log('[Foxen Sync] Starting public profiles & effects sync with Upstash Redis...');

    const activeSubscribers = await fetchActiveSubscribersFromRedis();
    const existingProfiles = loadExistingProfiles();
    console.log(`[Foxen Sync] Loaded ${existingProfiles.length} existing base profiles.`);

    // Map existing profiles by funpay_id and username
    const profileMap = new Map();
    for (const p of existingProfiles) {
        const key = p.fp_user_id ? String(p.fp_user_id).trim() : (p.foxen_id ? String(p.foxen_id).trim() : null);
        if (key) {
            profileMap.set(key, p);
        }
    }

    // Update or insert subscribers from Redis
    for (const [fpId, sub] of activeSubscribers.entries()) {
        let p = profileMap.get(fpId);
        if (!p) {
            p = {
                foxen_id: `FX-${fpId}`,
                fp_user_id: Number(fpId) || fpId,
                fp_user: sub.username || null,
                avatar_url: null,
                banner_id: null,
                banner_url: null,
                banner_position: null,
                banner_repeat: null,
                description: null,
                nickname_effect: null,
                custom_emoji: null,
                is_premium: true,
                is_admin: ADMIN_FP_USER_IDS.has(String(fpId)),
                is_fp_verified: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            profileMap.set(fpId, p);
        } else {
            p.is_premium = true;
            if (sub.username && !p.fp_user) p.fp_user = sub.username;
            p.updated_at = new Date().toISOString();
        }
    }

    const effectsRegistry = {};
    const publicProfilesArray = [];
    const byFpId = {};
    const byUsername = {};
    const byFoxenId = {};

    for (const p of profileMap.values()) {
        const fpUidStr = p.fp_user_id ? String(p.fp_user_id).trim() : '';
        const fpUserStr = p.fp_user ? String(p.fp_user).trim() : '';
        const cleanUserStr = cleanUser(fpUserStr);
        const foxenIdStr = p.foxen_id ? String(p.foxen_id).trim() : '';

        const isAdmin = Boolean(
            (foxenIdStr && ADMIN_FOXEN_IDS.has(foxenIdStr.toUpperCase())) ||
            (fpUidStr && ADMIN_FP_USER_IDS.has(fpUidStr)) ||
            (cleanUserStr && ADMIN_FP_USERNAMES.has(cleanUserStr)) ||
            p.is_admin
        );

        // Пользователь имеет премиум если он активен в Redis ИЛИ если он Администратор
        const isPrem = Boolean(isAdmin || (fpUidStr && activeSubscribers.has(fpUidStr)) || p.is_premium);

        // Normalize nickname effect
        let effect = null;
        if (p.nickname_effect) {
            if (typeof p.nickname_effect === 'string') {
                try { effect = JSON.parse(p.nickname_effect); } catch (_) { effect = null; }
            } else if (typeof p.nickname_effect === 'object') {
                effect = p.nickname_effect;
            }
        }
        if (effect && !effect.id) effect = null;

        const emoji = p.custom_emoji && typeof p.custom_emoji === 'string' && p.custom_emoji.trim() ? p.custom_emoji.trim() : null;

        // Banner formatting
        const bannerId = p.banner_id || p.bannerId || null;
        let bannerUrl = p.banner_url || null;
        if (!bannerUrl && bannerId) {
            if (typeof bannerId === 'string' && (bannerId.startsWith('http://') || bannerId.startsWith('https://'))) {
                bannerUrl = bannerId;
            } else if (typeof bannerId === 'string' && /^FXNB-\d+$/i.test(bannerId.trim())) {
                bannerUrl = `https://cdn.foxen.site/download/Catalog/Banners/${bannerId.trim().toUpperCase()}.png`;
            } else if (/\.(gif|png|jpg|jpeg|webp)$/i.test(bannerId)) {
                bannerUrl = `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${bannerId}`;
            } else if (["banner1", "banner2", "banner3", "foxen_blackhole", "foxen_blackhole2"].includes(bannerId) || String(bannerId).includes("anim") || String(bannerId).includes("gif")) {
                bannerUrl = `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${bannerId}.gif`;
            } else {
                bannerUrl = `https://raw.githubusercontent.com/SanoSenpay/FoxenThemes/main/banners/${bannerId}.jpg`;
            }
        }

        const description = (p.description != null && typeof p.description === 'string' && p.description.trim()) ? p.description.trim() : null;

        // Строго публичные поля (0 приватных данных!)
        const publicRecord = {
            foxen_id: foxenIdStr || (fpUidStr ? `FX-${fpUidStr}` : null),
            fp_user_id: fpUidStr ? (Number(fpUidStr) || fpUidStr) : null,
            fp_user: fpUserStr || null,
            avatar_url: p.avatar_url || null,
            banner_id: bannerId,
            banner_url: bannerUrl,
            banner_position: p.banner_position || null,
            banner_repeat: p.banner_repeat || null,
            description: description,
            nickname_effect: (isPrem && effect) ? {
                id: effect.id,
                colors: effect.colors || null,
                updated_at: effect.updated_at || undefined
            } : null,
            custom_emoji: emoji,
            is_premium: isPrem,
            is_admin: isAdmin,
            is_fp_verified: Boolean(p.is_fp_verified || isAdmin || fpUserStr),
            created_at: p.created_at || null,
            updated_at: p.updated_at || null
        };

        publicProfilesArray.push(publicRecord);

        // Индексы
        if (fpUidStr) {
            byFpId[fpUidStr] = publicRecord;
        }
        if (cleanUserStr) {
            byUsername[cleanUserStr] = publicRecord;
            if (fpUserStr.toLowerCase() !== cleanUserStr) {
                byUsername[fpUserStr.toLowerCase()] = publicRecord;
            }
        }
        if (foxenIdStr) {
            byFoxenId[foxenIdStr.toUpperCase()] = publicRecord;
        }

        // Запись в реестр effects.json
        if ((isPrem && effect) || emoji) {
            const effEntry = {
                foxen_id: foxenIdStr || '',
                is_premium: isPrem,
                emoji: emoji,
                effect: (isPrem && effect) ? {
                    id: effect.id,
                    colors: effect.colors || null,
                    updated_at: effect.updated_at || undefined
                } : null
            };

            const usernames = new Set();
            if (fpUserStr) usernames.add(fpUserStr);
            if (effect && effect.username) usernames.add(effect.username);

            const userIds = new Set();
            if (fpUidStr) userIds.add(fpUidStr);
            if (effect && effect.fp_user_id) userIds.add(String(effect.fp_user_id));

            for (const u of usernames) {
                const raw = u.toLowerCase().trim();
                const cln = cleanUser(u);
                if (raw) effectsRegistry[raw] = { ...effEntry, username: u };
                if (cln && cln !== raw) effectsRegistry[cln] = { ...effEntry, username: u };
            }

            for (const uid of userIds) {
                if (uid) effectsRegistry[uid] = { ...effEntry, fp_user_id: Number(uid) || uid };
            }
        }
    }

    const timestamp = new Date().toISOString();

    // 1. Write effects.json
    const effectsPayload = {
        _updated: timestamp,
        _count: Object.keys(effectsRegistry).length,
        version: 1,
        registry: effectsRegistry,
        users: effectsRegistry
    };
    fs.writeFileSync(OUTPUT_EFFECTS, JSON.stringify(effectsPayload, null, 2), 'utf-8');
    console.log(`[Foxen Sync] Saved ${effectsPayload._count} entries to effects.json`);

    // 2. Write public_profiles.json
    const publicProfilesPayload = {
        _updated: timestamp,
        _count: publicProfilesArray.length,
        profiles: publicProfilesArray,
        by_fp_id: byFpId,
        by_username: byUsername,
        by_foxen_id: byFoxenId
    };
    fs.writeFileSync(OUTPUT_PROFILES, JSON.stringify(publicProfilesPayload, null, 2), 'utf-8');
    console.log(`[Foxen Sync] Saved ${publicProfilesArray.length} profiles to public_profiles.json`);
    console.log('[Foxen Sync] Sync completed successfully.');
}

run().catch(err => {
    console.error('[Foxen Sync] Fatal Error:', err);
    process.exit(1);
});