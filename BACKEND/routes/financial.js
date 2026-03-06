const express = require("express");
const router = express.Router();
const cors = require("cors");
const authMiddleware = require("../middleware/auth");
const { db } = require("../firebase");

router.use(cors());
router.use(express.json());

// Helper: get user balance from Firebase Realtime Database
async function getUserBalance(username) {
    const snapshot = await db.ref("users/" + username + "/balance").once("value");
    const balance = snapshot.val();
    return balance !== null ? parseFloat(balance) : 0;
}

// Helper: update balance and log transaction
async function updateBalanceAndLog(username, amount, type, description = "", targetUser = null) {
    const userRef = db.ref("users/" + username);
    const snapshot = await userRef.once("value");
    const userData = snapshot.val();
    const currentBalance = userData?.balance ? parseFloat(userData.balance) : 0;
    const newBalance = currentBalance + amount;

    if (newBalance < 0) {
        throw new Error("Insufficient balance");
    }

    await userRef.update({ balance: newBalance });

    const transactionRef = db.ref("users/" + username + "/transactions").push();
    await transactionRef.set({
        type,
        amount: Math.abs(amount),
        balance: newBalance,
        description: description || (amount > 0 ? "Deposit" : "Withdrawal"),
        targetUser: targetUser || null,
        timestamp: Date.now()
    });

    return newBalance;
}

// GET /api/balance - Get current balance
router.get("/balance", authMiddleware, async (req, res) => {
    try {
        const username = req.user.username;
        const balance = await getUserBalance(username);
        res.json({ success: true, balance, currency: "NGN" });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/deposit - Deposit money
router.post("/deposit", authMiddleware, async (req, res) => {
    try {
        const { amount } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }

        const value = parseFloat(amount);
        const newBalance = await updateBalanceAndLog(username, value, "deposit", "Deposit");

        res.json({
            success: true,
            message: "Deposit successful",
            newBalance,
            amount: value
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/withdraw - Withdraw money
router.post("/withdraw", authMiddleware, async (req, res) => {
    try {
        const { amount } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }

        const value = parseFloat(amount);
        const newBalance = await updateBalanceAndLog(username, -value, "withdraw", "Withdrawal");

        res.json({
            success: true,
            message: "Withdrawal successful",
            newBalance,
            amount: value
        });
    } catch (error) {
        if (error.message === "Insufficient balance") {
            return res.status(400).json({ success: false, message: "Insufficient balance" });
        }
        res.status(500).json({ success: false, message: error.message });
    }
});

// POST /api/transfer - Transfer to another user
router.post("/transfer", authMiddleware, async (req, res) => {
    try {
        const { amount, toUsername } = req.body;
        const fromUsername = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }
        if (!toUsername || typeof toUsername !== "string" || toUsername.trim() === "") {
            return res.status(400).json({ success: false, message: "Recipient username required" });
        }

        const to = toUsername.trim();
        if (to.toLowerCase() === fromUsername.toLowerCase()) {
            return res.status(400).json({ success: false, message: "Cannot transfer to yourself" });
        }

        const value = parseFloat(amount);

        // Check if recipient exists
        const recipientSnapshot = await db.ref("users/" + to).once("value");
        if (!recipientSnapshot.exists()) {
            return res.status(404).json({ success: false, message: "Recipient not found" });
        }

        // Debit sender
        const newSenderBalance = await updateBalanceAndLog(fromUsername, -value, "transfer_out", "Transfer to " + to, to);

        // Credit recipient
        const recipientRef = db.ref("users/" + to);
        const recipientData = recipientSnapshot.val();
        const recipientBalance = (recipientData?.balance ? parseFloat(recipientData.balance) : 0) + value;
        await recipientRef.update({ balance: recipientBalance });

        const transactionRef = db.ref("users/" + to + "/transactions").push();
        await transactionRef.set({
            type: "transfer_in",
            amount: value,
            balance: recipientBalance,
            description: "Transfer from " + fromUsername,
            targetUser: fromUsername,
            timestamp: Date.now()
        });

        res.json({
            success: true,
            message: "Transfer successful",
            newBalance: newSenderBalance,
            amount: value,
            recipient: to
        });
    } catch (error) {
        if (error.message === "Insufficient balance") {
            return res.status(400).json({ success: false, message: "Insufficient balance" });
        }
        res.status(500).json({ success: false, message: error.message });
    }
});

// GET /api/transactions - Get transaction history
router.get("/transactions", authMiddleware, async (req, res) => {
    try {
        const username = req.user.username;
        const { limit = 50 } = req.query;

        const snapshot = await db.ref("users/" + username + "/transactions")
            .orderByChild("timestamp")
            .limitToLast(parseInt(limit) || 50)
            .once("value");

        const data = snapshot.val();
        const transactions = data ? Object.entries(data).map(([id, t]) => ({
            id,
            ...t
        })).reverse() : [];

        res.json({ success: true, transactions });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;

