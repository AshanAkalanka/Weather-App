import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Cloud, Droplets, Layers, MapPin, Thermometer, Wind } from "lucide-react";

const WEATHER_LAYERS = [
    { id: "clouds_new", label: "Clouds", icon: Cloud, opacity: 1 },
    { id: "precipitation_new", label: "Radar", icon: Droplets, opacity: 0.72 },
    { id: "wind_new", label: "Wind", icon: Wind, opacity: 0.65 },
    { id: "temp_new", label: "Temp", icon: Thermometer, opacity: 0.60 },
    { id: "none", label: "Map", icon: Layers, opacity: 0 },
];

export default function WeatherLocationMap({ current }) {
    const mapElementRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const [activeLayer, setActiveLayer] = useState("clouds_new");
    const [overlayStatus, setOverlayStatus] = useState({ loading: true, failed: false });
    const [retryVersion, setRetryVersion] = useState(0);

    // Initialize Map once
    useEffect(() => {
        if (!mapElementRef.current || !Number.isFinite(current?.latitude) || !Number.isFinite(current?.longitude)) {
            return undefined;
        }

        const center = [current.latitude, current.longitude];
        const map = L.map(mapElementRef.current, {
            attributionControl: true,
            scrollWheelZoom: false,
        }).setView(center, 8);

        // Base Map Layer (OpenStreetMap)
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 18,
            className: "weather-map-base-tiles",
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
        }).addTo(map);

        // Keep weather above the base map and below the location marker.
        map.createPane("weatherOverlay");
        map.getPane("weatherOverlay").style.zIndex = "350";
        map.getPane("weatherOverlay").style.pointerEvents = "none";

        // Center Location Marker
        L.circleMarker(center, {
            radius: 8,
            color: "#ffffff",
            weight: 3,
            fillColor: "#0284c7",
            fillOpacity: 1,
        })
            .addTo(map)
            .bindPopup(`<strong>${current.city}, ${current.country}</strong>`);

        mapInstanceRef.current = map;

        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 120);

        return () => {
            clearTimeout(timer);
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, [current?.latitude, current?.longitude, current?.city, current?.country]);

    // Update active weather layer tile overlay reactively
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (activeLayer === "none") return;

        const layerConfig = WEATHER_LAYERS.find((l) => l.id === activeLayer);
        if (!layerConfig) return;

        // Add selected OpenWeatherMap weather layer (Method 2)
        const newLayer = L.tileLayer(`/api/weather/tile/${activeLayer}/{z}/{x}/{y}.png`, {
            maxZoom: 18,
            pane: "weatherOverlay",
            opacity: layerConfig.opacity,
            attribution: '&copy; <a href="https://openweathermap.org/" target="_blank" rel="noreferrer">OpenWeatherMap</a>',
        });
        newLayer.on("loading", () => setOverlayStatus({ loading: true, failed: false }));
        newLayer.on("tileerror", () => setOverlayStatus((status) => ({ ...status, failed: true })));
        newLayer.on("load", () => setOverlayStatus((status) => ({ ...status, loading: false })));
        newLayer.addTo(map);

        return () => {
            newLayer.off();
            newLayer.remove();
        };
    }, [activeLayer, retryVersion, current?.latitude, current?.longitude, current?.city, current?.country]);

    if (!Number.isFinite(current?.latitude) || !Number.isFinite(current?.longitude)) return null;

    return (
        <section className="portal-panel weather-location-panel" data-weather-layer={activeLayer} aria-label={`Location map for ${current.city}, ${current.country}`}>
            {/* Interactive Weather Layer Selector Bar in top-right */}
            <div className="weather-map-layer-bar" role="toolbar" aria-label="Weather layer selection">
                {WEATHER_LAYERS.map((layer) => {
                    const Icon = layer.icon;
                    const isActive = activeLayer === layer.id;
                    return (
                        <button
                            key={layer.id}
                            type="button"
                            className={`weather-map-layer-btn ${isActive ? "is-active" : ""}`}
                            onClick={() => setActiveLayer(layer.id)}
                            title={`Switch to ${layer.label} layer`}
                            aria-pressed={isActive}
                        >
                            <Icon size={13} />
                            <span>{layer.label}</span>
                        </button>
                    );
                })}
            </div>

            {activeLayer !== "none" && (overlayStatus.loading || overlayStatus.failed) && (
                <div className="weather-map-layer-status" role="status">
                    {overlayStatus.failed ? (
                        <>Some weather tiles could not load. <button type="button" onClick={() => setRetryVersion((version) => version + 1)}>Retry</button></>
                    ) : "Loading weather layer…"}
                </div>
            )}

            {activeLayer === "clouds_new" && !overlayStatus.loading && !overlayStatus.failed && (
                <div className="weather-map-cloud-legend" aria-label="Cloud cover: darker areas have less cloud, lighter areas have more">
                    <span>Cloud cover</span>
                    <div className="weather-map-cloud-scale" />
                    <div><span>Less</span><span>More</span></div>
                </div>
            )}

            {/* Floating City Location Chip in bottom-left */}
            <div className="weather-map-floating-chip" aria-hidden="true">
                <MapPin size={13} className="text-sky-400" />
                <span>{current.city}, {current.country}</span>
            </div>

            {/* Map Canvas */}
            <div
                ref={mapElementRef}
                className="weather-location-map"
                aria-label={`Map showing ${current.city}, ${current.country}`}
            />
        </section>
    );
}
