const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");

const {
  getWeatherAdvice,
  getWeatherForecast,
  getWeatherAlerts,
  getOfficialWeatherAlerts,
  updateWeatherAdvice,
  deleteWeatherAdvice
} = require("../controllers/weatherController");

router.use(protect);

router.get("/forecast", getWeatherForecast);
router.get("/advice", getWeatherAdvice);
router.get("/alerts", getWeatherAlerts);
router.get("/alerts/official", getOfficialWeatherAlerts);
router.put("/advice/:id", updateWeatherAdvice);
router.delete("/advice/:id", deleteWeatherAdvice);

module.exports = router;
