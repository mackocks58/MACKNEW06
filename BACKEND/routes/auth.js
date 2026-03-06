const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const router = express.Router();
const bcrypt = require("bcrypt");
const { db } = require("../firebase");
const { recordLogin } = require("./loginHistory");

const SECRET = process.env.JWT_SECRET || "MY_SECRET_KEY";

router.use(cors());
router.use(express.json());

router.post("/signup", async (req, res) => {
    try {
        const { username, password, email } = req.body;
        if (!username || !password) {
            return res.json({ success: false, message: "Username and password required" });
        }
        const u = String(username).trim();
        if (u.length < 3) {
            return res.json({ success: false, message: "Username must be at least 3 characters" });
        }
        if (password.length < 6) {
            return res.json({ success: false, message: "Password must be at least 6 characters" });
        }

        const snapshot = await db.ref("users/" + u).once("value");
        if (snapshot.exists()) {
            return res.json({ success: false, message: "Username already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await db.ref("users/" + u).set({
            username: u,
            password: hashedPassword,
            email: email || null,
            balance: 0,
            createdAt: Date.now()
        });

        const token = jwt.sign({ username: u }, SECRET, { expiresIn: "7d" });
        res.json({
            token,
            success: true,
            message: "Account created successfully",
            username: u
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.json({ success: false, message: "Please fill all fields" });
        }

        const snapshot = await db.ref("users/" + String(username).trim()).once("value");
        const user = snapshot.val();

        if (!user || !user.password) {
            return res.json({ success: false, message: "Invalid credentials" });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.json({ success: false, message: "Invalid credentials" });
        }

        await recordLogin(user.username, req).catch(() => {});

        const token = jwt.sign({ username: user.username }, SECRET, { expiresIn: "7d" });
        res.json({
            token,
            success: true,
            message: "Login successful",
            username: user.username
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;