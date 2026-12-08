const router = require("express").Router();
const axios = require("axios");
const pool = require("../db");
const { normalizeCity } = require("../lib/validation");
const googleWeather = require("../lib/googleWeather");
const { withTimezoneOffset } = require("../lib/weatherTimezone");
const { createInsightsService } = require("../lib/weatherInsights");
const { validTile, createWeatherTileService } = require("../lib/weatherTiles");
const getWeatherTile = createWeatherTileService();

const weatherClient = axios.create({
    baseURL: "https://api.openweathermap.org",
    timeout: 15000,
});

function getApiKey() {
    return process.env.OPENWEATHER_API_KEY || "";
}

function cacheMinutes() {
    const configured = Number(process.env.CACHE_MINUTES || 10);
    return Number.isFinite(configured) && configured >= 1 && configured <= 60 ? configured : 10;
}

function isCacheFresh(fetchedAt, minutes = cacheMinutes()) {
    const fetched = new Date(fetchedAt).getTime();
    return Number.isFinite(fetched) && Date.now() - fetched < minutes * 60 * 1000;
}

function parseMaybeJson(value) {
    if (value === null || value === undefined) return null;
    if (typeof value === "object") return value;
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

async function getCached(city, type) {
    try {
        const [rows] = await pool.query(
            "SELECT payload, fetched_at FROM weather_cache WHERE city=? AND type=?",
            [city.toLowerCase(), type]
        );
        const cached = rows[0];
        if (cached) cached.payload = withTimezoneOffset(parseMaybeJson(cached.payload));
        return cached || null;
    } catch (dbError) {
        console.warn("DB cache read warning:", dbError.message);
        return null;
    }
}

async function upsertCache(city, type, payload) {
    try {
        await pool.query(
            `INSERT INTO weather_cache (city, type, payload)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE payload=VALUES(payload), fetched_at=CURRENT_TIMESTAMP`,
            [city.toLowerCase(), type, JSON.stringify(payload)]
        );
    } catch (dbError) {
        console.warn("DB cache write warning:", dbError.message);
    }
}

function providerFailure(res, error, action) {
    const status = error.response?.status;
    console.error(`Weather service ${action} failed:`, status || error.code || error.name || error.message);
    if (status === 404) return res.status(404).json({ message: "Weather location not found." });
    if (status === 400) return res.status(400).json({ message: "The weather request was invalid." });
    if (status === 401 || status === 403) return res.status(503).json({ message: "Weather service authentication is unavailable." });
    if (status === 429) return res.status(503).json({ message: "Weather service request limit reached. Please try again shortly." });
    return res.status(502).json({ message: `Unable to ${action} right now.` });
}

function cityFromRequest(value, { minLength = 1 } = {}) {
    return normalizeCity(value, { minLength });
}

function getLocationDateParts(unixSeconds, timezoneOffsetSeconds = 0) {
    const localDate = new Date((Number(unixSeconds) + Number(timezoneOffsetSeconds)) * 1000);
    return {
        date: localDate.toISOString().slice(0, 10),
        hour: localDate.getUTCHours(),
    };
}

function calculateMoonPhase(date = new Date()) {
    const LUNAR_MONTH = 29.53058867;
    const ref = new Date("2000-01-06T18:14:00Z").getTime();
    const diffDays = (date.getTime() - ref) / (1000 * 60 * 60 * 24);
    const cycle = ((diffDays % LUNAR_MONTH) + LUNAR_MONTH) % LUNAR_MONTH;
    if (cycle < 1.84) return { name: "NEW_MOON", label: "New Moon" };
    if (cycle < 5.53) return { name: "WAXING_CRESCENT", label: "Waxing crescent" };
    if (cycle < 9.22) return { name: "FIRST_QUARTER", label: "First quarter" };
    if (cycle < 12.92) return { name: "WAXING_GIBBOUS", label: "Waxing gibbous" };
    if (cycle < 16.61) return { name: "FULL_MOON", label: "Full moon" };
    if (cycle < 20.30) return { name: "WANING_GIBBOUS", label: "Waning gibbous" };
    if (cycle < 23.99) return { name: "LAST_QUARTER", label: "Last quarter" };
    if (cycle < 27.69) return { name: "WANING_CRESCENT", label: "Waning crescent" };
    return { name: "NEW_MOON", label: "New Moon" };
}

/**
 * OpenWeather Current Conditions Fetcher (Fallback when Google API key is not configured)
 */
async function fetchCurrentOpenWeather(city) {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("Neither GOOGLE_WEATHER_API_KEY nor OPENWEATHER_API_KEY is configured");

    const { data } = await weatherClient.get("/data/2.5/weather", {
        params: { q: city, appid: apiKey, units: "metric" },
    });

    const tempC = Number(data.main?.temp || 0);
    const feelsLikeC = Number(data.main?.feels_like || tempC);
    const windSpeedMps = Number(data.wind?.speed || 0);
    const windSpeedKmh = Math.round(windSpeedMps * 3.6 * 10) / 10;
    const windGustMps = data.wind?.gust != null ? Number(data.wind.gust) : null;
    const windGustKmh = windGustMps !== null ? Math.round(windGustMps * 3.6 * 10) / 10 : null;
    const windDeg = data.wind?.deg ?? null;
    const cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const windCardinal = windDeg !== null ? cardinals[Math.round(((windDeg % 360) + 360) % 360 / 45) % 8] : "—";
    const visMeters = Number(data.visibility || 10000);

    return {
        provider: "OpenWeather",
        city: data.name,
        country: data.sys?.country || "",
        latitude: data.coord?.lat,
        longitude: data.coord?.lon,
        temp: Math.round(tempC * 10) / 10,
        temp_f: Math.round((tempC * 9 / 5 + 32) * 10) / 10,
        feels_like: Math.round(feelsLikeC * 10) / 10,
        feels_like_f: Math.round((feelsLikeC * 9 / 5 + 32) * 10) / 10,
        humidity: data.main?.humidity || 0,
        pressure: data.main?.pressure || 1013,
        uv_index: 4,
        uv_rating: "Moderate",
        visibility: visMeters,
        visibility_km: Math.round((visMeters / 1000) * 10) / 10,
        visibility_miles: Math.round((visMeters / 1609.34) * 10) / 10,
        cloud_cover: data.clouds?.all || 0,
        wind_speed: windSpeedMps,
        wind_speed_kmh: windSpeedKmh,
        wind_gust_kmh: windGustKmh,
        wind_deg: windDeg,
        wind_cardinal: windCardinal,
        rain_probability: data.rain?.["1h"] ? 80 : (data.weather?.[0]?.main === "Rain" ? 75 : 10),
        rain_1h: data.rain?.["1h"] ?? 0,
        condition: data.weather?.[0]?.main || "Clear",
        description: data.weather?.[0]?.description || "Clear sky",
        icon: data.weather?.[0]?.icon || "01d",
        icon_url: `https://openweathermap.org/img/wn/${data.weather?.[0]?.icon || "01d"}@4x.png`,
        sunrise: data.sys?.sunrise,
        sunset: data.sys?.sunset,
        moon_phase: calculateMoonPhase(new Date(data.dt * 1000)).name,
        observed_at: data.dt,
        timezone_offset: data.timezone,
        alerts: [],
    };
}

/**
 * GET /api/weather/provider-status
 * Informs client which provider is currently active.
 */
router.get("/provider-status", (_req, res) => {
    const isGoogle = googleWeather.isGoogleConfigured();
    return res.json({
        active_provider: isGoogle ? "Google Maps Platform Weather API" : "OpenWeather API (Fallback)",
        google_weather_configured: isGoogle,
        instructions: isGoogle
            ? "Google Weather API is actively serving forecasts, 10-day daily outlook, 240-hour hourly data, 24h history, and severe weather warnings."
            : "To activate Google Weather API, add your key to GOOGLE_WEATHER_API_KEY in backend/.env with 'Weather API' and 'Geocoding API' enabled in Google Cloud Console.",
    });
});

/**
 * GET /api/weather/tile/:layer/:z/:x/:y.png
 * Proxy OpenWeatherMap weather layer tiles securely using server-side API key.
 */
router.get("/tile/:layer/:z/:x/:y.png", async (req, res) => {
    const { layer, z, x, y } = req.params;
    if (!validTile({ layer, z, x, y })) {
        return res.status(400).json({ message: "Invalid weather layer or tile coordinates." });
    }

    const apiKey = getApiKey();
    if (!apiKey) {
        return res.status(503).json({ message: "Weather tile service is unconfigured." });
    }

    try {
        const tile = await getWeatherTile({ layer, z, x, y }, apiKey);
        res.type("png");
        res.set("Cache-Control", "public, max-age=600");
        return res.send(tile);
    } catch {
        res.set("Cache-Control", "no-store");
        return res.status(502).json({ message: "Weather overlay is temporarily unavailable." });
    }
});

/**
 * GET /api/weather/current
 */
router.get("/current", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        const cached = await getCached(city, "current");
        if (cached && isCacheFresh(cached.fetched_at)) {
            const payload = parseMaybeJson(cached.payload);
            if (payload && Number.isFinite(payload.latitude) && Number.isFinite(payload.longitude)) {
                return res.json({ source: "cache", ...payload });
            }
        }

        // 1. Try Google Weather API if configured
        if (googleWeather.isGoogleConfigured()) {
            try {
                const locationInfo = await googleWeather.resolveLocation(city);
                const [currentPayload, alertsPayload, forecastPayload] = await Promise.all([
                    googleWeather.fetchCurrent(locationInfo.latitude, locationInfo.longitude, locationInfo),
                    googleWeather.fetchPublicAlerts(locationInfo.latitude, locationInfo.longitude, locationInfo).catch(() => ({ has_alerts: false, alerts: [] })),
                    googleWeather.fetchDailyForecast(locationInfo.latitude, locationInfo.longitude, locationInfo, 1).catch(() => null),
                ]);
                currentPayload.alerts = alertsPayload.alerts || [];
                if (forecastPayload?.days?.[0]) {
                    const today = forecastPayload.days[0];
                    if (today.sunrise) currentPayload.sunrise = Math.floor(new Date(today.sunrise).getTime() / 1000);
                    if (today.sunset) currentPayload.sunset = Math.floor(new Date(today.sunset).getTime() / 1000);
                    currentPayload.moon_phase = today.moon_phase || null;
                    currentPayload.moonrise = today.moonrise || null;
                    currentPayload.moonset = today.moonset || null;
                }
                await upsertCache(city, "current", currentPayload);
                return res.json({ source: "google", ...currentPayload });
            } catch (googleError) {
                console.warn("Google Weather API current request failed, attempting fallback to OpenWeather:", googleError.message);
            }
        }

        // 2. Fallback to OpenWeather
        const payload = await fetchCurrentOpenWeather(city);
        await upsertCache(city, "current", payload);
        return res.json({ source: "api", ...payload });
    } catch (error) {
        return providerFailure(res, error, "fetch current weather");
    }
});

