import { useEffect, useState } from "react";
import { getSkyPhase, getWeatherTone } from "../lib/skyTime";

export default function useWeatherSky(current) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const update = () => setNow(Date.now());
        const timer = window.setInterval(update, 30_000);
        document.addEventListener("visibilitychange", update);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", update);
        };
    }, []);
    const offset = Number.isFinite(current?.timezone_offset)
        ? current.timezone_offset : -new Date(now).getTimezoneOffset() * 60;
    return {
        phase: getSkyPhase(now, current),
        condition: getWeatherTone(current),
        now,
        localTime: new Date(now + offset * 1000).toLocaleString("en-US", {
            timeZone: "UTC", weekday: "short", month: "short", day: "numeric",
            hour: "numeric", minute: "2-digit",
        }),
    };
}
