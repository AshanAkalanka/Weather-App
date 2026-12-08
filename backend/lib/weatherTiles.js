const axios = require("axios");

const LAYERS = new Set(["precipitation_new", "clouds_new", "wind_new", "temp_new", "pressure_new"]);
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");

function validTile({ layer, z, x, y }) {
    if (!LAYERS.has(layer) || ![z, x, y].every((value) => /^\d{1,6}$/.test(String(value)))) return false;
    const zoom = Number(z);
    return zoom <= 18 && Number(x) < 2 ** zoom && Number(y) < 2 ** zoom;
}

function createWeatherTileService({ request = axios.get, now = Date.now } = {}) {
    const cache = new Map();
    const inflight = new Map();
    let cachedBytes = 0;

    return async function getTile({ layer, z, x, y }, apiKey) {
        const key = `${layer}/${Number(z)}/${Number(x)}/${Number(y)}`;
        const hit = cache.get(key);
        if (hit && hit.expiresAt > now()) return hit.bytes;
        if (inflight.has(key)) return inflight.get(key);

        const pending = (async () => {
            const response = await request(`https://tile.openweathermap.org/map/${key}.png`, {
                params: { appid: apiKey },
                responseType: "arraybuffer",
                timeout: 10000,
                maxContentLength: 512 * 1024,
            });
            const bytes = Buffer.from(response.data);
            if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error("Invalid weather tile");
            const previous = cache.get(key);
            if (previous) { cachedBytes -= previous.bytes.length; cache.delete(key); }
            cache.set(key, { bytes, expiresAt: now() + 600000 });
            cachedBytes += bytes.length;
            while (cache.size > 128 || cachedBytes > 16 * 1024 * 1024) {
                const oldest = cache.keys().next().value;
                cachedBytes -= cache.get(oldest).bytes.length;
                cache.delete(oldest);
            }
            return bytes;
        })();
        inflight.set(key, pending);
        try { return await pending; }
        finally { inflight.delete(key); }
    };
}

module.exports = { validTile, createWeatherTileService };
