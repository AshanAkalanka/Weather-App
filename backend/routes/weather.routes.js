const router = require("express").Router();
const axios = require("axios");
const pool = require("../db");

function isCacheFresh(fetchedAt, minutes) {
    const fetched = new Date(fetchedAt).getTime();
    const now = Date.now();
    return now - fetched < minutes * 60 * 1000;
}

function parseMaybeJson(value) {
    if (value === null || value === undefined) return null;
    if (typeof value === "object") return value; // already parsed by mysql2
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

async function getCached(city, type) {
    const [rows] = await pool.query(
        "SELECT payload, fetched_at FROM weather_cache WHERE city=? AND type=?",
        [city.toLowerCase(), type]
    );
    if (rows.length === 0) return null;
    return rows[0];
}

async function upsertCache(city, type, payload) {
    await pool.query(
        `INSERT INTO weather_cache (city, type, payload)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE payload=VALUES(payload), fetched_at=CURRENT_TIMESTAMP`,
        [city.toLowerCase(), type, JSON.stringify(payload)]
    );
}

// GET /api/weather/current?city=name
router.get("/current", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        if (!city) return res.status(400).json({ message: "city is required" });

        const cacheMinutes = Number(process.env.CACHE_MINUTES || 10);
        const cached = await getCached(city, "current");

        if (cached && isCacheFresh(cached.fetched_at, cacheMinutes)) {
            const cachedPayload = parseMaybeJson(cached.payload);
            if (cachedPayload) return res.json({ source: "cache", ...cachedPayload });
        }

        const apiKey = process.env.OPENWEATHER_API_KEY;
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
            city
        )}&appid=${apiKey}&units=metric`;

        const r = await axios.get(url);
        const d = r.data;

        const payload = {
            city: d.name,
            country: d.sys.country,
            temp: d.main.temp,
            feels_like: d.main.feels_like,
            humidity: d.main.humidity,
            pressure: d.main.pressure,
            wind_speed: d.wind.speed,
            condition: d.weather?.[0]?.main || "N/A",
            description: d.weather?.[0]?.description || "N/A",
            icon: d.weather?.[0]?.icon || "01d",
            sunrise: d.sys.sunrise,
            sunset: d.sys.sunset,
        };

        await upsertCache(city, "current", payload);
        return res.json({ source: "api", ...payload });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch current weather",
            error: err.response?.data || err.message,
        });
    }
});

// GET /api/weather/forecast?city=name
router.get("/forecast", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        if (!city) return res.status(400).json({ message: "city is required" });

        const cacheMinutes = Number(process.env.CACHE_MINUTES || 10);
        const cached = await getCached(city, "forecast");

        if (cached && isCacheFresh(cached.fetched_at, cacheMinutes)) {
            const cachedPayload = parseMaybeJson(cached.payload);
            if (cachedPayload) return res.json({ source: "cache", ...cachedPayload });
        }

        const apiKey = process.env.OPENWEATHER_API_KEY;
        const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
            city
        )}&appid=${apiKey}&units=metric`;

        const r = await axios.get(url);
        const d = r.data;

        if (!d || !Array.isArray(d.list)) {
            return res.status(502).json({
                message: "Forecast API returned unexpected response",
                error: d,
            });
        }

        // OpenWeather "forecast" is 3-hour intervals; we'll pick one per day (12:00) if possible.
        const daily = [];
        const byDate = new Map();

        for (const item of d.list) {
            const dtTxt = item.dt_txt; // "YYYY-MM-DD HH:mm:ss"
            const date = dtTxt.split(" ")[0];
            if (!byDate.has(date)) byDate.set(date, []);
            byDate.get(date).push(item);
        }

        for (const [date, items] of byDate.entries()) {
            const chosen =
                items.find((x) => x.dt_txt.includes("12:00:00")) ||
                items[Math.floor(items.length / 2)];

            daily.push({
                date,
                temp: chosen.main.temp,
                min: Math.min(...items.map((x) => x.main.temp_min)),
                max: Math.max(...items.map((x) => x.main.temp_max)),
                humidity: chosen.main.humidity,
                condition: chosen.weather?.[0]?.main || "N/A",
                icon: chosen.weather?.[0]?.icon || "01d",
                description: chosen.weather?.[0]?.description || "N/A",
            });
        }

        const payload = {
            city: d.city?.name || city,
            country: d.city?.country || "",
            days: daily.slice(0, 5),
        };

        await upsertCache(city, "forecast", payload);
        return res.json({ source: "api", ...payload });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch forecast",
            error: err.response?.data || err.message,
        });
    }
});

