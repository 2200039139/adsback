// routes/reports.js
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Booking = require('../models/Booking');
const Campaign = require('../models/Campaign');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Service = require('../models/Service');

// @desc    Debug: Check bookings data
// @route   GET /api/reports/debug
// @access  Private/Admin
router.get('/debug', protect, authorize('admin'), async (req, res) => {
  try {
    // Get all bookings without any filters
    const allBookings = await Booking.find({});
    
    // Get detailed info for each booking
    const bookingDetails = allBookings.map(b => ({
      id: b._id,
      bookingId: b.bookingId,
      status: b.status,
      customerName: b.customerInfo?.name,
      budget: b.campaignDetails?.budget,
      finalAmount: b.finalAmount,
      hasBudget: !!b.campaignDetails?.budget,
      createdAt: b.createdAt
    }));
    
    // Calculate totals
    const totalBudget = allBookings.reduce((sum, b) => {
      return sum + (b.campaignDetails?.budget || 0);
    }, 0);
    
    res.json({
      success: true,
      totalBookings: allBookings.length,
      totalBudget,
      bookingsWithBudget: allBookings.filter(b => b.campaignDetails?.budget > 0).length,
      bookings: bookingDetails
    });
  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ error: error.message });
  }
});

// @desc    Get bookings report
// @route   GET /api/reports/bookings
// @access  Private/Admin
router.get('/bookings', protect, authorize('admin'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {};
    
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      query.createdAt = {
        $gte: start,
        $lte: end
      };
    }
    
    const bookings = await Booking.find(query).sort({ createdAt: -1 });
    
    console.log(`Bookings report: Found ${bookings.length} bookings`);
    
    // Calculate summary - use campaignDetails.budget
    let totalRevenue = 0;
    bookings.forEach(booking => {
      totalRevenue += (booking.campaignDetails?.budget || 0);
    });
    
    const summary = {
      total_bookings: bookings.length,
      confirmed_bookings: bookings.filter(b => b.status === 'confirmed').length,
      pending_bookings: bookings.filter(b => ['new', 'contacted', 'quoted'].includes(b.status)).length,
      cancelled_bookings: bookings.filter(b => b.status === 'cancelled').length,
      completed_bookings: bookings.filter(b => b.status === 'completed').length,
      completion_rate: bookings.length ? 
        Math.round((bookings.filter(b => b.status === 'completed').length / bookings.length) * 100) : 0,
      total_revenue: totalRevenue
    };
    
    // Daily trend (use count for bookings, but we can also track revenue)
    const daily = Array(30).fill(0);
    const dailyRevenue = Array(30).fill(0);
    const now = new Date();
    
    bookings.forEach(booking => {
      const bookingDate = new Date(booking.createdAt);
      const dayDiff = Math.floor((now - bookingDate) / (1000 * 60 * 60 * 24));
      if (dayDiff >= 0 && dayDiff < 30) {
        daily[29 - dayDiff]++;
        dailyRevenue[29 - dayDiff] += (booking.campaignDetails?.budget || 0);
      }
    });
    
    // By status
    const byStatus = {
      new: bookings.filter(b => b.status === 'new').length,
      contacted: bookings.filter(b => b.status === 'contacted').length,
      quoted: bookings.filter(b => b.status === 'quoted').length,
      confirmed: bookings.filter(b => b.status === 'confirmed').length,
      'in-progress': bookings.filter(b => b.status === 'in-progress').length,
      completed: bookings.filter(b => b.status === 'completed').length,
      cancelled: bookings.filter(b => b.status === 'cancelled').length
    };
    
    // By service
    const byService = {};
    bookings.forEach(booking => {
      const service = booking.campaignDetails?.serviceType || 'Other';
      byService[service] = (byService[service] || 0) + 1;
    });
    
    res.json({
      success: true,
      summary,
      daily: dailyRevenue, // Send revenue data for chart
      byStatus,
      byService,
      recentActivity: bookings.slice(0, 5).map(b => ({
        id: b._id,
        description: `New booking from ${b.customerInfo?.name || 'Unknown'} - ₹${(b.campaignDetails?.budget || 0).toLocaleString()}`,
        time: b.createdAt
      }))
    });
  } catch (error) {
    console.error('Error generating bookings report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get revenue report
// @route   GET /api/reports/revenue
// @access  Private/Admin
router.get('/revenue', protect, authorize('admin'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {};
    
    console.log('Revenue report requested for:', { startDate, endDate });
    
    // Parse dates properly
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      query.createdAt = {
        $gte: start,
        $lte: end
      };
    }
    
    // Include all bookings that have a budget
    const bookings = await Booking.find(query);
    
    console.log(`Found ${bookings.length} bookings in date range`);
    
    // Calculate summary - use campaignDetails.budget
    let totalRevenue = 0;
    let bookingsWithBudget = 0;
    
    bookings.forEach(booking => {
      const budget = booking.campaignDetails?.budget || 0;
      if (budget > 0) {
        totalRevenue += budget;
        bookingsWithBudget++;
      }
    });
    
    const summary = {
      total_revenue: totalRevenue,
      average_booking_value: bookingsWithBudget > 0 ? 
        Math.round(totalRevenue / bookingsWithBudget) : 0,
      total_bookings: bookings.length,
      bookings_with_budget: bookingsWithBudget,
      pending_payments: bookings.filter(b => b.paymentStatus === 'pending').length,
      paid_bookings: bookings.filter(b => b.paymentStatus === 'paid').length
    };
    
    // Daily revenue (last 30 days from today OR from date range)
    const daily = Array(30).fill(0);
    const now = new Date();
    
    bookings.forEach(booking => {
      const bookingDate = new Date(booking.createdAt);
      const dayDiff = Math.floor((now - bookingDate) / (1000 * 60 * 60 * 24));
      
      // If within last 30 days
      if (dayDiff >= 0 && dayDiff < 30) {
        daily[29 - dayDiff] += (booking.campaignDetails?.budget || 0);
      }
    });
    
    // Revenue by service
    const byService = {};
    bookings.forEach(booking => {
      const service = booking.campaignDetails?.serviceType || 'Other';
      const budget = booking.campaignDetails?.budget || 0;
      if (budget > 0) {
        byService[service] = (byService[service] || 0) + budget;
      }
    });
    
    // If no data in byService, add at least one entry to show something
    if (Object.keys(byService).length === 0) {
      byService['No Data'] = 0;
    }
    
    // Revenue by month
    const byMonth = {};
    bookings.forEach(booking => {
      const date = new Date(booking.createdAt);
      const monthKey = date.toLocaleString('default', { month: 'short', year: '2-digit' });
      const budget = booking.campaignDetails?.budget || 0;
      if (budget > 0) {
        byMonth[monthKey] = (byMonth[monthKey] || 0) + budget;
      }
    });
    
    console.log('Revenue summary:', summary);
    
    res.json({
      success: true,
      summary,
      daily,
      byService,
      byMonth
    });
  } catch (error) {
    console.error('Error generating revenue report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get campaigns report - FIXED VERSION
// @route   GET /api/reports/campaigns
// @access  Private/Admin
router.get('/campaigns', protect, authorize('admin'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {};
    
    console.log('Campaigns report requested for:', { startDate, endDate });
    
    // Parse dates properly
    if (startDate && endDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      query.createdAt = {
        $gte: start,
        $lte: end
      };
    }
    
    // Get all campaigns
    const campaigns = await Campaign.find(query)
      .populate('client', 'name company email')
      .populate('vehicleId', 'registration model type')
      .populate('routeId', 'name area price')
      .sort({ createdAt: -1 });
    
    console.log(`Found ${campaigns.length} campaigns in date range`);
    
    // Calculate summary
    let totalBudget = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    
    campaigns.forEach(campaign => {
      const budget = campaign.price?.total || campaign.budget || 0;
      const paid = campaign.price?.paid || 0;
      const remaining = campaign.price?.remaining || budget;
      
      totalBudget += budget;
      totalPaid += paid;
      totalRemaining += remaining;
    });
    
    const summary = {
      total_campaigns: campaigns.length,
      active_campaigns: campaigns.filter(c => c.status === 'active').length,
      completed_campaigns: campaigns.filter(c => c.status === 'completed').length,
      scheduled_campaigns: campaigns.filter(c => c.status === 'scheduled').length,
      paused_campaigns: campaigns.filter(c => c.status === 'paused').length,
      draft_campaigns: campaigns.filter(c => c.status === 'draft').length,
      cancelled_campaigns: campaigns.filter(c => c.status === 'cancelled').length,
      total_budget: totalBudget,
      total_paid: totalPaid,
      total_remaining: totalRemaining,
      average_roi: campaigns.length ? 
        Math.round(campaigns.reduce((sum, c) => sum + (c.roi || 0), 0) / campaigns.length) : 0
    };
    
    // Daily campaigns created
    const daily = Array(30).fill(0);
    const now = new Date();
    
    campaigns.forEach(campaign => {
      const campaignDate = new Date(campaign.createdAt);
      const dayDiff = Math.floor((now - campaignDate) / (1000 * 60 * 60 * 24));
      if (dayDiff >= 0 && dayDiff < 30) {
        daily[29 - dayDiff]++;
      }
    });
    
    // Campaigns by status
    const byStatus = {
      draft: campaigns.filter(c => c.status === 'draft').length,
      scheduled: campaigns.filter(c => c.status === 'scheduled').length,
      active: campaigns.filter(c => c.status === 'active').length,
      paused: campaigns.filter(c => c.status === 'paused').length,
      completed: campaigns.filter(c => c.status === 'completed').length,
      cancelled: campaigns.filter(c => c.status === 'cancelled').length
    };
    
    // Campaigns by type
    const byType = {};
    campaigns.forEach(campaign => {
      const type = campaign.type || 'Standard';
      byType[type] = (byType[type] || 0) + 1;
    });
    
    // Campaigns by month
    const byMonth = {};
    campaigns.forEach(campaign => {
      const date = new Date(campaign.createdAt);
      const monthKey = date.toLocaleString('default', { month: 'short', year: '2-digit' });
      byMonth[monthKey] = (byMonth[monthKey] || 0) + 1;
    });
    
    // Recent campaigns
    const recentCampaigns = campaigns.slice(0, 5).map(c => ({
      id: c._id,
      name: c.name,
      campaignId: c.campaignId,
      status: c.status,
      budget: c.price?.total || c.budget || 0,
      clientName: c.client?.name || 'Unknown',
      startDate: c.startDate,
      endDate: c.endDate
    }));
    
    res.json({
      success: true,
      summary,
      daily,
      byStatus,
      byType,
      byMonth,
      recentCampaigns,
      totalCampaigns: campaigns.length
    });
  } catch (error) {
    console.error('Error generating campaigns report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get vehicles report
// @route   GET /api/reports/vehicles
// @access  Private/Admin
router.get('/vehicles', protect, authorize('admin'), async (req, res) => {
  try {
    const vehicles = await Vehicle.find();
    
    // Get revenue data for vehicles from campaigns
    const campaigns = await Campaign.find({ status: { $in: ['active', 'completed'] } });
    
    // Calculate summary
    const summary = {
      total_vehicles: vehicles.length,
      available_vehicles: vehicles.filter(v => v.status === 'available').length,
      booked_vehicles: vehicles.filter(v => v.status === 'booked').length,
      maintenance_vehicles: vehicles.filter(v => v.status === 'maintenance').length,
      active_vehicles: vehicles.filter(v => v.status === 'active').length,
      utilization_rate: vehicles.length ? 
        Math.round(((vehicles.filter(v => v.status === 'booked').length + 
                     vehicles.filter(v => v.status === 'active').length) / vehicles.length) * 100) : 0,
      total_revenue_generated: campaigns.reduce((sum, c) => sum + (c.price?.total || c.budget || 0), 0)
    };
    
    // Vehicles by status
    const byStatus = {
      available: vehicles.filter(v => v.status === 'available').length,
      booked: vehicles.filter(v => v.status === 'booked').length,
      maintenance: vehicles.filter(v => v.status === 'maintenance').length,
      active: vehicles.filter(v => v.status === 'active').length
    };
    
    // Vehicles by type
    const byType = {};
    vehicles.forEach(vehicle => {
      const type = vehicle.type || 'Standard';
      byType[type] = (byType[type] || 0) + 1;
    });
    
    // Vehicles by category
    const byCategory = {};
    vehicles.forEach(vehicle => {
      const category = vehicle.category || 'Standard';
      byCategory[category] = (byCategory[category] || 0) + 1;
    });
    
    res.json({
      success: true,
      summary,
      byStatus,
      byType,
      byCategory,
      vehicles: vehicles.slice(0, 10)
    });
  } catch (error) {
    console.error('Error generating vehicles report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get users report - FIXED VERSION with all user types
// @route   GET /api/reports/users
// @access  Private/Admin
router.get('/users', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find();
    
    console.log(`Users report: Found ${users.length} users`);
    
    // Calculate summary
    const summary = {
      total_users: users.length,
      active_users: users.filter(u => u.status === 'active').length,
      inactive_users: users.filter(u => u.status === 'inactive').length,
      suspended_users: users.filter(u => u.status === 'suspended').length,
      verified_users: users.filter(u => u.isVerified).length,
      unverified_users: users.filter(u => !u.isVerified).length,
      new_users_this_month: users.filter(u => {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        return new Date(u.createdAt) >= startOfMonth;
      }).length,
      new_users_this_week: users.filter(u => {
        const now = new Date();
        const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
        return new Date(u.createdAt) >= startOfWeek;
      }).length
    };
    
    // Users by role - including all possible roles
    const byUserType = {
      customer: users.filter(u => u.role === 'customer').length,
      advertiser: users.filter(u => u.role === 'advertiser').length,
      admin: users.filter(u => u.role === 'admin').length,
      manager: users.filter(u => u.role === 'manager').length,
      staff: users.filter(u => u.role === 'staff').length,
      sales: users.filter(u => u.role === 'sales').length,
      support: users.filter(u => u.role === 'support').length,
      partner: users.filter(u => u.role === 'partner').length,
      vendor: users.filter(u => u.role === 'vendor').length
    };
    
    // Remove any roles that have 0 count to keep the response clean
    Object.keys(byUserType).forEach(key => {
      if (byUserType[key] === 0) {
        delete byUserType[key];
      }
    });
    
    // Users by status
    const byStatus = {
      active: users.filter(u => u.status === 'active').length,
      inactive: users.filter(u => u.status === 'inactive').length,
      suspended: users.filter(u => u.status === 'suspended').length
    };
    
    // Users by month (registration trend)
    const monthlyRegistrations = Array(12).fill(0);
    users.forEach(user => {
      const month = new Date(user.createdAt).getMonth();
      monthlyRegistrations[month]++;
    });
    
    // Daily user registrations (last 30 days)
    const daily = Array(30).fill(0);
    const now = new Date();
    
    users.forEach(user => {
      const userDate = new Date(user.createdAt);
      const dayDiff = Math.floor((now - userDate) / (1000 * 60 * 60 * 24));
      if (dayDiff >= 0 && dayDiff < 30) {
        daily[29 - dayDiff]++;
      }
    });
    
    // Users by verification status for pie chart
    const byVerification = {
      verified: users.filter(u => u.isVerified).length,
      unverified: users.filter(u => !u.isVerified).length
    };
    
    // Top users by activity (if you have booking data)
    let topUsers = [];
    try {
      const bookings = await Booking.aggregate([
        { $group: { _id: '$userId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 }
      ]);
      
      topUsers = await Promise.all(bookings.map(async (b) => {
        const user = await User.findById(b._id).select('name email role');
        return {
          name: user?.name || 'Unknown',
          email: user?.email || '',
          role: user?.role || '',
          bookingCount: b.count
        };
      }));
    } catch (error) {
      console.log('Could not fetch top users by bookings:', error);
    }
    
    // Recent users
    const recentUsers = users.slice(0, 10).map(u => ({
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      isVerified: u.isVerified,
      createdAt: u.createdAt
    }));
    
    res.json({
      success: true,
      summary,
      byUserType,
      byStatus,
      byVerification,
      monthlyRegistrations,
      daily,
      topUsers,
      recentUsers
    });
  } catch (error) {
    console.error('Error generating users report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get services report
// @route   GET /api/reports/services
// @access  Private/Admin
router.get('/services', protect, authorize('admin'), async (req, res) => {
  try {
    const services = await Service.find();
    
    // Get booking data for services
    const bookings = await Booking.find({ status: { $in: ['confirmed', 'completed', 'in-progress'] } });
    
    // Calculate summary
    const totalRevenue = bookings.reduce((sum, b) => sum + (b.campaignDetails?.budget || b.finalAmount || 0), 0);
    
    const summary = {
      total_services: services.length,
      active_services: services.filter(s => s.isActive).length,
      inactive_services: services.filter(s => !s.isActive).length,
      popular_services: services.filter(s => s.popular).length,
      total_revenue: totalRevenue,
      average_service_price: services.length ? 
        Math.round(services.reduce((sum, s) => sum + (s.pricing?.daily || 0), 0) / services.length) : 0
    };
    
    // Services by category
    const byCategory = {};
    services.forEach(service => {
      const category = service.category || 'Other';
      byCategory[category] = (byCategory[category] || 0) + 1;
    });
    
    // Service popularity (by bookings)
    const byService = {};
    bookings.forEach(booking => {
      const service = booking.campaignDetails?.serviceType || 'Other';
      byService[service] = (byService[service] || 0) + 1;
    });
    
    // Revenue by service
    const revenueByService = {};
    bookings.forEach(booking => {
      const service = booking.campaignDetails?.serviceType || 'Other';
      revenueByService[service] = (revenueByService[service] || 0) + (booking.campaignDetails?.budget || booking.finalAmount || 0);
    });
    
    // Most popular services
    const popularServices = Object.entries(byService)
      .map(([name, count]) => ({ name, count, revenue: revenueByService[name] || 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    res.json({
      success: true,
      summary,
      byCategory,
      byService,
      revenueByService,
      popularServices,
      services: services.slice(0, 10)
    });
  } catch (error) {
    console.error('Error generating services report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Export report
// @route   GET /api/reports/export/:type
// @access  Private/Admin
router.get('/export/:type', protect, authorize('admin'), async (req, res) => {
  try {
    const { type } = req.params;
    const { startDate, endDate, format } = req.query;
    
    // Fetch data based on report type
    let data;
    switch(type) {
      case 'bookings':
        data = await Booking.find({
          createdAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate + 'T23:59:59.999Z')
          }
        });
        break;
      case 'revenue':
        data = await Booking.find({
          createdAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate + 'T23:59:59.999Z')
          },
          status: { $in: ['confirmed', 'completed', 'in-progress'] }
        });
        break;
      case 'campaigns':
        data = await Campaign.find({
          createdAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate + 'T23:59:59.999Z')
          }
        });
        break;
      case 'users':
        data = await User.find({
          createdAt: {
            $gte: new Date(startDate),
            $lte: new Date(endDate + 'T23:59:59.999Z')
          }
        });
        break;
      default:
        return res.status(400).json({ success: false, message: 'Invalid report type' });
    }
    
    if (format === 'csv') {
      let csv = '';
      
      if (type === 'bookings' || type === 'revenue') {
        csv = 'Date,ID,Customer,Service,Budget,Status\n';
        data.forEach(item => {
          csv += `${new Date(item.createdAt).toLocaleDateString()},${item._id},${item.customerInfo?.name || 'N/A'},${item.campaignDetails?.serviceType || 'N/A'},${item.campaignDetails?.budget || 0},${item.status}\n`;
        });
      } else if (type === 'campaigns') {
        csv = 'Date,ID,Campaign Name,Status,Budget,Client\n';
        data.forEach(item => {
          csv += `${new Date(item.createdAt).toLocaleDateString()},${item._id},${item.name || 'N/A'},${item.status || 'N/A'},${item.price?.total || item.budget || 0},${item.client?.name || 'N/A'}\n`;
        });
      } else if (type === 'users') {
        csv = 'Date,ID,Name,Email,Role,Status,Verified\n';
        data.forEach(item => {
          csv += `${new Date(item.createdAt).toLocaleDateString()},${item._id},${item.name || 'N/A'},${item.email || 'N/A'},${item.role || 'N/A'},${item.status || 'N/A'},${item.isVerified ? 'Yes' : 'No'}\n`;
        });
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=${type}_report_${startDate}_to_${endDate}.csv`);
      res.send(csv);
    } else if (format === 'pdf') {
      res.status(200).json({ success: true, message: 'PDF export coming soon' });
    } else {
      res.status(400).json({ success: false, message: 'Invalid format' });
    }
  } catch (error) {
    console.error('Error exporting report:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

module.exports = router;