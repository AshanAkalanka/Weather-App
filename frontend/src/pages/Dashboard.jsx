import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Search, Sparkles, X } from "lucide-react";
import { api } from "../api/client";
import WeatherSky from "../components/WeatherSky";
import useWeatherSky from "../hooks/useWeatherSky";
import { getHomeSkyPhase } from "../lib/skyTime";

const SRI_LANKA_SKY = { timezone: "Asia/Colombo", timezone_offset: 19800 };

export default function Dashboard() {
    const [city, setCity] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const [error, setError] = useState("");
    const debounceRef = useRef(null);
    const searchRef = useRef(null);
    const navigate = useNavigate();
    const sky = useWeatherSky(SRI_LANKA_SKY);
    const homePhase = getHomeSkyPhase(sky.now);

    const fetchSuggestions = useCallback(async (query) => {
        const normalized = query.trim();
        if (normalized.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        setLoadingSuggestions(true);
        try {
            const response = await api.get("/weather/suggest", { params: { q: normalized } });
            setSuggestions(response.data || []);
            setShowSuggestions(true);
        } catch {
            setSuggestions([]);
            setShowSuggestions(false);
        } finally {
            setLoadingSuggestions(false);
        }
    }, []);

    useEffect(() => {
        const closeSuggestions = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener("mousedown", closeSuggestions);
        return () => {
            document.removeEventListener("mousedown", closeSuggestions);
            window.clearTimeout(debounceRef.current);
        };
    }, []);

    const handleChange = (event) => {
        const value = event.target.value;
        setCity(value);
        setError("");
        setActiveSuggestion(-1);
        window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(() => fetchSuggestions(value), 280);
    };

    const openWeather = (selectedCity) => {
        const query = String(selectedCity || city).trim();
        if (!query) {
            setError("Enter a city or location.");
            return;
        }
        setShowSuggestions(false);
        navigate(`/weather?city=${encodeURIComponent(query)}`);
    };

    const handleKeyDown = (event) => {
        if (event.key === "ArrowDown" && showSuggestions && suggestions.length) {
            event.preventDefault();
            setActiveSuggestion((index) => Math.min(index + 1, suggestions.length - 1));
            return;
        }
        if (event.key === "ArrowUp" && showSuggestions && suggestions.length) {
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
            const selected = activeSuggestion >= 0 ? suggestions[activeSuggestion] : null;
            if (selected) setCity(selected.label);
            openWeather(selected?.query || city);
        }
    };

    return (
        <div className="dashboard-home sky-page" data-sky={homePhase} data-weather="clouds">
            <WeatherSky phase={homePhase} condition="clouds" />

            <main className={`dashboard-home-main ${showSuggestions && suggestions.length > 0 ? "has-suggestions" : ""}`}>
                <section className="dashboard-home-copy">
                    <h1>Weather App</h1>
                </section>

                <div ref={searchRef} className="dashboard-search-wrap">
                    <div className="dashboard-search">
                        <Search size={19} />
                        <input
                            autoFocus={typeof window !== "undefined" && window.matchMedia("(min-width: 769px)").matches}
                            value={city}
                            onChange={handleChange}
                            onKeyDown={handleKeyDown}
                            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                            placeholder="Search city or location"
                            aria-label="Search city or location"
                            autoComplete="off"
                        />
                        {loadingSuggestions && <span className="dashboard-search-spinner" aria-hidden="true" />}
                        {city && !loadingSuggestions && (
                            <button
                                type="button"
                                className="dashboard-search-clear"
                                onClick={() => {
                                    setCity("");
                                    setSuggestions([]);
                                    setShowSuggestions(false);
                                    setError("");
                                }}
                                aria-label="Clear search"
                            >
                                <X size={16} />
                            </button>
                        )}
                        <button type="button" className="dashboard-search-button" onClick={() => openWeather()} aria-label="Search weather">
                            <Search size={18} />
                        </button>
                    </div>

                    {showSuggestions && suggestions.length > 0 && (
                        <div className="dashboard-suggestions" role="listbox">
                            {suggestions.map((suggestion, index) => (
                                <button
                                    key={`${suggestion.latitude}-${suggestion.longitude}`}
                                    type="button"
                                    className={index === activeSuggestion ? "is-active" : ""}
                                    onMouseEnter={() => setActiveSuggestion(index)}
                                    onMouseDown={(event) => {
                                        event.preventDefault();
                                        setCity(suggestion.label);
                                        openWeather(suggestion.query || `${suggestion.name},${suggestion.country}`);
                                    }}
                                >
                                    <MapPin size={16} />
                                    <span>
                                        <strong>{suggestion.name}</strong>
                                        <small>{[suggestion.state, suggestion.country].filter(Boolean).join(", ")}</small>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                    {error && <p className="dashboard-search-error" role="alert">{error}</p>}
                </div>
                <Link className="sky-ai-link" to="/ai">
                    <Sparkles size={15} />
                    <span>Weather AI</span>
                </Link>
            </main>

            <footer className="dashboard-home-footer">
                Weather data provided by{" "}
                <a href="https://openweathermap.org/" target="_blank" rel="noreferrer">OpenWeather</a>
            </footer>
        </div>
    );
}
