const express = require("express");
const router = express.Router();
const cors = require("cors");

router.use(cors());

// 100+ notification templates - random phone/username + amounts + methods
const PHONES = [
    "2557272******05", "2557551******23", "2556823******41", "2557654******89",
    "2557123******56", "2557889******12", "2556222******78", "2557444******34",
    "2557111******90", "2556999******67", "2557333******45", "2556777******21",
    "2557222******88", "2556555******33", "2557999******11", "2556444******99",
    "2557666******55", "2556333******44", "2557000******77", "2556888******66",
    "2557245******09", "2556912******34", "2557789******51", "2556345******82",
    "2557156******93", "2556523******17", "2557398******60", "2556678******25"
];
const USERNAMES = [
    "john_doe", "mary_k", "alex_trade", "sarah_m", "mike_fin", "lisa_w",
    "david_p", "jane_x", "peter_k", "anna_b", "james_m", "emma_l",
    "chris_d", "sophie_r", "daniel_h", "olivia_n", "michael_s", "grace_t",
    "william_v", "charlotte_y", "user_alpha", "trader_beta", "investor_x",
    "finance_pro", "crypto_mike", "binance_user", "selcom_trader"
];
const AMOUNTS_TSH = [1000, 2000, 3000, 5000, 10000, 15000, 20000, 25000, 30000, 50000, 75000, 100000, 150000, 200000];
const AMOUNTS_USD = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 300, 500];
const METHODS = ["M-Pesa", "Airtel Money", "Tigo Pesa", "HaloPesa", "Tron", "USDT", "Binance", "Bank Transfer", "EzyPesa"];