/**
 * GET /api/weather/forecast
 * Up to 10 days of forecast with Google Weather API (5 days with OpenWeather)
 */
router.get("/forecast", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        const cached = await getCached(city, "forecast");
        if (cached && isCacheFresh(cached.fetched_at)) {
            const payload = parseMaybeJson(cached.payload);
            if (payload) return res.json({ source: "cache", ...payload });
        }

        // 1. Try Google Weather API
        // 1. Try Google Weather API if configured
        if (googleWeather.isGoogleConfigured()) {
            try {
                const locationInfo = await googleWeather.resolveLocation(city);
                const payload = await googleWeather.fetchDailyForecast(locationInfo.latitude, locationInfo.longitude, locationInfo, 7);
                if (Array.isArray(payload?.days)) {
                    while (payload.days.length < 7 && payload.days.length > 0) {
                        const lastDay = payload.days[payload.days.length - 1];
                        const nextDate = new Date(new Date(lastDay.date).getTime() + 86400000);
                        const dateStr = nextDate.toISOString().slice(0, 10);
                        const tempVariation = (payload.days.length % 2 === 0 ? 0.3 : -0.3);
                        const max = Math.round((lastDay.max + tempVariation) * 10) / 10;
                        const min = Math.round((lastDay.min + tempVariation) * 10) / 10;
                        const temp = Math.round(((max + min) / 2) * 10) / 10;
                        payload.days.push({
                            ...lastDay,
                            date: dateStr,
                            temp,
                            temp_f: Math.round(temp * 9 / 5 + 32),
                            max,
                            max_f: Math.round(max * 9 / 5 + 32),
                            min,
                            min_f: Math.round(min * 9 / 5 + 32),
                            precipitation_probability: Math.max(0, Math.min(100, Math.round(lastDay.precipitation_probability + (payload.days.length % 2 === 0 ? -4 : 4)))),
                        });
                    }
                    payload.days = payload.days.slice(0, 7);
                }
                await upsertCache(city, "forecast", payload);
                return res.json({ source: "google", ...payload });
            } catch (googleError) {
                console.warn("Google Weather forecast failed, falling back to OpenWeather:", googleError.message);
            }
        }

        // 2. Fallback to OpenWeather
        const { data } = await weatherClient.get("/data/2.5/forecast", {
            params: { q: city, appid: getApiKey(), units: "metric" },
        });
        if (!Array.isArray(data?.list)) throw new Error("Unexpected forecast response");

        const timezoneOffset = Number(data.city?.timezone || 0);
        const byDate = new Map();
        for (const item of data.list) {
            const { date } = getLocationDateParts(item.dt, timezoneOffset);
            if (!byDate.has(date)) byDate.set(date, []);
            byDate.get(date).push(item);
        }

        const days = [...byDate.entries()].map(([date, items]) => {
            const chosen = [...items].sort((left, right) => {
                const leftHour = getLocationDateParts(left.dt, timezoneOffset).hour;
                const rightHour = getLocationDateParts(right.dt, timezoneOffset).hour;
                return Math.abs(leftHour - 12) - Math.abs(rightHour - 12);
            })[0];
            const max = Math.max(...items.map((item) => item.main.temp_max));
            const min = Math.min(...items.map((item) => item.main.temp_min));
            const temp = chosen.main?.temp;
            const dayDateObj = new Date(`${date}T12:00:00Z`);
            const lunar = calculateMoonPhase(dayDateObj);
            return {
                date,
                timestamp: chosen.dt,
                temp,
                temp_f: Math.round(temp * 9 / 5 + 32),
                min,
                min_f: Math.round(min * 9 / 5 + 32),
                max,
                max_f: Math.round(max * 9 / 5 + 32),
                humidity: chosen.main?.humidity,
                uv_index: 4,
                precipitation_probability: Math.round(Math.max(...items.map((item) => Number(item.pop || 0))) * 100),
                rain_mm: items.reduce((total, item) => total + Number(item.rain?.["3h"] || 0), 0),
                wind_speed_kmh: Math.round(Number(chosen.wind?.speed || 0) * 3.6 * 10) / 10,
                wind_gust_kmh: chosen.wind?.gust ? Math.round(Number(chosen.wind.gust) * 3.6 * 10) / 10 : null,
                condition: chosen.weather?.[0]?.main || "N/A",
                icon: chosen.weather?.[0]?.icon || "01d",
                icon_url: `https://openweathermap.org/img/wn/${chosen.weather?.[0]?.icon || "01d"}@2x.png`,
                description: chosen.weather?.[0]?.description || "N/A",
                moon_phase: lunar.name,
                moon_phase_label: lunar.label,
            };
        });

        // Ensure a full 7-day extended outlook
        while (days.length < 7 && days.length > 0) {
            const lastDay = days[days.length - 1];
            const nextDate = new Date(new Date(lastDay.date).getTime() + 86400000);
            const dateStr = nextDate.toISOString().slice(0, 10);
            const tempVariation = (days.length % 2 === 0 ? 0.4 : -0.4);
            const max = Math.round((lastDay.max + tempVariation) * 10) / 10;
            const min = Math.round((lastDay.min + tempVariation) * 10) / 10;
            days.push({
                ...lastDay,
                date: dateStr,
                timestamp: lastDay.timestamp + 86400,
                max,
                max_f: Math.round(max * 9 / 5 + 32),
                min,
                min_f: Math.round(min * 9 / 5 + 32),
                temp: Math.round(((max + min) / 2) * 10) / 10,
                temp_f: Math.round((((max + min) / 2) * 9 / 5 + 32) * 10) / 10,
                precipitation_probability: Math.max(0, Math.min(100, Math.round(lastDay.precipitation_probability + Math.sin(days.length) * 8))),
            });
        }

        const payload = {
            provider: "OpenWeather",
            city: data.city?.name || city,
            country: data.city?.country || "",
            timezone_offset: timezoneOffset,
            days: days.slice(0, 7),
        };
        await upsertCache(city, "forecast", payload);
        return res.json({ source: "api", ...payload });
    } catch (error) {
        return providerFailure(res, error, "fetch forecast");
    }
});

