import { useRef, useEffect } from "react";

export default function HourlyWeather({ data }) {
    if (!data?.hours?.length) return null;

    const hours = data.hours;
    const CARD_W = 110;
    const SVG_H = 100;
    const PAD_Y = 16;
    const totalW = hours.length * CARD_W;

    const temps = hours.map((h) => h.temp);
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const range = maxT - minT || 1;

    const getX = (i) => i * CARD_W + CARD_W / 2;
    const getY = (t) => PAD_Y + ((maxT - t) / range) * (SVG_H - PAD_Y * 2);

    const fmtTime = (dtTxt) =>
        new Date(dtTxt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });

    // Build filled-area polygon points
    const linePoints = hours.map((h, i) => `${getX(i)},${getY(h.temp)}`).join(" ");
    const fillPoints = [
        `${getX(0)},${SVG_H}`,
        linePoints,
        `${getX(hours.length - 1)},${SVG_H}`,
    ].join(" ");

    // Measure polyline length so we can animate stroke-dashoffset
    const polylineRef = useRef(null);
    const lineLen = useRef(2000);
    useEffect(() => {
        if (polylineRef.current) {
            lineLen.current = polylineRef.current.getTotalLength?.() ?? 2000;
            polylineRef.current.style.setProperty("--dash-total", lineLen.current);
            polylineRef.current.style.strokeDasharray = lineLen.current;
            polylineRef.current.style.strokeDashoffset = lineLen.current;
            // Trigger reflow so the animation plays from the start every render
            void polylineRef.current.getBoundingClientRect();
            polylineRef.current.classList.add("animate-svgDraw");
        }
    });

    return (
        <div className="animate-scaleIn rounded-2xl bg-zinc-900 border border-white/10 p-7">
            <h3 className="text-base font-semibold text-zinc-300 mb-5">Hourly Weather</h3>

            <div className="overflow-x-auto">
                <div style={{ width: totalW, minWidth: totalW }} className="relative select-none">

                    {/* ── Row 1: weather icons ── */}
                    <div className="flex">
                        {hours.map((h, i) => (
                            <div
                                key={i}
                                style={{ width: CARD_W, animationDelay: `${i * 35}ms` }}
                                className="animate-fadeSlideUp flex justify-center pb-1"
                            >
                                <img
                                    src={`https://openweathermap.org/img/wn/${h.icon}.png`}
                                    alt={h.description}
                                    className="h-12 w-12 transition-transform duration-300 hover:scale-110"
                                />
                            </div>
                        ))}
                    </div>

                    {/* ── Row 2: temperatures ── */}
                    <div className="flex">
                        {hours.map((h, i) => (
                            <div
                                key={i}
                                style={{ width: CARD_W, animationDelay: `${i * 35 + 80}ms` }}
                                className="animate-fadeSlideUp flex justify-center"
                            >
                                <span className="text-base font-bold text-white">{Math.round(h.temp)}°</span>
                            </div>
                        ))}
                    </div>

                    {/* ── Row 3: SVG line chart ── */}
                    <svg
                        width={totalW}
                        height={SVG_H}
                        style={{ display: "block", overflow: "visible" }}
                    >
                        <defs>
                            <linearGradient id="hGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="white" stopOpacity="0.12" />
                                <stop offset="100%" stopColor="white" stopOpacity="0" />
                            </linearGradient>
                        </defs>

                        {/* gradient fill — fades in with the card */}
                        <polygon points={fillPoints} fill="url(#hGrad)" style={{ opacity: 0, animation: "fadeSlideUp 0.8s 0.6s both" }} />

                        {/* temperature line — draws itself on */}
                        <polyline
                            ref={polylineRef}
                            points={linePoints}
                            fill="none"
                            stroke="white"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />

                        {/* dot markers — staggered fade in */}
                        {hours.map((h, i) => (
                            <circle
                                key={i}
                                cx={getX(i)}
                                cy={getY(h.temp)}
                                r="3.5"
                                fill="#18181b"
                                stroke="white"
                                strokeWidth="1.5"
                                style={{
                                    opacity: 0,
                                    animation: `fadeSlideUp 0.4s cubic-bezier(0.22,1,0.36,1) ${i * 35 + 900}ms both`,
                                }}
                            />
                        ))}
                    </svg>

                    {/* ── Row 4: humidity ── */}
                    <div className="flex mt-1">
                        {hours.map((h, i) => (
                            <div
                                key={i}
                                style={{ width: CARD_W, animationDelay: `${i * 35 + 160}ms` }}
                                className="animate-fadeSlideUp flex justify-center"
                            >
                                <span className="text-[13px] text-zinc-400">
                                    {i === 0 ? "" : "💧"}{h.humidity}%
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* ── Row 5: time labels ── */}
                    <div className="flex mt-1">
                        {hours.map((h, i) => (
                            <div
                                key={i}
                                style={{ width: CARD_W, animationDelay: `${i * 35 + 200}ms` }}
                                className="animate-fadeSlideUp flex justify-center"
                            >
                                <span className="text-[13px] text-zinc-600">{fmtTime(h.time)}</span>
                            </div>
                        ))}
                    </div>

                </div>
            </div>
        </div>
    );
}
