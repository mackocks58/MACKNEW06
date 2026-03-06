const express = require("express");
const router = express.Router();
const cors = require("cors");
const authMiddleware = require("../middleware/auth");
const { db } = require("../firebase");

router.use(cors());
router.use(express.json());

// Binance Pay / P2P - requires BINANCE_API_KEY for production
// Placeholder: deposit creates pending tx, withdraw deducts balance and logs

router.post("/deposit", authMiddleware, async (req, res) => {
    try {
        const { amount, network = "BEP20" } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }

        const value = parseFloat(amount);
        const ref = db.ref("binanceDeposits").push();
        await ref.set({
            username,
            amount: value,
            network,
            status: "pending",
            walletAddress: "0xPlaceholder_Binance_" + username,
            createdAt: Date.now()
        });

        res.json({
            success: true,
            message: "Deposit initiated",
            walletAddress: "0xPlaceholder_Binance_" + username,
            network,
            amount: value,
            reference: ref.key,
            note: "Send USDT (" + network + ") to the address above. Balance will update after confirmation."
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post("/withdraw", authMiddleware, async (req, res) => {
    try {
        const { amount, walletAddress, network = "BEP20" } = req.body;
        const username = req.user.username;

        if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }
        if (!walletAddress || typeof walletAddress !== "string" || walletAddress.trim().length < 20) {
            return res.status(400).json({ success: false, message: "Valid wallet address required" });
        }

        const value = parseFloat(amount);
        const userRef = db.ref("users/" + username);
        const snap = await userRef.once("value");
        const user = snap.val();
        const balance = (user?.balance && parseFloat(user.balance)) || 0;

        if (balance < value) {
            return res.status(400).json({ success: false, message: "Insufficient balance" });
        }

        const newBalance = balance - value;
        await userRef.update({ balance: newBalance });

        const txRef = db.ref("users/" + username + "/transactions").push();
        await txRef.set({
            type: "binance_withdraw",
            amount: value,
            balance: newBalance,
            description: "Binance withdrawal to " + walletAddress.slice(0, 10) + "...",
            walletAddress,
            network,
            status: "processing",
            timestamp: Date.now()
        });

        const binanceRef = db.ref("binanceWithdrawals").push();
        await binanceRef.set({
            username,
            amount: value,
            walletAddress: walletAddress.trim(),
            network,
            status: "processing",
            createdAt: Date.now()
        });

        res.json({
            success: true,
            message: "Withdrawal submitted",
            newBalance,
            amount: value,
            reference: binanceRef.key
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