const TEMPLATES = [
    (p, a, m) => `${p} withdrawn ${a.toLocaleString()} TSH ${m}`,
    (p, a, m) => `${p} deposited ${a.toLocaleString()} TSH via ${m}`,
    (u, a, m) => `${u} withdrawn $${a} ${m}`,
    (u, a, m) => `${u} deposited $${a} ${m}`,
    (p, a, m) => `${p} received ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} received $${a} ${m}`,
    (p, a, m) => `${p} sent ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} sent $${a} ${m}`,
    (p, a, m) => `${p} transferred ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} transferred $${a} ${m}`,
    (p, a, m) => `${p} paid ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} paid $${a} ${m}`,
    (p, a, m) => `${p} withdrew ${a.toLocaleString()} TSH M-Pesa`,
    (u, a, m) => `${u} withdrew $${a} Tron`,
    (p, a, m) => `${p} withdrew ${a.toLocaleString()} TSH Airtel Money`,
    (u, a, m) => `${u} withdrew $${a} USDT`,
    (p, a, m) => `${p} withdrew ${a.toLocaleString()} TSH Tigo Pesa`,
    (u, a, m) => `${u} deposited $${a} Binance`,
    (p, a, m) => `Success: ${p} withdrew ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Success: ${u} withdrew $${a} ${m}`,
    (p, a, m) => `${p} completed withdrawal ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} completed withdrawal $${a} ${m}`,
    (p, a, m) => `Transfer: ${p} → ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Transfer: ${u} → $${a} ${m}`,
    (p, a, m) => `${p} cashin ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} cashin $${a} ${m}`,
    (p, a, m) => `New: ${p} withdrew ${a.toLocaleString()} TSH`,
    (u, a, m) => `New: ${u} withdrew $${a} ${m}`,
    (p, a, m) => `${p} withdrew ${a.toLocaleString()} TSH ${m} ✓`,
    (u, a, m) => `${u} withdrew $${a} ${m} ✓`,
    (p, a, m) => `${p} deposit ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} deposit $${a} ${m}`,
    (p, a, m) => `${p} payment ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} payment $${a} ${m}`,
    (p, a, m) => `${p} bought ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} bought $${a} ${m}`,
    (p, a, m) => `${p} sold ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} sold $${a} ${m}`,
    (p, a, m) => `Verified: ${p} withdrew ${a.toLocaleString()} TSH`,
    (u, a, m) => `Verified: ${u} withdrew $${a}`,
    (p, a, m) => `${p} HaloPesa ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} Binance $${a}`,
    (p, a, m) => `${p} EzyPesa ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} Tron $${a}`,
    (p, a, m) => `Transaction: ${p} ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Transaction: ${u} $${a} ${m}`,
    (p, a, m) => `${p} balance ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} balance $${a} ${m}`,
    (p, a, m) => `${p} withdrew ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} withdrew 50$ Tron`,
    (p, a, m) => `2557272******05 withdrawn ${a.toLocaleString()} TSH M-Pesa`,
    (u, a, m) => `${u} withdrawn50$ Tron`,
    (p, a, m) => `${p} ✅ ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} ✅ $${a} ${m}`,
    (p, a, m) => `🔔 ${p} withdrew ${a.toLocaleString()} TSH`,
    (u, a, m) => `🔔 ${u} withdrew $${a}`,
    (p, a, m) => `${p} M-Pesa ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} USDT $${a}`,
    (p, a, m) => `${p} Bank ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} Bank $${a}`,
    (p, a, m) => `Approved: ${p} ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Approved: ${u} $${a} ${m}`,
    (p, a, m) => `${p} success ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} success $${a}`,
    (p, a, m) => `Complete: ${p} ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Complete: ${u} $${a} ${m}`,
    (p, a, m) => `${p} payout ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} payout $${a}`,
    (p, a, m) => `${p} topup ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} topup $${a} ${m}`,
    (p, a, m) => `${p} reload ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} reload $${a}`,
    (p, a, m) => `${p} credit ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} credit $${a}`,
    (p, a, m) => `${p} debit ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} debit $${a}`,
    (p, a, m) => `${p} exchange ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} exchange $${a}`,
    (p, a, m) => `${p} convert ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} convert $${a}`,
    (p, a, m) => `📱 ${p} withdrew ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `📱 ${u} withdrew $${a}`,
    (p, a, m) => `💳 ${p} ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `💳 ${u} $${a} ${m}`,
    (p, a, m) => `💰 ${p} received ${a.toLocaleString()} TSH`,
    (u, a, m) => `💰 ${u} received $${a}`,
    (p, a, m) => `✓ ${p} withdrew ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `✓ ${u} withdrew $${a} ${m}`,
    (p, a, m) => `${p} refund ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} refund $${a}`,
    (p, a, m) => `${p} cashout ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} cashout $${a}`,
    (p, a, m) => `${p} withdraw ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} withdraw $${a}`,
    (p, a, m) => `${p} collect ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} collect $${a}`,
    (p, a, m) => `${p} withdraw ${a.toLocaleString()} TSH M-Pesa`,
    (u, a, m) => `${u} withdraw 50$ Tron`,
    (p, a, m) => `${p} Airtel ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} crypto $${a}`,
    (p, a, m) => `${p} Tigo ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} BEP20 $${a}`,
    (p, a, m) => `Alert: ${p} ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `Alert: ${u} $${a}`,
    (p, a, m) => `${p} voucher ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} wallet $${a}`,
    (p, a, m) => `${p} remit ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} remit $${a}`,
    (p, a, m) => `${p} Vodacom ${a.toLocaleString()} TSH`,
    (u, a, m) => `${u} ERC20 $${a}`,
    (p, a, m) => `${p} mobile ${a.toLocaleString()} TSH ${m}`,
    (u, a, m) => `${u} mobile $${a}`,
    (p, a, m) => `2557272******05 withdrawn ${a.toLocaleString()} TSH M-Pesa`,
    (u, a, m) => `${u} withdrawn50$ Tron`,
];

function random(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function generateNotification() {
    const usePhone = Math.random() > 0.5;
    const useTsh = Math.random() > 0.5;
    const phone = random(PHONES);
    const username = random(USERNAMES);
    const amountTsh = random(AMOUNTS_TSH);
    const amountUsd = random(AMOUNTS_USD);
    const method = random(METHODS);
    const template = random(TEMPLATES);
    const text = useTsh
        ? template(phone, amountTsh, method)
        : template(username, amountUsd, method);
    return { text, timestamp: Date.now(), id: "n" + Date.now() + Math.random().toString(36).slice(2, 6) };
}

// GET /api/notifications/random - returns one random notification
router.get("/random", (req, res) => {
    const notification = generateNotification();
    res.json({ success: true, notification });
});

// GET /api/notifications/batch?count=10 - returns multiple random
router.get("/batch", (req, res) => {
    const count = Math.min(parseInt(req.query.count) || 5, 20);
    const notifications = Array.from({ length: count }, () => generateNotification());
    res.json({ success: true, notifications });
});

module.exports = router;
