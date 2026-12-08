import { CheckCircle2, Shirt, Sparkles } from "lucide-react";

export default function AiInsights({ insights, loading = false }) {
    const content = insights || {
        summary: loading ? "Preparing your weather summary…" : "Weather guidance is unavailable right now.",
        outfit: loading ? "Finding clothing advice for these conditions…" : null,
        tips: [],
    };

    return (
        <aside className="portal-panel portal-insights-card" aria-busy={loading}>
            <div className="portal-panel-heading">
                <div>
                    <span className="portal-section-label"><Sparkles size={13} /> Smart guidance</span>
                    <h3>Today at a glance</h3>
                </div>
                <span className="portal-live-badge"><span /> {loading ? "Preparing…" : insights?.source === "ai" ? "AI guidance" : "Weather guidance"}</span>
            </div>

            <p className="portal-insight-summary">{content.summary}</p>

            {content.outfit && (
                <div className="portal-outfit-tip">
                    <span><Shirt size={18} /></span>
                    <div>
                        <small>Clothing recommendation</small>
                        <strong>{content.outfit}</strong>
                    </div>
                </div>
            )}

            {content.tips?.length > 0 && (
                <ul className="portal-insight-list">
                    {content.tips.slice(0, 3).map((tip) => (
                        <li key={tip}><CheckCircle2 size={15} /> <span>{tip}</span></li>
                    ))}
                </ul>
            )}
        </aside>
    );
}
