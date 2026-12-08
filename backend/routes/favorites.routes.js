const { randomUUID } = require("node:crypto");
const router = require("express").Router();
const pool = require("../db");
const { normalizeCity, parsePositiveInteger } = require("../lib/validation");

const SESSION_COOKIE = "weather_favorites_session";
const SESSION_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseCookies(cookieHeader = "") {
    return cookieHeader.split(";").reduce((cookies, item) => {
        const separator = item.indexOf("=");
        if (separator < 0) return cookies;
        const name = item.slice(0, separator).trim();
        const value = item.slice(separator + 1).trim();
        if (name) cookies[name] = decodeURIComponent(value);
        return cookies;
    }, {});
}

function getAnonymousSession(req, res) {
    const existing = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (existing && UUID_PATTERN.test(existing)) return existing;

    const sessionId = randomUUID();
    res.cookie(SESSION_COOKIE, sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: SESSION_MAX_AGE_MS,
        path: "/api/favorites",
    });
    return sessionId;
}

router.get("/", async (req, res) => {
    const sessionId = getAnonymousSession(req, res);
    try {
        const [rows] = await pool.query(
            "SELECT id, city, created_at FROM favorites WHERE device_id=? ORDER BY created_at DESC",
            [sessionId]
        );
        return res.json(rows);
    } catch (error) {
        console.error("Favorites read failed:", error.message);
        return res.status(500).json({ message: "Failed to fetch favourites." });
    }
});

router.post("/", async (req, res) => {
    const city = normalizeCity(req.body?.city);
    if (!city) return res.status(400).json({ message: "Enter a valid city name up to 120 characters." });

    const sessionId = getAnonymousSession(req, res);
    try {
        const [existing] = await pool.query(
            "SELECT id FROM favorites WHERE device_id=? AND LOWER(city)=LOWER(?) LIMIT 1",
            [sessionId, city]
        );
        if (existing.length) return res.status(200).json({ ok: true, id: existing[0].id, duplicate: true });

        const [result] = await pool.query(
            "INSERT INTO favorites (device_id, city) VALUES (?, ?)",
            [sessionId, city]
        );
        return res.status(201).json({ ok: true, id: result.insertId });
    } catch (error) {
        console.error("Favorite save failed:", error.message);
        return res.status(500).json({ message: "Failed to save favourite." });
    }
});

router.delete("/", async (req, res) => {
    const sessionId = getAnonymousSession(req, res);
    try {
        await pool.query("DELETE FROM favorites WHERE device_id=?", [sessionId]);
        res.clearCookie(SESSION_COOKIE, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/api/favorites",
        });
        return res.json({ ok: true });
    } catch (error) {
        console.error("Favorites clear failed:", error.message);
        return res.status(500).json({ message: "Failed to clear favourites." });
    }
});

router.delete("/:id", async (req, res) => {
    const id = parsePositiveInteger(req.params.id, { min: 1 });
    if (!id) return res.status(400).json({ message: "Invalid favourite identifier." });

    const sessionId = getAnonymousSession(req, res);
    try {
        const [result] = await pool.query(
            "DELETE FROM favorites WHERE id=? AND device_id=?",
            [id, sessionId]
        );
        if (result.affectedRows === 0) return res.status(404).json({ message: "Favourite not found." });
        return res.json({ ok: true });
    } catch (error) {
        console.error("Favorite delete failed:", error.message);
        return res.status(500).json({ message: "Failed to delete favourite." });
    }
});

module.exports = router;
module.exports.parseCookies = parseCookies;