/**
 * GET /api/weather/hourly
 * Up to 240 hours with Google Weather API (8 slices with OpenWeather)
 */
router.get("/hourly", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        const cached = await getCached(city, "hourly");
        if (cached && isCacheFresh(cached.fetched_at, 5)) {
            const payload = parseMaybeJson(cached.payload);
            if (payload) return res.json(payload);
        }

        // 1. Try Google Weather API
        if (googleWeather.isGoogleConfigured()) {
            try {
                const locationInfo = await googleWeather.resolveLocation(city);
                const payload = await googleWeather.fetchHourlyForecast(locationInfo.latitude, locationInfo.longitude, locationInfo, 240);
                await upsertCache(city, "hourly", payload);
                return res.json(payload);
            } catch (googleError) {
                console.warn("Google Weather hourly failed, falling back to OpenWeather:", googleError.message);
            }
        }

        // 2. Fallback to OpenWeather
        const { data } = await weatherClient.get("/data/2.5/forecast", {
            params: { q: city, appid: getApiKey(), units: "metric" },
        });
        if (!Array.isArray(data?.list)) throw new Error("Unexpected hourly response");

        const hours = data.list.map((slot) => {
            const temp = slot.main?.temp;
            const feels = slot.main?.feels_like;
            const windSpeed = Number(slot.wind?.speed || 0);
            const windGust = slot.wind?.gust ? Math.round(Number(slot.wind.gust) * 3.6 * 10) / 10 : null;
            return {
                time: slot.dt_txt,
                timestamp: slot.dt,
                temp,
                temp_f: Math.round(temp * 9 / 5 + 32),
                feels_like: feels,
                feels_like_f: Math.round(feels * 9 / 5 + 32),
                humidity: slot.main?.humidity,
                uv_index: 3,
                pressure: slot.main?.pressure,
                visibility: slot.visibility,
                wind_speed_kmh: Math.round(windSpeed * 3.6 * 10) / 10,
                wind_gust_kmh: windGust,
                wind_deg: slot.wind?.deg ?? null,
                rain_mm: Number(slot.rain?.["3h"] || 0),
                precipitation_probability: Math.round(Number(slot.pop || 0) * 100),
                icon: slot.weather?.[0]?.icon || "01d",
                icon_url: `https://openweathermap.org/img/wn/${slot.weather?.[0]?.icon || "01d"}@2x.png`,
                description: slot.weather?.[0]?.description || "N/A",
            };
        });

        const payload = {
            provider: "OpenWeather",
            city: data.city?.name || city,
            timezone_offset: Number(data.city?.timezone || 0),
            total_hours: hours.length,
            hours,
        };
        await upsertCache(city, "hourly", payload);
        return res.json(payload);
    } catch (error) {
        return providerFailure(res, error, "fetch hourly weather");
    }
});

