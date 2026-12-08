import { useState } from "react";
import { Droplets, Wind } from "lucide-react";
import { WiRaindrop } from "react-icons/wi";
import WeatherConditionIcon from "./WeatherConditionIcon";
import { formatCardinalDirection } from "../lib/windUtils";

function formatHourTime(hour, timezoneOffset) {
    if (hour.timestamp) {
        return new Date((Number(hour.timestamp) + Number(timezoneOffset || 0)) * 1000).toLocaleTimeString("en-US", {
            timeZone: "UTC",
            hour: "numeric",
        });
    }
    if (hour.time) {
        const d = new Date(hour.time);
        return d.toLocaleTimeString("en-US", { hour: "numeric" });
    }
    return "—";
}

function formatHourDay(hour, timezoneOffset) {
    if (hour.timestamp) {
        return new Date((Number(hour.timestamp) + Number(timezoneOffset || 0)) * 1000).toLocaleDateString("en-US", {
            timeZone: "UTC",
            weekday: "short",
        });
    }
    if (hour.time) {
        const d = new Date(hour.time);
        return d.toLocaleDateString("en-US", { weekday: "short" });
    }
    return "";
}

export default function HourlyWeather({ data, timezoneOffset = 0, unit = "C" }) {
    const allHours = data?.hours || [];
    const [range, setRange] = useState("24h");

    if (!allHours.length) return null;

    // Filter hours based on selected range
    const limit = range === "24h" ? 24 : range === "48h" ? 48 : 240;
    const displayedHours = allHours.slice(0, limit);

    return (
        <section className="portal-panel portal-hourly-panel" aria-label="Hourly weather forecast">
            <div className="portal-panel-heading">
                <div>
                    <span className="portal-section-label">Hourly Timeline</span>
                    <h3>Hourly Forecast</h3>
                </div>

                <div className="flex items-center gap-2">
                    {/* Range Tabs (24h / 48h / 240h) */}
                    <div className="hourly-range-tabs" role="tablist" aria-label="Forecast range">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={range === "24h"}
                            className={`hourly-range-tab ${range === "24h" ? "is-active" : ""}`}
                            onClick={() => setRange("24h")}
                        >
                            24h
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={range === "48h"}
                            className={`hourly-range-tab ${range === "48h" ? "is-active" : ""}`}
                            onClick={() => setRange("48h")}
                        >
                            48h
                        </button>
                        {allHours.length > 48 && (
                            <button
                                type="button"
                                role="tab"
                                aria-selected={range === "240h"}
                                className={`hourly-range-tab ${range === "240h" ? "is-active" : ""}`}
                                onClick={() => setRange("240h")}
                            >
                                240h (10d)
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="portal-hourly-list weather-history-scroll" aria-label="Scroll hourly forecast" tabIndex={0}>
                {displayedHours.map((hour, index) => {
                    const temp = unit === "F"
                        ? (hour.temp_f ?? Math.round(Number(hour.temp) * 9 / 5 + 32))
                        : Math.round(Number(hour.temp));

                    return (
                        <article key={hour.timestamp || hour.time || index} className="portal-hour-card weather-history-card">
                            <span className="weather-history-day">
                                {formatHourDay(hour, timezoneOffset)}
                            </span>
                            <time className="weather-history-time">
                                {formatHourTime(hour, timezoneOffset)}
                            </time>

                            <WeatherConditionIcon weather={hour} className="weather-history-icon" />

                            <strong className="weather-history-temp">{temp}°</strong>
                            <span className="weather-history-desc truncate" title={hour.description}>
                                {hour.description}
                            </span>

                            <div className="weather-history-meta">
                                <span title="Chance of precipitation" className={hour.precipitation_probability > 30 ? "text-sky-300 font-medium" : ""}>
                                    <WiRaindrop size={14} className="weather-rain-icon" aria-hidden="true" /> {hour.precipitation_probability}%
                                </span>
                                <span title="Humidity">
                                    <Droplets size={11} /> {Math.round(hour.humidity)}%
                                </span>
                                {Number(hour.wind_speed_kmh) > 0 && (
                                    <span title="Wind speed">
                                        <Wind size={11} /> {Math.round(hour.wind_speed_kmh)} <small>{formatCardinalDirection(hour.wind_cardinal || hour.wind_deg) || "km/h"}</small>
                                    </span>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
