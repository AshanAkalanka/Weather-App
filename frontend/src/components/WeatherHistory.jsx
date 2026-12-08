import { Droplets, History, Wind } from "lucide-react";
import { WiRaindrop } from "react-icons/wi";
import WeatherConditionIcon from "./WeatherConditionIcon";
import { formatCardinalDirection } from "../lib/windUtils";

function formatHistoryTime(isoOrTimestamp) {
    if (!isoOrTimestamp) return "—";
    const date = typeof isoOrTimestamp === "number"
        ? new Date(isoOrTimestamp * 1000)
        : new Date(isoOrTimestamp);

    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
    });
}

function formatHistoryDay(isoOrTimestamp) {
    if (!isoOrTimestamp) return "";
    const date = typeof isoOrTimestamp === "number"
        ? new Date(isoOrTimestamp * 1000)
        : new Date(isoOrTimestamp);

    const isToday = new Date().toDateString() === date.toDateString();
    return isToday ? "Today" : date.toLocaleDateString("en-US", { weekday: "short" });
}

export default function WeatherHistory({ data, unit = "C" }) {
    const hours = data?.history_hours || [];
    if (!hours.length) return null;

    // Calculate 24h summary
    const temps = hours.map((h) => unit === "F" ? (h.temp_f ?? Math.round(h.temp * 9 / 5 + 32)) : h.temp).filter(Number.isFinite);
    const maxTemp = temps.length ? Math.max(...temps) : null;
    const minTemp = temps.length ? Math.min(...temps) : null;
    const peakWind = Math.max(...hours.map((h) => Number(h.wind_speed_kmh || 0)), 0);

    return (
        <section className="portal-panel weather-history-panel" aria-label="Previous 24 hours weather history">
            <div className="portal-panel-heading">
                <div>
                    <span className="portal-section-label">Observed Data</span>
                    <h3 className="flex items-center gap-2">
                        <History size={18} className="text-sky-400" />
                        Previous 24 Hours History
                    </h3>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-300">
                    {maxTemp !== null && minTemp !== null && (
                        <span className="portal-panel-note">
                            24h Range: <strong className="text-white">{Math.round(maxTemp)}°</strong> / <strong className="text-slate-300">{Math.round(minTemp)}°{unit}</strong>
                        </span>
                    )}
                    {peakWind > 0 && (
                        <span className="portal-panel-note hidden sm:inline">
                            Peak Wind: <strong className="text-white">{Math.round(peakWind)} km/h</strong>
                        </span>
                    )}
                </div>
            </div>

            <div className="weather-history-scroll" tabIndex={0} aria-label="Scroll 24 hours weather history">
                {hours.map((hour, index) => {
                    const temp = unit === "F"
                        ? (hour.temp_f ?? Math.round(Number(hour.temp) * 9 / 5 + 32))
                        : Math.round(Number(hour.temp));

                    return (
                        <article key={hour.timestamp || hour.time || index} className="weather-history-card">
                            <span className="weather-history-day">
                                {formatHistoryDay(hour.time || hour.timestamp)}
                            </span>
                            <time className="weather-history-time">
                                {formatHistoryTime(hour.time || hour.timestamp)}
                            </time>

                            <WeatherConditionIcon weather={hour} className="weather-history-icon" />

                            <strong className="weather-history-temp">
                                {temp}°
                            </strong>

                            <span className="weather-history-desc truncate" title={hour.description}>
                                {hour.description || "Observed"}
                            </span>

                            <div className="weather-history-meta">
                                <span title="Precipitation Probability" className={Number(hour.precipitation_probability) > 30 ? "text-sky-300 font-medium" : ""}>
                                    <WiRaindrop size={14} className="weather-rain-icon" aria-hidden="true" /> {hour.precipitation_probability ?? 0}%
                                </span>
                                <span title="Humidity">
                                    <Droplets size={11} /> {Math.round(hour.humidity)}%
                                </span>
                                <span title="Wind Speed & Direction">
                                    <Wind size={11} /> {Math.round(Number(hour.wind_speed_kmh || 0))} <small>{formatCardinalDirection(hour.wind_cardinal || hour.wind_deg) || ""}</small>
                                </span>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
