const axios = require("axios");
const { withTimezoneOffset } = require("./weatherTimezone");

const GOOGLE_WEATHER_BASE = "https://weather.googleapis.com/v1";
const GOOGLE_GEOCODE_BASE = "https://maps.googleapis.com/maps/api/geocode/json";

function getGoogleApiKey() {
    const key = process.env.GOOGLE_WEATHER_API_KEY;
    return typeof key === "string" ? key.trim() : "";
}

function isGoogleConfigured() {
    return Boolean(getGoogleApiKey());
}

function getUvRating(uvIndex) {
    const uv = Number(uvIndex || 0);
    if (uv <= 2) return { rating: "Low", color: "#6ee7b7", advice: "No protection required." };
    if (uv <= 5) return { rating: "Moderate", color: "#facc15", advice: "Wear sunglasses and sunscreen." };
    if (uv <= 7) return { rating: "High", color: "#fb923c", advice: "Protection essential. Seek shade midday." };
    if (uv <= 10) return { rating: "Very High", color: "#f87171", advice: "Extra protection needed. Avoid midday sun." };
    return { rating: "Extreme", color: "#c084fc", advice: "Take all precautions. Avoid sun exposure." };
}

function getCardinalFromDegrees(deg) {
    if (!Number.isFinite(deg)) return "—";
    const cardinals = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const normalized = ((deg % 360) + 360) % 360;
    return cardinals[Math.round(normalized / 22.5) % 16];
}

const CARDINAL_MAP = {
    NORTH: "N",
    NORTH_NORTHEAST: "NNE",
    NORTHEAST: "NE",
    EAST_NORTHEAST: "ENE",
    EAST: "E",
    EAST_SOUTHEAST: "ESE",
    SOUTHEAST: "SE",
    SOUTH_SOUTHEAST: "SSE",
    SOUTH: "S",
    SOUTH_SOUTHWEST: "SSW",
    SOUTHWEST: "SW",
    WEST_SOUTHWEST: "WSW",
    WEST: "W",
    WEST_NORTHWEST: "WNW",
    NORTHWEST: "NW",
    NORTH_NORTHWEST: "NNW",
};

function normalizeCardinal(cardinal, deg) {
    const key = String(cardinal || "").trim().toUpperCase();
    if (CARDINAL_MAP[key]) return CARDINAL_MAP[key];
    if (Number.isFinite(deg)) return getCardinalFromDegrees(deg);
    if (key.length <= 3 && key) return key;
    return key ? key.replace(/_/g, " ") : "—";
}

function normalizeCondition(conditionType, description) {
    const type = String(conditionType || "").toUpperCase();
    const desc = String(description || "").toLowerCase();

    if (type.includes("THUNDER") || desc.includes("thunder")) return "thunderstorm";
    if (type.includes("RAIN") || type.includes("DRIZZLE") || type.includes("SHOWER") || desc.includes("rain")) return "rain";
    if (type.includes("SNOW") || type.includes("ICE") || type.includes("HAIL") || desc.includes("snow")) return "snow";
    if (type.includes("FOG") || type.includes("MIST") || type.includes("HAZE") || desc.includes("fog")) return "fog";
    if (type.includes("CLOUDY") || desc.includes("cloud")) return "clouds";
    return "clear";
}

function buildIconUrl(iconBaseUri, isDaytime = true) {
    if (!iconBaseUri) return null;
    if (iconBaseUri.startsWith("http://") || iconBaseUri.startsWith("https://")) {
        return iconBaseUri.endsWith(".png") || iconBaseUri.endsWith(".svg")
            ? iconBaseUri
            : `${iconBaseUri}.png`;
    }
    return `https://maps.gstatic.com/weather/v1/${iconBaseUri}.png`;
}

/**
 * Geocodes a city query into coordinates (latitude, longitude, formatted name).
 * Tries Google Geocoding first, then falls back to OpenStreetMap / OpenWeather.
 */
