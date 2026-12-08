import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import {
    AlertCircle,
    Check,
    ChevronDown,
    ChevronUp,
    CloudRain,
    CloudSun,
    Copy,
    Droplets,
    MapPin,
    Plus,
    RotateCcw,
    SendHorizontal,
    ShieldCheck,
    Shirt,
    Sparkles,
    Sun,
    ThumbsDown,
    ThumbsUp,
    User,
    Wind,
    Zap,
} from "lucide-react";
import { api } from "../api/client";
import FormattedAiMessage from "../components/FormattedAiMessage";

const STARTER_QUESTIONS = [
    "What should I wear today if it's 28°C and sunny?",
    "How should I prepare for a thunderstorm?",
    "What is the difference between humidity and dew point?",
    "What causes the monsoon season?",
];

const SUGGESTION_SETS = {
    morning: [
        "Will I need an umbrella this morning?",
        "What should I wear for today's morning commute?",
        "Is it a good morning for an outdoor workout?",
        "How will the temperature change before noon?",
        "What does today's UV index mean for me?",
        "Will morning fog affect visibility today?",
        "When is the best time for a morning walk?",
        "How humid will it feel this morning?",
    ],
    afternoon: [
        "What will the weather feel like this afternoon?",
        "Is there a chance of rain before sunset?",
        "How can I stay safe during peak UV hours?",
        "Is it a good afternoon for outdoor plans?",
        "When will today's temperature reach its peak?",
        "Could thunderstorms develop later today?",
        "What should I pack for an afternoon trip?",
        "How does humidity affect the heat index?",
    ],
    evening: [
        "Will it rain during the evening commute?",
        "What should I wear if I go out tonight?",
        "Is the weather suitable for an evening walk?",
        "How quickly will it cool after sunset?",
        "Will strong winds continue this evening?",
        "What will visibility be like tonight?",
        "Is there any severe weather risk this evening?",
        "What time is sunset and what will conditions be like?",
    ],
    night: [
        "What will the weather be like overnight?",
        "Should I expect rain while I sleep?",
        "How cool will it get before sunrise?",
        "Will tomorrow morning be foggy?",
        "Are there any overnight weather alerts?",
        "What should I prepare for tomorrow morning?",
        "Will the wind settle down overnight?",
        "Why can nights feel warmer when humidity is high?",
    ],
};

const getSuggestions = (date) => {
    const hour = date.getHours();
    const period = hour >= 5 && hour < 12
        ? "morning"
        : hour < 17
            ? "afternoon"
            : hour < 21
                ? "evening"
                : "night";
    const questions = SUGGESTION_SETS[period] || STARTER_QUESTIONS;
    const offset = Math.floor(date.getMinutes() / 5) % questions.length;

    return Array.from({ length: 4 }, (_, index) => questions[(offset + index) % questions.length]);
};

const SUGGESTION_ICONS = [CloudRain, Shirt, Sun, Wind];

