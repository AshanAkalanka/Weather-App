const DAY = 86400;
const wrap = (seconds) => ((seconds % DAY) + DAY) % DAY;

// The home page uses just two scenes on Sri Lanka's clock, independent of weather.
export function getHomeSkyPhase(nowMs) {
    const local = wrap(nowMs / 1000 + 19800);
    return local >= 6 * 3600 && local < 18 * 3600 ? "day" : "night";
}

// Compare local clock times so cached astronomy still works after midnight.
export function getSkyPhase(nowMs, current, browserOffset = -new Date(nowMs).getTimezoneOffset() * 60) {
    const offset = Number.isFinite(current?.timezone_offset) ? current.timezone_offset : browserOffset;
    const local = wrap(nowMs / 1000 + offset);
    const sunrise = Number.isFinite(current?.sunrise) && current.sunrise > 0
        ? wrap(current.sunrise + offset) : 6 * 3600;
    const sunset = Number.isFinite(current?.sunset) && current.sunset > 0
        ? wrap(current.sunset + offset) : 18 * 3600;
    const sinceRise = wrap(local - sunrise);
    const untilRise = wrap(sunrise - local);
    const sinceSet = wrap(local - sunset);
    const untilSet = wrap(sunset - local);
    if (sinceSet < 45 * 60 || untilSet <= 90 * 60) return "evening";
    if (untilRise <= 45 * 60 || sinceRise < 2 * 3600) return "morning";
    return sinceRise < wrap(sunset - sunrise) ? "day" : "night";
}

export function getWeatherTone(current) {
    const text = `${current?.condition || ""} ${current?.description || ""}`.toLowerCase();
    if (/thunder|storm|tornado|squall/.test(text)) return "storm";
    if (/snow|sleet|ice/.test(text)) return "snow";
    if (/rain|drizzle|shower/.test(text)) return "rain";
    if (/cloud|mist|fog|haze/.test(text)) return "clouds";
    return "clear";
}
