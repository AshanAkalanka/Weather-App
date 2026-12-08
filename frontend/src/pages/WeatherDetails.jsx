import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, CloudRain, Droplets, Eye, Star, Sun, Thermometer, Wind } from "lucide-react";
import { api } from "../api/client";
import AiInsights from "../components/AiInsights";
import ExpectedRainfall from "../components/ExpectedRainfall";
import ForecastCards from "../components/ForecastCards";
import HourlyWeather from "../components/HourlyWeather";
import MoonPhaseCard from "../components/MoonPhaseCard";
import AqiPollenCard from "../components/AqiPollenCard";
import SunMoon from "../components/SunMoon";
import WeatherAlerts from "../components/WeatherAlerts";
import WeatherHistory from "../components/WeatherHistory";
import WeatherLocationMap from "../components/WeatherLocationMap";
import WeatherMetrics from "../components/WeatherMetrics";
import WeatherSky from "../components/WeatherSky";
import WeatherConditionIcon from "../components/WeatherConditionIcon";
import useWeatherSky from "../hooks/useWeatherSky";
import { formatCardinalDirection } from "../lib/windUtils";

function formatObservation(current) {
    if (!current?.observed_at) return "Live observation";
    return new Date((Number(current.observed_at) + Number(current.timezone_offset || 0)) * 1000)
        .toLocaleString("en-US", {
            timeZone: "UTC",
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        });
}

