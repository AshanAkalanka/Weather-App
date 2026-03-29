import { useState, useRef, useCallback, useEffect } from "react";
import { api } from "../api/client";
import { getDeviceId } from "../lib/deviceId";
import WeatherCard from "../components/WeatherCard";
import ForecastCards from "../components/ForecastCards";
import HourlyWeather from "../components/HourlyWeather";
import WeatherMap from "../components/WeatherMap";
import AiInsights from "../components/AiInsights";
import { Search, MapPin, X, Star, CloudSun } from "lucide-react";

export default function Dashboard() {
    const [city, setCity] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSug, setLoadingSug] = useState(false);
    const [activeIdx, setActiveIdx] = useState(-1);
    const [loading, setLoading] = useState(false);
    const [current, setCurrent] = useState(null);
    const [forecast, setForecast] = useState(null);
    const [hourly, setHourly] = useState(null);
    const [insights, setInsights] = useState(null);
    const [coords, setCoords] = useState(null);
    const [mapKey, setMapKey] = useState("");
    const [error, setError] = useState("");
    const [animationKey, setAnimationKey] = useState(0);
    const debounceRef = useRef(null);
    const wrapperRef = useRef(null);
    const hasResults = !!current;

    // ── Autocomplete ──
    const fetchSuggestions = useCallback(async (q) => {
        if (!q || q.trim().length < 1) { setSuggestions([]); setShowSuggestions(false); return; }
        setLoadingSug(true);
        try {
            const r = await api.get("/weather/suggest", { params: { q } });
            setSuggestions(r.data || []);
            setShowSuggestions(true);
        } catch { setSuggestions([]); } finally { setLoadingSug(false); }
    }, []);

    const handleInput = (e) => {
        const val = e.target.value;
        setCity(val);
        setActiveIdx(-1);
        clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
    };

    useEffect(() => {
        const handler = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setShowSuggestions(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    // ── Search ──
    const doSearch = async (selectedCity) => {
        const q = (selectedCity || city).trim();
        if (!q) return;
        setShowSuggestions(false);
        setError("");
        setLoading(true);
        try {
            const deviceId = getDeviceId();
            try { await api.post("/history", { deviceId, city: q }); } catch { /* silent */ }
            const [cur, fore, hr, ai, coordsRes, keyRes] = await Promise.all([
                api.get("/weather/current", { params: { city: q } }),
                api.get("/weather/forecast", { params: { city: q } }),
                api.get("/weather/hourly", { params: { city: q } }),
                api.get("/weather/insights", { params: { city: q } }),
                api.get("/weather/coords", { params: { city: q } }),
                api.get("/weather/map-key"),
            ]);
            setCurrent(cur.data);
            setForecast(fore.data);
            setHourly(hr.data);
            setInsights(ai.data);
            setCoords(coordsRes.data);
            setMapKey(keyRes.data.apiKey);
            setCity(cur.data.city || q);
            setAnimationKey((k) => k + 1); // bump key → re-triggers all card animations
        } catch (e) {
            setError(e.response?.data?.message || e.message || "Failed to load weather data");
        } finally { setLoading(false); }
    };

    const handleKeyDown = (e) => {
        if (showSuggestions && suggestions.length > 0) {
            if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1)); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, -1)); return; }
            if (e.key === "Enter") {
                e.preventDefault();
                if (activeIdx >= 0) { const c = suggestions[activeIdx].name; setCity(c); doSearch(c); }
                else doSearch();
                return;
            }
            if (e.key === "Escape") { setShowSuggestions(false); setActiveIdx(-1); return; }
        }
        if (e.key === "Enter") doSearch();
    };

    const addFavorite = async () => {
        try {
            await api.post("/favorites", { deviceId: getDeviceId(), city: current?.city || city });
            alert("Saved to favorites ✅");
        } catch { alert("Failed to save favorite"); }
    };

    return (
        <div className="min-h-screen bg-black text-white flex flex-col">

            {/* ── Header ── */}
            <header className="flex items-center justify-between px-6 pt-5 pb-4 shrink-0 border-b border-white/5">
                <div className="flex items-center gap-2">
                    <CloudSun size={22} className="text-white" />
                    <div>
                        <span className="font-bold text-xl text-white">Weather App</span>
                        <p className="text-sm text-zinc-500">Your smart weather dashboard</p>
                    </div>
                </div>
                <nav className="flex gap-2">
                    <a href="/favorites" className="rounded-xl border border-white/10 bg-white/5 px-4 py-1.5 text-sm font-medium text-white hover:bg-white/10 transition">
                        Favorites
                    </a>
                    <a href="/history" className="rounded-xl border border-white/10 bg-white/5 px-4 py-1.5 text-sm font-medium text-white hover:bg-white/10 transition">
                        History
                    </a>
                </nav>
            </header>

            {/* ── Hero (no results) ── */}
            {!hasResults && (
                <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
                    <h1 className="animate-heroFadeIn text-5xl font-bold tracking-tight text-white md:text-6xl">
                        What's the weather today?
                    </h1>

                    <p
                        className="animate-fadeSlideUp mt-3 text-zinc-400 text-sm md:text-base"
                        style={{ animationDelay: "120ms" }}
                    >
                        Search any city — to see live weather, forecast &amp; AI insights.
                    </p>

                    <div
                        ref={wrapperRef}
                        className="animate-fadeSlideUp relative mt-8 w-full max-w-xl"
                        style={{ animationDelay: "220ms" }}
                    >
                        <SearchBox
                            city={city} loading={loading} loadingSug={loadingSug}
                            onChange={handleInput} onKeyDown={handleKeyDown}
                            onClear={() => { setCity(""); setSuggestions([]); setShowSuggestions(false); }}
                            onSearch={() => doSearch()}
                            onFocus={() => city.trim() && suggestions.length > 0 && setShowSuggestions(true)}
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <SuggestionList suggestions={suggestions} activeIdx={activeIdx}
                                onHover={setActiveIdx}
                                onSelect={(name) => { setCity(name); doSearch(name); }}
                            />
                        )}
                    </div>
                    {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
                </div>
            )}

            {/* ── Results ── */}
            {hasResults && (
                <div className="flex-1 px-6 py-5 space-y-5">
                    {/* Compact search strip */}
                    <div ref={wrapperRef} className="relative">
                        <SearchBox
                            city={city} loading={loading} loadingSug={loadingSug}
                            onChange={handleInput} onKeyDown={handleKeyDown}
                            onClear={() => { setCity(""); setSuggestions([]); setShowSuggestions(false); setCurrent(null); }}
                            onSearch={() => doSearch()}
                            onFocus={() => city.trim() && suggestions.length > 0 && setShowSuggestions(true)}
                            compact
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <SuggestionList suggestions={suggestions} activeIdx={activeIdx}
                                onHover={setActiveIdx}
                                onSelect={(name) => { setCity(name); doSearch(name); }}
                            />
                        )}
                        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
                    </div>

                    {/* key=animationKey forces all child components to remount + re-animate on each new city search */}
                    <div key={animationKey} className="space-y-5">
                        <WeatherCard data={current} onFavorite={addFavorite} />
                        <HourlyWeather data={hourly} />
                        <WeatherMap coords={coords} apiKey={mapKey} />
                        <ForecastCards forecast={forecast} />
                        <AiInsights insights={insights} />
                    </div>
                </div>
            )}

            {/* ── Footer ── */}
            <footer className="text-center text-xs text-zinc-600 py-5 border-t border-white/5">
                Weather App | 2026
            </footer>

            {/* ── Loading overlay ── */}
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3">
                        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
                        <p className="text-zinc-300 text-sm">
                            Fetching weather for <span className="text-white font-semibold">{city}</span>…
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Sub-components ──

