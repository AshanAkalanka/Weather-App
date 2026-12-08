const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeCity, parsePositiveInteger } = require("../lib/validation");

test("normalizeCity accepts international city names and normalizes spacing", () => {
    assert.equal(normalizeCity("  Colombo,   Sri Lanka "), "Colombo, Sri Lanka");
    assert.equal(normalizeCity("São Paulo"), "São Paulo");
});

test("normalizeCity rejects markup, control characters, and oversized input", () => {
    assert.equal(normalizeCity("<script>alert(1)</script>"), null);
    assert.equal(normalizeCity("A".repeat(121)), null);
    assert.equal(normalizeCity(""), null);
});

test("parsePositiveInteger enforces integer boundaries", () => {
    assert.equal(parsePositiveInteger("7", { min: 1, max: 10 }), 7);
    assert.equal(parsePositiveInteger("0", { min: 1 }), null);
    assert.equal(parsePositiveInteger("1.5"), null);
    assert.equal(parsePositiveInteger("abc"), null);
});
