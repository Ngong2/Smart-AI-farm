const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getAdminOverview,
  getAdminUsers,
  sendAdminMessage
} = require('../controllers/adminController');

const router = express.Router();
const { getSupportRequests, updateSupportRequest } = require('../controllers/supportController');
const { getAdminReports, deleteAdminReport, importAdminReports } = require('../controllers/reportController');
const { getRegionalWeather } = require('../controllers/weatherController');
const { getPaymentReadiness } = require('../controllers/donationController');
const { createPartner } = require('../controllers/partnerController');

router.use(protect);
router.use(authorize('admin'));

router.get('/overview', getAdminOverview);
router.get('/payments/readiness', getPaymentReadiness);
router.get('/weather', getRegionalWeather);
router.get('/reports', getAdminReports);
router.post('/reports/import', importAdminReports);
router.delete('/reports/:category/:id', deleteAdminReport);
router.get('/users', getAdminUsers);
router.post('/messages', sendAdminMessage);
router.post('/partners', createPartner);
router.get('/support', getSupportRequests);
router.put('/support/:id', updateSupportRequest);

module.exports = router;
