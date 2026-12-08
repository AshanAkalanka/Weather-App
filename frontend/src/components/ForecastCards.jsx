import { Sun } from "lucide-react";
import { WiRaindrop } from "react-icons/wi";
import WeatherConditionIcon from "./WeatherConditionIcon";

export default function ForecastCards({ forecast, city, now, unit = "C", selectedDayIndex = 0, onSelectDay }) {
    const allDays = forecast?.days || [];
    const days = allDays.slice(0, 7);
    if (!days.length) return null;

    const localToday = new Date(now + (forecast.timezone_offset || 0) * 1000).toISOString().slice(0, 10);

    return (
        <section className="portal-panel weather-daily-panel" aria-label={`${city || forecast.city} daily forecast`}>
            <div className="portal-panel-heading">
                <div>
                    <span className="portal-section-label">Extended Outlook</span>
                    <h3>{days.length >= 7 ? 7 : days.length}-Day Daily Forecast</h3>
                </div>
                <div className="flex items-center gap-3">
                    <span className="portal-panel-note">High &amp; Low · {unit === "F" ? "Fahrenheit" : "Celsius"}</span>
                </div>
            </div>

            <div className="weather-daily-list" tabIndex={0} aria-label="Scroll daily forecast">
                {days.map((day, index) => {
                    const isToday = day.date === localToday;
                    const isSelected = selectedDayIndex === index;
                    const dayDate = day.date ? new Date(`${day.date}T12:00:00Z`) : null;
                    const dayName = isToday ? "Today" : (dayDate ? dayDate.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }) : "—");
                    const dateFormatted = dayDate ? dayDate.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "";

                    const maxTemp = unit === "F" ? (day.max_f ?? Math.round(day.max * 9 / 5 + 32)) : Math.round(day.max);
                    const minTemp = unit === "F" ? (day.min_f ?? Math.round(day.min * 9 / 5 + 32)) : Math.round(day.min);

                    return (
                        <article
                            key={day.date}
                            className={`weather-day ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}`}
                            onClick={() => onSelectDay?.(index)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    onSelectDay?.(index);
                                }
                            }}
                            aria-pressed={isSelected}
                            title={`Select to view moon phase for ${dayName}`}
                        >
                            <strong>{dayName}</strong>
                            <time dateTime={day.date}>{dateFormatted}</time>

                            <WeatherConditionIcon weather={day} daytime className="weather-day-icon" />

                            <div className="weather-day-temperatures">
                                <strong>{maxTemp}°</strong>
                                <span>{minTemp}°</span>
                            </div>

                            <span className="weather-day-description truncate" title={day.description || day.condition}>
                                {day.description || day.condition}
                            </span>

                            <div className="weather-day-submetrics">
                                <span className="weather-day-rain" title="Precipitation Probability">
                                    <WiRaindrop size={15} className="weather-rain-icon" aria-hidden="true" />
                                    {Number.isFinite(day.precipitation_probability) ? `${day.precipitation_probability}%` : "0%"}
                                </span>

                                {Number.isFinite(day.uv_index) && day.uv_index > 0 && (
                                    <span className="weather-day-uv" title="UV Index">
                                        <Sun size={11} className="text-amber-400" />
                                        UV {Math.round(day.uv_index)}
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