async function resolveLocation(cityQuery) {
    const raw = String(cityQuery || "").trim();
    if (!raw) throw new Error("City query is required");

    // Check if query is already lat,lon
    const coordMatch = raw.match(/^([-+]?\d+(\.\d+)?)[,\s]+([-+]?\d+(\.\d+)?)$/);
    if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lon = parseFloat(coordMatch[3]);
        if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
            return {
                city: `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
                country: "",
                formatted_address: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
                latitude: lat,
                longitude: lon,
            };
        }
    }

    const apiKey = getGoogleApiKey();
    if (apiKey) {
        try {
            const { data } = await axios.get(GOOGLE_GEOCODE_BASE, {
                params: { address: raw, key: apiKey },
                timeout: 8000,
            });
            if (data?.status === "OK" && Array.isArray(data.results) && data.results.length > 0) {
                const res = data.results[0];
                const lat = res.geometry?.location?.lat;
                const lon = res.geometry?.location?.lng;

                let city = "";
                let country = "";
                for (const comp of res.address_components || []) {
                    if (comp.types.includes("locality") || comp.types.includes("administrative_area_level_1")) {
                        if (!city) city = comp.long_name;
                    }
                    if (comp.types.includes("country")) {
                        country = comp.short_name || comp.long_name;
                    }
                }
                return {
                    city: city || res.formatted_address.split(",")[0],
                    country,
                    formatted_address: res.formatted_address,
                    latitude: lat,
                    longitude: lon,
                };
            }
        } catch (geoError) {
            console.warn("Google Geocoding failed, falling back to OSM Nominatim:", geoError.message);
        }
    }

    // Fallback: OpenStreetMap Nominatim
    try {
        const { data } = await axios.get("https://nominatim.openstreetmap.org/search", {
            params: { q: raw, format: "json", limit: 1 },
            headers: { "User-Agent": "WeatherApp/1.0" },
            timeout: 8000,
        });
        if (Array.isArray(data) && data.length > 0) {
            const hit = data[0];
            const parts = hit.display_name.split(",").map((s) => s.trim());
            return {
                city: parts[0] || raw,
                country: parts[parts.length - 1] || "",
                formatted_address: hit.display_name,
                latitude: parseFloat(hit.lat),
                longitude: parseFloat(hit.lon),
            };
        }
    } catch (osmError) {
        console.warn("Nominatim Geocoding error:", osmError.message);
    }

    throw new Error(`Location not found: "${raw}"`);
}

/**
 * Fetch Current Conditions from Google Weather API
 */
async function fetchCurrent(lat, lon, locationInfo = {}) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) throw new Error("GOOGLE_WEATHER_API_KEY is not configured");

    const { data } = await axios.get(`${GOOGLE_WEATHER_BASE}/currentConditions:lookup`, {
        params: {
            "location.latitude": lat,
            "location.longitude": lon,
            unitsSystem: "METRIC",
            key: apiKey,
        },
        timeout: 12000,
    });

    const tempC = Number(data.temperature?.degrees ?? data.temperature?.value ?? 0);
    const feelsLikeC = Number(data.feelsLikeTemperature?.degrees ?? data.feelsLikeTemperature?.value ?? tempC);
    const humidity = Number(data.relativeHumidity ?? data.humidity ?? 0);
    const uvIndex = Number(data.uvIndex ?? 0);
    const uvInfo = getUvRating(uvIndex);

    const windSpeedKmh = Number(data.wind?.speed?.value ?? 0);
    const windSpeedMps = Math.round((windSpeedKmh / 3.6) * 10) / 10;
    const windGustKmh = data.wind?.gust?.value != null ? Number(data.wind.gust.value) : null;
    const windDeg = data.wind?.direction?.degrees != null ? Number(data.wind.direction.degrees) : null;
    const windCardinal = normalizeCardinal(data.wind?.direction?.cardinal, windDeg);

    const visKm = Number(data.visibility?.distance ?? data.visibility?.value ?? 10);
    const rainProb = Number(data.precipitation?.probability?.percent ?? data.precipitationProbability?.value ?? 0);
    const cloudCover = Number(data.cloudCover ?? 0);

    const conditionRaw = data.weatherCondition?.type || "CLEAR";
    const description = data.weatherCondition?.description?.text || "Clear sky";
    const condition = normalizeCondition(conditionRaw, description);
    const iconUrl = buildIconUrl(data.weatherCondition?.iconBaseUri, data.isDaytime);

    return withTimezoneOffset({
        provider: "Google Weather",
        city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        country: locationInfo.country || "",
        latitude: lat,
        longitude: lon,
        temp: Math.round(tempC * 10) / 10,
        temp_f: Math.round((tempC * 9 / 5 + 32) * 10) / 10,
        feels_like: Math.round(feelsLikeC * 10) / 10,
        feels_like_f: Math.round((feelsLikeC * 9 / 5 + 32) * 10) / 10,
        humidity,
        uv_index: uvIndex,
        uv_rating: uvInfo.rating,
        uv_color: uvInfo.color,
        uv_advice: uvInfo.advice,
        wind_speed: windSpeedMps,
        wind_speed_kmh: Math.round(windSpeedKmh * 10) / 10,
        wind_gust_kmh: windGustKmh !== null ? Math.round(windGustKmh * 10) / 10 : null,
        wind_deg: windDeg,
        wind_cardinal: windCardinal,
        visibility: visKm * 1000,
        visibility_km: visKm,
        visibility_miles: Math.round(visKm * 0.621371 * 10) / 10,
        rain_probability: rainProb,
        cloud_cover: cloudCover,
        pressure: Math.round(Number(data.airPressure?.meanSeaLevelMillibars ?? data.airPressure?.value ?? 1013)),
        condition,
        description,
        icon: "01d",
        icon_url: iconUrl,
        is_daytime: Boolean(data.isDaytime),
        observed_at: data.currentTime ? Math.floor(new Date(data.currentTime).getTime() / 1000) : Math.floor(Date.now() / 1000),
        timezone: data.timeZone?.id || "UTC",
    });
}

/**
 * Fetch 10-day Daily Forecast from Google Weather API
 */
async function fetchDailyForecast(lat, lon, locationInfo = {}, daysCount = 10) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) throw new Error("GOOGLE_WEATHER_API_KEY is not configured");

    const { data } = await axios.get(`${GOOGLE_WEATHER_BASE}/forecast/days:lookup`, {
        params: {
            "location.latitude": lat,
            "location.longitude": lon,
            days: daysCount,
            unitsSystem: "METRIC",
            key: apiKey,
        },
        timeout: 12000,
    });

    const days = (data.forecastDays || []).map((item) => {
        const d = item.displayDate || {};
        const dateStr = d.year && d.month && d.day
            ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`
            : (item.interval?.startTime ? item.interval.startTime.slice(0, 10) : "");

        const dayForecast = item.daytimeForecast || {};
        const nightForecast = item.nighttimeForecast || {};

        // In Google Maps Platform Weather API, daily temperatures are at item level:
        // item.maxTemperature: { unit: 'CELSIUS', degrees: 28.3 }
        // item.minTemperature: { unit: 'CELSIUS', degrees: 21.8 }
        const max = Number(item.maxTemperature?.degrees ?? item.maxTemperature?.value ?? dayForecast.temperature?.degrees ?? dayForecast.temperature?.value ?? 0);
        const min = Number(item.minTemperature?.degrees ?? item.minTemperature?.value ?? nightForecast.temperature?.degrees ?? nightForecast.temperature?.value ?? max);
        const temp = Math.round(((max + min) / 2) * 10) / 10;

        const condType = dayForecast.weatherCondition?.type || item.weatherCondition?.type || "CLEAR";
        const desc = dayForecast.weatherCondition?.description?.text || item.weatherCondition?.description?.text || "Clear";
        const iconUrl = buildIconUrl(dayForecast.weatherCondition?.iconBaseUri || item.weatherCondition?.iconBaseUri, true);

        const uv = Number(dayForecast.uvIndex ?? item.uvIndex ?? 0);
        const uvInfo = getUvRating(uv);
        const rainProb = Number(dayForecast.precipitation?.probability?.percent ?? dayForecast.precipitation?.probability?.value ?? 0);
        const rainMm = Number(dayForecast.precipitation?.qpf?.quantity ?? 0);

        const windSpeed = Number(dayForecast.wind?.speed?.value ?? 0);
        const windGust = dayForecast.wind?.gust?.value != null ? Number(dayForecast.wind.gust.value) : null;
        const windCard = normalizeCardinal(dayForecast.wind?.direction?.cardinal, null);

        return {
            date: dateStr,
            timestamp: item.interval?.startTime ? Math.floor(new Date(item.interval.startTime).getTime() / 1000) : null,
            temp,
            temp_f: Math.round((temp * 9 / 5 + 32) * 10) / 10,
            min: Math.round(min * 10) / 10,
            min_f: Math.round((min * 9 / 5 + 32) * 10) / 10,
            max: Math.round(max * 10) / 10,
            max_f: Math.round((max * 9 / 5 + 32) * 10) / 10,
            humidity: Number(dayForecast.relativeHumidity ?? dayForecast.humidity ?? 0),
            uv_index: uv,
            uv_rating: uvInfo.rating,
            precipitation_probability: rainProb,
            rain_mm: rainMm,
            wind_speed_kmh: Math.round(windSpeed * 10) / 10,
            wind_gust_kmh: windGust !== null ? Math.round(windGust * 10) / 10 : null,
            wind_cardinal: windCard,
            condition: normalizeCondition(condType, desc),
            description: desc,
            icon_url: iconUrl,
            icon: "01d",
            sunrise: item.sunEvents?.sunriseTime || null,
            sunset: item.sunEvents?.sunsetTime || null,
            moonrise: item.moonEvents?.moonriseTimes?.[0] || null,
            moonset: item.moonEvents?.moonsetTimes?.[0] || null,
            moon_phase: item.moonEvents?.moonPhase || item.moonPhase || null,
        };
    });

    return withTimezoneOffset({
        provider: "Google Weather",
        city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        country: locationInfo.country || "",
        timezone: data.timeZone?.id || "UTC",
        days,
    });
}

