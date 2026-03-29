const router = require("express").Router();
const pool = require("../db");

// GET /api/favorites?deviceId=xxx
router.get("/", async (req, res) => {
    try {
        const deviceId = (req.query.deviceId || "").trim();
        if (!deviceId) return res.status(400).json({ message: "deviceId is required" });

        const [rows] = await pool.query(
            "SELECT id, city, created_at FROM favorites WHERE device_id=? ORDER BY created_at DESC",
            [deviceId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: "Failed to fetch favorites", error: err.message });
    }
});

// POST /api/favorites  { deviceId, city }
router.post("/", async (req, res) => {
    try {
        const deviceId = (req.body.deviceId || "").trim();
        const city = (req.body.city || "").trim();
        if (!deviceId || !city) return res.status(400).json({ message: "deviceId and city are required" });

        await pool.query("INSERT INTO favorites (device_id, city) VALUES (?, ?)", [deviceId, city]);
        res.json({ ok: true });
    } catch (err) {
        res.status(500).json({ message: "Failed to save favorite", error: err.message });
    }
});

// DELETE /api/favorites/:id
router.delete("/:id", async (req, res) => {
    try {
        await pool.query("DELETE FROM favorites WHERE id=?", [req.params.id]);
        res.json({ ok: true });
    } catch (err) {
        res.status(500).json({ message: "Failed to delete favorite", error: err.message });
    }
});

module.exports = router;