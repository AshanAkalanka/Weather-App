import axios from "axios";

export const api = axios.create({
    baseURL: "/api",
    timeout: 20000,
    withCredentials: true,
    headers: { "Content-Type": "application/json" },
});

// Client-side cache & inflight deduplication for instant navigation & performance
const cache = new Map();
const inflight = new Map();
const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes cache

const originalGet = api.get.bind(api);
api.get = async function (url, config = {}) {
    const canCache = (url.startsWith("/weather") || url.startsWith("/favorites")) && !config.noCache;
    if (!canCache) {
        return originalGet(url, config);
    }

    const key = url + "?" + new URLSearchParams(config.params || {}).toString();
    const now = Date.now();
    const hit = cache.get(key);

    if (hit && (now - hit.timestamp < CACHE_TTL_MS)) {
        return hit.data;
    }

    if (inflight.has(key)) {
        return inflight.get(key);
    }

    const promise = originalGet(url, config)
        .then((response) => {
            cache.set(key, { timestamp: Date.now(), data: response });
            inflight.delete(key);
            return response;
        })
        .catch((err) => {
            inflight.delete(key);
            throw err;
        });

    inflight.set(key, promise);
    return promise;
};

const originalPost = api.post.bind(api);
api.post = async function (url, data, config) {
    if (url.includes("favorite")) {
        clearFavoritesCache();
    }
    return originalPost(url, data, config);
};

const originalDelete = api.delete.bind(api);
api.delete = async function (url, config) {
    if (url.includes("favorite")) {
        clearFavoritesCache();
    }
    return originalDelete(url, config);
};

export function clearFavoritesCache() {
    for (const key of cache.keys()) {
        if (key.startsWith("/favorites")) {
            cache.delete(key);
        }
    }
    for (const key of inflight.keys()) {
        if (key.startsWith("/favorites")) {
            inflight.delete(key);
        }
    }
}
