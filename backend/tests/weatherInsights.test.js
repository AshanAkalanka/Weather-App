const test = require("node:test");
const assert = require("node:assert/strict");
const { buildWeatherContext, validateInsights, fallbackInsights, createInsightsService } = require("../lib/weatherInsights");

const start = Date.parse("2026-10-19T06:00:00Z");
const current = {
    provider: "OpenWeather", city: "Kandy", country: "LK", temp: 22,
    humidity: 94, condition: "Clouds", description: "Cloudy", timezone_offset: 19800,
    rain_probability: 10, uv_index: 4,
};
const content = {
    summary: "Kandy is cloudy and humid at 22°C.",
    outfit: "Wear breathable clothing and bring a light layer.",
    tips: ["Check the rainfall forecast before heading out.", "Choose breathable fabrics for the humidity."],
};
const response = (value = content, finishReason = "STOP") => ({ data: {
    candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(value) }] } }],
} });

function service(options = {}) {
    return createInsightsService({
        loadWeather: async () => ({ current }),
        config: () => ({ apiKey: "test-key", model: "configured-model" }),
        request: async () => response(), now: () => start, onError: () => {}, ...options,
    });
}

test("weather context excludes estimated current rain/UV and keeps verified forecast probabilities", () => {
    const context = buildWeatherContext(current, { hours: [
        { timestamp: start / 1000 - 7200, precipitation_probability: 100 },
        { timestamp: start / 1000 + 3600, precipitation_probability: 75, temp: 23 },
    ] }, start);
    assert.equal(context.current.rain_probability_percent, null);
    assert.equal(context.current.uv_index, null);
    assert.equal(context.current.wind_speed_kmh, null);
    assert.equal(context.location.timezone_offset_seconds, 19800);
    assert.equal(context.forecast.length, 1);
    assert.equal(context.forecast[0].rain_probability_percent, 75);
    assert.equal(context.forecast[0].timestamp_utc, "2026-10-19T07:00:00.000Z");
    const google = buildWeatherContext({ ...current, provider: "Google Weather", rain_probability: 0 }, null, start);
    assert.equal(google.current.rain_probability_percent, 0);
});

test("AI receives grounded context, JSON schema and configured backend credentials", async () => {
    const getInsights = service({ request: async (url, body, options) => {
        assert.ok(url.endsWith("/configured-model:generateContent"));
        assert.equal(options.headers["x-goog-api-key"], "test-key");
        assert.equal(options.timeout, 10000);
        assert.equal(body.generationConfig.responseMimeType, "application/json");
        assert.deepEqual(body.generationConfig.responseJsonSchema.required, ["summary", "outfit", "tips"]);
        const supplied = JSON.parse(body.contents[0].parts[0].text);
        assert.equal(supplied.current.temperature_c, 22);
        assert.equal(supplied.current.humidity_percent, 94);
        assert.deepEqual(supplied.forecast, []);
        return response();
    } });
    const result = await getInsights("Kandy");
    assert.equal(result.source, "ai");
    assert.equal(result.summary, content.summary);
    assert.equal(result.model, "configured-model");
    assert.equal(JSON.stringify(result).includes("test-key"), false);
});

test("simultaneous requests share one generation and AI results expire after 15 minutes", async () => {
    let time = start;
    let calls = 0;
    const getInsights = service({ now: () => time, request: async () => { calls++; return response(); } });
    const results = await Promise.all([getInsights("Kandy"), getInsights("kandy")]);
    assert.strictEqual(results[0], results[1]);
    time += 14 * 60 * 1000;
    await getInsights("Kandy");
    assert.equal(calls, 1);
    time += 60 * 1000;
    await getInsights("Kandy");
    assert.equal(calls, 2);
    await getInsights("Colombo");
    assert.equal(calls, 3);
});

test("missing credentials skip AI without claiming low rain probability from humidity", async () => {
    const getInsights = service({
        config: () => ({ apiKey: "", model: "configured-model" }),
        request: async () => { assert.fail("AI must not be called without credentials"); },
    });
    const result = await getInsights("Kandy");
    assert.equal(result.source, "rules");
    assert.equal(result.model, null);
    assert.match(result.tips[0], /Check the latest rainfall forecast/);
    assert.equal(result.tips.some((tip) => /low|favorable/i.test(tip)), false);
});

test("provider timeouts, quota errors and invalid responses return fallback and can recover after a minute", async () => {
    for (const failure of [
        async () => { throw Object.assign(new Error("timeout"), { code: "ECONNABORTED" }); },
        async () => { throw { response: { status: 429 } }; },
        async () => ({ data: { candidates: [] } }),
        async () => response(content, "MAX_TOKENS"),
        async () => ({ data: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "invalid JSON" }] } }] } }),
        async () => response({ ...content, outfit: "x".repeat(131) }),
        async () => response({ ...content, tips: ["one", "two", "three", "four"] }),
    ]) {
        let time = start;
        let calls = 0;
        const getInsights = service({ now: () => time, request: async () => {
            calls++;
            return calls === 1 ? failure() : response();
        } });
        assert.equal((await getInsights("Kandy")).source, "rules");
        assert.equal((await getInsights("Kandy")).source, "rules");
        assert.equal(calls, 1);
        time += 60000;
        assert.equal((await getInsights("Kandy")).source, "ai");
    }
});

test("weather failures do not poison future requests or invent a weather report", async () => {
    let calls = 0;
    const getInsights = service({ loadWeather: async () => {
        if (++calls === 1) throw new Error("weather unavailable");
        return { current };
    } });
    await assert.rejects(getInsights("Kandy"), /weather unavailable/);
    assert.equal((await getInsights("Kandy")).source, "ai");
});

test("fallback uses forecast rain and preserves unknown temperatures", () => {
    const context = buildWeatherContext({ ...current, temp: null }, {
        hours: [{ timestamp: start / 1000 + 3600, precipitation_probability: 80 }],
    }, start);
    const result = fallbackInsights(context);
    assert.match(result.outfit, /umbrella/);
    assert.doesNotMatch(result.summary, /0°C/);
});

test("validation rejects empty, malformed and oversized fields instead of overflowing the card", () => {
    assert.deepEqual(validateInsights(content), content);
    for (const value of [null, {}, { ...content, tips: [] }, { ...content, summary: " " },
        { ...content, summary: 12 }, { ...content, summary: "s".repeat(141) },
        { ...content, tips: ["t".repeat(121)] }, { ...content, outfit: "<b>Wear a jacket</b>" }]) {
        assert.throws(() => validateInsights(value));
    }
});
