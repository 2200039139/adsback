const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getDashboardStats, getRecentActivity } = require('../controllers/dashboardController');

// All dashboard routes require authentication
router.use(protect);

// Routes - removed duplicate protect middleware
router.get('/stats', authorize('admin', 'manager'), getDashboardStats);
router.get('/recent-activity', authorize('admin', 'manager'), getRecentActivity);

module.exports = router;