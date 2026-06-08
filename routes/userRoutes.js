const express = require("express");
const userController = require("../controllers/userController");
const { authenticateToken } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.get("/me", authenticateToken, userController.getMe);
router.put("/me", authenticateToken, upload.single('profileImage'), userController.updateProfile);
router.put("/me/preferences", authenticateToken, userController.updatePreferences);
router.get("/me/reviews", authenticateToken, userController.getMyReviews);
router.put("/me/reviews/:reviewId", authenticateToken, userController.updateMyReview);
router.delete("/me/reviews/:reviewId", authenticateToken, userController.deleteMyReview);
router.post("/me/survey", authenticateToken, userController.saveSurvey);
router.post("/me/onboarding-complete", authenticateToken, userController.completeOnboarding);

module.exports = router;
