export default function AiInsights({ insights }) {
    if (!insights) return null;

    return (
        <div className="animate-scaleIn rounded-2xl bg-white/5 p-6 backdrop-blur">
            <h3
                className="text-base font-semibold text-white mb-3 animate-fadeSlideUp"
                style={{ animationDelay: "40ms" }}
            >
                AI Insights
            </h3>

            <p
                className="text-base text-zinc-300 leading-relaxed animate-fadeSlideUp"
                style={{ animationDelay: "100ms" }}
            >
                {insights.summary}
            </p>

            {insights.outfit && (
                <div
                    className="animate-fadeSlideUp mt-4 rounded-xl border border-white/10 bg-black/20 p-4 transition-colors hover:bg-white/5"
                    style={{ animationDelay: "180ms" }}
                >
                    <p className="text-sm text-zinc-500 mb-1">What to wear</p>
                    <p className="text-base font-semibold text-white">👕 {insights.outfit}</p>
                </div>
            )}

            {insights.tips?.length > 0 && (
                <div
                    className="animate-fadeSlideUp mt-4"
                    style={{ animationDelay: "240ms" }}
                >
                    <p className="text-sm text-zinc-500 mb-2">Tips</p>
                    <ul className="space-y-1.5">
                        {insights.tips.map((tip, i) => (
                            <li
                                key={i}
                                className="animate-fadeSlideUp flex items-start gap-2 text-base text-zinc-300"
                                style={{ animationDelay: `${280 + i * 60}ms` }}
                            >
                                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-zinc-500 shrink-0" />
                                {tip}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
