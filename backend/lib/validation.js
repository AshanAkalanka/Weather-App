const CITY_MAX_LENGTH = 120;

function normalizeCity(value, { minLength = 1 } = {}) {
    if (typeof value !== "string") return null;
    const city = value.trim().replace(/\s+/g, " ");
    if (city.length < minLength || city.length > CITY_MAX_LENGTH) return null;
    if (!/^[\p{L}\p{M}\p{N} .,'’()\-/]+$/u.test(city)) return null;
    return city;
}

function parsePositiveInteger(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
    if (!/^\d+$/.test(String(value))) return null;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

module.exports = { CITY_MAX_LENGTH, normalizeCity, parsePositiveInteger };
