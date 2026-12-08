import { Sunrise, Sunset } from "lucide-react";

export default function SunMoon({ current, now }) {
    if (!current?.sunrise || !current?.sunset) return null;
    const timezoneOffset = Number(current.timezone_offset || 0);
    const formatTime = (timestamp) => new Date((timestamp + timezoneOffset) * 1000).toLocaleTimeString("en-US", {
        timeZone: "UTC", hour: "numeric", minute: "2-digit",
    });
    const daylight = Math.max(0, current.sunset - current.sunrise);
    const progress = daylight > 0 ? Math.max(0, Math.min(1, (now / 1000 - current.sunrise) / daylight)) : 0;
    const minutes = Math.round(daylight / 60);
    const x = 20 + progress * 360;
    const y = 130 - 400 * progress * (1 - progress);
    const isDay = now / 1000 >= current.sunrise && now / 1000 < current.sunset;
    return (
        <section className="portal-panel weather-sun-panel">
            <div className="portal-panel-heading">
                <h3>Sunrise &amp; sunset</h3>
                <span className="portal-panel-note">{Math.floor(minutes / 60)}h {minutes % 60}m of daylight</span>
            </div>
            <svg className="weather-daylight-arc" viewBox="0 0 400 155" role="img" aria-label={isDay ? `${Math.round(progress * 100)} percent of daylight elapsed` : "The sun is below the horizon"}>
                <line x1="10" y1="130" x2="390" y2="130" className="sun-horizon" />
                <path d="M 20 130 Q 200 -70 380 130" className="sun-arc-track" />
                <path d="M 20 130 Q 200 -70 380 130" className="sun-arc-line" />
                {isDay && <><circle cx={x} cy={y} r="13" className="sun-position-halo" /><circle cx={x} cy={y} r="6" className="sun-position-dot" /></>}
            </svg>
            <div className="weather-sun-times">
                <div><span><Sunrise size={16} /> Sunrise</span><strong>{formatTime(current.sunrise)}</strong></div>
                <div><span><Sunset size={16} /> Sunset</span><strong>{formatTime(current.sunset)}</strong></div>
            </div>
        </section>
    );
}
