const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const fs = require("node:fs");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, ".env") });

const weatherRoutes = require("./routes/weather.routes");
const favoritesRoutes = require("./routes/favorites.routes");
const aiRoutes = require("./routes/ai.routes");

const isProduction = process.env.NODE_ENV === "production";
const configuredOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const developmentOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
];
const allowedOrigins = new Set(configuredOrigins.length ? configuredOrigins : (isProduction ? [] : developmentOrigins));

if (isProduction) {
    const required = ["OPENWEATHER_API_KEY", "GEMINI_API_KEY", "DB_HOST", "DB_USER", "DB_NAME"];
    const missing = required.filter((name) => !process.env[name]);
    if (missing.length) throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
}

const app = express();
app.disable("x-powered-by");
if (isProduction) app.set("trust proxy", 1);

app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "data:"],
            formAction: ["'self'"],
            frameAncestors: ["'none'"],
            imgSrc: ["'self'", "data:", "https://openweathermap.org", "https://*.openweathermap.org", "https://*.tile.openstreetmap.org", "https://maps.gstatic.com", "https://*.gstatic.com"],
            objectSrc: ["'none'"],
            scriptSrc: ["'self'"],
            scriptSrcAttr: ["'none'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            upgradeInsecureRequests: isProduction ? [] : null,
        },
    },
}));
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        return callback(new Error("Origin is not allowed by CORS"));
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    credentials: true,
    maxAge: 86400,
}));
app.use(express.json({ limit: "16kb", strict: true }));

const commonLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many requests. Please try again later." },
});
const aiLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Weather AI is receiving too many requests. Please try again later." },
});
const mapTileLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1500,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Weather map request limit reached. Please try again shortly." },
});
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// A map loads many tiles per view; keep those requests out of the weather-data budget.
app.use("/api/weather", (req, res, next) => (
    req.path.startsWith("/tile/") ? mapTileLimit(req, res, next) : commonLimit(req, res, next)
), weatherRoutes);
app.use("/api/favorites", commonLimit, favoritesRoutes);
app.use("/api/ai", aiLimit, aiRoutes);

app.use("/api", (_req, res) => res.status(404).json({ message: "API endpoint not found." }));

const frontendDist = path.join(__dirname, "../frontend/dist");
if (isProduction && fs.existsSync(path.join(frontendDist, "index.html"))) {
    app.use(express.static(frontendDist, { maxAge: "1d", index: false }));
    app.use((req, res, next) => {
        if (req.method === "GET" && req.accepts("html")) return res.sendFile(path.join(frontendDist, "index.html"));
        return next();
    });
}

app.use((error, _req, res, _next) => {
    console.error("Request error:", error.message);
    if (error.message === "Origin is not allowed by CORS") {
        return res.status(403).json({ message: "This origin is not allowed." });
    }
    return res.status(500).json({ message: "Unexpected server error." });
});

const PORT = process.env.PORT || 5000;
let server;
if (require.main === module) {
    server = app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));

    const shutdown = () => server.close(() => process.exit(0));
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
}

module.exports = app;
