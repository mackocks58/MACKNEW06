const express = require("express");
const router = express.Router();
const cors = require("cors");
const cron = require("node-cron");
const authMiddleware = require("../middleware/auth");
const { db } = require("../firebase");
const selcom = require("../services/selcom");

router.use(cors());
router.use(express.json());

// ============ C2B Webhook (Selcom calls these - no auth middleware) ============
// Configure these URLs with Selcom: https://yourapp.com/api/selcom/c2b/lookup|validation|notification

const C2B_TOKEN = process.env.SELCOM_C2B_TOKEN || "your-c2b-bearer-token"; // Shared with Selcom

function verifyC2BAuth(req, res, next) {
    const auth = req.headers.authorization;
    if (!auth || auth !== "Bearer " + C2B_TOKEN) {
        return res.status(401).json({ reference: req.body?.reference, resultcode: "401", result: "FAIL", message: "Unauthorized" });
    }
    next();
}

// C2B Lookup - Selcom asks: what amount for this utilityref?
// utilityref = username (or account reference)
router.post("/c2b/lookup", verifyC2BAuth, async (req, res) => {
    try {
        const { reference, utilityref } = req.body;
        const userSnapshot = await db.ref("users/" + utilityref).once("value");
        const user = userSnapshot.val();

        if (!user) {
            return res.json({ reference, resultcode: "010", result: "FAIL", message: "Invalid account or payment reference" });
        }

        res.json({
            reference,
            resultcode: "000",
            result: "SUCCESS",
            message: "OK",
            name: user.username || utilityref,
            amount: user.fixedAmount || undefined
        });
    } catch (err) {
        res.json({ reference: req.body?.reference, resultcode: "500", result: "FAIL", message: err.message });
    }
});

// C2B Validation - Selcom confirms before debiting customer
router.post("/c2b/validation", verifyC2BAuth, async (req, res) => {
    try {
        const { reference, utilityref, amount, msisdn } = req.body;
        // Validate amount, account, etc.
        const userSnapshot = await db.ref("users/" + utilityref).once("value");
        const user = userSnapshot.val();
        if (!user) {
            return res.json({ reference, resultcode: "010", result: "FAIL", message: "Invalid account or payment reference" });
        }
        if (!amount || amount <= 0) {
            return res.json({ reference, resultcode: "012", result: "FAIL", message: "Invalid amount" });
        }

        res.json({ reference, resultcode: "000", result: "SUCCESS", message: "Valid" });
    } catch (err) {
        res.json({ reference: req.body?.reference, resultcode: "500", result: "FAIL", message: err.message });
    }
});

// C2B Notification - Payment completed; credit user balance
router.post("/c2b/notification", verifyC2BAuth, async (req, res) => {
    try {
        const { reference, transid, utilityref, amount, msisdn, operator } = req.body;
        const userRef = db.ref("users/" + utilityref);
        const snapshot = await userRef.once("value");
        const user = snapshot.val();
        if (!user) {
            return res.json({ reference, resultcode: "010", result: "FAIL", message: "Invalid account" });
        }

        const currentBalance = (user.balance && parseFloat(user.balance)) || 0;
        const newBalance = currentBalance + parseFloat(amount);
        await userRef.update({ balance: newBalance });

        const txRef = db.ref("users/" + utilityref + "/transactions").push();
        await txRef.set({
            type: "selcom_payment",
            amount: parseFloat(amount),
            balance: newBalance,
            description: "Selcom payment (" + (operator || "wallet") + ")",
            reference,
            transid,
            msisdn,
            timestamp: Date.now()
        });

        res.json({ reference, resultcode: "000", result: "SUCCESS", message: "Payment received" });
    } catch (err) {
        res.json({ reference: req.body?.reference, resultcode: "500", result: "FAIL", message: err.message });
    }
});

// ============ Automatic / Scheduled Payments (authenticated) ============