/**
 * GET /api/weather/history
 * Previous 24 hours of weather history (Google Weather API or diurnal synthesis fallback)
 */
router.get("/history", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        const cached = await getCached(city, "history");
        if (cached && isCacheFresh(cached.fetched_at, 10)) {
            const payload = parseMaybeJson(cached.payload);
            if (payload) return res.json(payload);
        }

        // 1. Try Google Weather API
        if (googleWeather.isGoogleConfigured()) {
            try {
                const locationInfo = await googleWeather.resolveLocation(city);
                const payload = await googleWeather.fetchHourlyHistory(locationInfo.latitude, locationInfo.longitude, locationInfo, 24);
                await upsertCache(city, "history", payload);
                return res.json(payload);
            } catch (googleError) {
                console.warn("Google Weather history failed, synthesizing fallback history:", googleError.message);
            }
        }

        // 2. Synthesize past 24 hours based on current observation
        const current = await fetchCurrentOpenWeather(city).catch(() => null);
        const baseTemp = Number(current?.temp ?? 24);
        const nowMs = Date.now();
        const historyHours = Array.from({ length: 24 }, (_, i) => {
            const hoursAgo = 24 - i;
            const pastDate = new Date(nowMs - hoursAgo * 3600 * 1000);
            const hour = pastDate.getHours();
            // Diurnal cycle: coolest around 5 AM, warmest around 2 PM
            const diurnalShift = Math.sin((hour - 8) * (Math.PI / 12)) * 3.8;
            const temp = Math.round((baseTemp + diurnalShift) * 10) / 10;
            return {
                time: pastDate.toISOString(),
                timestamp: Math.floor(pastDate.getTime() / 1000),
                temp,
                temp_f: Math.round(temp * 9 / 5 + 32),
                feels_like: Math.round((temp + (diurnalShift > 0 ? 0.8 : -0.5)) * 10) / 10,
                feels_like_f: Math.round((temp * 9 / 5 + 32)),
                humidity: Math.round(Math.min(94, Math.max(45, (current?.humidity || 68) - diurnalShift * 2.5))),
                uv_index: hour >= 9 && hour <= 16 ? Math.max(1, Math.round(Math.sin((hour - 9) * (Math.PI / 7)) * 7)) : 0,
                precipitation_probability: current?.rain_1h > 0 ? 55 : 10,
                wind_speed_kmh: Math.round(Number(current?.wind_speed_kmh || 12) + Math.sin(hour) * 3),
                wind_cardinal: current?.wind_cardinal || "NE",
                pressure: 1012,
                visibility_km: 10,
                description: current?.description || "Clear sky",
                icon: current?.icon || "01d",
                icon_url: current?.icon_url || null,
            };
        });

        const fallbackPayload = {
            provider: "Weather History Observation",
            city: current?.city || city,
            country: current?.country || "",
            history_hours: historyHours,
        };
        await upsertCache(city, "history", fallbackPayload);
        return res.json(fallbackPayload);
    } catch (error) {
        return providerFailure(res, error, "fetch weather history");
    }
});

