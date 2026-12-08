const CARDINAL_MAP = {
    NORTH: "N",
    NORTH_NORTHEAST: "NNE",
    NORTHEAST: "NE",
    EAST_NORTHEAST: "ENE",
    EAST: "E",
    EAST_SOUTHEAST: "ESE",
    SOUTHEAST: "SE",
    SOUTH_SOUTHEAST: "SSE",
    SOUTH: "S",
    SOUTH_SOUTHWEST: "SSW",
    SOUTHWEST: "SW",
    WEST_SOUTHWEST: "WSW",
    WEST: "W",
    WEST_NORTHWEST: "WNW",
    NORTHWEST: "NW",
    NORTH_NORTHWEST: "NNW",
};

const CARDINAL_FULL_NAMES = {
    N: "North",
    NNE: "North-Northeast",
    NE: "Northeast",
    ENE: "East-Northeast",
    E: "East",
    ESE: "East-Southeast",
    SE: "Southeast",
    SSE: "South-Southeast",
    S: "South",
    SSW: "South-Southwest",
    SW: "Southwest",
    WSW: "West-Southwest",
    W: "West",
    WNW: "West-Northwest",
    NW: "Northwest",
    NNW: "North-Northwest",
};

/**
 * Converts any wind direction (degrees, raw enum like "EAST_NORTHEAST", or existing abbreviation)
 * into a clean short cardinal string like "ENE", "SSW", "W", etc.
 */
export function formatCardinalDirection(cardinalOrDeg) {
    if (cardinalOrDeg === null || cardinalOrDeg === undefined || cardinalOrDeg === "") return "";
    if (typeof cardinalOrDeg === "number") {
        const cardinals = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
        const normalized = ((cardinalOrDeg % 360) + 360) % 360;
        return cardinals[Math.round(normalized / 22.5) % 16];
    }
    const clean = String(cardinalOrDeg).trim().toUpperCase();
    if (CARDINAL_MAP[clean]) return CARDINAL_MAP[clean];
    if (clean.length <= 3) return clean;
    return clean.replace(/_/g, " ");
}

/**
 * Returns a human-friendly full name like "East-Northeast" or "Southwest".
 */
export function formatCardinalFullName(cardinalOrDeg) {
    const abbr = formatCardinalDirection(cardinalOrDeg);
    return CARDINAL_FULL_NAMES[abbr] || abbr;
}
