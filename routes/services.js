// routes/services.js
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Service = require('../models/Service');

// @desc    Get all services
// @route   GET /api/services
// @access  Public/Private
router.get('/', async (req, res) => {
  try {
    const { category, search, all } = req.query;
    
    let query = {};
    
    // If not admin and not requesting all, only show active services
    if (!req.user || !['admin', 'manager'].includes(req.user.role)) {
      query.isActive = true;
    }
    
    // Filter by category
    if (category && category !== 'all') {
      query.category = category;
    }
    
    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { shortDescription: { $regex: search, $options: 'i' } },
        { features: { $elemMatch: { $regex: search, $options: 'i' } } }
      ];
    }

    const services = await Service.find(query).sort({ order: 1, name: 1 });
    
    res.status(200).json({
      success: true,
      count: services.length,
      services
    });
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get single service by ID
// @route   GET /api/services/:id
// @access  Public/Private
router.get('/:id', async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ 
        success: false, 
        message: 'Service not found' 
      });
    }
    
    // Check if user has permission to view inactive service
    if (!service.isActive && (!req.user || !['admin', 'manager'].includes(req.user.role))) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized to view this service' 
      });
    }
    
    res.status(200).json({
      success: true,
      service
    });
  } catch (error) {
    console.error('Error fetching service:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Create new service
// @route   POST /api/services
// @access  Private (Admin only)
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    // Check if service with same name already exists
    const existingService = await Service.findOne({ name: req.body.name });
    if (existingService) {
      return res.status(400).json({
        success: false,
        message: 'Service with this name already exists'
      });
    }

    const service = new Service({
      ...req.body,
      createdBy: req.user._id
    });
    
    await service.save();
    
    res.status(201).json({
      success: true,
      message: 'Service created successfully',
      service
    });
  } catch (error) {
    console.error('Error creating service:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Update service
// @route   PUT /api/services/:id
// @access  Private (Admin only)
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ 
        success: false, 
        message: 'Service not found' 
      });
    }
    
    // Check if name is being changed and if new name already exists
    if (req.body.name && req.body.name !== service.name) {
      const existingService = await Service.findOne({ 
        name: req.body.name,
        _id: { $ne: req.params.id }
      });
      
      if (existingService) {
        return res.status(400).json({
          success: false,
          message: 'Service with this name already exists'
        });
      }
    }
    
    const updatedService = await Service.findByIdAndUpdate(
      req.params.id,
      { 
        ...req.body, 
        updatedAt: Date.now() 
      },
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      service: updatedService
    });
  } catch (error) {
    console.error('Error updating service:', error);
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Delete service
// @route   DELETE /api/services/:id
// @access  Private (Admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ 
        success: false, 
        message: 'Service not found' 
      });
    }
    
    // Check if service is being used in any bookings/campaigns
    // You might want to add this check later
    
    await Service.findByIdAndDelete(req.params.id);
    
    res.status(200).json({
      success: true,
      message: 'Service deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Toggle service active status
// @route   PATCH /api/services/:id/toggle-status
// @access  Private (Admin only)
router.patch('/:id/toggle-status', protect, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ 
        success: false, 
        message: 'Service not found' 
      });
    }
    
    service.isActive = !service.isActive;
    service.updatedAt = Date.now();
    await service.save();
    
    res.status(200).json({
      success: true,
      message: `Service ${service.isActive ? 'activated' : 'deactivated'} successfully`,
      isActive: service.isActive
    });
  } catch (error) {
    console.error('Error toggling service status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Update service order
// @route   PATCH /api/services/:id/order
// @access  Private (Admin only)
router.patch('/:id/order', protect, authorize('admin'), async (req, res) => {
  try {
    const { order } = req.body;
    
    const service = await Service.findById(req.params.id);
    
    if (!service) {
      return res.status(404).json({ 
        success: false, 
        message: 'Service not found' 
      });
    }
    
    service.order = order;
    service.updatedAt = Date.now();
    await service.save();
    
    res.status(200).json({
      success: true,
      message: 'Service order updated successfully',
      order: service.order
    });
  } catch (error) {
    console.error('Error updating service order:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get service statistics
// @route   GET /api/services/stats
// @access  Private (Admin only)
router.get('/stats', protect, authorize('admin'), async (req, res) => {
  try {
    const total = await Service.countDocuments();
    const active = await Service.countDocuments({ isActive: true });
    const inactive = await Service.countDocuments({ isActive: false });
    const popular = await Service.countDocuments({ popular: true });
    
    const byCategory = await Service.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } }
        }
      }
    ]);
    
    const byVisibility = await Service.aggregate([
      {
        $group: {
          _id: '$visibility',
          count: { $sum: 1 }
        }
      }
    ]);
    
    res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        popular,
        byCategory,
        byVisibility
      }
    });
  } catch (error) {
    console.error('Error fetching service stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Bulk update service orders
// @route   POST /api/services/bulk-order
// @access  Private (Admin only)
router.post('/bulk-order', protect, authorize('admin'), async (req, res) => {
  try {
    const { services } = req.body;
    
    const bulkOps = services.map(({ id, order }) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { order, updatedAt: Date.now() } }
      }
    }));
    
    await Service.bulkWrite(bulkOps);
    
    res.status(200).json({
      success: true,
      message: 'Service orders updated successfully'
    });
  } catch (error) {
    console.error('Error updating service orders:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

module.exports = router;