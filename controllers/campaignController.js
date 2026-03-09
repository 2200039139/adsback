const Campaign = require('../models/Campaign');
const Vehicle = require('../models/Vehicle');
const Route = require('../models/Route');
const Booking = require('../models/Booking');

// @desc    Get all campaigns
// @route   GET /api/campaigns
// @access  Private
const getAllCampaigns = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;
    
    let query = {};
    
    if (status && status !== 'all') {
      query.status = status;
    }
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { campaignId: { $regex: search, $options: 'i' } },
        { 'client.name': { $regex: search, $options: 'i' } },
        { 'client.company': { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;

    const campaigns = await Campaign.find(query)
      .populate('vehicleId', 'registration model status')
      .populate('routeId', 'name area')
      .populate('bookingId', 'bookingId customerInfo status')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await Campaign.countDocuments(query);

    res.status(200).json({
      success: true,
      count: campaigns.length,
      campaigns: campaigns || [],
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
      total
    });
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get single campaign by ID
// @route   GET /api/campaigns/:id
// @access  Private
const getCampaignById = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id)
      .populate('vehicleId')
      .populate('routeId')
      .populate('bookingId')
      .populate('createdBy', 'name email')
      .populate('notes.addedBy', 'name');

    if (!campaign) {
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found' 
      });
    }
    
    res.status(200).json({
      success: true,
      campaign
    });
  } catch (error) {
    console.error('Error fetching campaign:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Create new campaign
// @route   POST /api/campaigns
// @access  Private
const createCampaign = async (req, res) => {
  try {
    console.log('Creating campaign with data:', req.body);
    
    // Validate required fields
    if (!req.body.name) {
      return res.status(400).json({
        success: false,
        message: 'Campaign name is required'
      });
    }
    
    if (!req.body.startDate || !req.body.endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }
    
    // Validate dates
    const startDate = new Date(req.body.startDate);
    const endDate = new Date(req.body.endDate);
    
    if (startDate >= endDate) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date'
      });
    }
    
    // Check vehicle availability
    if (!req.body.vehicleId) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle must be assigned'
      });
    }
    
    const vehicle = await Vehicle.findById(req.body.vehicleId);
    if (!vehicle) {
      return res.status(404).json({ 
        success: false, 
        message: 'Vehicle not found' 
      });
    }
    
    // Create campaign data
    const campaignData = {
      name: req.body.name,
      client: req.body.client || {
        name: 'Client Name',
        company: 'Client Company',
        email: 'client@example.com',
        phone: '9999999999'
      },
      vehicleId: req.body.vehicleId,
      routeId: req.body.routeId || null,
      startDate: startDate,
      endDate: endDate,
      price: {
        total: req.body.price?.total || 0,
        paid: req.body.price?.paid || 0,
        remaining: (req.body.price?.total || 0) - (req.body.price?.paid || 0)
      },
      status: req.body.status || 'scheduled',
      design: {
        notes: req.body.design?.notes || ''
      },
      createdBy: req.user._id
    };
    
    // If bookingId is provided, link to booking
    if (req.body.bookingId) {
      const booking = await Booking.findById(req.body.bookingId);
      if (booking) {
        campaignData.bookingId = booking._id;
        campaignData.bookingInfo = {
          bookingId: booking.bookingId,
          customerName: booking.customerInfo.name,
          company: booking.customerInfo.company,
          originalBudget: booking.campaignDetails.budget
        };
        
        // Update client info from booking if not provided
        if (!req.body.client) {
          campaignData.client = {
            name: booking.customerInfo.name,
            company: booking.customerInfo.company,
            email: booking.customerInfo.email,
            phone: booking.customerInfo.phone
          };
        }
      }
    }
    
    const campaign = new Campaign(campaignData);
    await campaign.save();
    
    // Populate references
    await campaign.populate('vehicleId', 'registration model');
    await campaign.populate('routeId', 'name area');
    
    console.log('Campaign created successfully:', campaign.campaignId);
    
    res.status(201).json({
      success: true,
      message: 'Campaign created successfully',
      campaign
    });
  } catch (error) {
    console.error('Error creating campaign:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Create campaign from booking
// @route   POST /api/campaigns/from-booking/:bookingId
// @access  Private
// @desc    Create campaign from booking
// @route   POST /api/campaigns/from-booking/:bookingId
// @access  Private
// @desc    Create campaign from booking
// @route   POST /api/campaigns/from-booking/:bookingId
// @access  Private
// controllers/campaignController.js - Add this function

// @desc    Check vehicle availability for dates
// @route   GET /api/campaigns/check-availability
// @access  Private
const checkVehicleAvailability = async (req, res) => {
  try {
    const { vehicleId, startDate, endDate } = req.query;
    
    if (!vehicleId || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle ID, start date and end date are required'
      });
    }
    
    const vehicle = await Vehicle.findById(vehicleId);
    
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found'
      });
    }
    
    const isAvailable = vehicle.isAvailableForDates(startDate, endDate);
    
    res.json({
      success: true,
      isAvailable,
      unavailableDates: isAvailable ? [] : vehicle.getUnavailableDates()
    });
  } catch (error) {
    console.error('Error checking availability:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Update the createCampaignFromBooking function to check availability
// controllers/campaignController.js - Update the createCampaignFromBooking function

// @desc    Create campaign from booking
// @route   POST /api/campaigns/from-booking/:bookingId
// @access  Private
const createCampaignFromBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { vehicleId, routeId, startDate, endDate, price } = req.body;
    
    console.log('Creating campaign from booking:', bookingId);
    console.log('Request body:', req.body);
    
    // Get the booking
    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }
    
    // Check if booking is already converted
    if (booking.convertedToCampaign) {
      return res.status(400).json({ 
        success: false, 
        message: 'Booking already converted to campaign' 
      });
    }
    
    // Check if booking is confirmed
    if (booking.status !== 'confirmed') {
      return res.status(400).json({ 
        success: false, 
        message: 'Booking must be confirmed before converting to campaign' 
      });
    }
    
    // Check vehicle availability
    if (!vehicleId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Vehicle must be selected' 
      });
    }
    
    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ 
        success: false, 
        message: 'Vehicle not found' 
      });
    }
    
    // Calculate dates
    let campaignStartDate, campaignEndDate;
    
    if (startDate && endDate) {
      campaignStartDate = new Date(startDate);
      campaignEndDate = new Date(endDate);
    } else {
      // Use booking dates
      campaignStartDate = new Date(booking.campaignDetails.startDate);
      campaignEndDate = new Date(campaignStartDate);
      campaignEndDate.setDate(campaignEndDate.getDate() + (booking.campaignDetails.duration || 30));
    }
    
    // Validate dates
    if (campaignStartDate >= campaignEndDate) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date'
      });
    }
    
    // Check if vehicle is available for these dates
    const isAvailable = vehicle.isAvailableForDates(campaignStartDate, campaignEndDate);
    
    if (!isAvailable) {
      return res.status(400).json({ 
        success: false, 
        message: 'Vehicle is not available for the selected dates' 
      });
    }
    
    // Create campaign
    const campaignData = {
      name: `${booking.customerInfo.company} Campaign`,
      bookingId: booking._id,
      bookingInfo: {
        bookingId: booking.bookingId,
        customerName: booking.customerInfo.name,
        company: booking.customerInfo.company,
        originalBudget: booking.campaignDetails.budget
      },
      client: {
        name: booking.customerInfo.name,
        company: booking.customerInfo.company,
        email: booking.customerInfo.email,
        phone: booking.customerInfo.phone
      },
      vehicleId: vehicleId,
      routeId: routeId || null,
      startDate: campaignStartDate,
      endDate: campaignEndDate,
      price: {
        total: price || booking.campaignDetails.budget || 0,
        paid: 0,
        remaining: price || booking.campaignDetails.budget || 0
      },
      status: 'scheduled',
      createdBy: req.user._id,
      notes: [{
        text: `Campaign created from booking ${booking.bookingId}`,
        addedBy: req.user._id,
        addedAt: new Date()
      }]
    };
    
    const campaign = new Campaign(campaignData);
    await campaign.save();
    
    // Update booking (this will also trigger campaign post-save hook)
    booking.convertedToCampaign = campaign._id;
    booking.status = 'in-progress';
    booking.campaignStatus = 'scheduled';
    await booking.save();
    
    // Populate vehicle and route details
    const populatedCampaign = await Campaign.findById(campaign._id)
      .populate('vehicleId', 'registration model year type status upcomingBookings')
      .populate('routeId', 'name area length duration price');
    
    console.log('Campaign created successfully:', populatedCampaign.campaignId);
    
    res.status(201).json({
      success: true,
      message: 'Campaign created successfully from booking',
      campaign: populatedCampaign
    });
  } catch (error) {
    console.error('Error creating campaign from booking:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Update the updateCampaignStatus function
const updateCampaignStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    const campaign = await Campaign.findById(req.params.id);
    
    if (!campaign) {
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found' 
      });
    }
    
    const oldStatus = campaign.status;
    campaign.status = status;
    campaign.updatedAt = Date.now();
    await campaign.save();
    
    // Get updated campaign with populated fields
    const updatedCampaign = await Campaign.findById(campaign._id)
      .populate('vehicleId', 'registration model year type status upcomingBookings')
      .populate('routeId', 'name area length duration price');
    
    res.status(200).json({
      success: true,
      message: `Campaign status updated to ${status}`,
      campaign: updatedCampaign
    });
  } catch (error) {
    console.error('Error updating campaign status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update campaign
// @route   PUT /api/campaigns/:id
// @access  Private
const updateCampaign = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    
    if (!campaign) {
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found' 
      });
    }

    // Validate dates if provided
    if (req.body.startDate && req.body.endDate) {
      const startDate = new Date(req.body.startDate);
      const endDate = new Date(req.body.endDate);
      
      if (startDate >= endDate) {
        return res.status(400).json({
          success: false,
          message: 'End date must be after start date'
        });
      }
    }
    
    const updatedCampaign = await Campaign.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: Date.now() },
      { new: true, runValidators: true }
    ).populate('vehicleId', 'registration model')
     .populate('routeId', 'name area');
    
    res.status(200).json({
      success: true,
      message: 'Campaign updated successfully',
      campaign: updatedCampaign
    });
  } catch (error) {
    console.error('Error updating campaign:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Delete campaign
// @route   DELETE /api/campaigns/:id
// @access  Private
const deleteCampaign = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    
    if (!campaign) {
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found' 
      });
    }
    
    // Update associated booking if exists
    if (campaign.bookingId) {
      await Booking.findByIdAndUpdate(campaign.bookingId, {
        convertedToCampaign: null,
        campaignStatus: 'not-started',
        status: 'confirmed'
      });
    }
    
    // Release vehicle if assigned
    if (campaign.vehicleId) {
      await Vehicle.findByIdAndUpdate(campaign.vehicleId, {
        status: 'available',
        currentCampaign: null
      });
    }
    
    await Campaign.findByIdAndDelete(req.params.id);
    
    res.status(200).json({
      success: true,
      message: 'Campaign deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update campaign status
// @route   PATCH /api/campaigns/:id/status
// @access  Private


// @desc    Add daily report to campaign
// @route   POST /api/campaigns/:id/reports
// @access  Private
const addDailyReport = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    
    if (!campaign) {
      return res.status(404).json({ 
        success: false, 
        message: 'Campaign not found' 
      });
    }
    
    campaign.dailyReports.push({
      ...req.body,
      date: new Date(),
      reportedBy: req.user._id
    });
    
    // Update performance metrics
    if (req.body.impressions) {
      campaign.performance.totalImpressions = (campaign.performance.totalImpressions || 0) + req.body.impressions;
      campaign.performance.averageDailyImpressions = Math.round(
        campaign.performance.totalImpressions / campaign.dailyReports.length
      );
    }
    
    await campaign.save();
    
    res.status(201).json({
      success: true,
      message: 'Daily report added successfully',
      report: campaign.dailyReports[campaign.dailyReports.length - 1]
    });
  } catch (error) {
    console.error('Error adding daily report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get available vehicles for dates
// @route   GET /api/campaigns/available-vehicles
// @access  Private
const getAvailableVehicles = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }
    
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Get all available vehicles
    const vehicles = await Vehicle.find({ 
      status: 'available'
    });
    
    res.status(200).json({
      success: true,
      vehicles
    });
  } catch (error) {
    console.error('Error fetching available vehicles:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get campaign statistics
// @route   GET /api/campaigns/stats
// @access  Private
const getCampaignStats = async (req, res) => {
  try {
    const total = await Campaign.countDocuments();
    const scheduled = await Campaign.countDocuments({ status: 'scheduled' });
    const active = await Campaign.countDocuments({ status: 'active' });
    const paused = await Campaign.countDocuments({ status: 'paused' });
    const completed = await Campaign.countDocuments({ status: 'completed' });
    const cancelled = await Campaign.countDocuments({ status: 'cancelled' });
    
    res.status(200).json({
      success: true,
      stats: {
        total,
        scheduled,
        active,
        paused,
        completed,
        cancelled
      }
    });
  } catch (error) {
    console.error('Error fetching campaign stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

module.exports = {
  getAllCampaigns,
  getCampaignById,
  createCampaign,
  createCampaignFromBooking,
  updateCampaign,
  deleteCampaign,
  updateCampaignStatus,
  addDailyReport,
  getAvailableVehicles,
  getCampaignStats,
  checkVehicleAvailability
};