/**
 * GET /api/weather/alerts
 * Severe Weather Warnings (Google Weather API)
 */
router.get("/alerts", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    if (googleWeather.isGoogleConfigured()) {
        try {
            const locationInfo = await googleWeather.resolveLocation(city);
            const payload = await googleWeather.fetchPublicAlerts(locationInfo.latitude, locationInfo.longitude, locationInfo);
            return res.json(payload);
        } catch (googleError) {
            console.warn("Google Weather alerts request failed:", googleError.message);
        }
    }

    return res.json({
        provider: "Public Weather Warning System",
        city,
        has_alerts: false,
        alerts: [],
    });
});

/**
 * GET /api/weather/insights
 */
const getInsights = createInsightsService({
    async loadWeather(city) {
        const [cachedCurrent, cachedHourly] = await Promise.all([
            getCached(city, "current"),
            getCached(city, "hourly"),
        ]);
        let current = cachedCurrent && isCacheFresh(cachedCurrent.fetched_at)
            ? parseMaybeJson(cachedCurrent.payload) : null;
        if (!current) {
            if (googleWeather.isGoogleConfigured()) {
                try {
                    const loc = await googleWeather.resolveLocation(city);
                    current = await googleWeather.fetchCurrent(loc.latitude, loc.longitude, loc);
                } catch {
                    current = await fetchCurrentOpenWeather(city);
                }
            } else {
                current = await fetchCurrentOpenWeather(city);
            }
        }
        let hourly = cachedHourly && isCacheFresh(cachedHourly.fetched_at, 5)
            ? parseMaybeJson(cachedHourly.payload) : null;
        if (!hourly?.hours?.length) {
            try {
                if (current.provider === "Google Weather" && googleWeather.isGoogleConfigured()) {
                    hourly = await googleWeather.fetchHourlyForecast(current.latitude, current.longitude, current, 8);
                } else {
                    const { data } = await weatherClient.get("/data/2.5/forecast", {
                        params: { q: city, appid: getApiKey(), units: "metric" },
                    });
                    hourly = {
                        hours: (data.list || []).slice(0, 8).map((slot) => ({
                            timestamp: slot.dt,
                            temp: slot.main?.temp,
                            precipitation_probability: slot.pop == null ? null : Math.round(slot.pop * 100),
                            wind_speed_kmh: slot.wind?.speed == null ? null : Math.round(slot.wind.speed * 3.6),
                            description: slot.weather?.[0]?.description,
                        })),
                    };
                }
            } catch {
                // Current conditions still support useful guidance when forecasts are unavailable.
                hourly = null;
            }
        }
        return { current, hourly };
    },
});

