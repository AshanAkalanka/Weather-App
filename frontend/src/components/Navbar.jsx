import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useSearchParams } from "react-router-dom";
import { CalendarDays, Home, Info, MapPin, Menu, Sparkles, Star, X } from "lucide-react";
import AppearanceSettings from "./AppearanceSettings";

const TODAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
});

const prefetchMap = {
    "/": () => import("../pages/Dashboard"),
    "/favorites": () => import("../pages/Favorites"),
    "/ai": () => import("../pages/AiChat"),
    "/about": () => import("../pages/About"),
};

const prefetch = (path) => {
    try {
        prefetchMap[path]?.();
    } catch {
        // Ignore prefetch failures
    }
};

export default function Navbar() {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const [menuOpen, setMenuOpen] = useState(false);
    const headerRef = useRef(null);
    const menuButtonRef = useRef(null);
    const currentCity = location.pathname === "/weather" ? searchParams.get("city") : null;

    const closeMenu = () => setMenuOpen(false);

    useEffect(() => {
        if (!menuOpen) return;
        headerRef.current?.querySelector(".pill-nav-links a")?.focus();
        const onPointerDown = (event) => {
            if (!headerRef.current?.contains(event.target)) setMenuOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                setMenuOpen(false);
                menuButtonRef.current?.focus();
            }
        };
        const close = () => setMenuOpen(false);
        const desktop = window.matchMedia("(min-width: 769px)");
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        desktop.addEventListener("change", close);
        window.addEventListener("popstate", close);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
            desktop.removeEventListener("change", close);
            window.removeEventListener("popstate", close);
        };
    }, [menuOpen]);

    const navLinkClass = ({ isActive }) =>
        `pill-link ${isActive ? "is-active" : ""}`;

    return (
        <header ref={headerRef} className="pill-navbar-wrapper" aria-label="Main Navigation" onBlur={(event) => {
            if (menuOpen && !headerRef.current?.contains(event.relatedTarget)) closeMenu();
        }}>
            <div className={`pill-navbar${menuOpen ? " is-menu-open" : ""}`}>
                {/* Brand / Logo */}
                <div className="flex items-center gap-2.5">
                    <NavLink
                        to="/"
                        onClick={closeMenu}
                        onMouseEnter={() => prefetch("/")}
                        onFocus={() => prefetch("/")}
                        className="pill-nav-brand"
                        aria-label="Weather Site Home"
                    >
                        <span className="brand-mark-pill">
                            <img src="/logo.png" alt="Weather App Logo" className="brand-logo-img" />
                        </span>
                        <span className="brand-name">Weather App</span>
                    </NavLink>
                </div>

                {/* Center Segmented Pill Links */}
                <nav id="primary-navigation" className="pill-nav-links" aria-label="Primary Navigation">
                    <NavLink
                        to="/"
                        onClick={closeMenu}
                        end
                        className={navLinkClass}
                        onMouseEnter={() => prefetch("/")}
                        onFocus={() => prefetch("/")}
                    >
                        <Home size={16} />
                        <span>Home</span>
                    </NavLink>
                    <NavLink
                        to="/favorites"
                        onClick={closeMenu}
                        className={navLinkClass}
                        onMouseEnter={() => prefetch("/favorites")}
                        onFocus={() => prefetch("/favorites")}
                    >
                        <Star size={16} />
                        <span>Favourites</span>
                    </NavLink>
                    <NavLink
                        to="/ai"
                        onClick={closeMenu}
                        className={navLinkClass}
                        onMouseEnter={() => prefetch("/ai")}
                        onFocus={() => prefetch("/ai")}
                    >
                        <Sparkles size={16} />
                        <span>Weather AI</span>
                    </NavLink>
                    <NavLink
                        to="/about"
                        onClick={closeMenu}
                        className={navLinkClass}
                        onMouseEnter={() => prefetch("/about")}
                        onFocus={() => prefetch("/about")}
                    >
                        <Info size={16} />
                        <span>About</span>
                    </NavLink>
                </nav>

                {/* Right Side Actions & Settings */}
                <div className="pill-nav-actions">
                    {currentCity ? (
                        <span className="pill-date-badge hidden lg:inline-flex items-center gap-1.5">
                            <MapPin size={13} className="text-sky-500" />
                            <span className="truncate max-w-[130px]">{currentCity}</span>
                        </span>
                    ) : (
                        <span className="pill-date-badge hidden lg:inline-flex items-center gap-1.5">
                            <CalendarDays size={13} />
                            <span>{TODAY_FORMATTER.format(new Date())}</span>
                        </span>
                    )}

                    <AppearanceSettings />
                    <button
                        ref={menuButtonRef}
                        type="button"
                        className="mobile-nav-toggle"
                        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                        aria-expanded={menuOpen}
                        aria-controls="primary-navigation"
                        onClick={() => setMenuOpen(open => !open)}
                    >
                        {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
                    </button>
                </div>
            </div>
        </header>
    );
}
