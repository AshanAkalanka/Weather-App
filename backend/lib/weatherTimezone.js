function withTimezoneOffset(payload, nowMs = Date.now()) {
    if (!payload?.timezone) return payload;

    try {
        const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: payload.timezone,
            timeZoneName: "longOffset",
        }).formatToParts(new Date(nowMs));
        const zone = parts.find((part) => part.type === "timeZoneName")?.value;
        const match = /^GMT(?:([+-])(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(zone || "");
        if (!match) return payload;
        const seconds = Number(match[2] || 0) * 3600
            + Number(match[3] || 0) * 60 + Number(match[4] || 0);
        return { ...payload, timezone_offset: match[1] === "-" ? -seconds : seconds };
    } catch {
        // Preserve a provider's numeric offset when its timezone ID is invalid.
        return payload;
    }
}

module.exports = { withTimezoneOffset };