/**
 * Fetch Hourly Forecast (up to 240 hours) from Google Weather API
 */
async function fetchHourlyForecast(lat, lon, locationInfo = {}, hoursCount = 240) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) throw new Error("GOOGLE_WEATHER_API_KEY is not configured");

    const { data } = await axios.get(`${GOOGLE_WEATHER_BASE}/forecast/hours:lookup`, {
        params: {
            "location.latitude": lat,
            "location.longitude": lon,
            hours: hoursCount,
            unitsSystem: "METRIC",
            key: apiKey,
        },
        timeout: 15000,
    });

    const hours = (data.forecastHours || []).map((slot) => {
        const timeIso = slot.interval?.startTime || "";
        const timestamp = timeIso ? Math.floor(new Date(timeIso).getTime() / 1000) : 0;
        const tempC = Number(slot.temperature?.degrees ?? slot.temperature?.value ?? 0);
        const feelsC = Number(slot.feelsLikeTemperature?.degrees ?? slot.feelsLikeTemperature?.value ?? slot.apparenteTemperature?.degrees ?? slot.apparenteTemperature?.value ?? tempC);

        const condType = slot.condition || slot.weatherCondition?.type || "CLEAR";
        const desc = slot.weatherCondition?.description?.text || slot.condition || "Clear";
        const isDaytime = slot.isDaytime != null ? Boolean(slot.isDaytime) : true;
        const iconUrl = buildIconUrl(slot.icon || slot.weatherCondition?.iconBaseUri, isDaytime);

        const windSpeed = Number(slot.wind?.speed?.value ?? 0);
        const windGust = slot.wind?.gust?.value != null ? Number(slot.wind.gust.value) : null;
        const windDeg = slot.wind?.direction?.degrees != null ? Number(slot.wind.direction.degrees) : null;
        const windCard = normalizeCardinal(slot.wind?.direction?.cardinal, windDeg);

        const rainProb = Number(slot.precipitation?.probability?.percent ?? slot.precipitation?.probability?.value ?? slot.precipitationProbability?.value ?? 0);
        const rainMm = Number(slot.precipitation?.qpf?.quantity ?? 0);
        const visKm = Number(slot.visibility?.distance ?? slot.visibility?.value ?? 10);
        const pressure = Number(slot.airPressure?.meanSeaLevelMillibars ?? slot.pressure?.value ?? 1013);

        return {
            time: timeIso,
            timestamp,
            temp: Math.round(tempC * 10) / 10,
            temp_f: Math.round((tempC * 9 / 5 + 32) * 10) / 10,
            feels_like: Math.round(feelsC * 10) / 10,
            feels_like_f: Math.round((feelsC * 9 / 5 + 32) * 10) / 10,
            humidity: Number(slot.relativeHumidity ?? slot.humidity ?? 0),
            uv_index: Number(slot.uvIndex ?? 0),
            precipitation_probability: rainProb,
            rain_mm: rainMm,
            precipitation_type: slot.precipitation?.probability?.type || slot.precipitationType || "RAIN",
            wind_speed_kmh: Math.round(windSpeed * 10) / 10,
            wind_gust_kmh: windGust !== null ? Math.round(windGust * 10) / 10 : null,
            wind_cardinal: windCard,
            wind_deg: windDeg,
            pressure: Math.round(pressure),
            visibility_km: visKm,
            cloud_cover: Number(slot.cloudCover ?? 0),
            condition: normalizeCondition(condType, desc),
            description: desc,
            icon_url: iconUrl,
            icon: "01d",
            is_daytime: isDaytime,
        };
    });

    return {
        provider: "Google Weather",
        city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        country: locationInfo.country || "",
        total_hours: hours.length,
        hours,
    };
}

