// routes/bookings.js
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createBooking,
  getAllBookings,
  getBookingById,
  updateBooking,
  deleteBooking,
  assignBooking,
  addNote,
  updateBookingStatus,
  updateBudget,
  convertBookingToCampaign,
  getReadyForCampaign
} = require('../controllers/bookingController');

// Public route for creating booking - NO AUTH REQUIRED
router.post('/', createBooking);

// Protected routes
router.get('/', protect, authorize('admin', 'manager'), getAllBookings);
router.get('/ready-for-campaign', protect, authorize('admin', 'manager'), getReadyForCampaign);
router.get('/:id', protect, getBookingById);
router.put('/:id', protect, updateBooking);
router.delete('/:id', protect, authorize('admin'), deleteBooking);
router.post('/:id/assign', protect, assignBooking);
router.post('/:id/notes', protect, addNote);
router.patch('/:id/status', protect, updateBookingStatus);
router.patch('/:id/update-budget', protect, authorize('admin', 'manager'), updateBudget);
router.post('/:id/convert-to-campaign', protect, authorize('admin', 'manager'), convertBookingToCampaign);

module.exports = router;