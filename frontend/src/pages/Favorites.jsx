import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Activity,
    AlertCircle,
    ArrowDown,
    ArrowRight,
    ArrowUp,
    ArrowUpRight,
    Clock3,
    Cloud,
    CloudRain,
    CloudSun,
    Droplets,
    Eye,
    Gauge,
    Heart,
    MapPin,
    Plus,
    RefreshCw,
    Search,
    Sparkles,
    Sun,
    Sunrise,
    Sunset,
    Thermometer,
    Wind,
} from "lucide-react";
import { api } from "../api/client";
import WeatherConditionIcon from "../components/WeatherConditionIcon";

const DAY_FORMATTER = new Intl.DateTimeFormat("en-US", { weekday: "short" });

function weatherQuery(item) {
    if (!item) return "";
    return [item.current?.city, item.current?.country].filter(Boolean).join(",") || item.city;
}

function formatLocalTime(unixSeconds, offsetSeconds = 0) {
    if (!unixSeconds) return "";
    const localDate = new Date((Number(unixSeconds) + Number(offsetSeconds)) * 1000);
    const hours = localDate.getUTCHours();
    const minutes = localDate.getUTCMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    const h12 = hours % 12 || 12;
    return `${h12}:${String(minutes).padStart(2, "0")} ${ampm}`;
}