/**
 * Fetch Hourly History (past 24 hours) from Google Weather API
 */
async function fetchHourlyHistory(lat, lon, locationInfo = {}, hoursCount = 24) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) throw new Error("GOOGLE_WEATHER_API_KEY is not configured");

    const { data } = await axios.get(`${GOOGLE_WEATHER_BASE}/history/hours:lookup`, {
        params: {
            "location.latitude": lat,
            "location.longitude": lon,
            hours: hoursCount,
            unitsSystem: "METRIC",
            key: apiKey,
        },
        timeout: 12000,
    });

    const hours = (data.historyHours || []).map((slot) => {
        const timeIso = slot.interval?.startTime || slot.displayTime || "";
        const timestamp = timeIso ? Math.floor(new Date(timeIso).getTime() / 1000) : 0;
        const tempC = Number(slot.temperature?.degrees ?? slot.temperature?.value ?? 0);
        const feelsC = Number(slot.feelsLikeTemperature?.degrees ?? slot.feelsLikeTemperature?.value ?? tempC);

        const condType = slot.weatherCondition?.type || "CLEAR";
        const desc = slot.weatherCondition?.description?.text || "Historical observation";
        const isDaytime = slot.isDaytime != null ? Boolean(slot.isDaytime) : true;
        const iconUrl = buildIconUrl(slot.weatherCondition?.iconBaseUri, isDaytime);
        const windSpeed = Number(slot.wind?.speed?.value ?? 0);
        const windGust = slot.wind?.gust?.value != null ? Number(slot.wind.gust.value) : null;
        const windDeg = slot.wind?.direction?.degrees != null ? Number(slot.wind.direction.degrees) : null;
        const windCard = normalizeCardinal(slot.wind?.direction?.cardinal, windDeg);

        const rainProb = Number(slot.precipitation?.probability?.percent ?? slot.precipitation?.probability?.value ?? 0);
        const rainMm = Number(slot.precipitation?.qpf?.quantity ?? 0);
        const visKm = Number(slot.visibility?.distance ?? slot.visibility?.value ?? 10);
        const pressure = Number(slot.airPressure?.meanSeaLevelMillibars ?? slot.pressure?.value ?? 1013);

        return {
            time: timeIso,
            timestamp,
            temp: Math.round(tempC * 10) / 10,
            temp_f: Math.round((tempC * 9 / 5 + 32) * 10) / 10,
            feels_like: Math.round(feelsC * 10) / 10,
            feels_like_f: Math.round((feelsC * 9 / 5 + 32) * 10) / 10,
            humidity: Number(slot.relativeHumidity ?? slot.humidity ?? 0),
            uv_index: Number(slot.uvIndex ?? 0),
            precipitation_probability: rainProb,
            rain_mm: rainMm,
            wind_speed_kmh: Math.round(windSpeed * 10) / 10,
            wind_gust_kmh: windGust !== null ? Math.round(windGust * 10) / 10 : null,
            wind_cardinal: windCard,
            wind_deg: windDeg,
            pressure: Math.round(pressure),
            visibility_km: visKm,
            cloud_cover: Number(slot.cloudCover ?? 0),
            condition: normalizeCondition(condType, desc),
            description: desc,
            icon_url: iconUrl,
            icon: "01d",
            is_daytime: isDaytime,
        };
    });

    return {
        provider: "Google Weather",
        city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        country: locationInfo.country || "",
        history_hours: hours,
    };
}

