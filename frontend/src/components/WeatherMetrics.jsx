import { Activity, Droplets, Eye, Gauge, Sun, Wind } from "lucide-react";
import { formatCardinalDirection } from "../lib/windUtils";

const airLevels = ["Good", "Fair", "Moderate", "Poor", "Very poor"];
const airColours = ["#6ee7b7", "#bef264", "#facc15", "#fb923c", "#f87171"];
const present = (value) => Number.isFinite(value);

function getUvBadge(uv) {
    const val = Number(uv || 0);
    if (val <= 2) return { text: "Low", color: "#6ee7b7", advice: "No protection needed." };
    if (val <= 5) return { text: "Moderate", color: "#facc15", advice: "Use sun protection." };
    if (val <= 7) return { text: "High", color: "#fb923c", advice: "Seek shade midday." };
    if (val <= 10) return { text: "Very High", color: "#f87171", advice: "Extra protection needed." };
    return { text: "Extreme", color: "#c084fc", advice: "Avoid midday sun." };
}

export default function WeatherMetrics({ current, airQuality }) {
    if (!current) return null;

    // Wind metrics
    const direction = present(current.wind_deg) ? ((current.wind_deg % 360) + 360) % 360 : null;
    const cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const cardinal = formatCardinalDirection(current.wind_cardinal || current.wind_deg) || (direction === null ? "—" : cardinals[Math.round(direction / 45) % 8]);
    const speedKmh = present(current.wind_speed_kmh)
        ? Math.round(current.wind_speed_kmh)
        : (present(current.wind_speed) ? Math.round(current.wind_speed * 3.6) : "—");
    const gustKmh = present(current.wind_gust_kmh) ? Math.round(current.wind_gust_kmh) : null;

    // Pressure metrics
    const pressure = present(current.pressure) ? Math.round(current.pressure) : null;
    const pressureProgress = pressure === null ? 0 : Math.min(1, Math.max(0, (pressure - 950) / 100));

    // UV metrics
    const uvIndex = present(current.uv_index) ? Math.round(current.uv_index) : 0;
    const uvInfo = getUvBadge(uvIndex);
    const uvPercent = Math.min(100, Math.max(0, (uvIndex / 12) * 100));

    // Visibility
    const visKm = present(current.visibility_km)
        ? current.visibility_km.toFixed(1)
        : (present(current.visibility) ? (current.visibility / 1000).toFixed(1) : null);
    const visMiles = present(current.visibility_miles)
        ? current.visibility_miles.toFixed(1)
        : (visKm ? (Number(visKm) * 0.621371).toFixed(1) : null);

    // Air quality
    const level = Number.isInteger(airQuality?.level) && airQuality.level >= 1 && airQuality.level <= 5
        ? airQuality.level
        : null;

    return (
        <section className="weather-metrics-grid" aria-label="Weather measurements">
            {/* 1. Wind (Speed, Direction & Gusts) */}
            <article className="portal-panel weather-metric weather-wind-card">
                <h3><Wind size={17} /> Wind &amp; Gusts</h3>
                <div className="weather-wind-content">
                    <dl className="weather-wind-readings">
                        <div><dt>Wind</dt><dd>{speedKmh} km/h</dd></div>
                        <div><dt>Gusts</dt><dd>{gustKmh !== null ? `${gustKmh} km/h` : "—"}</dd></div>
                        <div><dt>Direction</dt><dd>{direction !== null && `${Math.round(direction)}° `}{cardinal}</dd></div>
                    </dl>
                    <div className="weather-compass" role="img" aria-label={`Wind ${speedKmh} kilometres per hour${direction !== null ? ` from ${Math.round(direction)} degrees ${cardinal}` : ", direction unavailable"}`}>
                        <svg className="weather-compass-dial" viewBox="0 0 200 200" aria-hidden="true">
                            {Array.from({ length: 120 }, (_, i) => (
                                <line key={i} x1="100" y1="19" x2="100" y2={i % 5 === 0 ? "30" : "25"}
                                    transform={`rotate(${i * 3} 100 100)`}
                                    className={i % 5 === 0 ? "compass-tick is-major" : "compass-tick"} />
                            ))}
                            <g className="weather-compass-cardinals">
                                <text x="100" y="12">N</text><text x="188" y="100">E</text>
                                <text x="100" y="188">S</text><text x="12" y="100">W</text>
                            </g>
                            {direction !== null && (
                                // Wind bearings describe where wind comes from: the dot marks the source.
                                <g transform={`rotate(${direction} 100 100)`} className="weather-compass-needle">
                                    <path d="M100 26 V57 M100 143 V176 M91 166 L100 177 L109 166" />
                                    <circle cx="100" cy="26" r="6" />
                                </g>
                            )}
                        </svg>
                        <strong aria-hidden="true">{speedKmh}<small>km/h</small></strong>
                    </div>
                </div>
            </article>

            {/* 2. UV Index */}
            <article className="portal-panel weather-metric">
                <h3><Sun size={17} /> UV Index</h3>
                <div className="weather-metric-value-wrap">
                    <strong className="weather-metric-value" style={{ color: uvInfo.color }}>
                        {uvIndex}
                    </strong>
                    <span className="weather-uv-badge" style={{ backgroundColor: `${uvInfo.color}22`, borderColor: `${uvInfo.color}44`, color: uvInfo.color }}>
                        {uvInfo.text}
                    </span>
                </div>
                <div className="weather-uv-track" aria-hidden="true">
                    <div className="weather-uv-gradient-bar">
                        <span className="weather-uv-indicator" style={{ left: `${uvPercent}%` }} />
                    </div>
                </div>
                <p>{uvInfo.advice}</p>
                <div className="weather-metric-divider">
                    <small>Risk Level</small>
                    <strong style={{ color: uvInfo.color }}>{uvInfo.text} Radiation</strong>
                </div>
            </article>

            {/* 3. Humidity & Visibility */}
            <article className="portal-panel weather-metric">
                <h3><Droplets size={17} /> Humidity &amp; Visibility</h3>
                <strong className="weather-metric-value">
                    {present(current.humidity) ? `${Math.round(current.humidity)}%` : "—"}
                </strong>
                <div className="weather-humidity-track" aria-hidden="true">
                    <span style={{ width: `${present(current.humidity) ? Math.min(100, Math.max(0, current.humidity)) : 0}%` }} />
                </div>
                <p>Relative air moisture</p>
                <div className="weather-metric-divider">
                    <small className="flex items-center gap-1"><Eye size={13} /> Visibility</small>
                    <strong>
                        {visKm ? `${visKm} km` : "—"}
                        {visMiles && <span className="text-[11px] text-slate-400 font-normal ml-1">({visMiles} mi)</span>}
                    </strong>
                </div>
            </article>

            {/* 4. Pressure & Air Quality */}
            <article className="portal-panel weather-metric weather-pressure-card">
                <h3><Gauge size={17} /> Pressure &amp; Air</h3>
                <div className="weather-pressure-gauge">
                    <svg viewBox="0 0 200 115" aria-hidden="true">
                        <path d="M 15 100 A 85 85 0 0 1 185 100" pathLength="100" className="weather-gauge-track" />
                        <path d="M 15 100 A 85 85 0 0 1 185 100" pathLength="100" className="weather-gauge-value" strokeDasharray={`${pressureProgress * 100} 100`} />
                    </svg>
                    <strong>{pressure ?? "—"}<small>hPa</small></strong>
                </div>
                <p>Atmospheric pressure</p>
                <div className="weather-metric-divider">
                    <small className="flex items-center gap-1"><Activity size={13} /> Air Quality</small>
                    <strong style={{ color: level ? airColours[level - 1] : "inherit" }}>
                        {level ? `${airLevels[level - 1]} (${level}/5)` : (airQuality?.aqi ? `AQI ${airQuality.aqi}` : "Good")}
                    </strong>
                </div>
            </article>
        </section>
    );
}
