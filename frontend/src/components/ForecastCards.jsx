export default function ForecastCards({ forecast }) {
    if (!forecast?.days?.length) return null;

    const days = forecast.days.slice(0, 5);

    return (
        <div className="animate-scaleIn rounded-2xl bg-white/5 p-6 backdrop-blur">
            <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-widest mb-5">
                5-Day Forecast
            </h3>
            <div className="grid grid-cols-5 gap-4">
                {days.map((day, idx) => (
                    <div
                        key={day.date}
                        className="animate-fadeSlideUp flex flex-col items-center rounded-2xl border border-white/10 bg-black/20 px-3 py-6 text-center transition-transform hover:-translate-y-1 hover:shadow-lg hover:border-white/20 duration-300"
                        style={{ animationDelay: `${idx * 80}ms` }}
                    >
                        <p className="text-base font-bold text-white">
                            {new Date(day.date + "T12:00:00").toLocaleDateString(undefined, { weekday: "short" })}
                        </p>
                        <p className="text-sm text-zinc-500 mt-0.5">
                            {new Date(day.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </p>

                        <img
                            alt={day.description}
                            className="h-20 w-20 my-3 transition-transform duration-300 hover:scale-110"
                            src={`https://openweathermap.org/img/wn/${day.icon}@2x.png`}
                        />

                        <p className="text-sm text-zinc-400 capitalize leading-snug mb-4 min-h-[2.5rem] flex items-center justify-center">
                            {day.description}
                        </p>

                        <p className="text-3xl font-bold text-white">{Math.round(day.max)}°</p>
                        <p className="text-lg text-zinc-400 mt-1">{Math.round(day.min)}°</p>
                        <p className="mt-3 text-sm text-zinc-500">{day.humidity}% 💧</p>
                    </div>
                ))}
            </div>
        </div>
    );
}