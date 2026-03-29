import { useEffect, useRef, useState } from "react";

const LAYERS = [
    { id: "clouds_new", label: "☁️ Clouds" },
    { id: "precipitation_new", label: "🌧 Rain" },
    { id: "temp_new", label: "🌡 Temp" },
    { id: "wind_new", label: "💨 Wind" },
];

export default function WeatherMap({ coords, apiKey }) {
    const mapRef = useRef(null);      // DOM node
    const leafletRef = useRef(null);   // L.map instance
    const owmLayerRef = useRef(null);  // current OWM L.tileLayer
    const markerRef = useRef(null);    // blue city dot
    const [activeLayer, setActiveLayer] = useState("clouds_new");

    // ── Initialise map once ──────────────────────────────────────────────────
    useEffect(() => {
        if (!coords || !apiKey || !mapRef.current) return;
        if (leafletRef.current) return;                     // already mounted

        const L = window.L;
        if (!L) return;

        const map = L.map(mapRef.current, {
            center: [coords.lat, coords.lon],
            zoom: 7,
            zoomControl: true,
            attributionControl: true,
        });

        // Base layer – standard OpenStreetMap
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "© OpenStreetMap contributors",
            maxZoom: 19,
        }).addTo(map);

        // Initial OWM weather overlay
        const owmLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/clouds_new/{z}/{x}/{y}.png?appid=${apiKey}`,
            { opacity: 0.6, maxZoom: 19 }
        ).addTo(map);

        // Blue city dot marker
        const dot = L.circleMarker([coords.lat, coords.lon], {
            radius: 10,
            fillColor: "#3b82f6",
            fillOpacity: 0.9,
            color: "#ffffff",
            weight: 2,
        })
            .addTo(map)
            .bindTooltip(coords.name || "City", {
                permanent: true,
                direction: "top",
                offset: [0, -12],
                className: "leaflet-city-label",
            });

        leafletRef.current = map;
        owmLayerRef.current = owmLayer;
        markerRef.current = dot;

        return () => {
            map.remove();
            leafletRef.current = null;
            owmLayerRef.current = null;
            markerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [coords, apiKey]);

    // ── Move blue dot + re-centre when city changes ─────────────────────────
    useEffect(() => {
        const map = leafletRef.current;
        const L = window.L;
        if (!map || !L || !coords) return;

        map.setView([coords.lat, coords.lon], 7, { animate: true });

        // Remove old marker and place a new one at new city
        if (markerRef.current) map.removeLayer(markerRef.current);
        const dot = L.circleMarker([coords.lat, coords.lon], {
            radius: 10,
            fillColor: "#3b82f6",
            fillOpacity: 0.9,
            color: "#ffffff",
            weight: 2,
        })
            .addTo(map)
            .bindTooltip(coords.name || "City", {
                permanent: true,
                direction: "top",
                offset: [0, -12],
                className: "leaflet-city-label",
            });
        markerRef.current = dot;
    }, [coords]);

    // ── Swap OWM layer when user picks a different one ───────────────────────
    useEffect(() => {
        const map = leafletRef.current;
        const L = window.L;
        if (!map || !L || !apiKey) return;

        if (owmLayerRef.current) {
            map.removeLayer(owmLayerRef.current);
        }
        const newLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/${activeLayer}/{z}/{x}/{y}.png?appid=${apiKey}`,
            { opacity: 0.6, maxZoom: 19 }
        ).addTo(map);
        owmLayerRef.current = newLayer;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeLayer]);

    if (!coords || !apiKey) return null;

    return (
        <div className="rounded-2xl bg-zinc-900 border border-white/10 p-7">
            {/* Header */}
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                <h3 className="text-base font-semibold text-zinc-300">🗺️ Weather Map</h3>

                {/* Layer selector */}
                <div className="flex gap-2 flex-wrap">
                    {LAYERS.map((l) => (
                        <button
                            key={l.id}
                            onClick={() => setActiveLayer(l.id)}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition border ${activeLayer === l.id
                                ? "bg-white text-black border-white"
                                : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"
                                }`}
                        >
                            {l.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Map container */}
            <div
                ref={mapRef}
                style={{ height: 380, borderRadius: "0.75rem", overflow: "hidden" }}
                className="w-full bg-zinc-800"
            />

            <p className="mt-2 text-[11px] text-zinc-600">
                © OpenStreetMap contributors · © CARTO · Weather tiles by OpenWeatherMap
            </p>
        </div>
    );
}
