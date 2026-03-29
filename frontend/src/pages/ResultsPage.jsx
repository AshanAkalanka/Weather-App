import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { getDeviceId } from "../lib/deviceId";
import WeatherCard from "../components/WeatherCard";
import ForecastCards from "../components/ForecastCards";
import AiInsights from "../components/AiInsights";
import { CloudSun, Star, ArrowLeft } from "lucide-react";

export default function ResultsPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const city = searchParams.get("city") || "";

    const [loading, setLoading] = useState(false);
    const [current, setCurrent] = useState(null);
    const [forecast, setForecast] = useState(null);
    const [insights, setInsights] = useState(null);
    const [error, setError] = useState("");

    const fetchData = async (q) => {
        if (!q) return;
        try {
            setLoading(true);
            setError("");
            const [cur, fore, ai] = await Promise.all([
                api.get("/weather/current", { params: { city: q } }),
                api.get("/weather/forecast", { params: { city: q } }),
                api.get("/weather/insights", { params: { city: q } }),
            ]);
            setCurrent(cur.data);
            setForecast(fore.data);
            setInsights(ai.data);
        } catch (e) {
            setError(e.response?.data?.message || e.message || "Failed to load weather data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (city) fetchData(city);
    }, [city]);

    const addFavorite = async () => {
        try {
            const deviceId = getDeviceId();
            const favCity = (current?.city || city).trim();
            if (!favCity) return;
            await api.post("/favorites", { deviceId, city: favCity });
            alert("Saved to favorites ✅");
        } catch {
            alert("Failed to save favorite");
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
            <div className="mx-auto max-w-6xl px-4 py-6">
                {/* Header */}
                <header className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => window.close()}
                            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 hover:bg-white/10 transition"
                        >
                            <ArrowLeft size={16} /> Close
                        </button>
                        <div className="flex items-center gap-2">
                            <CloudSun size={18} className="text-indigo-400" />
                            <span className="text-lg font-semibold">AI Weather</span>
                        </div>
                    </div>

                    {current && (
                        <button
                            onClick={addFavorite}
                            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10 transition"
                        >
                            <Star size={16} className="text-yellow-400" />
                            Save {current.city}
                        </button>
                    )}
                </header>

                {/* Loading state */}
                {loading && (
                    <div className="flex flex-col items-center justify-center py-32 gap-4">
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500/30 border-t-indigo-400" />
                        <p className="text-slate-400 text-sm">Fetching weather for <span className="text-white font-semibold">{city}</span>…</p>
                    </div>
                )}

                {/* Error state */}
                {!loading && error && (
                    <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
                        <p className="text-red-300 font-semibold text-lg mb-1">City not found</p>
                        <p className="text-red-400 text-sm">{error}</p>
                        <button
                            onClick={() => window.close()}
                            className="mt-4 rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/15 transition"
                        >
                            Go back and try again
                        </button>
                    </div>
                )}

                {/* Results */}
                {!loading && !error && current && (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                        <div className="lg:col-span-2 space-y-5">
                            <WeatherCard data={current} />
                            <ForecastCards forecast={forecast} />
                        </div>
                        <AiInsights insights={insights} />
                    </div>
                )}
            </div>
        </div>
    );
}
