const express = require("express");
const authController = require("../controllers/authController");

const router = express.Router();

router.get("/google", authController.googleRedirect);
router.get("/google/callback", authController.googleCallback);
router.post("/refresh", authController.refreshTokens);
router.post("/logout", authController.logout);

module.exports = router;