function getDaylightDuration(sunrise, sunset) {
    if (!sunrise || !sunset) return null;
    const diffSeconds = sunset - sunrise;
    if (diffSeconds <= 0) return null;
    const hours = Math.floor(diffSeconds / 3600);
    const minutes = Math.floor((diffSeconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
}

function getWindDirection(deg) {
    if (deg === null || deg === undefined) return "Calm";
    const cardinals = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const index = Math.round(deg / 22.5) % 16;
    return `${cardinals[index]} (${deg}°)`;
}

function getPressureStatus(pressure) {
    if (!pressure) return "Standard";
    if (pressure > 1022) return "High / Calm & Clear";
    if (pressure > 1013) return "Normal / Stable Air";
    if (pressure > 1005) return "Moderate";
    return "Low / Rain Risk";
}

function getVisibilityStatus(visibilityMeters) {
    if (visibilityMeters === undefined || visibilityMeters === null) return "N/A";
    const km = visibilityMeters / 1000;
    if (km >= 10) return "Optimal (Clear Horizon)";
    if (km >= 6) return "Good Visibility";
    if (km >= 3) return "Moderate / Haze";
    return "Low Visibility";
}

function getCloudCoverStatus(clouds) {
    if (clouds === undefined || clouds === null) return "N/A";
    if (clouds <= 15) return "Clear Sky";
    if (clouds <= 40) return "Scattered Clouds";
    if (clouds <= 75) return "Partly Cloudy";
    return "Heavy Overcast";
}

export default function Favorites() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [removingId, setRemovingId] = useState(null);
    const [retryingId, setRetryingId] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [selectedSuggestion, setSelectedSuggestion] = useState(null);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [adding, setAdding] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const searchRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;

        async function loadFavorites() {
            setLoading(true);
            setError("");
            try {
                const favoritesResponse = await api.get("/favorites");
                const locations = favoritesResponse.data || [];
                const hydrated = await Promise.all(locations.map(async (item) => {
                    try {
                        const [currentResponse, forecastResponse] = await Promise.all([
                            api.get("/weather/current", { params: { city: item.city } }),
                            api.get("/weather/forecast", { params: { city: item.city } }),
                        ]);
                        return {
                            ...item,
                            current: currentResponse.data,
                            forecast: forecastResponse.data,
                            weatherError: false,
                        };
                    } catch {
                        return { ...item, current: null, forecast: null, weatherError: true };
                    }
                }));
                if (active) setItems(hydrated);
            } catch {
                if (active) setError("We couldn't load your favourite locations. Please try again.");
            } finally {
                if (active) setLoading(false);
            }
        }

        loadFavorites();
        return () => { active = false; };
    }, [reloadKey]);

    useEffect(() => {
        const closeSuggestions = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) setShowSuggestions(false);
        };
        document.addEventListener("mousedown", closeSuggestions);
        return () => document.removeEventListener("mousedown", closeSuggestions);
    }, []);

    useEffect(() => {
        const query = searchQuery.trim();
        if (selectedSuggestion || query.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return undefined;
        }

        let active = true;
        const timer = window.setTimeout(async () => {
            setLoadingSuggestions(true);
            try {
                const response = await api.get("/weather/suggest", { params: { q: query } });
                if (active) {
                    setSuggestions(response.data || []);
                    setShowSuggestions(true);
                    setActiveSuggestion(-1);
                }
            } catch {
                if (active) setSuggestions([]);
            } finally {
                if (active) setLoadingSuggestions(false);
            }
        }, 280);

        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [searchQuery, selectedSuggestion]);

    const selectedItem = useMemo(() => {
        if (!items.length) return null;
        if (selectedId) {
            const found = items.find((it) => it.id === selectedId);
            if (found) return found;
        }
        return items.find((it) => !it.weatherError) || items[0];
    }, [items, selectedId]);

    const chooseSuggestion = (suggestion) => {
        setSelectedSuggestion(suggestion);
        setSearchQuery(suggestion.label);
        setShowSuggestions(false);
    };

    const handleSearchKeyDown = (event) => {
        if (event.key === "ArrowDown" && suggestions.length) {
            event.preventDefault();
            setActiveSuggestion((index) => Math.min(index + 1, suggestions.length - 1));
            return;
        }
        if (event.key === "ArrowUp" && suggestions.length) {
            event.preventDefault();
            setActiveSuggestion((index) => Math.max(index - 1, -1));
            return;
        }
        if (event.key === "Escape") {
            setShowSuggestions(false);
            return;
        }
        if (event.key === "Enter") {
            event.preventDefault();
            const suggestion = activeSuggestion >= 0 ? suggestions[activeSuggestion] : null;
            if (suggestion) chooseSuggestion(suggestion);
            else addLocation();
        }
    };

    const addLocation = async () => {
        const query = selectedSuggestion?.query || searchQuery.trim();
        if (!query || adding) return;

        setAdding(true);
        setError("");
        setShowSuggestions(false);
        try {
            const currentResponse = await api.get("/weather/current", { params: { city: query } });
            const canonicalCity = [currentResponse.data.city, currentResponse.data.country].filter(Boolean).join(",");
            await api.post("/favorites", { city: canonicalCity || query });
            setSearchQuery("");
            setSelectedSuggestion(null);
            setSuggestions([]);
            setReloadKey((value) => value + 1);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "That location couldn't be added.");
        } finally {
            setAdding(false);
        }
    };

    const retryLocation = async (item) => {
        if (!item) return;
        setRetryingId(item.id);
        try {
            const [currentResponse, forecastResponse] = await Promise.all([
                api.get("/weather/current", { params: { city: item.city } }),
                api.get("/weather/forecast", { params: { city: item.city } }),
            ]);
            setItems((currentItems) =>
                currentItems.map((it) =>
                    it.id === item.id
                        ? {
                              ...it,
                              current: currentResponse.data,
                              forecast: forecastResponse.data,
                              weatherError: false,
                          }
                        : it
                )
            );
        } catch {
            // maintain state
        } finally {
            setRetryingId(null);
        }
    };

    const remove = async (id) => {
        setRemovingId(id);
        setError("");
        try {
            await api.delete(`/favorites/${id}`);
            setItems((currentItems) => currentItems.filter((item) => item.id !== id));
            if (selectedId === id) setSelectedId(null);
        } catch {
            setError("That location couldn't be removed. Please try again.");
        } finally {
            setRemovingId(null);
        }
    };

    return (
        <section className="favorites-dashboard">
            {/* 1. Dashboard Heading */}
            <header className="favorites-dashboard-heading">
                <div>
                    <h1>Favourite Locations</h1>
                    <p>Quick access to your saved weather spots.</p>
                </div>
            </header>


            {/* 3. Search Command Bar (placed directly under heading & filters) */}
            <div className="favorites-command-bar">
                <div ref={searchRef} className="favorites-add-search">
                    <Search size={19} className="favorites-search-icon" />
                    <input
                        value={searchQuery}
                        onChange={(event) => {
                            setSearchQuery(event.target.value);
                            setSelectedSuggestion(null);
                        }}
                        onKeyDown={handleSearchKeyDown}
                        onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                        placeholder="Search for a city to add…"
                        aria-label="Search for a city to add"
                        autoComplete="off"
                    />
                    {loadingSuggestions && (
                        <span className="favorites-search-spinner" aria-hidden="true" />
                    )}

                    {showSuggestions && suggestions.length > 0 && (
                        <div className="favorites-add-suggestions" role="listbox">
                            {suggestions.map((suggestion, index) => (
                                <button
                                    key={`${suggestion.latitude}-${suggestion.longitude}`}
                                    type="button"
                                    className={index === activeSuggestion ? "is-active" : ""}
                                    onMouseEnter={() => setActiveSuggestion(index)}
                                    onMouseDown={(event) => {
                                        event.preventDefault();
                                        chooseSuggestion(suggestion);
                                    }}
                                >
                                    <MapPin size={15} />
                                    <span>
                                        <strong>{suggestion.name}</strong>
                                        <small>{[suggestion.state, suggestion.country].filter(Boolean).join(", ")}</small>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    className="favorites-add-button"
                    onClick={addLocation}
                    disabled={!searchQuery.trim() || adding}
                    aria-label={adding ? "Adding location" : "Add location"}
                    title={adding ? "Adding location" : "Add location"}
                >
                    {adding ? <span className="favorites-button-spinner" /> : <Plus size={18} />}
                    <span className="favorites-add-label">{adding ? "Adding…" : "Add location"}</span>
                </button>

                <div className="favorites-total">
                    <Heart size={16} className="fill-current text-rose-500" /> {items.length} saved
                </div>
            </div>

            {/* 4. Meteorological Detail Showing Bar (Mountain Panoramic Banner) */}
            <DetailShowingBar
                item={selectedItem}
                items={items}
                onSelectId={(id) => setSelectedId(id)}
                retrying={retryingId === selectedItem?.id}
                onRetry={retryLocation}
                onOpenForecast={() => selectedItem && navigate(`/weather?city=${encodeURIComponent(weatherQuery(selectedItem))}`)}
            />

            {error && <div className="favorites-alert" role="alert">{error}</div>}

            {/* 5. Favourite Cards Grid (Combined Image 1 + Image 2 Style) */}
            {loading ? (
                <FavoritesSkeleton />
            ) : items.length === 0 ? (
                <div className="favorites-dashboard-empty">
                    <span><Heart size={27} /></span>
                    <h2>No favourite locations yet</h2>
                    <p>Use the search field above to add your first live weather location.</p>
                </div>
            ) : (
                <div className="favorites-weather-grid">
                    {items.map((item) => (
                        <LocationCard
                            key={item.id}
                            item={item}
                            isSelected={selectedItem?.id === item.id}
                            onSelect={() => setSelectedId(item.id)}
                            removing={removingId === item.id}
                            onOpen={() => navigate(`/weather?city=${encodeURIComponent(weatherQuery(item))}`)}
                            onRemove={() => remove(item.id)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

function DetailShowingBar({ item, items, onSelectId, retrying, onRetry, onOpenForecast }) {
    if (!item) {
        return (
            <div className="favorite-detail-bar">
                <div className="favorite-detail-bar-inner">
                    <div className="fav-detail-empty-box">
                        <h2 className="fav-detail-empty-title">Saved Locations Overview</h2>
                        <p className="fav-detail-empty-desc">
                            Search and add your favourite cities above to unlock live barometric pressure, daylight cycles, visibility, and wind vectors in this telemetry hub.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const current = item.current;
    const locationName = current ? [current.city, current.country].filter(Boolean).join(", ") : item.city;

    if (!current || item.weatherError) {
        return (
            <div className="favorite-detail-bar">
                <div className="favorite-detail-bar-inner">
                    <div className="fav-detail-unavailable-box">
                        <div className="fav-detail-unavail-header">
                            <span className="fav-detail-badge" style={{ color: "#fcd34d", borderColor: "rgba(251, 191, 36, 0.4)", background: "rgba(245, 158, 11, 0.18)" }}>
                                <AlertCircle size={13} /> SATELLITE FEED PENDING
                            </span>
                            <div className="fav-detail-title-row">
                                <h2 className="fav-detail-title">
                                    <MapPin size={22} className="text-amber-400" />
                                    {locationName}
                                </h2>
                            </div>
                        </div>

                        <p className="fav-detail-unavail-msg">
                            Live atmospheric telemetry is temporarily reconnecting for this location.
                            You can retry synchronization or switch to another active city below.
                        </p>

                        <div className="fav-detail-unavail-actions">
                            <button
                                type="button"
                                className="fav-detail-retry-btn"
                                onClick={() => onRetry(item)}
                                disabled={retrying}
                            >
                                <RefreshCw size={14} className={retrying ? "animate-spin" : ""} />
                                {retrying ? "Reconnecting..." : "Retry Sensor Sync"}
                            </button>
                            <button
                                type="button"
                                className="fav-detail-full-btn"
                                onClick={onOpenForecast}
                            >
                                <span>Try Station Search</span>
                                <ArrowUpRight size={15} />
                            </button>
                        </div>

                        {items.filter((it) => it.id !== item.id && !it.weatherError).length > 0 && (
                            <div className="fav-detail-switch-prompt">
                                <span>Switch to active station:</span>
                                <div className="fav-detail-city-switch">
                                    {items
                                        .filter((it) => it.id !== item.id && !it.weatherError)
                                        .map((fav) => (
                                            <button
                                                key={fav.id}
                                                type="button"
                                                className="fav-detail-city-chip"
                                                onClick={() => onSelectId(fav.id)}
                                            >
                                                {fav.current ? (
                                                    <WeatherConditionIcon
                                                        weather={fav.current}
                                                        className="fav-detail-chip-weather-icon"
                                                    />
                                                ) : (
                                                    <MapPin size={12} />
                                                )}
                                                <span>{fav.current ? `${fav.current.city}, ${fav.current.country}` : fav.city}</span>
                                                {fav.current && <span className="fav-detail-chip-temp">{Math.round(fav.current.temp)}°</span>}
                                            </button>
                                        ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const forecast = item.forecast;
    const today = forecast?.days?.[0];
    const high = Math.round(Math.max(today?.max ?? current.temp, current.temp));
    const low = Math.round(Math.min(today?.min ?? current.temp, current.temp));
    const daylight = getDaylightDuration(current.sunrise, current.sunset);
    const sunriseTime = formatLocalTime(current.sunrise, current.timezone_offset);
    const sunsetTime = formatLocalTime(current.sunset, current.timezone_offset);
    const observedTime = formatLocalTime(current.observed_at, current.timezone_offset);
    const visibilityKm = current.visibility !== undefined ? (current.visibility / 1000).toFixed(1) : "N/A";
    const pop = today?.precipitation_probability ?? 0;
    const rainVol = Number(today?.rain_mm || current.rain_1h || 0);
    const feelsDiff = Math.round(current.feels_like - current.temp);

    return (
        <div className="favorite-detail-bar">
            <div className="favorite-detail-bar-inner">
                {/* Header Row */}
                <div className="fav-detail-header">
                    <div className="fav-detail-header-left">
                        {observedTime && (
                            <div className="fav-detail-badge-row">
                                <span className="fav-detail-time-badge">
                                    <Clock3 size={13} />
                                    Observed at {observedTime} (Local)
                                </span>
                            </div>
                        )}

                        <div className="fav-detail-title-row">
                            <h2 className="fav-detail-title">
                                <MapPin size={22} className="text-[#003b95]" />
                                {locationName}
                            </h2>

                            <span className="fav-detail-condition-chip">
                                <WeatherConditionIcon
                                    weather={current}
                                    className="w-5 h-5 object-contain"
                                />
                                <span>{Math.round(current.temp)}°C</span>
                                <span className="capitalize opacity-90">{current.description}</span>
                                <span className="text-xs opacity-75">(Feels {Math.round(current.feels_like)}°C)</span>
                            </span>
                        </div>
                    </div>

                    <div className="fav-detail-header-right">
                        <button
                            type="button"
                            className="fav-detail-full-btn"
                            onClick={onOpenForecast}
                            title={`Open full weather station details for ${locationName}`}
                        >
                            <span>Full Station</span>
                            <ArrowRight size={16} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* 8-Tile Meteorological Telemetry Grid */}
                <div className="fav-detail-grid">
                    {/* 1. Daylight & Sun Schedule */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-sun">
                                <Sunrise size={16} />
                            </span>
                            <span>Sunrise & Sunset</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {sunriseTime && sunsetTime ? `${sunriseTime} • ${sunsetTime}` : "N/A"}
                        </div>
                        <div className="fav-detail-tile-sub">
                            {daylight ? `${daylight} daylight window` : "Daylight cycle tracked"}
                        </div>
                    </div>

                    {/* 2. Barometric Pressure */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-pressure">
                                <Gauge size={16} />
                            </span>
                            <span>Atmospheric Pressure</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {current.pressure ? `${current.pressure} hPa` : "N/A"}
                        </div>
                        <div className="fav-detail-tile-sub">
                            {getPressureStatus(current.pressure)}
                        </div>
                    </div>

                    {/* 3. Horizontal Visibility */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-eye">
                                <Eye size={16} />
                            </span>
                            <span>Horizontal Visibility</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {visibilityKm !== "N/A" ? `${visibilityKm} km` : "N/A"}
                        </div>
                        <div className="fav-detail-tile-sub">
                            {getVisibilityStatus(current.visibility)}
                        </div>
                    </div>

                    {/* 4. Cloud Cover */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-cloud">
                                <Cloud size={16} />
                            </span>
                            <span>Cloud Coverage</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {current.cloud_cover !== undefined ? `${current.cloud_cover}%` : "N/A"}
                        </div>
                        <div className="fav-detail-tile-sub">
                            {getCloudCoverStatus(current.cloud_cover)}
                        </div>
                    </div>

                    {/* 5. Wind Velocity & Heading */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-wind">
                                <Wind size={16} />
                            </span>
                            <span>Wind & Vector</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {Math.round(Number(current.wind_speed || 0) * 3.6)} km/h
                        </div>
                        <div className="fav-detail-tile-sub">
                            {getWindDirection(current.wind_deg)}
                        </div>
                    </div>

                    {/* 6. Precipitation Risk */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-rain">
                                <CloudRain size={16} />
                            </span>
                            <span>Precipitation Risk</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {pop}% chance
                        </div>
                        <div className="fav-detail-tile-sub">
                            {rainVol > 0 ? `${rainVol.toFixed(1)} mm volume` : "Zero rain volume"}
                        </div>
                    </div>

                    {/* 7. Humidity & Comfort */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-drop">
                                <Droplets size={16} />
                            </span>
                            <span>Humidity & Thermal</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            {Math.round(current.humidity)}%
                        </div>
                        <div className="fav-detail-tile-sub">
                            {feelsDiff === 0
                                ? "Feels identical to ambient"
                                : feelsDiff > 0
                                ? `Feels +${feelsDiff}°C warmer`
                                : `Feels ${feelsDiff}°C cooler`}
                        </div>
                    </div>

                    {/* 8. Diurnal Spread */}
                    <div className="fav-detail-tile">
                        <div className="fav-detail-tile-header">
                            <span className="fav-detail-tile-icon fav-icon-thermo">
                                <Thermometer size={16} />
                            </span>
                            <span>Diurnal Spread</span>
                        </div>
                        <div className="fav-detail-tile-value">
                            ↑ {high}°  ↓ {low}°
                        </div>
                        <div className="fav-detail-tile-sub">
                            {high - low}°C thermal variance
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function LocationCard({ item, isSelected, onSelect, removing, onOpen, onRemove }) {
    const current = item.current;
    if (!current) return <UnavailableLocation item={item} isSelected={isSelected} onSelect={onSelect} removing={removing} onOpen={onOpen} onRemove={onRemove} />;
    const days = item.forecast?.days?.slice(0, 3) || [];
    const today = item.forecast?.days?.[0];
    const high = Math.round(Math.max(today?.max ?? current.temp, current.temp));
    const low = Math.round(Math.min(today?.min ?? current.temp, current.temp));
    const locationName = [current.city, current.country].filter(Boolean).join(", ");

    return (
        <article className={`favorite-combine-card ${isSelected ? "is-active-inspect" : ""}`}>
            {/* Circular Red Heart Button (Image 2) */}
            <button
                type="button"
                className="fav-combine-heart-btn"
                onClick={onRemove}
                disabled={removing}
                title={`Remove ${locationName} from favourites`}
                aria-label={`Remove ${locationName} from favourites`}
            >
                <Heart size={18} className="fav-heart-icon" />
            </button>

            <button type="button" className="fav-combine-card-body" onClick={onSelect}>
                {/* Weather icon + City name header (Image 2) */}
                <div className="fav-combine-place">
                    <span className="fav-combine-place-icon">
                        <CloudSun size={24} strokeWidth={1.8} />
                    </span>
                    <h3 className="fav-combine-city">{locationName}</h3>
                </div>

                {/* Main Temperature & Weather State (Image 1) */}
                <div className="fav-combine-temp-row">
                    <div className="fav-combine-temp-info">
                        <div className="fav-combine-temp-value">
                            <span>{Math.round(current.temp)}°</span>
                            <span className="fav-combine-unit">c</span>
                        </div>
                        <p className="fav-combine-desc">{current.description}</p>
                    </div>

                    <div className="fav-combine-art-wrap">
                        <WeatherConditionIcon
                            weather={current}
                            className="fav-combine-art-img"
                        />
                    </div>
                </div>

                {/* Metrics Row: Humidity & Wind (Image 1) */}
                <div className="fav-combine-metrics-grid">
                    <div className="fav-combine-metric-cell">
                        <div className="fav-combine-metric-header">
                            <Droplets size={16} className="fav-metric-icon-drop" />
                            <span>Humidity</span>
                        </div>
                        <strong className="fav-combine-metric-value">{Math.round(current.humidity)}%</strong>
                    </div>

                    <div className="fav-combine-metric-cell">
                        <div className="fav-combine-metric-header">
                            <Wind size={16} className="fav-metric-icon-wind" />
                            <span>Wind</span>
                        </div>
                        <strong className="fav-combine-metric-value">{Math.round(Number(current.wind_speed || 0) * 3.6)} km/h</strong>
                    </div>
                </div>

                {/* Range Row: High / Low (Image 1) */}
                <div className="fav-combine-range-row">
                    <span className="fav-combine-range-high">
                        <ArrowUp size={15} /> {high}°
                    </span>
                    <span className="fav-combine-range-low">
                        <ArrowDown size={15} /> {low}°
                    </span>
                </div>

                {/* Subtle Mini Forecast at bottom */}
                {days.length > 0 && (
                    <div className="fav-combine-mini-forecast">
                        {days.map((day) => (
                            <span key={day.date} className="fav-combine-mini-item">
                                <small>{DAY_FORMATTER.format(new Date(`${day.date}T12:00:00`))}</small>
                                <WeatherConditionIcon weather={day} daytime className="fav-combine-mini-icon" />
                                <strong>{Math.round(day.max)}°</strong>
                                <em>{Math.round(day.min)}°</em>
                            </span>
                        ))}
                    </div>
                )}
            </button>
        </article>
    );
}

function UnavailableLocation({ item, isSelected, onSelect, removing, onOpen, onRemove }) {
    return (
        <article className={`favorite-combine-card favorite-unavailable ${isSelected ? "is-active-inspect" : ""}`}>
            <button
                type="button"
                className="fav-combine-heart-btn"
                onClick={onRemove}
                disabled={removing}
                title={`Remove ${item.city} from favourites`}
                aria-label={`Remove ${item.city} from favourites`}
            >
                <Heart size={18} className="fav-heart-icon" />
            </button>
            <button type="button" className="fav-combine-card-body" onClick={onSelect}>
                <div className="fav-combine-place">
                    <span className="fav-combine-place-icon">
                        <CloudSun size={24} strokeWidth={1.8} />
                    </span>
                    <h3 className="fav-combine-city">{item.city}</h3>
                </div>
                <div className="text-center py-6 text-sm text-[var(--app-muted)]">
                    Live weather is temporarily unavailable. Click to inspect diagnostics in detail bar above.
                </div>
            </button>
            <div className="flex items-center justify-between px-5 pb-4 pt-1 border-t border-[var(--app-border)]/50 text-xs">
                <span className="text-amber-500 font-medium">Station syncing</span>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpen();
                    }}
                    className="font-semibold text-[var(--app-accent)] hover:underline inline-flex items-center gap-1"
                >
                    Retry in search <ArrowUpRight size={13} />
                </button>
            </div>
        </article>
    );
}

function FavoritesSkeleton() {
    return (
        <div className="favorites-dashboard-loading" aria-label="Loading favourite weather">
            <div className="skeleton-shimmer h-[270px] rounded-3xl mb-6" />
            <div className="favorites-weather-grid">
                {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="skeleton-shimmer h-[330px] rounded-3xl" />
                ))}
            </div>
        </div>
    );
}
