import { useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";

export default function PageTransition({ children }) {
    const location = useLocation();
    const barRef = useRef(null);

    // Show the top progress bar on every route change
    useEffect(() => {
        const bar = document.createElement("div");
        bar.className = "nav-progress";
        document.body.appendChild(bar);

        // Remove after animation finishes
        const timer = setTimeout(() => bar.remove(), 750);
        return () => { clearTimeout(timer); bar.remove(); };
    }, [location.pathname]);

    return (
        // key forces React to remount (restart animation) on every route change
        <div key={location.pathname} className="page-enter">
            {children}
        </div>
    );
}
