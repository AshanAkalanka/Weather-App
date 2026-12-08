const test = require("node:test");
const assert = require("node:assert/strict");
const { withTimezoneOffset } = require("../lib/weatherTimezone");

test("corrects the zero offset in cached Colombo conditions", () => {
    const payload = { timezone: "Asia/Colombo", timezone_offset: 0, temp: 28 };
    const result = withTimezoneOffset(payload, Date.parse("2026-10-20T14:29:00Z"));
    assert.equal(result.timezone_offset, 19800);
    assert.equal(result.temp, 28);
    assert.equal(payload.timezone_offset, 0);
    assert.equal(new Date(Date.parse("2026-10-20T14:29:00Z") + result.timezone_offset * 1000).toISOString(),
        "2026-10-20T19:59:00.000Z");
});

test("uses the offset at the requested date, including daylight saving", () => {
    const city = { timezone: "America/New_York" };
    assert.equal(withTimezoneOffset(city, Date.parse("2026-07-01T12:00:00Z")).timezone_offset, -14400);
    assert.equal(withTimezoneOffset(city, Date.parse("2026-12-01T12:00:00Z")).timezone_offset, -18000);
});

test("supports UTC, negative fractional offsets and crossing midnight", () => {
    const now = Date.parse("2026-10-20T20:00:00Z");
    assert.equal(withTimezoneOffset({ timezone: "UTC" }, now).timezone_offset, 0);
    assert.equal(withTimezoneOffset({ timezone: "America/St_Johns" }, now).timezone_offset, -9000);
    const offset = withTimezoneOffset({ timezone: "Asia/Colombo" }, now).timezone_offset;
    assert.equal(new Date(now + offset * 1000).toISOString().slice(0, 10), "2026-10-21");
});

test("preserves numeric offsets when a timezone is absent or invalid", () => {
    for (const payload of [null, { timezone_offset: 19800 }, { timezone: "Invalid/Zone", timezone_offset: 19800 }]) {
        assert.equal(withTimezoneOffset(payload), payload);
    }
});
