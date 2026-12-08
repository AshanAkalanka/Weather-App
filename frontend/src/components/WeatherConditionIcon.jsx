import {
    WiCloudy, WiDayCloudy, WiDaySunny, WiDust, WiFog, WiNa,
    WiNightAltCloudy, WiNightAltRain, WiNightAltSnow, WiNightAltThunderstorm,
    WiNightClear, WiRain, WiShowers, WiSleet, WiSnow, WiStrongWind, WiThunderstorm,
} from "react-icons/wi";

const ICONS = {
    cloudy: WiCloudy, partlyCloudy: WiDayCloudy, clear: WiDaySunny, dust: WiDust, fog: WiFog,
    unavailable: WiNa, nightCloudy: WiNightAltCloudy, nightRain: WiNightAltRain,
    nightSnow: WiNightAltSnow, nightThunder: WiNightAltThunderstorm, nightClear: WiNightClear,
    rain: WiRain, showers: WiShowers, sleet: WiSleet, snow: WiSnow, wind: WiStrongWind, thunder: WiThunderstorm,
};

function selectIcon(weather, nighttime) {
    const text = `${weather.condition || ""} ${weather.description || ""}`.toLowerCase().replaceAll("_", " ");
    // Match specific conditions first: e.g. freezing rain before ordinary rain.
    if (/thunder|lightning|storm/.test(text)) return nighttime ? "nightThunder" : "thunder";
    if (/sleet|hail|freezing|ice pellet/.test(text)) return "sleet";
    if (/snow|blizzard/.test(text)) return nighttime ? "nightSnow" : "snow";
    if (/drizzle|sprinkle/.test(text)) return nighttime ? "nightRain" : "showers";
    if (/rain|shower/.test(text)) return nighttime ? "nightRain" : "rain";
    if (/fog|mist|haze/.test(text)) return "fog";
    if (/dust|sand|smoke|ash/.test(text)) return "dust";
    if (/tornado|squall|wind/.test(text)) return "wind";
    if (/partly|mostly sunny|few clouds|scattered/.test(text)) return nighttime ? "nightCloudy" : "partlyCloudy";
    if (/cloud|overcast/.test(text)) return nighttime ? "nightCloudy" : "cloudy";
    if (/clear|sunny/.test(text)) return nighttime ? "nightClear" : "clear";

    // OpenWeather codes cover records without a condition or description.
    switch (String(weather.icon || "").slice(0, 2)) {
        case "01": return nighttime ? "nightClear" : "clear";
        case "02": return nighttime ? "nightCloudy" : "partlyCloudy";
        case "03": case "04": return nighttime ? "nightCloudy" : "cloudy";
        case "09": case "10": return nighttime ? "nightRain" : "rain";
        case "11": return nighttime ? "nightThunder" : "thunder";
        case "13": return nighttime ? "nightSnow" : "snow";
        case "50": return "fog";
        default: return "unavailable";
    }
}

export default function WeatherConditionIcon({ weather = {}, className = "", daytime }) {
    const nighttime = typeof daytime === "boolean" ? !daytime
        : typeof weather.is_daytime === "boolean" ? !weather.is_daytime
            : /n$/.test(weather.icon || "");
    const Icon = ICONS[selectIcon(weather, nighttime)];
    const label = weather.description || weather.condition || "Weather condition unavailable";

    return <Icon className={`weather-condition-icon ${className}`} role="img" aria-label={label} title={label} focusable="false" />;
}
