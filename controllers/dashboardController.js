// controllers/dashboardController.js
const Booking = require('../models/Booking');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Campaign = require('../models/Campaign');
const Service = require('../models/Service'); // Add this import

// @desc    Get dashboard statistics
// @route   GET /api/dashboard/stats
// @access  Private (Admin/Manager)
const getDashboardStats = async (req, res) => {
  try {
    console.log('Fetching dashboard stats for user:', req.user?._id);
    
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Not authorized' 
      });
    }

    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    // Bookings stats
    const totalBookings = await Booking.countDocuments() || 0;
    
    const newBookingsToday = await Booking.countDocuments({
      createdAt: { $gte: startOfDay }
    }) || 0;
    
    const newBookings = await Booking.countDocuments({ status: 'new' }) || 0;
    const contactedBookings = await Booking.countDocuments({ status: 'contacted' }) || 0;
    const quotedBookings = await Booking.countDocuments({ status: 'quoted' }) || 0;
    const confirmedBookings = await Booking.countDocuments({ status: 'confirmed' }) || 0;
    const completedBookings = await Booking.countDocuments({ status: 'completed' }) || 0;
    const cancelledBookings = await Booking.countDocuments({ status: 'cancelled' }) || 0;

    // Monthly bookings
    const monthlyBookings = await Booking.countDocuments({
      createdAt: { $gte: startOfMonth }
    }) || 0;

    // Campaign stats
    const totalCampaigns = await Campaign.countDocuments() || 0;
    const activeCampaigns = await Campaign.countDocuments({ status: 'active' }) || 0;
    const scheduledCampaigns = await Campaign.countDocuments({ status: 'scheduled' }) || 0;
    const completedCampaigns = await Campaign.countDocuments({ status: 'completed' }) || 0;

    // Vehicle stats
    const totalVehicles = await Vehicle.countDocuments() || 0;
    const availableVehicles = await Vehicle.countDocuments({ status: 'available' }) || 0;
    const bookedVehicles = await Vehicle.countDocuments({ status: 'booked' }) || 0;
    const maintenanceVehicles = await Vehicle.countDocuments({ status: 'maintenance' }) || 0;

    // User stats
    const totalUsers = await User.countDocuments() || 0;
    const activeUsers = await User.countDocuments({ isActive: true }) || 0;

    // Service stats - ADD THIS SECTION
    const totalServices = await Service.countDocuments() || 0;
    const activeServices = await Service.countDocuments({ isActive: true }) || 0;
    const popularServices = await Service.countDocuments({ popular: true }) || 0;
    const inactiveServices = await Service.countDocuments({ isActive: false }) || 0;

    // Recent bookings
    const recentBookings = await Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('bookingId customerInfo.name status createdAt campaignDetails.serviceType')
      .lean() || [];

    res.status(200).json({
      success: true,
      stats: {
        bookings: {
          total: totalBookings,
          new: newBookings,
          contacted: contactedBookings,
          quoted: quotedBookings,
          confirmed: confirmedBookings,
          completed: completedBookings,
          cancelled: cancelledBookings,
          monthly: monthlyBookings,
          today: newBookingsToday
        },
        campaigns: {
          total: totalCampaigns,
          active: activeCampaigns,
          scheduled: scheduledCampaigns,
          completed: completedCampaigns
        },
        services: {  // ADD THIS SECTION
          total: totalServices,
          active: activeServices,
          popular: popularServices,
          inactive: inactiveServices
        },
        revenue: {
          total: 0,
          monthly: 0
        },
        vehicles: {
          total: totalVehicles,
          available: availableVehicles,
          booked: bookedVehicles,
          maintenance: maintenanceVehicles
        },
        users: {
          total: totalUsers,
          active: activeUsers
        }
      },
      recentBookings,
      charts: {
        monthlyTrend: []
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get recent activity
// @route   GET /api/dashboard/recent-activity
// @access  Private (Admin/Manager)
const getRecentActivity = async (req, res) => {
  try {
    const recentBookings = await Booking.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('bookingId customerInfo.name status createdAt campaignDetails.serviceType')
      .lean() || [];

    const recentCampaigns = await Campaign.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select('name client.company status startDate')
      .lean() || [];

    res.json({
      success: true,
      recentBookings,
      recentCampaigns
    });
  } catch (error) {
    console.error('Recent activity error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

module.exports = { getDashboardStats, getRecentActivity };