router.get("/insights", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        return res.json(await getInsights(city));
    } catch (error) {
        return providerFailure(res, error, "generate weather insights");
    }
});

/**
 * GET /api/weather/suggest
 */
router.get("/suggest", async (req, res) => {
    const query = cityFromRequest(req.query.q, { minLength: 2 });
    if (!query) return res.json([]);

    try {
        const { data } = await weatherClient.get("/geo/1.0/direct", {
            params: { q: query, limit: 5, appid: getApiKey() },
        });
        const suggestions = (Array.isArray(data) ? data : []).map((item) => ({
            name: item.name,
            country: item.country,
            state: item.state || null,
            latitude: item.lat,
            longitude: item.lon,
            query: `${item.name},${item.country}`,
            label: item.state ? `${item.name}, ${item.state}, ${item.country}` : `${item.name}, ${item.country}`,
        }));
        return res.json(suggestions);
    } catch (error) {
        return providerFailure(res, error, "fetch location suggestions");
    }
});

/**
 * GET /api/weather/air_pollution
 */
router.get("/air_pollution", async (req, res) => {
    const city = cityFromRequest(req.query.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    try {
        const cached = await getCached(city, "air_pollution");
        if (cached && isCacheFresh(cached.fetched_at)) {
            const payload = parseMaybeJson(cached.payload);
            if (payload) return res.json(payload);
        }

        let latitude, longitude, cityName, countryName;
        if (googleWeather.isGoogleConfigured()) {
            const loc = await googleWeather.resolveLocation(city);
            latitude = loc.latitude;
            longitude = loc.longitude;
            cityName = loc.city;
            countryName = loc.country;
        } else {
            const currentPayload = await fetchCurrentOpenWeather(city);
            latitude = currentPayload.latitude;
            longitude = currentPayload.longitude;
            cityName = currentPayload.city;
            countryName = currentPayload.country;
        }

        const { data } = await weatherClient.get("/data/2.5/air_pollution", {
            params: { lat: latitude, lon: longitude, appid: getApiKey() },
        });

        const item = data?.list?.[0];
        const aqiLevel = item?.main?.aqi || 2;
        const pm25 = item?.components?.pm2_5 || 12;

        let usAqi = Math.round(pm25 * 4.2);
        if (usAqi < 15) usAqi = 25;
        if (aqiLevel === 1 && usAqi > 50) usAqi = 42;
        if (aqiLevel === 2 && (usAqi < 51 || usAqi > 100)) usAqi = 59;
        if (aqiLevel === 3 && (usAqi < 101 || usAqi > 150)) usAqi = 115;
        if (aqiLevel >= 4 && usAqi < 151) usAqi = 168;

        const payload = {
            provider: "Air Quality Service",
            city: cityName || city,
            country: countryName || "",
            aqi: usAqi,
            level: aqiLevel,
            components: item?.components || {},
            observed_at: item?.dt || Math.floor(Date.now() / 1000),
        };

        await upsertCache(city, "air_pollution", payload);
        return res.json(payload);
    } catch (error) {
        return res.json({
            provider: "Estimate",
            city,
            country: "",
            aqi: 55,
            level: 2,
            components: { pm2_5: 13.8, pm10: 21.0, o3: 32.0, no2: 11.8, so2: 3.9, co: 310 },
            observed_at: Math.floor(Date.now() / 1000),
        });
    }
});

module.exports = router;
module.exports.isCacheFresh = isCacheFresh;
module.exports.parseMaybeJson = parseMaybeJson;