export default function AiChat() {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [suggestionTime, setSuggestionTime] = useState(() => new Date());
    const [ageConfirmed, setAgeConfirmed] = useState(() => sessionStorage.getItem("weather-ai-age-confirmed") === "true");
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [expandedThoughts, setExpandedThoughts] = useState({});
    const [feedback, setFeedback] = useState({});
    const chatEndRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    useEffect(() => {
        const timer = window.setInterval(() => setSuggestionTime(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    const suggestedQuestions = getSuggestions(suggestionTime);

    const toggleThought = (index) => {
        setExpandedThoughts((prev) => ({
            ...prev,
            [index]: !prev[index],
        }));
    };

    const handleFeedback = (index, type) => {
        setFeedback((prev) => ({
            ...prev,
            [index]: prev[index] === type ? null : type,
        }));
    };

    const handleRegenerate = (assistantIndex) => {
        let lastUserMessage = "";
        for (let i = assistantIndex - 1; i >= 0; i--) {
            if (messages[i]?.role === "user") {
                lastUserMessage = messages[i].content;
                break;
            }
        }
        if (lastUserMessage) {
            setMessages((prev) => prev.slice(0, assistantIndex));
            sendMessage(lastUserMessage);
        }
    };

    const sendMessage = async (text) => {
        const question = (text || input).trim();
        if (!question || loading) return;

        const history = messages
            .filter((message) => message.role === "user" || message.role === "assistant")
            .map(({ role, content }) => ({ role, content }));

        setInput("");
        setMessages((previous) => [...previous, { role: "user", content: question }]);
        setLoading(true);

        try {
            const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const response = await api.post(
                "/ai/chat",
                { message: question, history, timeZone, ageConfirmed: true },
                { timeout: 60000 }
            );

            const thoughtProcess = response.data.thoughtProcess || (
                response.data.location
                    ? `City status requested for ${response.data.location}. Synthesizing data from \`weather_tool\`, \`forecast_tool\`, and \`meteo_model\`.`
                    : `Inquiry analyzed. Synthesizing data from \`meteorological_knowledge_base\` and atmospheric models.`
            );

            setMessages((previous) => [...previous, {
                role: "assistant",
                content: response.data.reply,
                grounded: response.data.grounded === true,
                source: response.data.weatherSource || null,
                location: response.data.location || null,
                thoughtProcess,
            }]);
        } catch (error) {
            const message = error.response?.data?.message || "Weather AI is unavailable right now. Please try again.";
            setMessages((previous) => [...previous, { role: "error", content: message }]);
        } finally {
            setLoading(false);
            textareaRef.current?.focus();
        }
    };

    const handleCopy = async (text, index) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedIndex(index);
            setTimeout(() => setCopiedIndex(null), 2000);
        } catch {
            // Clipboard copy failed silently
        }
    };

    const handleClearChat = () => {
        setMessages([]);
        setInput("");
        textareaRef.current?.focus();
    };

    const getFollowups = (lastMessage) => {
        if (!lastMessage || lastMessage.role !== "assistant") return [];
        if (lastMessage.location) {
            return [
                `What should I wear in ${lastMessage.location}?`,
                `Will it rain tomorrow in ${lastMessage.location}?`,
                `What are the wind and humidity levels in ${lastMessage.location}?`,
                `Is the weather good for outdoor plans in ${lastMessage.location}?`,
            ];
        }
        return [
            "What should I wear today?",
            "Will it rain tomorrow?",
            "How does humidity affect the feels-like temperature?",
            "Safety tips for severe weather",
        ];
    };

    const handleKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    };

    const confirmAge = () => {
        sessionStorage.setItem("weather-ai-age-confirmed", "true");
        setAgeConfirmed(true);
    };

    if (!ageConfirmed) {
        return (
            <div className="ai-page flex-1 flex flex-col justify-center items-center px-4 py-12 sm:px-6">
                <section className="app-panel w-full max-w-xl rounded-3xl border p-7 text-center sm:p-10" aria-labelledby="weather-ai-access-title">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#003b95]/10 text-[#003b95]"><ShieldCheck size={24} /></span>
                    <h1 id="weather-ai-access-title" className="app-title mt-5 text-2xl font-semibold">Weather AI access</h1>
                    <p className="app-muted mt-3 text-sm leading-6">
                        Google’s current Gemini API terms require users of this API client to be 18 or older. Your questions are sent to Google Gemini for processing; do not include sensitive, confidential, or personal information.
                    </p>
                    <button type="button" onClick={confirmAge} className="favorites-primary-action mx-auto mt-7">
                        I confirm I am 18 or older
                    </button>
                    <NavLink to="/" className="app-muted mt-4 block text-sm underline">Return to dashboard</NavLink>
                </section>
            </div>
        );
    }

    return (
        <div className="ai-page ai-chat-page flex-1 flex flex-col h-[calc(100svh-5.5rem)] min-h-[calc(100svh-5.5rem)]">
            <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-3 pb-3 sm:px-6 justify-between min-h-0">
                {messages.length > 0 && (
                    <div className="flex items-center justify-between py-2 px-1 mb-2 border-b border-[var(--app-border)] flex-shrink-0">
                        <div className="flex items-center gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#003b95]">
                                <Sparkles size={14} /> Weather AI
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleClearChat}
                            className="chat-copy-btn flex items-center gap-1.5 text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] transition-colors px-2.5 py-1 rounded-full bg-[color-mix(in_srgb,var(--app-panel)_80%,transparent)] border border-[var(--app-border)]"
                            title="Start a new chat conversation"
                        >
                            <RotateCcw size={12} />
                            <span>New Chat</span>
                        </button>
                    </div>
                )}
                {messages.length === 0 ? (
                    <section className="ai-welcome flex flex-1 flex-col justify-center animate-fadeSlideUp overflow-y-auto my-auto py-4">
                        <div className="ai-welcome-copy">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#003b95]/10 text-[#003b95] mb-3 mx-auto">
                                <Zap size={13} /> Weather AI
                            </div>
                            <h1 className="app-title text-3xl font-semibold tracking-tight sm:text-4xl">How can I help you today?</h1>
                            <p className="app-muted mt-3 text-sm leading-6 sm:text-base max-w-xl mx-auto">
                                Ask about live conditions, hourly & multi-day forecasts, outfit advice, travel planning, or atmospheric science.
                            </p>
                        </div>

                        <div className="ai-suggestions" aria-label="Suggested weather questions">
                            {suggestedQuestions.map((question, index) => {
                                const SuggestionIcon = SUGGESTION_ICONS[index % SUGGESTION_ICONS.length];
                                return (
                                    <button
                                        key={question}
                                        type="button"
                                        onClick={() => sendMessage(question)}
                                        className="ai-suggestion-row animate-fadeSlideUp"
                                        style={{ animationDelay: `${index * 55}ms` }}
                                    >
                                        <span className={`ai-suggestion-icon tone-${index + 1}`}><SuggestionIcon size={18} /></span>
                                        <span>{question}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                ) : (
                    <section className="chat-scroll flex-1 space-y-6 overflow-y-auto pr-1 pb-4 min-h-0" aria-live="polite">
                        {messages.map((message, index) => {
                            if (message.role === "user") {
                                return (
                                    <div key={`user-${index}`} className="chat-message user-message flex justify-end gap-3 animate-fadeSlideUp">
                                        <div className="chat-bubble user">
                                            {message.content}
                                        </div>
                                    </div>
                                );
                            }

                            if (message.role === "error") {
                                return (
                                    <div key={`error-${index}`} className="chat-message error-message flex gap-3 animate-fadeSlideUp">
                                        <span className="chat-avatar error"><AlertCircle size={15} /></span>
                                        <div className="chat-bubble error">{message.content}</div>
                                    </div>
                                );
                            }

                            return (
                                <div key={`assistant-${index}`} className="chat-message assistant-message flex flex-col w-full animate-fadeSlideUp">
                                    {/* Collapsible Thought Process Pill (Image 3 & 4) */}
                                    {message.thoughtProcess && (
                                        <div className="ai-thought-wrapper">
                                            <button
                                                type="button"
                                                onClick={() => toggleThought(index)}
                                                className="ai-thought-trigger"
                                                aria-expanded={expandedThoughts[index] ?? false}
                                            >
                                                <span>Thought process</span>
                                                {expandedThoughts[index] ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                            </button>
                                            {expandedThoughts[index] && (
                                                <div className="ai-thought-box animate-fadeSlideUp">
                                                    <FormattedAiMessage content={message.thoughtProcess} />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Main Formatted Report (Image 3) */}
                                    <div className="ai-response-body">
                                        <FormattedAiMessage content={message.content} />
                                    </div>

                                    {/* Action Bar with Copy, Thumbs Up, Thumbs Down, Regenerate (Image 3 & 4) */}
                                    <div className="ai-action-bar">
                                        <button
                                            type="button"
                                            onClick={() => handleCopy(message.content, index)}
                                            className="ai-action-btn"
                                            title="Copy response"
                                            aria-label="Copy response"
                                        >
                                            {copiedIndex === index ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleFeedback(index, "up")}
                                            className={`ai-action-btn ${feedback[index] === "up" ? "text-[#003b95] is-active" : ""}`}
                                            title="Good response"
                                            aria-label="Good response"
                                        >
                                            <ThumbsUp size={16} className={feedback[index] === "up" ? "fill-current" : ""} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleFeedback(index, "down")}
                                            className={`ai-action-btn ${feedback[index] === "down" ? "text-rose-400 is-active" : ""}`}
                                            title="Bad response"
                                            aria-label="Bad response"
                                        >
                                            <ThumbsDown size={16} className={feedback[index] === "down" ? "fill-current" : ""} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRegenerate(index)}
                                            className="ai-action-btn"
                                            title="Regenerate response"
                                            aria-label="Regenerate response"
                                        >
                                            <RotateCcw size={16} />
                                        </button>
                                    </div>

                                    {/* Suggested Follow-ups */}
                                    {index === messages.length - 1 && !loading && (
                                        <div className="ai-followup-container" aria-label="Suggested follow-up questions">
                                            {getFollowups(message).map((followupText) => (
                                                 <button
                                                     key={followupText}
                                                     type="button"
                                                     onClick={() => sendMessage(followupText)}
                                                     className="ai-followup-chip"
                                                 >
                                                     <Sparkles size={11} className="text-[#003b95]" />
                                                     <span>{followupText}</span>
                                                 </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Typing / Thinking Shimmer Indicator (Image 2) */}
                        {loading && (
                            <div className="ai-thinking-row animate-fadeSlideUp" aria-label="Thinking">
                                <span className="ai-thinking-text">Thinking...</span>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </section>
                )}

                <div className="mt-auto pt-3 flex-shrink-0">
                    <section className="ai-composer ai-composer-simple">
                        <span className="ai-add-button" aria-hidden="true"><Plus size={20} /></span>
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            maxLength={2000}
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Ask Weather AI a question ✨"
                            className="ai-composer-input"
                            aria-label="Message Weather AI"
                        />
                        <button
                            type="button"
                            onClick={() => sendMessage()}
                            disabled={!input.trim() || loading}
                            className="ai-send-button"
                            aria-label="Send message"
                        >
                            <SendHorizontal size={18} />
                        </button>
                    </section>

                </div>
            </main>
        </div>
    );
}
