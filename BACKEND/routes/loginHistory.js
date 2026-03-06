const express = require("express");
const router = express.Router();
const cors = require("cors");
const authMiddleware = require("../middleware/auth");
const { db } = require("../firebase");

router.use(cors());
router.use(express.json());

function getIp(req) {
    return req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.headers["x-real-ip"] || req.socket?.remoteAddress || "Unknown";
}

function parseUserAgent(ua) {
    let browser = "Unknown";
    let device = "Desktop";
    if (!ua) return { browser, device };
    if (ua.includes("Chrome") && !ua.includes("Edg")) browser = "Chrome";
    else if (ua.includes("Firefox")) browser = "Firefox";
    else if (ua.includes("Safari") && !ua.includes("Chrome")) browser = "Safari";
    else if (ua.includes("Edg")) browser = "Edge";
    else if (ua.includes("Opera") || ua.includes("OPR")) browser = "Opera";
    if (ua.includes("Mobile") || ua.includes("Android") || ua.includes("iPhone")) device = "Mobile";
    return { browser, device };
}

async function getLocationFromIp(ip) {
    if (!ip || ip === "Unknown" || ip === "::1" || ip.startsWith("127.")) return "Localhost";
    try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 2000);
        const res = await fetch(`http://ip-api.com/json/${ip}?fields=country,regionName,city`, { signal: controller.signal });
        clearTimeout(t);
        const data = await res.json();
        if (data.country) return [data.city, data.regionName, data.country].filter(Boolean).join(", ");
    } catch (e) {}
    return "Unknown";
}

// Record login - called from auth.js
async function recordLogin(username, req) {
    const ip = getIp(req);
    const ua = req.headers["user-agent"] || "";
    const { browser, device } = parseUserAgent(ua);
    const location = await getLocationFromIp(ip);
    const ref = db.ref("loginHistory/" + username).push();
    await ref.set({
        username,
        ip,
        browser,
        device,
        location,
        userAgent: ua,
        timestamp: Date.now()
    });
    return { ip, browser, device, location };
}

// GET /api/login-history - get current user's login history
router.get("/", authMiddleware, async (req, res) => {
    try {
        const username = req.user.username;
        const snapshot = await db.ref("loginHistory/" + username)
            .orderByChild("timestamp")
            .limitToLast(100)
            .once("value");
        const data = snapshot.val();
        const history = data ? Object.entries(data).map(([id, h]) => ({ id, ...h })).reverse() : [];
        res.json({ success: true, history });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// GET /api/login-history/new-device - true if most recent login was from different IP/browser (alert user)
router.get("/new-device", authMiddleware, async (req, res) => {
    try {
        const username = req.user.username;
        const ip = getIp(req);
        const ua = req.headers["user-agent"] || "";
        const snapshot = await db.ref("loginHistory/" + username).orderByChild("timestamp").limitToLast(10).once("value");
        const data = snapshot.val();
        const list = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : [];
        const mostRecent = list[0]; // already sorted descending
        const currentMatchesMostRecent = mostRecent && mostRecent.ip === ip && mostRecent.userAgent === ua;
        const hasOtherDeviceLogin = list.length > 1 && !currentMatchesMostRecent;
        res.json({ success: true, isNewDevice: hasOtherDeviceLogin });
    } catch (err) {
        res.status(500).json({ success: false, isNewDevice: false });
    }
});

module.exports = router;
module.exports.recordLogin = recordLogin;
module.exports.getIp = getIp;
