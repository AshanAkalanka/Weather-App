import { useState } from "react";
import { Pause, Play } from "lucide-react";

// Deterministic PRNG ensures stars are scattered organically across the sky without lines or clustering
function mulberry32(a) {
    return function () {
        let t = (a += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Generate an organic, well-spread field of stars (no lines or grids)
function createStarsField() {
    const random = mulberry32(982451653);
    const cols = 9;
    const rows = 8;
    const list = [];
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            const left = +(((c + 0.12 + random() * 0.76) / cols) * 98 + 1).toFixed(2);
            const top = +(((r + 0.12 + random() * 0.76) / rows) * 85 + 2).toFixed(2);
            const size = random() > 0.82 ? 3 : random() > 0.45 ? 2 : 1.5;
            const delay = +(-random() * 8).toFixed(1);
            const duration = +(4 + random() * 5).toFixed(1);
            const opacity = +(0.4 + random() * 0.55).toFixed(2);
            list.push({
                left: `${left}%`,
                top: `${top}%`,
                width: `${size}px`,
                height: `${size}px`,
                animationDelay: `${delay}s`,
                animationDuration: `${duration}s`,
                opacity,
            });
        }
    }
    return list;
}

const stars = createStarsField();

const particles = Array.from({ length: 44 }, (_, i) => ({
    left: `${+((i * (100 / 44) + (i * 7.9) % 3) % 100).toFixed(2)}%`,
    animationDelay: `${+(-((i * 1.37) % 5)).toFixed(2)}s`,
    animationDuration: `${+(0.75 + ((i * 0.23) % 0.6)).toFixed(2)}s`,
}));

export default function WeatherSky({ phase, condition = "clear" }) {
    const [paused, setPaused] = useState(() =>
        typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    function toggleMotion() {
        setPaused(previous => !previous);
    }
    return (
        <>
            <div className={`weather-sky ${paused ? "is-paused" : ""}`} data-phase={phase} data-condition={condition} aria-hidden="true">
                <div className="sky-atmosphere" />
                <div className="sky-sun" />
                <div className="sky-moon" />
                <div className="sky-stars">{stars.map((style, i) => <i key={i} style={style} />)}</div>
                <div className="sky-cloud sky-cloud-one" />
                <div className="sky-cloud sky-cloud-two" />
                {["rain", "storm", "snow"].includes(condition) && (
                    <div className="sky-precipitation">{(condition === "snow" ? particles.slice(0, 32) : particles).map((style, i) => <i key={i} style={style} />)}</div>
                )}
                <div className="sky-shade" />
            </div>
            <button type="button" className="sky-motion-toggle" onClick={toggleMotion} aria-pressed={paused}>
                {paused ? <Play size={13} /> : <Pause size={13} />}
                <span>{paused ? "Resume sky" : "Pause sky"}</span>
            </button>
        </>
    );
}
