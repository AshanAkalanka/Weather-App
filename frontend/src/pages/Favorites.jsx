import { useEffect, useState } from "react";
import { api } from "../api/client";
import { getDeviceId } from "../lib/deviceId";
import { Trash2, Star } from "lucide-react";

export default function Favorites() {
    const [items, setItems] = useState([]);

    const load = async () => {
        try {
            const deviceId = getDeviceId();
            const r = await api.get("/favorites", { params: { deviceId } });
            setItems(r.data);
        } catch { /* silent */ }
    };

    const remove = async (id) => {
        await api.delete(`/favorites/${id}`);
        load();
    };

    useEffect(() => { load(); }, []);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <Star size={20} className="text-yellow-400" />
                <div>
                    <h2 className="text-lg font-semibold text-white">Favorites</h2>
                    <p className="text-sm text-zinc-500">Cities you saved</p>
                </div>
            </div>

            <div className="space-y-2">
                {items.length === 0 && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-zinc-500">
                        No favorites saved yet. Search a city and save it!
                    </div>
                )}

                {items.map((x) => (
                    <div
                        key={x.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/8 transition"
                    >
                        <div>
                            <p className="font-semibold text-white">{x.city}</p>
                            <p className="text-xs text-zinc-500">{new Date(x.created_at).toLocaleString()}</p>
                        </div>
                        <button
                            onClick={() => remove(x.id)}
                            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/20 hover:border-red-500/30 hover:text-red-300 transition"
                        >
                            <Trash2 size={12} /> Remove
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}