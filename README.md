# 🌦️ Weather App

A full-stack weather dashboard and AI weather assistant built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **MySQL**.

Search live weather conditions worldwide, inspect hourly and multi-day forecasts, track air quality and severe weather alerts, explore interactive weather radar maps, save favourite locations, and ask **Weather AI** (powered by Google Gemini) for forecast guidance.

---

## ✨ Features

### 🌍 Weather & Forecasts
- **Live Conditions & Autocomplete Search:** Real-time temperature (°C / °F), feels-like, humidity, wind speed & direction, pressure, visibility, cloud cover, and UV index via OpenWeatherMap and Google Weather APIs.
- **Hourly & Multi-Day Forecasts:** Interactive hourly outlook, expected rainfall, 24-hour observation history, and extended daily forecasts.
- **Atmospheric & Astronomical Details:** Air quality index (AQI), sun & moon rise/set times, moon phase visualization, and severe weather alerts.
- **Dynamic Sky & Themes:** Time-of-day sky backgrounds (`morning`, `day`, `evening`, `night`) synced to the target city's timezone, plus appearance settings.

### 🗺️ Interactive Weather Map
- **Leaflet Map:** Displays city coordinates with toggleable weather tile layers (clouds, precipitation, wind, temperature, pressure).
- **Secure Tile Proxy:** Map tiles are fetched and cached server-side through `/api/weather/tile/:layer/:z/:x/:y.png` so API keys stay on the backend.

### 🤖 Weather AI
- **AI Weather Insights:** Automatic weather-grounded daily summary and recommendations cached in memory.
- **AI Chat Assistant (`/ai`):** Conversational assistant grounded in live weather data via Google Gemini (with weather-based fallback if no Gemini key is configured).

### ❤️ Favourite Locations
- **Cookie-Backed Anonymous Sessions:** Save, view, refresh, and remove favourite cities stored in MySQL without requiring user sign-up.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite, React Router, Tailwind CSS, Axios, Leaflet, Lucide React
- **Backend:** Node.js, Express 5, MySQL (`mysql2`), Helmet, CORS, Express Rate Limit, dotenv
- **APIs:** OpenWeatherMap API, Google Weather & Geocoding APIs (optional), Google Gemini API

---

## 📁 Project Structure

```text
weather-app/
├── backend/
│   ├── lib/                # Weather providers, AI insights, tile proxy, timezone & validation helpers
│   ├── routes/             # weather, favorites, and ai Express routes
│   ├── tests/              # Node test suite
│   ├── db.js               # MySQL connection pool
│   ├── server.js           # Express server, security middleware, and production static serving
│   └── .env.example        # Backend environment variable template
└── frontend/
    ├── public/             # Static public assets
    ├── src/
    │   ├── api/            # Axios client with caching and request deduplication
    │   ├── components/     # Weather cards, map, charts, sky, alerts, navbar
    │   ├── hooks/          # Theme and weather sky hooks
    │   ├── lib/            # Moon phase, wind, and sky time utilities
    │   └── pages/          # Dashboard, WeatherDetails, Favorites, AiChat, About
    └── tests/              # Frontend utility tests
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **MySQL** server running locally or remotely
- API keys:
  - `OPENWEATHER_API_KEY` (required for weather data, geocoding, air quality, and map tiles)
  - `GEMINI_API_KEY` (required in production for AI chat & insights; falls back in development if omitted)
  - `GOOGLE_WEATHER_API_KEY` (optional, enables Google Weather 10-day / 240-hour forecasts, past 24h history, and public alerts)

### 2. Database Setup
Create the database and required tables in MySQL:

```sql
CREATE DATABASE IF NOT EXISTS weather_app;
USE weather_app;

CREATE TABLE IF NOT EXISTS weather_cache (
    city VARCHAR(120) NOT NULL,
    type VARCHAR(40) NOT NULL,
    payload JSON NOT NULL,
    fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (city, type)
);

CREATE TABLE IF NOT EXISTS favorites (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL,
    city VARCHAR(120) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_favorites_device_id (device_id)
);
```

### 3. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env` with your MySQL credentials and API keys, then start the server:
```bash
npm run dev
```
The backend runs on `http://localhost:5000` by default.

### 4. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The frontend dev server runs on `http://127.0.0.1:5173` and proxies `/api` requests to `http://127.0.0.1:5000`.

---

## 🧪 Scripts & Checks

### Backend (`cd backend`)
- `npm run dev` — Start development server with `nodemon`
- `npm start` — Start production server
- `npm run check` — Syntax-check backend entry and route files
- `npm test` — Run backend unit tests (`node --test`)

### Frontend (`cd frontend`)
- `npm run dev` — Start Vite development server
- `npm run build` — Build production bundle to `frontend/dist`
- `npm run lint` — Run ESLint
- `npm run preview` — Preview production build locally
- `node --test tests/skyTime.test.mjs` — Run sky-time unit tests

---

## 📡 API Endpoints

- `GET /api/health` — Health check
- `GET /api/weather/current?city=...` — Current weather conditions
- `GET /api/weather/forecast?city=...` — Multi-day forecast
- `GET /api/weather/hourly?city=...` — Hourly forecast
- `GET /api/weather/history?city=...` — Past 24-hour weather observations
- `GET /api/weather/alerts?city=...` — Severe weather alerts
- `GET /api/weather/insights?city=...` — AI-generated weather guidance
- `GET /api/weather/suggest?q=...` — City autocomplete suggestions
- `GET /api/weather/air_pollution?city=...` — Air quality data
- `GET /api/weather/tile/:layer/:z/:x/:y.png` — Proxied OpenWeatherMap map tiles
- `GET /api/favorites` · `POST /api/favorites` · `DELETE /api/favorites` · `DELETE /api/favorites/:id` — Manage saved locations
- `POST /api/ai/chat` — Weather AI assistant chat
