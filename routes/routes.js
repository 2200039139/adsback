const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Route = require('../models/Route');

// ==================== PUBLIC ROUTES (No Auth Required) ====================

// @desc    Get all active routes for public
// @route   GET /api/routes/public
// @access  Public
router.get('/public', async (req, res) => {
  try {
    const { category, search, area } = req.query;
    
    let query = { isActive: true };
    
    // Filter by category
    if (category && category !== 'all') {
      query.category = category;
    }
    
    // Filter by area
    if (area) {
      query.area = { $regex: area, $options: 'i' };
    }
    
    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { area: { $regex: search, $options: 'i' } },
        { villages: { $elemMatch: { $regex: search, $options: 'i' } } }
      ];
    }

    const routes = await Route.find(query)
      .select('name area category price villages description estimatedTime distance')
      .sort({ name: 1 });
    
    res.status(200).json({
      success: true,
      count: routes.length,
      routes
    });
  } catch (error) {
    console.error('Error fetching public routes:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get route coverage by area (public)
// @route   GET /api/routes/coverage/:area
// @access  Public
router.get('/coverage/:area', async (req, res) => {
  try {
    const { area } = req.params;
    
    const routes = await Route.find({
      isActive: true,
      $or: [
        { area: { $regex: area, $options: 'i' } },
        { villages: { $elemMatch: { $regex: area, $options: 'i' } } }
      ]
    }).select('name area villages price category');

    res.status(200).json({
      success: true,
      count: routes.length,
      routes
    });
  } catch (error) {
    console.error('Error fetching route coverage:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get route by ID (public - only if active)
// @route   GET /api/routes/public/:id
// @access  Public
router.get('/public/:id', async (req, res) => {
  try {
    const route = await Route.findOne({
      _id: req.params.id,
      isActive: true
    }).select('name area category price villages description estimatedTime distance');
    
    if (!route) {
      return res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
      });
    }
    
    res.status(200).json({
      success: true,
      route
    });
  } catch (error) {
    console.error('Error fetching public route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get route statistics (public summary)
// @route   GET /api/routes/public-stats
// @access  Public
router.get('/public-stats', async (req, res) => {
  try {
    const total = await Route.countDocuments({ isActive: true });
    const byCategory = await Route.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      }
    ]);
    
    const totalVillages = await Route.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$villages' },
      { $count: 'total' }
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalRoutes: total,
        totalVillages: totalVillages[0]?.total || 0,
        byCategory
      }
    });
  } catch (error) {
    console.error('Error fetching public route stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== PRIVATE ROUTES (Auth Required) ====================

// @desc    Get all routes (admin - all routes including inactive)
// @route   GET /api/routes
// @access  Private (Admin/Manager)
router.get('/', protect, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { category, search, status, page = 1, limit = 20 } = req.query;
    
    let query = {};
    
    // Filter by category
    if (category && category !== 'all') {
      query.category = category;
    }
    
    // Filter by status
    if (status && status !== 'all') {
      query.isActive = status === 'active';
    }
    
    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { area: { $regex: search, $options: 'i' } },
        { villages: { $elemMatch: { $regex: search, $options: 'i' } } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const routes = await Route.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('createdBy', 'name email');
    
    const total = await Route.countDocuments(query);

    res.status(200).json({
      success: true,
      count: routes.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      routes
    });
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get single route by ID (admin)
// @route   GET /api/routes/:id
// @access  Private (Admin/Manager)
router.get('/:id', protect, authorize('admin', 'manager'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email');
    
    if (!route) {
      return res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
      });
    }
    
    res.status(200).json({
      success: true,
      route
    });
  } catch (error) {
    console.error('Error fetching route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Create new route
// @route   POST /api/routes
// @access  Private (Admin only)
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    // Check if route with same name exists
    const existingRoute = await Route.findOne({ 
      name: { $regex: new RegExp(`^${req.body.name}$`, 'i') }
    });
    
    if (existingRoute) {
      return res.status(400).json({ 
        success: false, 
        message: 'Route with this name already exists' 
      });
    }

    const route = new Route({
      ...req.body,
      createdBy: req.user._id,
      updatedBy: req.user._id
    });
    
    await route.save();
    
    res.status(201).json({
      success: true,
      message: 'Route created successfully',
      route
    });
  } catch (error) {
    console.error('Error creating route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Update route
// @route   PUT /api/routes/:id
// @access  Private (Admin only)
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    
    if (!route) {
      return res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
      });
    }
    
    // Check if name is being changed and if new name already exists
    if (req.body.name && req.body.name.toLowerCase() !== route.name.toLowerCase()) {
      const existingRoute = await Route.findOne({ 
        name: { $regex: new RegExp(`^${req.body.name}$`, 'i') },
        _id: { $ne: req.params.id }
      });
      
      if (existingRoute) {
        return res.status(400).json({ 
          success: false, 
          message: 'Route with this name already exists' 
        });
      }
    }
    
    const updatedRoute = await Route.findByIdAndUpdate(
      req.params.id,
      { 
        ...req.body, 
        updatedBy: req.user._id,
        updatedAt: Date.now() 
      },
      { new: true, runValidators: true }
    ).populate('updatedBy', 'name email');
    
    res.status(200).json({
      success: true,
      message: 'Route updated successfully',
      route: updatedRoute
    });
  } catch (error) {
    console.error('Error updating route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Toggle route active status
// @route   PATCH /api/routes/:id/status
// @access  Private (Admin only)
router.patch('/:id/status', protect, authorize('admin'), async (req, res) => {
  try {
    const { isActive } = req.body;
    
    const route = await Route.findById(req.params.id);
    
    if (!route) {
      return res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
      });
    }
    
    route.isActive = isActive;
    route.updatedBy = req.user._id;
    route.updatedAt = Date.now();
    await route.save();
    
    res.status(200).json({
      success: true,
      message: `Route ${isActive ? 'activated' : 'deactivated'} successfully`,
      route
    });
  } catch (error) {
    console.error('Error updating route status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Delete route
// @route   DELETE /api/routes/:id
// @access  Private (Admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    
    if (!route) {
      return res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
      });
    }
    
    // Check if route is used in any active campaigns
    const Campaign = require('../models/Campaign');
    const activeCampaigns = await Campaign.countDocuments({
      routeId: req.params.id,
      status: { $in: ['active', 'scheduled'] }
    });
    
    if (activeCampaigns > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot delete route with active campaigns. Deactivate it instead.' 
      });
    }
    
    await Route.findByIdAndDelete(req.params.id);
    
    res.status(200).json({
      success: true,
      message: 'Route deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting route:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Bulk import routes
// @route   POST /api/routes/bulk-import
// @access  Private (Admin only)
router.post('/bulk-import', protect, authorize('admin'), async (req, res) => {
  try {
    const { routes } = req.body;
    
    if (!routes || !Array.isArray(routes) || routes.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide an array of routes' 
      });
    }
    
    const results = {
      created: 0,
      failed: 0,
      errors: []
    };
    
    for (const routeData of routes) {
      try {
        // Check for existing route
        const existing = await Route.findOne({ 
          name: { $regex: new RegExp(`^${routeData.name}$`, 'i') }
        });
        
        if (existing) {
          results.failed++;
          results.errors.push(`Route "${routeData.name}" already exists`);
          continue;
        }
        
        const route = new Route({
          ...routeData,
          createdBy: req.user._id,
          updatedBy: req.user._id
        });
        
        await route.save();
        results.created++;
      } catch (error) {
        results.failed++;
        results.errors.push(error.message);
      }
    }
    
    res.status(200).json({
      success: true,
      message: `Created ${results.created} routes, ${results.failed} failed`,
      results
    });
  } catch (error) {
    console.error('Error bulk importing routes:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get route statistics (admin)
// @route   GET /api/routes/stats
// @access  Private (Admin/Manager)
router.get('/stats', protect, authorize('admin', 'manager'), async (req, res) => {
  try {
    const total = await Route.countDocuments();
    const active = await Route.countDocuments({ isActive: true });
    const inactive = await Route.countDocuments({ isActive: false });
    
    const byCategory = await Route.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          active: {
            $sum: { $cond: ['$isActive', 1, 0] }
          }
        }
      }
    ]);
    
    const totalVillages = await Route.aggregate([
      { $unwind: '$villages' },
      { $count: 'total' }
    ]);

    // Get recently updated routes
    const recent = await Route.find()
      .sort({ updatedAt: -1 })
      .limit(5)
      .select('name area isActive updatedAt');

    res.status(200).json({
      success: true,
      stats: {
        total,
        active,
        inactive,
        totalVillages: totalVillages[0]?.total || 0,
        byCategory,
        recent
      }
    });
  } catch (error) {
    console.error('Error fetching route stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get route categories
// @route   GET /api/routes/categories
// @access  Public
router.get('/categories', async (req, res) => {
  try {
    const categories = await Route.distinct('category', { isActive: true });
    
    res.status(200).json({
      success: true,
      categories: categories.filter(Boolean).sort()
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

module.exports = router;