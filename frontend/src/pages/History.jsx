import { useEffect, useState } from "react";
import { api } from "../api/client";
import { getDeviceId } from "../lib/deviceId";
import { Clock } from "lucide-react";

export default function History() {
    const [items, setItems] = useState([]);

    const load = async () => {
        try {
            const deviceId = getDeviceId();
            const r = await api.get("/history", { params: { deviceId } });
            setItems(r.data);
        } catch { /* silent */ }
    };

    useEffect(() => { load(); }, []);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <Clock size={20} className="text-zinc-400" />
                <div>
                    <h2 className="text-lg font-semibold text-white">Search History</h2>
                    <p className="text-sm text-zinc-500">Your last 50 searches</p>
                </div>
            </div>

            <div className="space-y-2">
                {items.length === 0 && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-zinc-500">
                        No search history yet. Start searching for cities!
                    </div>
                )}

                {items.map((x) => (
                    <div
                        key={x.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                    >
                        <p className="font-semibold text-white">{x.city}</p>
                        <p className="text-xs text-zinc-500">
                            {new Date(x.searched_at).toLocaleString()}
                        </p>
                    </div>
                ))}
            </div>
        </div>
    );
}