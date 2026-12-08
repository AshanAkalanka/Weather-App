const test = require("node:test");
const assert = require("node:assert/strict");
const { buildHistory, getDateContext, buildSystemInstruction } = require("../routes/ai.routes");

test("buildHistory filters invalid roles and sanitizes alternating turns", () => {
    const raw = [
        { role: "assistant", content: "Hello" }, // Starts with assistant - should be discarded because conversation starts with user
        { role: "user", content: "What is the weather in Tokyo?" },
        { role: "assistant", content: "It is 20°C and sunny." },
        { role: "user", content: "What should I wear?" }, // Ends with user - should be dropped so appending new user query works
    ];

    const history = buildHistory(raw);
    assert.equal(history.length, 2);
    assert.equal(history[0].role, "user");
    assert.equal(history[0].parts[0].text, "What is the weather in Tokyo?");
    assert.equal(history[1].role, "model");
    assert.equal(history[1].parts[0].text, "It is 20°C and sunny.");
});

test("buildHistory handles empty or non-array inputs safely", () => {
    assert.deepEqual(buildHistory(null), []);
    assert.deepEqual(buildHistory(undefined), []);
    assert.deepEqual(buildHistory("invalid"), []);
    assert.deepEqual(buildHistory([]), []);
});

test("getDateContext gracefully falls back to UTC for invalid timezones", () => {
    const ctx = getDateContext("Invalid/Timezone");
    assert.equal(ctx.timeZone, "UTC");
    assert.ok(ctx.fullDateTime);
    assert.ok(ctx.dateOnly);
});

test("buildSystemInstruction includes user timezone and temporal context", () => {
    const ctx = getDateContext("Asia/Colombo");
    const instruction = buildSystemInstruction(ctx);
    assert.ok(instruction.includes("Asia/Colombo"));
    assert.ok(instruction.includes(ctx.fullDateTime));
});
