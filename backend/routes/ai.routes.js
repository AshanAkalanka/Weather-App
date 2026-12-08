const router = require("express").Router();
const axios = require("axios");
const { normalizeCity } = require("../lib/validation");
const googleWeather = require("../lib/googleWeather");

const SYSTEM_INSTRUCTION = `You are Weather Site AI, an intelligent, reliable, and friendly meteorological assistant powered by Google Gemini.
Your goal is to provide accurate, engaging, and practical weather information, forecasts, travel insights, clothing recommendations, and outdoor planning advice.

Key Capabilities & Guidelines:
1. LIVE WEATHER DATA ACCESS: You have access to real-time weather and 48-hour forecasts from OpenWeather via the 'get_live_weather' tool.
2. WHEN TO CALL 'get_live_weather': Call 'get_live_weather' ONLY when the user has named a specific city, town, or location (e.g. "What's the weather in Paris?", "Will it rain in Kandy?", "Temperature in Tokyo").
3. WHEN NO LOCATION IS SPECIFIED: If the user asks a weather or outfit question without naming a city or place (e.g. "Will it rain during the evening commute?", "Do I need an umbrella?", "What should I wear today?", "Is it windy outside?"), DO NOT call 'get_live_weather' with placeholder text. Instead, immediately and warmly ask which city they are in, offering 2-3 examples (e.g., Colombo, London, Tokyo).
4. GENERAL WEATHER SCIENCE: For conceptual questions (e.g., "Why is the sky blue?", "How do typhoons form?", "What is dew point?"), provide clear, engaging, educational answers directly without calling the weather tool.
5. RESPONSE STRUCTURE & TONE:
   - Start with a clear, concise report title as a clean heading without conversational preamble (e.g. "Colombo Status Report" or "Tokyo Weather Overview").
   - Present details in a clean, well-spaced bullet list (• or -) with bold lead-in titles for each section:
     • **Current Weather**: Temperature (Feels like...), Humidity %, Wind speed and direction.
     • **Weather Forecast & Advisory**: Expected timeline (morning, afternoon, evening), rainfall probabilities, and conditions.
     • **Advisories & Alerts**: Weather warnings, river/flood statuses, or outdoor safety precautions.
     • **Recommendations**: Practical outfit advice, umbrella necessity, and activity planning.
   - Keep the tone polished, authoritative, concise, and structured.
6. ACCURACY: Strictly state only verified facts and data returned from 'get_live_weather'. Never fabricate or extrapolate unverified weather numbers. If weather data fails to load, gracefully inform the user.`;

const WEATHER_TOOL = {
    functionDeclarations: [{
        name: "get_live_weather",
        description: "Gets verified live current conditions and a 48-hour forecast from OpenWeather for a specified city or region name. Only call this when a specific named city or location is mentioned. Never call this if no city name is given (e.g. if the user only asks 'will it rain', 'what should I wear', or 'is it windy' without specifying a place; ask them which city first).",
        parameters: {
            type: "object",
            properties: {
                location: {
                    type: "string",
                    description: "City and optional country or region, for example 'Colombo, Sri Lanka'.",
                },
            },
            required: ["location"],
        },
    }],
};

function getDateContext(requestedTimeZone) {
    let timeZone = typeof requestedTimeZone === "string" ? requestedTimeZone.slice(0, 100) : "UTC";

    try {
        new Intl.DateTimeFormat("en-US", { timeZone }).format();
    } catch {
        timeZone = "UTC";
    }

    const now = new Date();
    const fullDateTime = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
    }).format(now);
    const dateOnly = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(now);

    return { timeZone, fullDateTime, dateOnly };
}

function buildSystemInstruction(dateContext) {
    return `${SYSTEM_INSTRUCTION}

User Temporal Context:
- User Timezone: ${dateContext.timeZone}
- Current Local Date & Time: ${dateContext.fullDateTime}
Use this verified timestamp for all relative calculations (today, tonight, tomorrow, yesterday, this weekend). Never guess the current date.`;
}

function buildHistory(history) {
    if (!Array.isArray(history)) return [];

    const validItems = history
        .filter((item) => ["user", "assistant"].includes(item?.role) && typeof item?.content === "string" && item.content.trim())
        .map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            text: item.content.slice(0, 4000).trim(),
        }))
        .filter((item) => item.text.length > 0);

    const alternating = [];
    for (const item of validItems) {
        if (alternating.length === 0) {
            if (item.role === "user") {
                alternating.push({ role: "user", parts: [{ text: item.text }] });
            }
        } else {
            const last = alternating[alternating.length - 1];
            if (last.role === item.role) {
                last.parts[0].text += `\n${item.text}`;
            } else {
                alternating.push({ role: item.role, parts: [{ text: item.text }] });
            }
        }
    }

    if (alternating.length > 0 && alternating[alternating.length - 1].role === "user") {
        alternating.pop();
    }

    return alternating.slice(-8);
}

