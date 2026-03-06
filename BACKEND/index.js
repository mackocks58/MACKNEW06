require("dotenv").config();
const express = require("express");
const cors = require("cors");
const app = express();
const bcrypt = require("bcrypt");

const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const financialRoutes = require("./routes/financial");
const selcomRoutes = require("./routes/selcom");
const binanceRoutes = require("./routes/binance");
const notificationsRoutes = require("./routes/notifications");
const loginHistoryRoutes = require("./routes/loginHistory");

app.use(cors());
app.use(express.json());

app.use("/api", authRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", financialRoutes);
app.use("/api/selcom", selcomRoutes);
app.use("/api/binance", binanceRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/login-history", loginHistoryRoutes);

app.listen(3000, () => {
    console.log("🎉✅🔥🎊⚽✅🎉🎊 Server is running.........");
});