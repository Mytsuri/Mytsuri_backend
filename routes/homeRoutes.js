const express = require("express");
const homeController = require("../controllers/homeController");
const { optionalAuthenticateToken } = require("../middleware/auth");

const router = express.Router();

router.get("/banners", homeController.getBanners);
router.get("/categories", homeController.getCategories);
router.get("/cities", homeController.getCities);
router.get("/festivals", homeController.getFestivals);
router.get("/sections", optionalAuthenticateToken, homeController.getSections);

module.exports = router;
