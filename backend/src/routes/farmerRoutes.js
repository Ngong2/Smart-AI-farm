const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getFarmerOverview,
  markMessageRead
} = require('../controllers/farmerController');
const { getFarmerReports, importFarmerReports } = require('../controllers/reportController');

const router = express.Router();

router.use(protect, authorize('farmer'));

router.get('/overview', getFarmerOverview);
router.get('/reports', getFarmerReports);
router.post('/reports/import', importFarmerReports);
router.put('/messages/:id/read', markMessageRead);

module.exports = router;
