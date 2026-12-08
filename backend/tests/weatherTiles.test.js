const test = require("node:test");
const assert = require("node:assert/strict");
const { validTile, createWeatherTileService } = require("../lib/weatherTiles");

const tile = { layer: "clouds_new", z: "8", x: "185", y: "122" };
const png = Buffer.from("89504e470d0a1a0a00000000", "hex");

test("tile validation bounds coordinates and rejects invalid layers and path text", () => {
    assert.equal(validTile(tile), true);
    assert.equal(validTile({ ...tile, z: "0", x: "0", y: "0" }), true);
    for (const bad of [{ layer: "other" }, { z: "19" }, { z: "8.5" }, { x: "256" },
        { y: "-1" }, { x: "../185" }, { z: undefined }, { y: "Infinity" }]) {
        assert.equal(validTile({ ...tile, ...bad }), false);
    }
});

test("cloud tile requests coalesce and cache for ten minutes", async () => {
    let clock = 0;
    let requests = 0;
    const getTile = createWeatherTileService({ now: () => clock, request: async (url, options) => {
        requests++;
        assert.equal(url, "https://tile.openweathermap.org/map/clouds_new/8/185/122.png");
        assert.equal(options.params.appid, "test-key");
        assert.equal(options.responseType, "arraybuffer");
        return { data: png };
    } });
    const results = await Promise.all([getTile(tile, "test-key"), getTile(tile, "test-key")]);
    assert.deepEqual(results[0], png);
    assert.strictEqual(results[0], results[1]);
    clock = 599999;
    await getTile(tile, "test-key");
    assert.equal(requests, 1);
    clock = 600000;
    await getTile(tile, "test-key");
    assert.equal(requests, 2);
});

test("tile cache separates layers and coordinates", async () => {
    let requests = 0;
    const getTile = createWeatherTileService({ request: async () => { requests++; return { data: png }; } });
    await getTile(tile, "key");
    await getTile({ ...tile, x: "186" }, "key");
    await getTile({ ...tile, layer: "wind_new" }, "key");
    await getTile(tile, "key");
    assert.equal(requests, 3);
});

test("failed or non-image provider responses are not cached and can recover", async () => {
    for (const failure of [
        async () => { throw new Error("upstream failure"); },
        async () => ({ data: Buffer.from("not a PNG") }),
    ]) {
        let calls = 0;
        const getTile = createWeatherTileService({ request: async () => ++calls === 1 ? failure() : { data: png } });
        await assert.rejects(getTile(tile, "key"));
        assert.deepEqual(await getTile(tile, "key"), png);
        assert.equal(calls, 2);
    }
});

test("tile cache evicts older entries rather than growing without a bound", async () => {
    let calls = 0;
    const getTile = createWeatherTileService({ request: async () => { calls++; return { data: png }; } });
    for (let x = 0; x < 129; x++) await getTile({ ...tile, x: String(x) }, "key");
    await getTile({ ...tile, x: "128" }, "key");
    assert.equal(calls, 129);
    await getTile({ ...tile, x: "0" }, "key");
    assert.equal(calls, 130);
});
