const express = require("express");
const cors = require("cors");
const router = express.Router();

const authMiddleware = require("../middleware/auth");

router.use(cors());
router.use(express.json());

router.get("/dashboard", authMiddleware, (req, res) => {
    res.json({message:`Welcome to your dashboard ✅✅✅✅🎊🎉🎊😊💗🔥⚽`});
})

module.exports = router;