// Schedule a recurring wallet cashin
// POST /api/selcom/autopay/schedule { amount, msisdn, utilityCode?, schedule: "daily"|"weekly"|"monthly", description? }
router.post("/autopay/schedule", authMiddleware, async (req, res) => {
    try {
        if (!selcom.isConfigured) {
            return res.status(503).json({ success: false, message: "Selcom not configured. Set SELCOM_* env vars." });
        }

        const { amount, msisdn, utilityCode = "CASHIN", schedule = "monthly", description } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }
        if (!msisdn || typeof msisdn !== "string" || msisdn.replace(/\D/g, "").length < 9) {
            return res.status(400).json({ success: false, message: "Valid msisdn required (e.g. 255755123456)" });
        }

        const value = parseFloat(amount);
        const m = msisdn.replace(/\D/g, "").replace(/^0/, "255");
        const ref = db.ref("automaticPayments").push();
        const id = ref.key;

        const cronExpr = schedule === "daily" ? "0 8 * * *" : schedule === "weekly" ? "0 8 * * 1" : "0 8 1 * *"; // 8am daily / Mon / 1st of month
        const nextRun = getNextRun(schedule);

        await ref.set({
            id,
            username,
            amount: value,
            msisdn: m,
            utilityCode: utilityCode.toUpperCase(),
            schedule,
            cronExpr,
            nextRun,
            description: description || "Automatic payment",
            status: "active",
            createdAt: Date.now()
        });

        res.json({
            success: true,
            message: "Automatic payment scheduled",
            id,
            amount: value,
            msisdn: m,
            schedule,
            nextRun
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

function getNextRun(schedule) {
    const d = new Date();
    if (schedule === "daily") {
        d.setDate(d.getDate() + 1);
    } else if (schedule === "weekly") {
        d.setDate(d.getDate() + (8 - d.getDay()) % 7 || 7);
    } else {
        d.setMonth(d.getMonth() + 1);
        d.setDate(1);
    }
    return d.getTime();
}

// Get user's scheduled automatic payments
router.get("/autopay/schedule", authMiddleware, async (req, res) => {
    try {
        const username = req.user.username;
        const snapshot = await db.ref("automaticPayments")
            .orderByChild("username")
            .equalTo(username)
            .once("value");

        const data = snapshot.val();
        const list = data ? Object.entries(data).map(([id, p]) => ({ id, ...p })) : [];
        res.json({ success: true, payments: list });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Cancel scheduled payment
router.delete("/autopay/schedule/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const username = req.user.username;
        const ref = db.ref("automaticPayments/" + id);
        const snap = await ref.once("value");
        const payment = snap.val();
        if (!payment || payment.username !== username) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }
        await ref.update({ status: "cancelled" });
        res.json({ success: true, message: "Automatic payment cancelled" });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// One-time Selcom Wallet Cashin (manual trigger)
router.post("/wallet/cashin", authMiddleware, async (req, res) => {
    try {
        if (!selcom.isConfigured) {
            return res.status(503).json({ success: false, message: "Selcom not configured." });
        }

        const { amount, msisdn, utilityCode = "CASHIN" } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }
        if (!msisdn || typeof msisdn !== "string") {
            return res.status(400).json({ success: false, message: "msisdn required" });
        }

        const transid = "WC-" + username + "-" + Date.now();
        const m = msisdn.replace(/\D/g, "").replace(/^0/, "255");

        const result = await selcom.walletCashin({
            transid,
            utilitycode: utilityCode.toUpperCase(),
            utilityref: m,
            amount: parseFloat(amount),
            msisdn: m
        });

        await db.ref("selcomTransactions").push({
            transid,
            username,
            type: "wallet_cashin",
            amount: parseFloat(amount),
            msisdn: m,
            result: result?.result,
            resultcode: result?.resultcode,
            message: result?.message,
            reference: result?.reference,
            timestamp: Date.now()
        });

        res.json({
            success: result?.result === "SUCCESS",
            result: result?.result,
            message: result?.message || "Request submitted",
            transid,
            reference: result?.reference
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Query transaction status
router.get("/wallet/status/:transid", authMiddleware, async (req, res) => {
    try {
        const { transid } = req.params;
        const result = await selcom.walletCashinQuery(transid);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Push USSD - Request payment from customer's mobile money
router.post("/wallet/push", authMiddleware, async (req, res) => {
    try {
        if (!selcom.isConfigured) {
            return res.status(503).json({ success: false, message: "Selcom not configured." });
        }

        const { amount, msisdn, utilityref } = req.body;
        const username = req.user.username;

        if (!amount || !msisdn || !utilityref) {
            return res.status(400).json({ success: false, message: "amount, msisdn, utilityref required" });
        }

        const transid = "PU-" + username + "-" + Date.now();
        const m = msisdn.replace(/\D/g, "").replace(/^0/, "255");
        const ref = utilityref || username;

        const result = await selcom.walletPushUssd({
            transid,
            utilityref: ref,
            amount: parseFloat(amount),
            msisdn: m
        });

        res.json({
            success: !!result,
            message: "USSD push sent. Customer will receive prompt to pay.",
            transid,
            result
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// ============ Cron: Process scheduled automatic payments ============
cron.schedule("* * * * *", async () => {
    if (!selcom.isConfigured) return;
    try {
        const now = Date.now();
        const snapshot = await db.ref("automaticPayments")
            .orderByChild("nextRun")
            .endAt(now)
            .once("value");

        const data = snapshot.val();
        if (!data) return;

        for (const [id, payment] of Object.entries(data)) {
            if (payment.status !== "active") continue;

            const transid = "AP-" + id + "-" + Date.now();
            try {
                const result = await selcom.walletCashin({
                    transid,
                    utilitycode: payment.utilityCode || "CASHIN",
                    utilityref: payment.msisdn,
                    amount: payment.amount,
                    msisdn: payment.msisdn
                });

                const nextRun = getNextRun(payment.schedule);
                await db.ref("automaticPayments/" + id).update({ nextRun, lastRun: now, lastTransid: transid });

                await db.ref("selcomTransactions").push({
                    transid,
                    paymentId: id,
                    username: payment.username,
                    type: "automatic_payment",
                    amount: payment.amount,
                    msisdn: payment.msisdn,
                    result: result?.result,
                    resultcode: result?.resultcode,
                    message: result?.message,
                    timestamp: now
                });
            } catch (err) {
                await db.ref("automaticPayments/" + id + "/lastError").set(err.message);
            }
        }
    } catch (err) {
        console.error("[Selcom Cron]", err.message);
    }
});

module.exports = router;
