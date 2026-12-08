import { useLocation } from "react-router-dom";
import { useEffect } from "react";

export default function PageTransition({ children }) {
    const location = useLocation();
    const routeKey = `${location.pathname}${location.search}`;

    useEffect(() => {
        // Smoothly scroll to top on page navigation
        window.scrollTo({ top: 0, behavior: "instant" });
    }, [routeKey]);

    return (
        <>
            <div key={`progress-${routeKey}`} className="nav-progress-bar" role="progressbar" aria-hidden="true" />
            <div key={routeKey} className="page-enter flex-1 flex flex-col w-full">
                {children}
            </div>
        </>
    );
}
