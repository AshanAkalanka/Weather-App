import { useState } from "react";
import { AlertOctagon, AlertTriangle, ChevronDown, ChevronUp, ShieldAlert, ShieldCheck } from "lucide-react";

export default function WeatherAlerts({ alerts = [] }) {
    const [expandedAlertId, setExpandedAlertId] = useState(null);

    const hasAlerts = Array.isArray(alerts) && alerts.length > 0;

    if (!hasAlerts) {
        return null;
    }

    return (
        <section className="weather-alerts-container" aria-label="Severe weather alerts">
            {alerts.map((alert, index) => {
                const isExpanded = expandedAlertId === alert.id || (expandedAlertId === null && index === 0);
                const isExtreme = alert.severity === "EXTREME" || alert.severity === "SEVERE";

                return (
                    <article
                        key={alert.id || index}
                        className={`weather-alert-card ${isExtreme ? "is-extreme" : "is-warning"}`}
                    >
                        <header
                            className="weather-alert-header"
                            onClick={() => setExpandedAlertId(isExpanded ? "" : alert.id)}
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setExpandedAlertId(isExpanded ? "" : alert.id);
                                }
                            }}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <span className={`weather-alert-icon-wrap ${isExtreme ? "bg-rose-500/20 text-rose-300" : "bg-amber-500/20 text-amber-300"}`}>
                                    {isExtreme ? <AlertOctagon size={20} /> : <AlertTriangle size={20} />}
                                </span>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${isExtreme ? "bg-rose-500 text-white" : "bg-amber-500 text-black font-semibold"}`}>
                                            {alert.severity || "WARNING"}
                                        </span>
                                        {alert.area && (
                                            <span className="text-xs text-slate-300 truncate">
                                                {alert.area}
                                            </span>
                                        )}
                                    </div>
                                    <h3 className="weather-alert-title truncate">
                                        {alert.title}
                                    </h3>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                                <span className="text-xs text-slate-400 hidden sm:inline">
                                    {isExpanded ? "Collapse" : "View advice"}
                                </span>
                                <span className="text-slate-400 p-1">
                                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                </span>
                            </div>
                        </header>

                        {isExpanded && (
                            <div className="weather-alert-body">
                                {alert.description && (
                                    <p className="weather-alert-description">
                                        {alert.description}
                                    </p>
                                )}

                                {Array.isArray(alert.instructions) && alert.instructions.length > 0 && (
                                    <div className="weather-alert-instructions">
                                        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                                            <ShieldAlert size={14} /> Official Instructions:
                                        </h4>
                                        <ul className="list-disc pl-5 text-xs text-slate-200 space-y-1 mt-1">
                                            {alert.instructions.map((inst, i) => (
                                                <li key={i}>{inst}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {Array.isArray(alert.safety_recommendations) && alert.safety_recommendations.length > 0 && (
                                    <div className="weather-alert-recommendations mt-3">
                                        <h4 className="text-xs font-semibold text-amber-300">Safety Recommendations:</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1.5">
                                            {alert.safety_recommendations.map((rec, i) => (
                                                <div key={i} className="p-2 rounded-lg bg-black/20 border border-white/5 text-xs text-slate-300">
                                                    {rec.title && <strong className="block text-white font-medium mb-0.5">{rec.title}</strong>}
                                                    {rec.description || rec}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="weather-alert-meta mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 flex-wrap gap-2">
                                    <span>Certainty: <strong className="text-slate-200">{alert.certainty}</strong></span>
                                    <span>Urgency: <strong className="text-slate-200">{alert.urgency}</strong></span>
                                    {alert.expiration_time && (
                                        <span>Expires: <strong className="text-slate-200">{new Date(alert.expiration_time).toLocaleString()}</strong></span>
                                    )}
                                </div>
                            </div>
                        )}
                    </article>
                );
            })}
        </section>
    );
}
