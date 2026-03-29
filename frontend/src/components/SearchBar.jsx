import { Search } from "lucide-react";

export default function SearchBar({ city, setCity, onSearch, loading }) {
    return (
        <div className="rounded-2xl bg-white/5 p-4 backdrop-blur">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 text-slate-400" size={18} />
                    <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !loading && city.trim() && onSearch()}
                        placeholder="Search city here (e.g. London)"
                        className="w-full rounded-xl border border-white/10 bg-black/20 py-2 pl-10 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-white/30"
                    />
                </div>
                <button
                    onClick={onSearch}
                    disabled={loading || !city.trim()}
                    className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow disabled:opacity-60"
                >
                    {loading ? "Loading..." : "Search"}
                </button>
            </div>
        </div>
    );
}