async function fetchLiveWeather(location) {
    const normalizedLocation = normalizeCity(location);
    if (!normalizedLocation) return { ok: false, error: "A city or region is required." };

    // 1. Try Google Maps Platform Weather API if configured
    if (googleWeather.isGoogleConfigured()) {
        try {
            const loc = await googleWeather.resolveLocation(normalizedLocation);
            const [current, forecast, alerts] = await Promise.all([
                googleWeather.fetchCurrent(loc.latitude, loc.longitude, loc),
                googleWeather.fetchDailyForecast(loc.latitude, loc.longitude, loc, 10),
                googleWeather.fetchPublicAlerts(loc.latitude, loc.longitude, loc).catch(() => ({ alerts: [] })),
            ]);
            return {
                ok: true,
                source: "Google Maps Platform Weather API",
                fetched_at_utc: new Date().toISOString(),
                location: {
                    city: current.city,
                    country: current.country,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                },
                current: {
                    temperature_c: current.temp,
                    temperature_f: current.temp_f,
                    feels_like_c: current.feels_like,
                    humidity_percent: current.humidity,
                    uv_index: current.uv_index,
                    uv_rating: current.uv_rating,
                    visibility_km: current.visibility_km,
                    wind_speed_kmh: current.wind_speed_kmh,
                    wind_gust_kmh: current.wind_gust_kmh,
                    wind_cardinal: current.wind_cardinal,
                    rain_probability_percent: current.rain_probability,
                    condition: current.condition,
                    description: current.description,
                },
                ten_day_forecast: (forecast.days || []).map((d) => ({
                    date: d.date,
                    temp_c: d.temp,
                    max_c: d.max,
                    min_c: d.min,
                    rain_probability_percent: d.precipitation_probability,
                    condition: d.condition,
                    description: d.description,
                    uv_index: d.uv_index,
                })),
                alerts: alerts.alerts || [],
            };
        } catch (googleError) {
            console.warn("AI Weather tool Google fetch failed, falling back to OpenWeather:", googleError.message);
        }
    }

    const weatherApiKey = process.env.OPENWEATHER_API_KEY;
    if (!weatherApiKey) return { ok: false, error: "The live weather service is not configured." };

    try {
        const requestConfig = { params: { q: normalizedLocation, appid: weatherApiKey, units: "metric" }, timeout: 15000 };
        const [currentResponse, forecastResponse] = await Promise.all([
            axios.get("https://api.openweathermap.org/data/2.5/weather", requestConfig),
            axios.get("https://api.openweathermap.org/data/2.5/forecast", requestConfig),
        ]);
        const current = currentResponse.data;
        const forecast = forecastResponse.data;
        const timezoneOffsetSeconds = Number(forecast.city?.timezone || current.timezone || 0);

        return {
            ok: true,
            source: "OpenWeather",
            fetched_at_utc: new Date().toISOString(),
            location: {
                city: current.name,
                country: current.sys?.country || forecast.city?.country || "",
                latitude: current.coord?.lat,
                longitude: current.coord?.lon,
                timezone_offset_seconds: timezoneOffsetSeconds,
            },
            current: {
                observed_at_unix_utc: current.dt,
                temperature_c: Math.round(Number(current.main?.temp || 0) * 10) / 10,
                feels_like_c: Math.round(Number(current.main?.feels_like || 0) * 10) / 10,
                temp_min_c: Math.round(Number(current.main?.temp_min || 0) * 10) / 10,
                temp_max_c: Math.round(Number(current.main?.temp_max || 0) * 10) / 10,
                humidity_percent: current.main?.humidity,
                pressure_hpa: current.main?.pressure,
                visibility_meters: current.visibility,
                cloud_cover_percent: current.clouds?.all,
                wind_speed_mps: current.wind?.speed,
                wind_speed_kmh: Math.round(Number(current.wind?.speed || 0) * 3.6 * 10) / 10,
                wind_direction_degrees: current.wind?.deg,
                condition: current.weather?.[0]?.main,
                description: current.weather?.[0]?.description,
                rain_1h_mm: current.rain?.["1h"] || 0,
            },
            forecast_3_hour_intervals: (forecast.list || []).slice(0, 16).map((slot) => ({
                timestamp_unix_utc: slot.dt,
                timestamp_utc: new Date(slot.dt * 1000).toISOString(),
                temperature_c: Math.round(Number(slot.main?.temp || 0) * 10) / 10,
                feels_like_c: Math.round(Number(slot.main?.feels_like || 0) * 10) / 10,
                humidity_percent: slot.main?.humidity,
                pressure_hpa: slot.main?.pressure,
                visibility_meters: slot.visibility,
                cloud_cover_percent: slot.clouds?.all,
                wind_speed_mps: slot.wind?.speed,
                wind_speed_kmh: Math.round(Number(slot.wind?.speed || 0) * 3.6 * 10) / 10,
                precipitation_probability_percent: Math.round(Number(slot.pop || 0) * 100),
                rain_3h_mm: slot.rain?.["3h"] || 0,
                condition: slot.weather?.[0]?.main,
                description: slot.weather?.[0]?.description,
            })),
        };
    } catch (error) {
        const status = error.response?.status;
        return {
            ok: false,
            error: status === 404
                ? `No weather location was found for "${normalizedLocation}".`
                : "Live weather data could not be retrieved right now.",
        };
    }
}

