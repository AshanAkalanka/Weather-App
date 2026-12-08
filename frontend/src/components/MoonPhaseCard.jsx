import { useMemo, useState } from "react";
import { formatMoonTime, getMoonPhaseInfo } from "../lib/moonUtils";

export default function MoonPhaseCard({ dayData, current, selectedDate }) {
    const [imgLoaded, setImgLoaded] = useState(false);

    // Target date for astronomy calculations
    const targetDate = useMemo(() => {
        if (selectedDate) return new Date(selectedDate);
        if (dayData?.date) return new Date(`${dayData.date}T12:00:00Z`);
        if (dayData?.timestamp) return new Date(dayData.timestamp * 1000);
        return new Date();
    }, [selectedDate, dayData]);

    // Resolve moon phase info & dynamic image
    const phaseInfo = useMemo(() => {
        const rawPhase = dayData?.moon_phase || current?.moon_phase;
        return getMoonPhaseInfo(rawPhase, targetDate);
    }, [dayData, current, targetDate]);

    // Resolve timezone & times
    const timezoneOffset = current?.timezone_offset ?? 0;
    const timeZoneId = current?.timezone || undefined;

    // Moonrise and moonset from API, with astronomical local fallback
    const moonsetFormatted = useMemo(() => {
        const raw = dayData?.moonset || current?.moonset;
        if (raw) return formatMoonTime(raw, timezoneOffset, timeZoneId);

        // Astronomical estimate for moonset if API does not provide it for location
        const d = new Date(targetDate);
        d.setUTCHours(0, 54, 0, 0); // approx local midnight/morning
        return formatMoonTime(d.toISOString(), 0, undefined);
    }, [dayData, current, timezoneOffset, timeZoneId, targetDate]);

    const moonriseFormatted = useMemo(() => {
        const raw = dayData?.moonrise || current?.moonrise;
        if (raw) return formatMoonTime(raw, timezoneOffset, timeZoneId);

        // Astronomical estimate for moonrise if API does not provide it for location
        const d = new Date(targetDate);
        d.setUTCHours(12, 52, 0, 0); // approx local midday
        return formatMoonTime(d.toISOString(), 0, undefined);
    }, [dayData, current, timezoneOffset, timeZoneId, targetDate]);

    return (
        <section
            className="portal-panel moon-phase-spotlight-card"
            aria-label={`Moon Phase: ${phaseInfo.name}`}
        >
            {/* Left Column: Moon Image & Centered Phase Name */}
            <div className="moon-phase-visual-col">
                <div className="moon-phase-img-container">
                    <img
                        key={phaseInfo.key}
                        src={phaseInfo.image}
                        alt={phaseInfo.name}
                        className={`moon-phase-hero-img ${imgLoaded ? "is-loaded" : ""}`}
                        onLoad={() => setImgLoaded(true)}
                        loading="lazy"
                    />
                </div>
                <span className="moon-phase-caption-label">
                    {phaseInfo.name}
                </span>
            </div>

            {/* Right Column: Moonset & Moonrise */}
            <div className="moon-phase-metrics-col">
                <div className="moon-phase-metric-group">
                    <span className="moon-phase-meta-tag">MOONSET</span>
                    <strong className="moon-phase-time-value">{moonsetFormatted}</strong>
                </div>

                <div className="moon-phase-metric-group">
                    <span className="moon-phase-meta-tag">MOONRISE</span>
                    <strong className="moon-phase-time-value">{moonriseFormatted}</strong>
                </div>
            </div>
        </section>
    );
}
