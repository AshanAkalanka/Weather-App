import newMoonImg from "../assets/moons/new-moon.png";
import waxingCrescentImg from "../assets/moons/waxing-crescent-moon.png";
import firstQuarterImg from "../assets/moons/first-quarter-moon.png";
import waxingGibbousImg from "../assets/moons/waxing-gibbous.png";
import fullMoonImg from "../assets/moons/full-Moon.png";
import waningGibbousImg from "../assets/moons/waning-gibbous.png";
import lastQuarterImg from "../assets/moons/last-quarter-moon.png";
import waningCrescentImg from "../assets/moons/waning-crescent-moon.png";

export const MOON_PHASE_IMAGES = {
    NEW_MOON: newMoonImg,
    WAXING_CRESCENT: waxingCrescentImg,
    FIRST_QUARTER: firstQuarterImg,
    WAXING_GIBBOUS: waxingGibbousImg,
    FULL_MOON: fullMoonImg,
    WANING_GIBBOUS: waningGibbousImg,
    LAST_QUARTER: lastQuarterImg,
    WANING_CRESCENT: waningCrescentImg,
};

export const MOON_PHASE_NAMES = {
    NEW_MOON: "New Moon",
    WAXING_CRESCENT: "Waxing crescent",
    FIRST_QUARTER: "First quarter",
    WAXING_GIBBOUS: "Waxing gibbous",
    FULL_MOON: "Full moon",
    WANING_GIBBOUS: "Waning gibbous",
    LAST_QUARTER: "Last quarter",
    WANING_CRESCENT: "Waning crescent",
};

/**
 * Calculates the astronomical lunar phase from a given date.
 */
export function calculateAstronomicalPhase(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    const LUNAR_MONTH = 29.53058867;
    // Known reference new moon: Jan 6, 2000 18:14 UTC
    const ref = new Date("2000-01-06T18:14:00Z").getTime();
    const diffDays = (d.getTime() - ref) / (1000 * 60 * 60 * 24);
    const cycle = ((diffDays % LUNAR_MONTH) + LUNAR_MONTH) % LUNAR_MONTH;

    if (cycle < 1.84) return "NEW_MOON";
    if (cycle < 5.53) return "WAXING_CRESCENT";
    if (cycle < 9.22) return "FIRST_QUARTER";
    if (cycle < 12.92) return "WAXING_GIBBOUS";
    if (cycle < 16.61) return "FULL_MOON";
    if (cycle < 20.30) return "WANING_GIBBOUS";
    if (cycle < 23.99) return "LAST_QUARTER";
    if (cycle < 27.69) return "WANING_CRESCENT";
    return "NEW_MOON";
}

/**
 * Resolves the moon phase key, image asset, and display label.
 */
export function getMoonPhaseInfo(phaseString, targetDate = new Date()) {
    let key = String(phaseString || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
    if (key === "THIRD_QUARTER") key = "LAST_QUARTER";

    if (!MOON_PHASE_IMAGES[key]) {
        key = calculateAstronomicalPhase(targetDate);
    }

    return {
        key,
        name: MOON_PHASE_NAMES[key] || "Waxing gibbous",
        image: MOON_PHASE_IMAGES[key] || waxingGibbousImg,
    };
}

/**
 * Formats a moonrise or moonset timestamp/ISO string to 12-hour AM/PM format (e.g. "12:54 AM").
 */
export function formatMoonTime(timeVal, timezoneOffset = 0, timeZoneId) {
    if (!timeVal) return "—";

    try {
        const d = typeof timeVal === "number"
            ? new Date(timeVal * 1000)
            : new Date(timeVal);

        if (isNaN(d.getTime())) return "—";

        if (timeZoneId) {
            try {
                return d.toLocaleTimeString("en-US", {
                    timeZone: timeZoneId,
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                });
            } catch {
                // fallback
            }
        }

        const offsetMs = (Number(timezoneOffset) || 0) * 1000;
        const localDate = new Date(d.getTime() + offsetMs);
        return localDate.toLocaleTimeString("en-US", {
            timeZone: "UTC",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
        });
    } catch {
        return "—";
    }
}