export default function WeatherDetails() {
    const [searchParams] = useSearchParams();
    const city = searchParams.get("city")?.trim() || "";
    const [current, setCurrent] = useState(null);
    const [forecast, setForecast] = useState(null);
    const [hourly, setHourly] = useState(null);
    const [history, setHistory] = useState(null);
    const [alerts, setAlerts] = useState([]);
    const [insights, setInsights] = useState(null);
    const [insightsLoading, setInsightsLoading] = useState(false);
    const [airQuality, setAirQuality] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [favoriteStatus, setFavoriteStatus] = useState("idle");
    const [selectedDayIndex, setSelectedDayIndex] = useState(0);

    // Temperature unit preference (Celsius or Fahrenheit)
    const [unit, setUnitState] = useState(() => {
        if (typeof window !== "undefined") {
            return localStorage.getItem("weather_temp_unit") || "C";
        }
        return "C";
    });

    const setUnit = (newUnit) => {
        setUnitState(newUnit);
        if (typeof window !== "undefined") {
            localStorage.setItem("weather_temp_unit", newUnit);
        }
    };

    const sky = useWeatherSky(loading || error ? null : current);

    useEffect(() => {
        let active = true;

        async function loadWeather() {
            if (!city) {
                setError("Choose a city from the dashboard first.");
                setLoading(false);
                return;
            }

            setLoading(true);
            setError("");
            setFavoriteStatus("idle");
            setSelectedDayIndex(0);
            setInsights(null);
            setInsightsLoading(true);
            // AI generation must not hold up the rest of the weather dashboard.
            api.get("/weather/insights", { params: { city }, timeout: 45000 })
                .then((response) => { if (active) setInsights(response.data); })
                .catch(() => { /* The rest of the dashboard remains available. */ })
                .finally(() => { if (active) setInsightsLoading(false); });
            try {
                const [
                    currentResponse,
                    forecastResponse,
                    hourlyResponse,
                    historyResponse,
                    alertsResponse,
                    airResponse,
                ] = await Promise.all([
                    api.get("/weather/current", { params: { city } }),
                    api.get("/weather/forecast", { params: { city } }),
                    api.get("/weather/hourly", { params: { city } }),
                    api.get("/weather/history", { params: { city } }).catch(() => null),
                    api.get("/weather/alerts", { params: { city } }).catch(() => null),
                    api.get("/weather/air_pollution", { params: { city } }).catch(() => null),
                ]);

                if (!active) return;
                const cur = currentResponse.data;
                setCurrent(cur);
                if (cur?.city && typeof window !== "undefined") {
                    localStorage.setItem("weather_last_city", cur.city);
                }
                setForecast(forecastResponse.data);
                setHourly(hourlyResponse.data);
                setHistory(historyResponse?.data || null);
                setAlerts(alertsResponse?.data?.alerts || cur?.alerts || []);
                setAirQuality(airResponse?.data || null);
            } catch (requestError) {
                if (active) {
                    setError(requestError.response?.data?.message || "Weather data is unavailable right now.");
                }
            } finally {
                if (active) setLoading(false);
            }
        }

        loadWeather();
        return () => { active = false; };
    }, [city]);

    const conditionTone = sky.condition;
    const todayForecast = forecast?.days?.[0] || null;
    const selectedDay = forecast?.days?.[selectedDayIndex] || todayForecast;
    const favoriteLabel = favoriteStatus === "saving" ? "Saving…"
        : favoriteStatus === "saved" ? "Saved"
            : favoriteStatus === "error" ? "Try again" : "Add to favourites";

    const addFavourite = async () => {
        if (!current || favoriteStatus === "saving" || favoriteStatus === "saved") return;
        setFavoriteStatus("saving");
        try {
            await api.post("/favorites", {
                city: [current.city, current.country].filter(Boolean).join(","),
            });
            setFavoriteStatus("saved");
        } catch {
            setFavoriteStatus("error");
        }
    };

    return (
        <div className="weather-portal weather-details sky-page" data-sky={sky.phase} data-weather={conditionTone}>
            <WeatherSky phase={sky.phase} condition={conditionTone} />
            <section className="portal-shell portal-shell-page weather-details-shell">
                <div className="portal-workspace">
                    <main className="portal-content pt-4">
                        {loading && <LoadingState city={city} />}

                        {!loading && error && (
                            <section className="weather-details-message" role="alert">
                                <span>Weather unavailable</span>
                                <h1>{error}</h1>
                                <Link to="/">Search another city</Link>
                            </section>
                        )}

                        {!loading && !error && current && (
                            <div className="portal-dashboard">
                                <div className="weather-details-title">
                                    <div>
                                        <Link to="/" className="weather-back-link" aria-label="Search another city"><ArrowLeft size={15} /><span className="weather-back-label">Search another city</span></Link>
                                        <h1><span className="weather-city-name">{current.city}</span><span className="weather-city-separator">, </span><span className="weather-country-name">{current.country}</span></h1>
                                        <p className="weather-local-time">{sky.localTime} · Local time <span className="sky-phase-label">{sky.phase}</span></p>
                                    </div>
                                    <div className="weather-details-title-actions">
                                        <span className={`weather-details-condition is-${conditionTone}`}>{current.description}</span>
                                        <button
                                            type="button"
                                            className={`weather-details-favourite is-${favoriteStatus}`}
                                            onClick={addFavourite}
                                            disabled={favoriteStatus === "saving" || favoriteStatus === "saved"}
                                            aria-label={favoriteLabel}
                                            title={favoriteLabel}
                                            aria-busy={favoriteStatus === "saving"}
                                        >
                                            <Star size={16} className={favoriteStatus === "saved" ? "fill-current" : ""} />
                                            <span className="weather-favourite-label">{favoriteLabel}</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Severe Weather Alerts Banner */}
                                <WeatherAlerts alerts={alerts} city={current.city} />

                                {/* Current Weather Hero Card */}
                                <CurrentConditions
                                    current={current}
                                    todayForecast={todayForecast}
                                    unit={unit}
                                    onUnitChange={setUnit}
                                />
                                <p className="weather-observation">
                                    Observed {formatObservation(current)} · Powered by <strong className="text-white">{current.provider || "Google Weather"}</strong>
                                </p>

                                {/* Hourly Forecast & Expected Rain */}
                                <div className="weather-forecast-split">
                                    <HourlyWeather data={hourly} timezoneOffset={current.timezone_offset} unit={unit} />
                                    <ExpectedRainfall data={hourly} timezoneOffset={current.timezone_offset} />
                                </div>

                                {/* 7-Day Daily Forecast */}
                                <ForecastCards
                                    forecast={forecast}
                                    city={city}
                                    now={sky.now}
                                    unit={unit}
                                    selectedDayIndex={selectedDayIndex}
                                    onSelectDay={setSelectedDayIndex}
                                />

                                {/* Previous 24 Hours History */}
                                <WeatherHistory data={history} unit={unit} />

                                {/* Comprehensive Weather Metrics (Wind & Gusts, UV Index, Humidity & Visibility, Pressure & Air Quality) */}
                                <WeatherMetrics current={current} airQuality={airQuality} />

                                {/* Moon Phase & Air Quality / Pollen */}
                                <div className="weather-daylight-split">
                                    <MoonPhaseCard dayData={selectedDay} current={current} selectedDate={selectedDay?.date} />
                                    <AqiPollenCard airQuality={airQuality} />
                                </div>

                                <div className={`weather-daylight-split ${insights ? "" : "is-single"}`}>
                                    <SunMoon current={current} now={sky.now} />
                                <AiInsights insights={insights} loading={insightsLoading} />
                                </div>

                                <WeatherLocationMap current={current} />
                            </div>
                        )}
                    </main>

                    <footer className="portal-footer">
                        Live conditions, 7-day forecasts, 240-hour hourly data, 24h history, and severe weather alerts powered by{" "}
                        <strong className="text-white font-medium">{current?.provider || "Google Weather API"}</strong>.
                    </footer>
                </div>
            </section>
        </div>
    );
}

