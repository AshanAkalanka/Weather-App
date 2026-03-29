import { NavLink } from "react-router-dom";
import { CloudSun, Star, History as HistoryIcon } from "lucide-react";

const navClass = ({ isActive }) =>
    `flex items-center gap-2 rounded-xl px-4 py-1.5 text-sm font-medium transition ${isActive
        ? "bg-white text-black shadow"
        : "border border-white/10 bg-white/5 text-white hover:bg-white/10"
    }`;

export default function Layout({ children }) {
    return (
        <div className="min-h-screen bg-black text-white flex flex-col">
            <div className="mx-auto w-full max-w-6xl px-4 py-6 flex flex-col flex-1">
                <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-white/5 pb-5">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Weather App</h1>
                    </div>

                    <nav className="flex gap-2">
                        <NavLink to="/" className={navClass}>
                            <CloudSun size={15} /> Dashboard
                        </NavLink>
                        <NavLink to="/favorites" className={navClass}>
                            <Star size={15} /> Favorites
                        </NavLink>
                        <NavLink to="/history" className={navClass}>
                            <HistoryIcon size={15} /> History
                        </NavLink>
                    </nav>
                </header>

                <main className="mt-6 flex-1">{children}</main>

                <footer className="mt-10 text-center text-xs text-zinc-600 border-t border-white/5 pt-5">
                    Weather App | 2026
                </footer>
            </div>
        </div>
    );
}