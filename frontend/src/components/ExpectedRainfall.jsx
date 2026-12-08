import { CloudRain } from "lucide-react";

function formatTime(hour, timezoneOffset) {
    if (hour.timestamp) {
        return new Date((Number(hour.timestamp) + Number(timezoneOffset || 0)) * 1000).toLocaleTimeString("en-US", {
            timeZone: "UTC",
            hour: "numeric",
        });
    }
    return new Date(hour.time).toLocaleTimeString("en-US", { hour: "numeric" });
}

export default function ExpectedRainfall({ data, timezoneOffset = 0 }) {
    if (!data?.hours?.length) return null;

    const hours = data.hours.slice(0, 8);
    const rainfall = hours.map((hour) => Number(hour.rain_mm || 0));
    const maximum = Math.max(0, ...rainfall);
    const scale = maximum || 1;
    const total = rainfall.reduce((sum, amount) => sum + amount, 0);

    return (
        <section className="portal-panel portal-rainfall-panel">
            <div className="portal-panel-heading">
                <div>
                    <span className="portal-section-label">Provider precipitation</span>
                    <h3>Expected rainfall</h3>
                </div>
                <span className="portal-rain-total"><CloudRain size={14} /> {total.toFixed(2)} mm total</span>
            </div>

            <div className="portal-rain-chart" aria-label="Rainfall by three-hour forecast interval">
                {hours.map((hour, index) => {
                    const amount = rainfall[index];
                    const height = amount > 0 ? Math.max(8, (amount / scale) * 100) : 3;
                    return (
                        <div key={hour.timestamp || hour.time} className="portal-rain-column">
                            <span>{amount.toFixed(2)}</span>
                            <div className="portal-rain-track">
                                <div className={amount > 0 ? "has-rain" : ""} style={{ height: `${height}%` }} />
                            </div>
                            <time>{formatTime(hour, timezoneOffset)}</time>
                        </div>
                    );
                })}
            </div>
            <p className="portal-data-caption">Millimetres per 3-hour forecast interval</p>
        </section>
    );
}