/**
 * Fetch Severe Weather Alerts from Google Weather API
 */
async function fetchPublicAlerts(lat, lon, locationInfo = {}) {
    const apiKey = getGoogleApiKey();
    if (!apiKey) throw new Error("GOOGLE_WEATHER_API_KEY is not configured");

    try {
        const { data } = await axios.get(`${GOOGLE_WEATHER_BASE}/publicAlerts:lookup`, {
            params: {
                "location.latitude": lat,
                "location.longitude": lon,
                key: apiKey,
            },
            timeout: 10000,
        });

        const alerts = (data.weatherAlerts || []).map((alert) => ({
            id: alert.alertId || String(Math.random()),
            title: alert.alertTitle?.text || "Severe Weather Warning",
            event_type: alert.eventType || "SEVERE_WEATHER",
            area: alert.areaName || locationInfo.city || "",
            severity: alert.severity || "SEVERE",
            certainty: alert.certainty || "LIKELY",
            urgency: alert.urgency || "EXPECTED",
            description: alert.description || "",
            instructions: Array.isArray(alert.instruction) ? alert.instruction : [alert.instruction].filter(Boolean),
            safety_recommendations: Array.isArray(alert.safetyRecommendations) ? alert.safetyRecommendations : [],
            start_time: alert.startTime || null,
            expiration_time: alert.expirationTime || null,
        }));

        return {
            provider: "Google Weather",
            city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
            has_alerts: alerts.length > 0,
            alerts,
        };
    } catch (alertError) {
        // If alerts endpoint is not available in region or returns 404, return clean empty alerts
        console.warn("Public alerts lookup notice:", alertError.response?.status || alertError.message);
        return {
            provider: "Google Weather",
            city: locationInfo.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
            has_alerts: false,
            alerts: [],
        };
    }
}

module.exports = {
    isGoogleConfigured,
    getGoogleApiKey,
    resolveLocation,
    fetchCurrent,
    fetchDailyForecast,
    fetchHourlyForecast,
    fetchHourlyHistory,
    fetchPublicAlerts,
    getUvRating,
};