function CurrentConditions({ current, todayForecast, unit, onUnitChange }) {
    const temp = unit === "F"
        ? (current.temp_f ?? Math.round(Number(current.temp) * 9 / 5 + 32))
        : Math.round(Number(current.temp));

    const feelsLike = unit === "F"
        ? (current.feels_like_f ?? Math.round(Number(current.feels_like) * 9 / 5 + 32))
        : Math.round(Number(current.feels_like));

    const displayHighC = Number.isFinite(todayForecast?.max) ? Math.max(todayForecast.max, current.temp) : null;
    const displayLowC = Number.isFinite(todayForecast?.min) ? Math.min(todayForecast.min, current.temp) : null;

    const displayHigh = displayHighC !== null
        ? (unit === "F" ? Math.round(displayHighC * 9 / 5 + 32) : Math.round(displayHighC))
        : null;
    const displayLow = displayLowC !== null
        ? (unit === "F" ? Math.round(displayLowC * 9 / 5 + 32) : Math.round(displayLowC))
        : null;

    const visText = current.visibility_km
        ? `${current.visibility_km.toFixed(1)} km`
        : (Number.isFinite(current.visibility) ? `${(current.visibility / 1000).toFixed(1)} km` : "10.0 km");

    const windSpeedKmh = Number(current.wind_speed_kmh || (current.wind_speed ? current.wind_speed * 3.6 : 0));
    const cardinalDir = formatCardinalDirection(current.wind_cardinal || current.wind_deg);
    const gustText = current.wind_gust_kmh ? `Gusts ${Math.round(current.wind_gust_kmh)} km/h` : "";

    return (
        <article className="portal-current-card portal-panel">
            <div className="portal-current-main weather-details-current-main">
                <div className="portal-temperature flex items-baseline">
                    <strong>{temp}°</strong>
                    <button
                        type="button"
                        className="mobile-current-temperature"
                        onClick={() => onUnitChange(unit === "C" ? "F" : "C")}
                        aria-label={`${temp} degrees ${unit === "C" ? "Celsius" : "Fahrenheit"}. Switch to ${unit === "C" ? "Fahrenheit" : "Celsius"}`}
                        title={`Switch to °${unit === "C" ? "F" : "C"}`}
                    >
                        {temp}°{unit}
                    </button>
                    <div className="weather-temp-toggle" role="group" aria-label="Temperature unit selection">
                        <button
                            type="button"
                            className={`weather-temp-btn ${unit === "C" ? "is-active" : ""}`}
                            onClick={() => onUnitChange("C")}
                            title="Celsius"
                        >
                            °C
                        </button>
                        <button
                            type="button"
                            className={`weather-temp-btn ${unit === "F" ? "is-active" : ""}`}
                            onClick={() => onUnitChange("F")}
                            title="Fahrenheit"
                        >
                            °F
                        </button>
                    </div>
                </div>

                <div className="portal-condition">
                    <strong className="capitalize">{current.description}</strong>
                    <span>Feels like {feelsLike}°{unit}</span>
                </div>

                <WeatherConditionIcon
                    weather={current}
                    className="portal-current-icon"
                />
            </div>

            <div className="mobile-current-summary" aria-label="Current weather summary">
                <span><ArrowUp size={13} aria-hidden="true" /><span className="sr-only">High: </span>{displayHigh ?? "—"}°{unit}</span>
                <span><ArrowDown size={13} aria-hidden="true" /><span className="sr-only">Low: </span>{displayLow ?? "—"}°{unit}</span>
                <span><Thermometer size={13} aria-hidden="true" /><span className="sr-only">Feels like: </span>{feelsLike}°{unit}</span>
                <span><Droplets size={13} aria-hidden="true" /><span className="sr-only">Humidity: </span>{Math.round(current.humidity)}%</span>
                <span><CloudRain size={13} aria-hidden="true" /><span className="sr-only">Rain probability: </span>{current.rain_probability ?? 0}%</span>
            </div>

            <div className="portal-current-stats">
                <WeatherStat
                    icon={<Droplets size={17} />}
                    label="Humidity"
                    value={`${Math.round(current.humidity)}%`}
                />
                <WeatherStat
                    icon={<Wind size={17} />}
                    label="Wind &amp; Direction"
                    value={`${Math.round(windSpeedKmh)} km/h ${cardinalDir}`}
                    subValue={gustText ? `· ${gustText}` : null}
                />
                <WeatherStat
                    icon={<CloudRain size={17} />}
                    label="Rain Probability"
                    value={`${current.rain_probability ?? 0}%`}
                />
                <WeatherStat
                    icon={<Sun size={17} />}
                    label="UV Index"
                    value={`${current.uv_index ?? 0} (${current.uv_rating || "Moderate"})`}
                />
                <WeatherStat
                    icon={<Eye size={17} />}
                    label="Visibility"
                    value={visText}
                />
                <WeatherStat
                    icon={<ArrowUp size={17} />}
                    label="High / Low"
                    value={Number.isFinite(displayHigh) && Number.isFinite(displayLow)
                        ? `${displayHigh}° / ${displayLow}°${unit}`
                        : "Unavailable"}
                />
            </div>
        </article>
    );
}

function WeatherStat({ icon, label, value, subValue }) {
    return (
        <div className="portal-weather-stat">
            <span>{icon}</span>
            <div>
                <small>{label}</small>
                <strong>{value}</strong>
                {subValue && <small className="portal-stat-sub block mt-0.5 opacity-80">{subValue}</small>}
            </div>
        </div>
    );
}

function LoadingState({ city }) {
    return (
        <section className="weather-skeleton-dashboard" aria-busy="true" aria-label={`Loading live weather for ${city || 'city'}`}>
            <div className="skeleton-shimmer skeleton-hero" />
            <div className="skeleton-grid">
                <div className="skeleton-shimmer skeleton-card" />
                <div className="skeleton-shimmer skeleton-card" />
                <div className="skeleton-shimmer skeleton-card" />
                <div className="skeleton-shimmer skeleton-card" />
            </div>
            <div className="skeleton-shimmer skeleton-hourly" />
        </section>
    );
}