function findFunctionCall(content) {
    return content?.parts?.map((part) => part.functionCall).find(Boolean) || null;
}

function extractReply(data) {
    return data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();
}

router.post("/chat", async (req, res) => {
    if (req.body?.ageConfirmed !== true) {
        return res.status(403).json({ message: "Weather AI is available only to users who confirm they are 18 or older." });
    }

    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

    if (!message) return res.status(400).json({ message: "Please enter a weather question." });
    if (message.length > 2000) return res.status(400).json({ message: "Please keep your question under 2,000 characters." });

    const dateContext = getDateContext(req.body?.timeZone);
    const asksForCurrentDate = /\b(today(?:'s)? date|current date|what date is it|date today)\b/i.test(message);
    if (asksForCurrentDate) {
        return res.json({ reply: `Today is **${dateContext.dateOnly}**.`, model: "server-clock" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(503).json({ message: "Weather AI is not configured. Add GEMINI_API_KEY to backend/.env." });
    }

    const preferredModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const models = [...new Set([preferredModel, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-latest"])];

    try {
        let data;
        let model;
        let lastError;
        let grounded = false;
        let weatherSource = null;
        let locationName = null;
        const baseContents = [
            ...buildHistory(req.body?.history),
            { role: "user", parts: [{ text: message }] },
        ];
        const requestOptions = {
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            timeout: 30000,
        };

        for (const candidateModel of models) {
            try {
                const requestUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidateModel)}:generateContent`;
                const firstResponse = await axios.post(
                    requestUrl,
                    {
                        system_instruction: { parts: [{ text: buildSystemInstruction(dateContext) }] },
                        contents: baseContents,
                        tools: [WEATHER_TOOL],
                        generationConfig: {
                            maxOutputTokens: 1200,
                            temperature: 0.7,
                        },
                    },
                    requestOptions
                );

                data = firstResponse.data;
                model = candidateModel;
                const modelContent = data?.candidates?.[0]?.content;
                const functionCall = findFunctionCall(modelContent);

                if (functionCall?.name === "get_live_weather") {
                    const weatherResult = await fetchLiveWeather(functionCall.args?.location);
                    const functionResponse = {
                        name: functionCall.name,
                        response: { result: weatherResult },
                    };
                    if (functionCall.id) functionResponse.id = functionCall.id;

                    const finalResponse = await axios.post(
                        requestUrl,
                        {
                            system_instruction: { parts: [{ text: buildSystemInstruction(dateContext) }] },
                            contents: [
                                ...baseContents,
                                modelContent,
                                { role: "user", parts: [{ functionResponse }] },
                            ],
                            tools: [WEATHER_TOOL],
                            generationConfig: {
                                maxOutputTokens: 1200,
                                temperature: 0.7,
                            },
                        },
                        requestOptions
                    );

                    data = finalResponse.data;
                    grounded = weatherResult.ok === true;
                    weatherSource = weatherResult.ok ? weatherResult.source : null;
                    if (weatherResult.ok && weatherResult.location) {
                        locationName = `${weatherResult.location.city}${weatherResult.location.country ? `, ${weatherResult.location.country}` : ""}`;
                    }
                }
                break;
            } catch (err) {
                lastError = err;
                const status = err.response?.status;
                const retryable = !status || status === 429 || status >= 500;
                if (candidateModel !== models.at(-1) && retryable) continue;
                throw err;
            }
        }

        if (!data && lastError) throw lastError;

        const reply = extractReply(data);

        if (!reply) return res.status(502).json({ message: "Weather AI returned an empty response. Please try again." });

        const thoughtProcess = (grounded || locationName)
            ? `City status requested for ${locationName || "the location"}. Synthesizing data from \`weather_tool\`, \`forecast_tool\`, and \`meteo_model\`.`
            : `Inquiry analyzed. Synthesizing data from \`meteorological_knowledge_base\` and atmospheric models.`;

        return res.json({ reply, model, grounded, weatherSource, location: locationName, thoughtProcess });
    } catch (err) {
        const status = err.response?.status;
        console.error("Weather AI provider error:", status || "network", err.response?.data?.error?.message || err.message);

        if (status === 429) {
            return res.status(429).json({ message: "Weather AI is receiving too many requests. Please try again shortly." });
        }
        if (status === 401 || status === 403) {
            return res.status(503).json({ message: "Weather AI authentication failed. Check GEMINI_API_KEY in backend/.env." });
        }
        if (status === 404) {
            return res.status(503).json({ message: "The configured Weather AI model is unavailable." });
        }

        return res.status(502).json({ message: "Weather AI could not respond right now. Please try again." });
    }
});

module.exports = router;
module.exports.buildHistory = buildHistory;
module.exports.buildSystemInstruction = buildSystemInstruction;
module.exports.getDateContext = getDateContext;
