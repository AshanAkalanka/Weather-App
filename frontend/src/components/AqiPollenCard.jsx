import { Flower2, Leaf, Sprout } from "lucide-react";

function getAqiConfig(aqiValue = 65) {
    const val = Number(aqiValue) || 65;
    if (val <= 50) {
        return { label: "Good", color: "#22c55e", percent: Math.max(12, (val / 50) * 25) };
    }
    if (val <= 100) {
        return { label: "Moderate", color: "#facc15", percent: Math.max(28, 25 + ((val - 50) / 50) * 25) };
    }
    if (val <= 150) {
        return { label: "Unhealthy for Sensitive Groups", color: "#fb923c", percent: 50 + ((val - 100) / 50) * 25 };
    }
    if (val <= 200) {
        return { label: "Unhealthy", color: "#f87171", percent: 75 + ((val - 150) / 50) * 20 };
    }
    return { label: "Very Unhealthy", color: "#c084fc", percent: 100 };
}

export default function AqiPollenCard({ airQuality }) {
    const aqi = Number(airQuality?.aqi ?? 65);
    const config = getAqiConfig(aqi);

    // Pollen levels (Tree, Grass, Ragweed)
    const treeLevel = airQuality?.pollen?.tree || "None";
    const grassLevel = airQuality?.pollen?.grass || "None";
    const ragweedLevel = airQuality?.pollen?.ragweed || "None";

    return (
        <section
            className="portal-panel aqi-pollen-spotlight-card"
            aria-label={`Air Quality Index: ${config.label} (${aqi})`}
        >
            {/* Header: AQI title & status */}
            <div className="aqi-card-top-section">
                <span className="aqi-card-caption">AQI</span>
                <strong className="aqi-card-main-stat">
                    {config.label} <span className="aqi-card-number">({aqi})</span>
                </strong>

                {/* Progress track bar */}
                <div className="aqi-track-bar-container" aria-hidden="true">
                    <div
                        className="aqi-track-bar-fill"
                        style={{
                            width: `${Math.min(100, Math.max(8, config.percent))}%`,
                            backgroundColor: config.color,
                        }}
                    />
                </div>
            </div>

            {/* Bottom: 3 Pollen / Allergen columns */}
            <div className="aqi-pollen-indicators-row">
                <div className="aqi-pollen-item">
                    <div className="aqi-pollen-icon-wrap">
                        <Leaf size={24} className="text-slate-400" />
                    </div>
                    <span className="aqi-pollen-type-label">Tree</span>
                    <strong className="aqi-pollen-status-value">{treeLevel}</strong>
                </div>

                <div className="aqi-pollen-item">
                    <div className="aqi-pollen-icon-wrap">
                        <Sprout size={24} className="text-slate-400" />
                    </div>
                    <span className="aqi-pollen-type-label">Grass</span>
                    <strong className="aqi-pollen-status-value">{grassLevel}</strong>
                </div>

                <div className="aqi-pollen-item">
                    <div className="aqi-pollen-icon-wrap">
                        <Flower2 size={24} className="text-slate-400" />
                    </div>
                    <span className="aqi-pollen-type-label">Ragweed</span>
                    <strong className="aqi-pollen-status-value">{ragweedLevel}</strong>
                </div>
            </div>
        </section>
    );
}
