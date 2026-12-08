import { test } from "node:test";
import assert from "node:assert/strict";
import { getHomeSkyPhase, getSkyPhase, getWeatherTone } from "../src/lib/skyTime.js";

const timestamp = (date) => Date.parse(date) / 1000;
test("home switches between day and night at 6 AM and 6 PM in Sri Lanka", () => {
    for (const [time, phase] of [
        ["2026-10-20T05:59:59+05:30", "night"],
        ["2026-10-20T06:00:00+05:30", "day"],
        ["2026-10-20T17:59:59+05:30", "day"],
        ["2026-10-20T18:00:00+05:30", "night"],
        ["2026-10-21T00:00:00+05:30", "night"],
    ]) {
        assert.equal(getHomeSkyPhase(Date.parse(time)), phase);
    }
});

const colombo = {
    timezone_offset: 19800,
    sunrise: timestamp("2026-10-18T00:30:00Z"),
    sunset: timestamp("2026-10-18T12:30:00Z"),
};

test("city solar times drive morning, day, evening and night", () => {
    for (const [time, phase] of [["00:00", "morning"], ["05:00", "day"], ["12:00", "evening"], ["15:00", "night"]]) {
        assert.equal(getSkyPhase(Date.parse(`2026-10-18T${time}:00Z`), colombo, -18000), phase);
    }
});
test("cached astronomy remains useful across local midnight", () => {
    assert.equal(getSkyPhase(Date.parse("2026-10-19T00:15:00Z"), colombo), "morning");
    assert.equal(getSkyPhase(Date.parse("2026-10-18T20:00:00Z"), colombo), "night");
});
test("zero and negative city offsets take priority over the browser timezone", () => {
    const utc = { timezone_offset: 0 };
    assert.equal(getSkyPhase(Date.parse("2026-10-18T23:00:00Z"), utc, 19800), "night");
    assert.equal(getSkyPhase(Date.parse("2026-10-18T23:00:00Z"), { timezone_offset: -28800 }, 19800), "day");
});
test("dashboard and absent astronomy use local clock fallback", () => {
    assert.equal(getSkyPhase(Date.parse("2026-10-18T01:00:00Z"), null, 19800), "morning");
    assert.equal(getSkyPhase(Date.parse("2026-10-18T06:00:00Z"), {}, 19800), "day");
});
test("twilight boundaries transition without leaving a gap", () => {
    assert.equal(getSkyPhase(Date.parse("2026-10-18T13:14:59Z"), colombo), "evening");
    assert.equal(getSkyPhase(Date.parse("2026-10-18T13:15:00Z"), colombo), "night");
});
test("weather effects distinguish rain, snow and storm", () => {
    assert.equal(getWeatherTone({ description: "thunderstorm with rain" }), "storm");
    assert.equal(getWeatherTone({ description: "light snow" }), "snow");
    assert.equal(getWeatherTone({ condition: "Drizzle" }), "rain");
    assert.equal(getWeatherTone({ description: "mist" }), "clouds");
    assert.equal(getWeatherTone(null), "clear");
});
