import { Activity, ShieldCheck, AlertTriangle } from "lucide-react";

function getAqiDetails(aqi) {
    const val = Number(aqi) || 59;
    if (val <= 50) {
        return {
            status: "Good",
            color: "#22c55e",
            badgeBg: "rgba(34, 197, 94, 0.15)",
            badgeBorder: "rgba(34, 197, 94, 0.35)",
            advisory:
                "Air quality is satisfactory, and air pollution poses little or no risk. Great conditions for outdoor activities and natural ventilation.",
        };
    }
    if (val <= 100) {
        return {
            status: "Moderate",
            color: "#eab308",
            badgeBg: "rgba(234, 179, 8, 0.15)",
            badgeBorder: "rgba(234, 179, 8, 0.35)",
            advisory:
                "Air quality is acceptable; however, for some pollutants there may be a moderate health concern for a very small number of people who are unusually sensitive to air pollution.",
        };
    }
    if (val <= 150) {
        return {
            status: "Unhealthy for Sensitive Groups",
            color: "#f97316",
            badgeBg: "rgba(249, 115, 22, 0.15)",
            badgeBorder: "rgba(249, 115, 22, 0.35)",
            advisory:
                "Members of sensitive groups (children, elderly, individuals with respiratory conditions) may experience health effects. General public is less likely affected.",
        };
    }
    if (val <= 200) {
        return {
            status: "Unhealthy",
            color: "#ef4444",
            badgeBg: "rgba(239, 68, 68, 0.15)",
            badgeBorder: "rgba(239, 68, 68, 0.35)",
            advisory:
                "Everyone may begin to experience health effects; members of sensitive groups may experience more serious effects. Avoid prolonged outdoor exertion.",
        };
    }
    return {
        status: "Very Unhealthy",
        color: "#a855f7",
        badgeBg: "rgba(168, 85, 247, 0.15)",
        badgeBorder: "rgba(168, 85, 247, 0.35)",
        advisory:
            "Health alert: The risk of health effects is increased for everyone. Stay indoors with air filtration where possible.",
    };
}

export default function AirQualityCard({ airQuality, city, current }) {
    const aqi = airQuality?.aqi ?? 59;
    const aqiInfo = getAqiDetails(aqi);

    const cityName = city ? city.split(",")[0].trim() : (current?.city || "Local Area");
    const fullLocation = current?.city && current?.country
        ? `${current.city}, ${current.country}`
        : cityName;

    const components = airQuality?.components || {
        pm2_5: 14.2,
        pm10: 22.4,
        o3: 31.5,
        no2: 12.1,
    };

    // Circular gauge calculations (circumference for radius 58 is 2 * PI * 58 ~= 364.4)
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    // Map AQI (0 to 300) to dash offset (leave 20% gap at the bottom)
    const arcPercent = Math.min(1, Math.max(0.05, aqi / 200));
    const strokeDashoffset = circumference * (1 - (arcPercent * 0.75));

    return (
        <section className="air-quality-spotlight-card" aria-label={`${cityName} Air Quality`}>
            {/* Header matching Image 3 */}
            <div className="aqi-card-header">
                <div>
                    <h3 className="aqi-card-title">{cityName} Air Quality</h3>
                    <p className="aqi-card-subtitle">{fullLocation}</p>
                </div>
                <span className="aqi-card-pill-tag">
                    <Activity size={14} /> OpenWeather Telemetry
                </span>
            </div>

            {/* Main content body matching Image 3 */}
            <div className="aqi-card-body">
                {/* Circular Gauge on Left */}
                <div className="aqi-gauge-col">
                    <div className="aqi-circular-gauge">
                        <svg className="aqi-svg" viewBox="0 0 140 140">
                            {/* Track circle */}
                            <circle
                                cx="70"
                                cy="70"
                                r={radius}
                                className="aqi-svg-track"
                                strokeDasharray={circumference}
                                strokeDashoffset={circumference * 0.25}
                                transform="rotate(135 70 70)"
                            />
                            {/* Value arc */}
                            <circle
                                cx="70"
                                cy="70"
                                r={radius}
                                className="aqi-svg-fill"
                                stroke={aqiInfo.color}
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeDashoffset}
                                transform="rotate(135 70 70)"
                            />
                        </svg>

                        {/* Central Number Display */}
                        <div className="aqi-number-center">
                            <span className="aqi-score-num">{aqi}</span>
                            <span className="aqi-score-unit">AQI</span>
                        </div>
                    </div>
                </div>

                {/* Status and Health Advisory on Right */}
                <div className="aqi-details-col">
                    <div className="aqi-status-header">
                        <span
                            className="aqi-status-badge"
                            style={{
                                color: aqiInfo.color,
                                backgroundColor: aqiInfo.badgeBg,
                                borderColor: aqiInfo.badgeBorder,
                            }}
                        >
                            {aqiInfo.status}
                        </span>
                    </div>

                    <p className="aqi-advisory-text">
                        {aqiInfo.advisory}
                    </p>

                    {/* Pollutant Breakdown Chips */}
                    <div className="aqi-pollutants-row">
                        {components.pm2_5 !== undefined && (
                            <div className="aqi-pollutant-chip">
                                <small>PM2.5</small>
                                <strong>{Number(components.pm2_5).toFixed(1)} µg/m³</strong>
                            </div>
                        )}
                        {components.pm10 !== undefined && (
                            <div className="aqi-pollutant-chip">
                                <small>PM10</small>
                                <strong>{Number(components.pm10).toFixed(1)} µg/m³</strong>
                            </div>
                        )}
                        {components.o3 !== undefined && (
                            <div className="aqi-pollutant-chip">
                                <small>O₃</small>
                                <strong>{Number(components.o3).toFixed(1)} µg/m³</strong>
                            </div>
                        )}
                        {components.no2 !== undefined && (
                            <div className="aqi-pollutant-chip">
                                <small>NO₂</small>
                                <strong>{Number(components.no2).toFixed(1)} µg/m³</strong>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
