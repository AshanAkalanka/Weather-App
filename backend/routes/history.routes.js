const router = require("express").Router();
const pool = require("../db");

// GET /api/history?deviceId=xxx
router.get("/", async (req, res) => {
    try {
        const deviceId = (req.query.deviceId || "").trim();
        if (!deviceId) return res.status(400).json({ message: "deviceId is required" });

        const [rows] = await pool.query(
            "SELECT id, city, searched_at FROM search_history WHERE device_id=? ORDER BY searched_at DESC LIMIT 50",
            [deviceId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: "Failed to fetch history", error: err.message });
    }
});

// POST /api/history  { deviceId, city }
router.post("/", async (req, res) => {
    try {
        const deviceId = (req.body.deviceId || "").trim();
        const city = (req.body.city || "").trim();
        if (!deviceId || !city) return res.status(400).json({ message: "deviceId and city are required" });

        await pool.query("INSERT INTO search_history (device_id, city) VALUES (?, ?)", [deviceId, city]);
        res.json({ ok: true });
    } catch (err) {
        res.status(500).json({ message: "Failed to save history", error: err.message });
    }
});

module.exports = router;