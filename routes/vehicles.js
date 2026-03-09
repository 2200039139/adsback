// routes/vehicles.js
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getAllVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  getVehicleStats,
  getAvailableVehiclesForDates
} = require('../controllers/vehicleController');

// All routes require authentication
router.use(protect);

// Stats route (must come before /:id route)
router.get('/stats', authorize('admin', 'manager'), getVehicleStats);

// Available for dates route
router.get('/available-for-dates', authorize('admin', 'manager'), getAvailableVehiclesForDates);

// CRUD routes
router.get('/', authorize('admin', 'manager'), getAllVehicles);
router.get('/:id', authorize('admin', 'manager'), getVehicleById);
router.post('/', authorize('admin', 'manager'), createVehicle);
router.put('/:id', authorize('admin', 'manager'), updateVehicle);
router.delete('/:id', authorize('admin', 'manager'), deleteVehicle);

module.exports = router;