function SearchBox({ city, loading, loadingSug, onChange, onKeyDown, onClear, onSearch, onFocus, compact }) {
    return (
        <div className={`flex items-center rounded-full border border-white/10 bg-zinc-900 ${compact ? "px-3 py-1.5" : "px-4 py-2.5"}`}>
            {/* Search icon — left */}
            <Search className="shrink-0 text-zinc-500" size={compact ? 15 : 17} />

            {/* Input */}
            <input
                autoFocus={!compact}
                value={city}
                onChange={onChange}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                placeholder="Enter city name"
                className={`flex-1 bg-transparent px-3 text-white outline-none placeholder:text-zinc-600 ${compact ? "text-sm" : "text-base"}`}
            />

            {/* Spinner or clear */}
            {loadingSug && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-600 border-t-white mr-2 shrink-0" />
            )}
            {city && !loadingSug && (
                <button onClick={onClear} className="p-1 text-zinc-500 hover:text-white transition shrink-0 mr-1">
                    <X size={13} />
                </button>
            )}

            {/* Rounded circular search button */}
            <button
                onClick={onSearch}
                disabled={!city.trim() || loading}
                className={`shrink-0 rounded-full bg-white text-black font-bold hover:bg-zinc-200 disabled:opacity-40 transition-all hover:scale-110 active:scale-90 flex items-center justify-center ${compact ? "h-7 w-7" : "h-9 w-9"}`}
            >
                {loading
                    ? <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-black/30 border-t-black" />
                    : <Search size={compact ? 13 : 15} />
                }
            </button>
        </div>
    );
}


function SuggestionList({ suggestions, activeIdx, onHover, onSelect }) {
    return (
        <ul className="animate-fadeSlideDown absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden">
            {suggestions.map((s, i) => (
                <li
                    key={`${s.name}-${s.country}-${i}`}
                    className="animate-fadeSlideUp"
                    style={{ animationDelay: `${i * 40}ms` }}
                >
                    <button
                        onMouseDown={(e) => { e.preventDefault(); onSelect(s.name); }}
                        onMouseEnter={() => onHover(i)}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition ${i === activeIdx ? "bg-white/10 text-white" : "text-zinc-300 hover:bg-white/5"}`}
                    >
                        <MapPin size={13} className="shrink-0 text-zinc-400" />
                        <span>
                            <span className="font-semibold text-white">{s.name}</span>
                            {s.state && <span className="text-zinc-500">, {s.state}</span>}
                            <span className="ml-1 text-xs text-zinc-600">{s.country}</span>
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    );
}