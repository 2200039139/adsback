// controllers/bookingController.js
const Booking = require('../models/Booking');
const Campaign = require('../models/Campaign');
const User = require('../models/User');
const Notification = require('../models/Notification');

const generateBookingId = () => {
  const prefix = 'BK';
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}${timestamp}${random}`;
};

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Public/Private
const createBooking = async (req, res) => {
  try {
    console.log('='.repeat(50));
    console.log('📝 CREATE BOOKING CALLED');
    console.log('='.repeat(50));
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    console.log('User:', req.user ? req.user._id : 'No authenticated user');
    
    const bookingData = req.body;
    
    // Generate booking ID
    bookingData.bookingId = generateBookingId();
    
    // Set default values if not provided
    if (!bookingData.status) {
      bookingData.status = 'new';
    }
    
    if (!bookingData.campaignStatus) {
      bookingData.campaignStatus = 'not-started';
    }
    
    // Ensure customerInfo exists
    if (!bookingData.customerInfo) {
      return res.status(400).json({
        success: false,
        message: 'Customer information is required'
      });
    }
    
    // Ensure required fields
    if (!bookingData.customerInfo.name) {
      return res.status(400).json({
        success: false,
        message: 'Customer name is required'
      });
    }
    
    if (!bookingData.customerInfo.email) {
      return res.status(400).json({
        success: false,
        message: 'Customer email is required'
      });
    }
    
    if (!bookingData.customerInfo.phone) {
      return res.status(400).json({
        success: false,
        message: 'Customer phone is required'
      });
    }
    
    // Ensure campaignDetails exists
    if (!bookingData.campaignDetails) {
      return res.status(400).json({
        success: false,
        message: 'Campaign details are required'
      });
    }
    
    // Create booking
    const booking = new Booking(bookingData);
    await booking.save();
    
    console.log('✅ Booking created successfully:', booking.bookingId);
    
    // If user is logged in, update their stats
    if (req.user) {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { 'stats.totalBookings': 1 }
      });
    }
    
    // Create notification for admin
    try {
      await Notification.create({
        userId: null, // null for admin notifications
        type: 'booking',
        title: 'New Booking Received',
        message: `New booking from ${booking.customerInfo.name}`,
        data: { bookingId: booking._id }
      });
    } catch (notifError) {
      console.error('Error creating notification:', notifError);
      // Don't fail the booking if notification fails
    }
    
    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      booking: {
        _id: booking._id,
        bookingId: booking.bookingId,
        customerInfo: booking.customerInfo,
        status: booking.status,
        createdAt: booking.createdAt
      }
    });
    
  } catch (error) {
    console.error('❌ Create booking error:', error);
    console.error('Error stack:', error.stack);
    
    // Check for validation errors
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
      message: 'Server error while creating booking',
      error: error.message
    });
  }
};

// @desc    Get all bookings
// @route   GET /api/bookings
// @access  Private
const getAllBookings = async (req, res) => {
  try {
    const { status, page = 1, limit = 10, search } = req.query;
    
    let query = {};
    
    if (status && status !== 'all' && status !== '') {
      query.status = status;
    }
    
    if (search) {
      query.$or = [
        { bookingId: { $regex: search, $options: 'i' } },
        { 'customerInfo.name': { $regex: search, $options: 'i' } },
        { 'customerInfo.email': { $regex: search, $options: 'i' } },
        { 'customerInfo.phone': { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const skip = (pageNum - 1) * limitNum;

    const bookings = await Booking.find(query)
      .populate('assignedTo', 'name email')
      .populate('convertedToCampaign', 'campaignId name status startDate endDate')
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await Booking.countDocuments(query);

    // Enhance bookings with campaign info
    const enhancedBookings = await Promise.all(bookings.map(async (booking) => {
      const bookingObj = booking.toObject();
      
      if (booking.convertedToCampaign) {
        const campaign = await Campaign.findById(booking.convertedToCampaign)
          .select('campaignId name status startDate endDate price');
        
        bookingObj.campaignInfo = campaign;
        bookingObj.campaignStatus = campaign?.status || null;
      }
      
      return bookingObj;
    }));

    res.status(200).json({
      success: true,
      bookings: enhancedBookings,
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
      total
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get single booking by ID
// @route   GET /api/bookings/:id
// @access  Private
const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('notes.addedBy', 'name')
      .populate({
        path: 'convertedToCampaign',
        populate: [
          { path: 'vehicleId', select: 'registration model' },
          { path: 'routeId', select: 'name area' }
        ]
      });

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update booking
// @route   PUT /api/bookings/:id
// @access  Private
const updateBooking = async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    res.status(200).json({
      success: true,
      message: 'Booking updated successfully',
      booking
    });
  } catch (error) {
    console.error('Update booking error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Delete booking
// @route   DELETE /api/bookings/:id
// @access  Private
const deleteBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    // Check if booking has associated campaign
    if (booking.convertedToCampaign) {
      return res.status(400).json({ 
        success: false,
        message: 'Cannot delete booking that has been converted to a campaign. Delete the campaign first.' 
      });
    }

    await Booking.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Booking deleted successfully'
    });
  } catch (error) {
    console.error('Delete booking error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update booking status
// @route   PATCH /api/bookings/:id/status
// @access  Private
const updateBookingStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    // Check if booking is linked to a campaign
    if (booking.convertedToCampaign) {
      // If trying to mark as completed/in-progress, check campaign status
      if (status === 'in-progress' || status === 'completed') {
        const campaign = await Campaign.findById(booking.convertedToCampaign);
        if (campaign) {
          // Update campaign status based on booking status
          if (status === 'in-progress' && campaign.status === 'scheduled') {
            campaign.status = 'active';
            await campaign.save();
          } else if (status === 'completed' && campaign.status !== 'completed') {
            campaign.status = 'completed';
            await campaign.save();
          }
        }
      }
    }

    booking.status = status;
    booking.notes.push({
      text: `Status changed to ${status}`,
      addedBy: req.user._id,
      addedAt: new Date()
    });
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Status updated successfully',
      status: booking.status
    });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update booking budget
// @route   PATCH /api/bookings/:id/update-budget
// @access  Private
const updateBudget = async (req, res) => {
  try {
    const { budget } = req.body;
    
    if (!budget || budget < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid budget is required'
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    const oldBudget = booking.campaignDetails.budget;
    
    // Update the budget
    booking.campaignDetails.budget = budget;
    
    // Add a note about the budget update
    booking.notes.push({
      text: `Budget updated from ₹${oldBudget?.toLocaleString() || 0} to ₹${budget.toLocaleString()} by ${req.user.name}`,
      addedBy: req.user._id,
      addedAt: new Date()
    });
    
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Budget updated successfully',
      budget: booking.campaignDetails.budget
    });
  } catch (error) {
    console.error('Error updating budget:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Convert booking to campaign
// @route   POST /api/bookings/:id/convert-to-campaign
// @access  Private
const convertBookingToCampaign = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    if (booking.convertedToCampaign) {
      return res.status(400).json({ 
        success: false, 
        message: 'Booking already converted to campaign' 
      });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({ 
        success: false, 
        message: 'Booking must be confirmed before converting to campaign' 
      });
    }

    // Create campaign from booking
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
      startDate: booking.campaignDetails.startDate,
      endDate: new Date(booking.campaignDetails.startDate.getTime() + booking.campaignDetails.duration * 24 * 60 * 60 * 1000),
      price: {
        total: booking.campaignDetails.budget,
        paid: 0,
        remaining: booking.campaignDetails.budget
      },
      createdBy: req.user._id,
      notes: [{
        text: `Campaign created from booking ${booking.bookingId}`,
        addedBy: req.user._id,
        addedAt: new Date()
      }]
    };

    const campaign = new Campaign(campaignData);
    await campaign.save();

    // Update booking
    booking.convertedToCampaign = campaign._id;
    booking.status = 'confirmed';
    booking.campaignStatus = 'scheduled';
    await booking.save();

    res.status(201).json({
      success: true,
      message: 'Booking converted to campaign successfully',
      booking,
      campaign
    });
  } catch (error) {
    console.error('Convert booking error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get bookings ready for campaign conversion
// @route   GET /api/bookings/ready-for-campaign
// @access  Private
const getReadyForCampaign = async (req, res) => {
  try {
    const bookings = await Booking.find({
      status: 'confirmed',
      convertedToCampaign: null
    }).sort({ updatedAt: -1 });

    res.json({
      success: true,
      bookings
    });
  } catch (error) {
    console.error('Get ready for campaign error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Assign booking to user
// @route   POST /api/bookings/:id/assign
// @access  Private
const assignBooking = async (req, res) => {
  try {
    const { userId } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    booking.assignedTo = userId;
    booking.notes.push({
      text: `Assigned to ${user.name}`,
      addedBy: req.user._id,
      addedAt: new Date()
    });
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Booking assigned successfully',
      booking
    });
  } catch (error) {
    console.error('Assign booking error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Add note to booking
// @route   POST /api/bookings/:id/notes
// @access  Private
const addNote = async (req, res) => {
  try {
    const { text } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ 
        success: false, 
        message: 'Booking not found' 
      });
    }

    booking.notes.push({
      text,
      addedBy: req.user._id,
      addedAt: new Date()
    });
    await booking.save();

    res.status(200).json({
      success: true,
      message: 'Note added successfully',
      notes: booking.notes
    });
  } catch (error) {
    console.error('Add note error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

module.exports = {
  createBooking,
  getAllBookings,
  getBookingById,
  updateBooking,
  deleteBooking,
  updateBookingStatus,
  updateBudget,
  convertBookingToCampaign,
  getReadyForCampaign,
  assignBooking,
  addNote
};