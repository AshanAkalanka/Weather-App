import React from "react";

function renderInline(text) {
    if (!text) return null;

    const parts = [];
    const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            parts.push(text.slice(lastIndex, match.index));
        }
        const token = match[0];
        if (token.startsWith("**") && token.endsWith("**")) {
            parts.push(<strong key={match.index}>{token.slice(2, -2)}</strong>);
        } else if (token.startsWith("`") && token.endsWith("`")) {
            parts.push(<code key={match.index}>{token.slice(1, -1)}</code>);
        } else if (token.startsWith("*") && token.endsWith("*")) {
            parts.push(<em key={match.index}>{token.slice(1, -1)}</em>);
        }
        lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
        parts.push(text.slice(lastIndex));
    }

    return parts.length > 0 ? parts : text;
}

export default function FormattedAiMessage({ content }) {
    if (!content) return null;

    const lines = content.split("\n");
    const elements = [];
    let currentList = null;

    const flushList = () => {
        if (currentList) {
            if (currentList.type === "ul") {
                elements.push(
                    <ul key={`list-${elements.length}`} className="ai-list">
                        {currentList.items.map((item, idx) => (
                            <li key={idx} className="ai-list-item">
                                <span className="ai-list-bullet">•</span>
                                <span className="ai-list-content">{renderInline(item)}</span>
                            </li>
                        ))}
                    </ul>
                );
            } else {
                elements.push(
                    <ol key={`list-${elements.length}`} className="ai-list numbered">
                        {currentList.items.map((item, idx) => (
                            <li key={idx} className="ai-list-item">
                                <span className="ai-list-bullet font-mono text-xs">{idx + 1}.</span>
                                <span className="ai-list-content">{renderInline(item)}</span>
                            </li>
                        ))}
                    </ol>
                );
            }
            currentList = null;
        }
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        if (!line) {
            flushList();
            continue;
        }

        const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
            flushList();
            elements.push(
                <div key={`h-${i}`} className="ai-heading">
                    {renderInline(headingMatch[1])}
                </div>
            );
            continue;
        }

        const bulletMatch = line.match(/^[*•-]\s+(.+)$/);
        if (bulletMatch) {
            if (!currentList || currentList.type !== "ul") {
                flushList();
                currentList = { type: "ul", items: [] };
            }
            currentList.items.push(bulletMatch[1]);
            continue;
        }

        const numberedMatch = line.match(/^\d+[.)]\s+(.+)$/);
        if (numberedMatch) {
            if (!currentList || currentList.type !== "ol") {
                flushList();
                currentList = { type: "ol", items: [] };
            }
            currentList.items.push(numberedMatch[1]);
            continue;
        }

        flushList();
        const isHeaderLike =
            (line.startsWith("**") && (line.endsWith(":**") || line.endsWith("**"))) ||
            (i === 0 && !line.endsWith(".") && line.length < 60) ||
            (!line.endsWith(".") && line.length < 60 && /^(?:[A-Z0-9\s,–—-]+(?:Report|Overview|Forecast|Advisory|Alert|Summary|Update|Conditions|Status|Outlook))$/i.test(line));

        if (isHeaderLike) {
            elements.push(
                <div key={`subh-${i}`} className="ai-heading">
                    {renderInline(line.replace(/^\*\*|\*\*$/g, ""))}
                </div>
            );
        } else {
            elements.push(
                <p key={`p-${i}`} className="ai-paragraph">
                    {renderInline(line)}
                </p>
            );
        }
    }

    flushList();

    return <div className="ai-formatted-text">{elements}</div>;
}
