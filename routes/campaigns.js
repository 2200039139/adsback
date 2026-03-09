const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getAllCampaigns,
  getCampaignById,
  createCampaign,
  createCampaignFromBooking,
  updateCampaign,
  deleteCampaign,
  updateCampaignStatus,
  addDailyReport,
  getAvailableVehicles,
  getCampaignStats
} = require('../controllers/campaignController');

// All routes require authentication
router.use(protect);

// Stats route (must come before /:id route)
router.get('/stats', authorize('admin', 'manager'), getCampaignStats);

// Available vehicles check
router.get('/available-vehicles', authorize('admin', 'manager'), getAvailableVehicles);

// Create campaign from booking
router.post('/from-booking/:bookingId', authorize('admin', 'manager'), createCampaignFromBooking);

// CRUD routes
router.get('/', authorize('admin', 'manager'), getAllCampaigns);
router.get('/:id', authorize('admin', 'manager'), getCampaignById);
router.post('/', authorize('admin', 'manager'), createCampaign);
router.put('/:id', authorize('admin', 'manager'), updateCampaign);
router.delete('/:id', authorize('admin', 'manager'), deleteCampaign);

// Additional routes
router.patch('/:id/status', authorize('admin', 'manager'), updateCampaignStatus);
router.post('/:id/reports', authorize('admin', 'manager'), addDailyReport);

module.exports = router;