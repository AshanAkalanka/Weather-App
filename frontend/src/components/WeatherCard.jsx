import { Star } from "lucide-react";

export default function WeatherCard({ data, onFavorite }) {
    if (!data) return null;

    return (
        <div className="animate-scaleIn rounded-2xl bg-white/5 p-8 backdrop-blur">
            {/* Top: icon + info side by side */}
            <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-left sm:gap-10">

                {/* Large weather icon — floats infinitely */}
                <div className="flex items-center justify-center rounded-2xl bg-white/5 p-5 mb-6 sm:mb-0 shrink-0">
                    <img
                        alt={data.description}
                        className="h-36 w-36 animate-float"
                        src={`https://openweathermap.org/img/wn/${data.icon}@4x.png`}
                    />
                </div>

                {/* Text info */}
                <div className="flex-1">
                    {/* City + Save button */}
                    <div
                        className="flex items-center gap-3 justify-center sm:justify-start flex-wrap animate-fadeSlideUp"
                        style={{ animationDelay: "60ms" }}
                    >
                        <h2 className="text-3xl font-bold text-white">
                            {data.city}{data.country ? `, ${data.country}` : ""}
                        </h2>
                        {onFavorite && (
                            <button
                                onClick={onFavorite}
                                title="Save to Favorites"
                                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-yellow-500/10 hover:border-yellow-500/30 hover:text-yellow-300 transition hover:scale-105 active:scale-95"
                            >
                                <Star size={13} className="text-yellow-400" /> Save
                            </button>
                        )}
                    </div>

                    {/* Description */}
                    <p
                        className="text-xl text-zinc-400 capitalize mt-1 animate-fadeSlideUp"
                        style={{ animationDelay: "120ms" }}
                    >
                        {data.description}
                    </p>

                    {/* Temperature — pops in */}
                    <p
                        className="mt-4 text-7xl font-bold text-white leading-none animate-tempPop"
                        style={{ animationDelay: "180ms" }}
                    >
                        {Math.round(data.temp)}°C
                    </p>

                    {/* Feels like */}
                    <p
                        className="text-lg text-zinc-400 mt-2 animate-fadeSlideUp"
                        style={{ animationDelay: "260ms" }}
                    >
                        Feels like {Math.round(data.feels_like)}°C
                    </p>
                </div>
            </div>

            {/* Stats row — each stat staggered */}
            <div className="mt-7 grid grid-cols-2 gap-4 md:grid-cols-4">
                <Stat label="Humidity" value={`${data.humidity}%`} delay={0} />
                <Stat label="Wind" value={`${data.wind_speed} m/s`} delay={80} />
                <Stat label="Pressure" value={`${data.pressure} hPa`} delay={160} />
                <Stat label="Condition" value={data.condition} delay={240} />
            </div>
        </div>
    );
}

function Stat({ label, value, delay = 0 }) {
    return (
        <div
            className="animate-statReveal rounded-xl border border-white/10 bg-black/20 p-4 transition-shadow hover:shadow-[0_0_16px_rgba(255,255,255,0.06)]"
            style={{ animationDelay: `${delay}ms` }}
        >
            <p className="text-sm text-zinc-500">{label}</p>
            <p className="mt-1 text-xl font-bold text-white">{value}</p>
        </div>
    );
}