// GET /api/weather/insights?city=name
router.get("/insights", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        if (!city) return res.status(400).json({ message: "city is required" });

        // reuse current endpoint logic via cache/db directly
        const cached = await getCached(city, "current");
        let current = cached ? parseMaybeJson(cached.payload) : null;

        if (!current) {
            // fallback fetch current quickly
            const apiKey = process.env.OPENWEATHER_API_KEY;
            const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
                city
            )}&appid=${apiKey}&units=metric`;

            const r = await axios.get(url);
            const d = r.data;

            current = {
                city: d.name,
                temp: d.main.temp,
                humidity: d.main.humidity,
                wind_speed: d.wind.speed,
                condition: d.weather?.[0]?.main || "N/A",
                description: d.weather?.[0]?.description || "N/A",
            };
        }

        const tips = [];
        const t = Number(current.temp);
        const hum = Number(current.humidity);
        const wind = Number(current.wind_speed);
        const cond = (current.condition || "").toLowerCase();

        // weather based tips
        if (cond.includes("rain") || cond.includes("drizzle") || cond.includes("thunder")) {
            tips.push("Carry an umbrella or raincoat. Roads may be slippery.");
        } else {
            tips.push("Low rain chance. Good for outdoor plans.");
        }

        if (t >= 30) tips.push("It’s hot. Drink water and avoid direct sun in the afternoon.");
        else if (t <= 20) tips.push("It may feel cool. Consider a light jacket.");

        if (hum >= 80) tips.push("High humidity. You may feel sticky; wear breathable clothes.");
        if (wind >= 8) tips.push("Windy conditions. Secure loose items and be careful on bikes.");

        const outfit =
            cond.includes("rain") || cond.includes("thunder")
                ? "Outfit: quick-dry clothes + waterproof shoes."
                : t >= 30
                    ? "Outfit: light t-shirt + shorts, sunglasses."
                    : "Outfit: t-shirt + light hoodie.";

        const summary = `${current.city}: ${current.description}. Temp ${t}°C, humidity ${hum}%.`;

        return res.json({
            city: current.city,
            summary,
            outfit,
            tips: tips.slice(0, 4),
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to generate insights",
            error: err.response?.data || err.message,
        });
    }
});

// GET /api/weather/suggest?q=partial_city_name
router.get("/suggest", async (req, res) => {
    try {
        const q = (req.query.q || "").trim();
        if (!q || q.length < 1) return res.json([]);

        const apiKey = process.env.OPENWEATHER_API_KEY;
        const url = `http://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=5&appid=${apiKey}`;

        const r = await axios.get(url);
        const suggestions = (r.data || []).map((item) => ({
            name: item.name,
            country: item.country,
            state: item.state || null,
            label: item.state
                ? `${item.name}, ${item.state}, ${item.country}`
                : `${item.name}, ${item.country}`,
        }));

        return res.json(suggestions);
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch suggestions",
            error: err.response?.data || err.message,
        });
    }
});

// GET /api/weather/hourly?city=name  — next 24 h in 3-h steps
router.get("/hourly", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        if (!city) return res.status(400).json({ message: "city is required" });

        const cacheMinutes = 5;
        const cached = await getCached(city, "hourly");
        if (cached && isCacheFresh(cached.fetched_at, cacheMinutes)) {
            const p = parseMaybeJson(cached.payload);
            if (p) return res.json(p);
        }

        const apiKey = process.env.OPENWEATHER_API_KEY;
        const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`;
        const { data: d } = await axios.get(url);

        // All 40 slots = 5 days of 3-hour intervals
        const hours = d.list.slice(0, 40).map((slot) => ({
            time: slot.dt_txt,
            temp: slot.main.temp,
            humidity: slot.main.humidity,
            icon: slot.weather[0].icon,
            description: slot.weather[0].description,
        }));

        const payload = { city: d.city?.name || city, hours };
        await upsertCache(city, "hourly", payload);
        return res.json(payload);
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch hourly weather",
            error: err.response?.data || err.message,
        });
    }
});

// GET /api/weather/coords?city=name — returns { lat, lon } for map centering
router.get("/coords", async (req, res) => {
    try {
        const city = (req.query.city || "").trim();
        if (!city) return res.status(400).json({ message: "city is required" });

        const cacheMinutes = Number(process.env.CACHE_MINUTES || 10);
        const cached = await getCached(city, "coords");
        if (cached && isCacheFresh(cached.fetched_at, cacheMinutes)) {
            const p = parseMaybeJson(cached.payload);
            if (p) return res.json(p);
        }

        const apiKey = process.env.OPENWEATHER_API_KEY;
        const url = `http://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${apiKey}`;
        const { data } = await axios.get(url);
        if (!data || data.length === 0) return res.status(404).json({ message: "City not found" });

        const payload = { lat: data[0].lat, lon: data[0].lon, name: data[0].name };
        await upsertCache(city, "coords", payload);
        return res.json(payload);
    } catch (err) {
        return res.status(500).json({ message: "Failed to fetch coordinates", error: err.response?.data || err.message });
    }
});

// GET /api/weather/map-key — safely exposes OWM key for tile loading
router.get("/map-key", (_req, res) => {
    res.json({ apiKey: process.env.OPENWEATHER_API_KEY });
});

module.exports = router;
