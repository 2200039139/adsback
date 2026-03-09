// routes/users.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../uploads/avatars');
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `avatar-${req.user._id}-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF and WEBP are allowed.'), false);
  }
};

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: fileFilter
});

// ==================== PUBLIC ROUTES ====================

// @desc    Register a new customer
// @route   POST /api/users/register
// @access  Public
router.post('/register', async (req, res) => {
  try {
    console.log('Registration attempt with data:', req.body);
    
    const { name, email, phone, whatsapp, password } = req.body;

    // Validate required fields
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide all required fields' 
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email: email.toLowerCase() }, { phone }] 
    });
    
    if (existingUser) {
      if (existingUser.email === email.toLowerCase()) {
        return res.status(400).json({ 
          success: false, 
          message: 'User already exists with this email' 
        });
      }
      if (existingUser.phone === phone) {
        return res.status(400).json({ 
          success: false, 
          message: 'Phone number already registered' 
        });
      }
    }

    // Create new customer user
    const user = new User({
      name,
      email: email.toLowerCase(),
      phone,
      whatsapp: whatsapp || phone,
      password,
      userType: 'customer',
      role: 'customer',
      isActive: true,
      emailNotifications: true,
      whatsappNotifications: true,
      smsNotifications: false
    });

    await user.save();
    console.log('User saved successfully:', user._id);

    // Generate token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        whatsapp: user.whatsapp,
        userType: user.userType,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Registration error details:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ 
        success: false, 
        message: 'Validation error', 
        errors: messages 
      });
    }
    
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(400).json({ 
        success: false, 
        message: `${field} already exists` 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Server error during registration'
    });
  }
});

// @desc    Login user (CUSTOMERS ONLY)
// @route   POST /api/users/login
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('User login attempt:', email);

    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Check if user is customer (not admin/staff)
    if (user.userType !== 'customer') {
      return res.status(403).json({ 
        success: false, 
        message: 'Please use admin login portal' 
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({ 
        success: false, 
        message: 'Account is deactivated. Please contact support.' 
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || 'your_jwt_secret',
      { expiresIn: '7d' }
    );

    console.log('User login successful:', email);

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        whatsapp: user.whatsapp,
        userType: user.userType,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Test route
// @route   GET /api/users/test
// @access  Public
router.get('/test', (req, res) => {
  res.json({ 
    message: 'Users API is working',
    timestamp: new Date().toISOString()
  });
});

// ==================== PROTECTED USER ROUTES ====================

// @desc    Upload avatar
// @route   POST /api/users/upload-avatar
// @access  Private
router.post('/upload-avatar', protect, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const user = await User.findById(req.user._id);
    
    // Delete old avatar if exists (optional)
    if (user.avatar) {
      const oldAvatarPath = path.join(__dirname, '../', user.avatar);
      if (fs.existsSync(oldAvatarPath)) {
        fs.unlinkSync(oldAvatarPath);
      }
    }

    // Save avatar path to user
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    user.avatar = avatarUrl;
    await user.save();

    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      avatarUrl
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({
      success: true,
      user
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const { name, phone, whatsapp, emailNotifications, whatsappNotifications, smsNotifications, language, dateFormat, timezone, bio, location, department } = req.body;
    
    const user = await User.findById(req.user._id);
    
    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (whatsapp) user.whatsapp = whatsapp;
    if (emailNotifications !== undefined) user.emailNotifications = emailNotifications;
    if (whatsappNotifications !== undefined) user.whatsappNotifications = whatsappNotifications;
    if (smsNotifications !== undefined) user.smsNotifications = smsNotifications;
    if (language) user.language = language;
    if (dateFormat) user.dateFormat = dateFormat;
    if (timezone) user.timezone = timezone;
    if (bio !== undefined) user.bio = bio;
    if (location !== undefined) user.location = location;
    if (department !== undefined) user.department = department;
    
    user.updatedAt = Date.now();
    await user.save();
    
    res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        whatsapp: user.whatsapp,
        avatar: user.avatar,
        emailNotifications: user.emailNotifications,
        whatsappNotifications: user.whatsappNotifications,
        smsNotifications: user.smsNotifications,
        userType: user.userType,
        language: user.language,
        dateFormat: user.dateFormat,
        timezone: user.timezone,
        bio: user.bio,
        location: user.location,
        department: user.department
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Change password
// @route   POST /api/users/change-password
// @access  Private
router.post('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    const user = await User.findById(req.user._id);
    
    // Check current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ 
        success: false, 
        message: 'Current password is incorrect' 
      });
    }
    
    // Update password
    user.password = newPassword;
    await user.save();
    
    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Get user bookings
// @route   GET /api/users/bookings
// @access  Private
router.get('/bookings', protect, async (req, res) => {
  try {
    console.log('\n' + '='.repeat(60));
    console.log('📚 FETCHING BOOKINGS FOR USER');
    console.log('='.repeat(60));
    
    console.log('🔍 User from token:');
    console.log('  - ID:', req.user._id);
    console.log('  - Email:', req.user.email);
    console.log('  - Name:', req.user.name);
    console.log('  - UserType:', req.user.userType);
    
    const Booking = require('../models/Booking');
    
    // Log total bookings in system
    const totalBookings = await Booking.countDocuments();
    console.log(`\n📊 Total bookings in database: ${totalBookings}`);
    
    // Try to find by userId first
    console.log('\n🔍 Method 1: Finding by userId');
    let bookings = await Booking.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    console.log(`  - Found: ${bookings.length} bookings`);
    
    // If no bookings found by userId, try by email
    if (bookings.length === 0) {
      console.log('\n🔍 Method 2: Finding by customerInfo.email');
      bookings = await Booking.find({ 
        'customerInfo.email': req.user.email 
      }).sort({ createdAt: -1 }).lean();
      console.log(`  - Found: ${bookings.length} bookings`);
    }
    
    // If still no bookings, try both with or condition
    if (bookings.length === 0) {
      console.log('\n🔍 Method 3: Finding with $or condition');
      bookings = await Booking.find({ 
        $or: [
          { userId: req.user._id },
          { 'customerInfo.email': req.user.email }
        ]
      }).sort({ createdAt: -1 }).lean();
      console.log(`  - Found: ${bookings.length} bookings`);
    }
    
    // If still no bookings, let's see all bookings to debug
    if (bookings.length === 0 && totalBookings > 0) {
      console.log('\n🔍 DEBUG: Fetching all bookings to see what\'s in the database');
      const allBookings = await Booking.find().lean().limit(5);
      console.log('Sample of recent bookings:');
      allBookings.forEach((booking, index) => {
        console.log(`\nBooking ${index + 1}:`);
        console.log(`  - ID: ${booking._id}`);
        console.log(`  - Booking ID: ${booking.bookingId}`);
        console.log(`  - UserId field: ${booking.userId}`);
        console.log(`  - Customer Email: ${booking.customerInfo?.email}`);
        console.log(`  - Customer Name: ${booking.customerInfo?.name}`);
        console.log(`  - Created: ${booking.createdAt}`);
      });
    }
    
    console.log('\n' + '='.repeat(60));
    console.log(`✅ Returning ${bookings.length} bookings`);
    console.log('='.repeat(60) + '\n');

    res.json({
      success: true,
      bookings
    });
  } catch (error) {
    console.error('❌ Fetch bookings error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Get user quotes
// @route   GET /api/users/quotes
// @access  Private
router.get('/quotes', protect, async (req, res) => {
  try {
    const Quote = require('../models/Quote');
    const quotes = await Quote.find({ userId: req.user._id })
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      quotes
    });
  } catch (error) {
    console.error('Fetch quotes error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Get user notifications
// @route   GET /api/users/notifications
// @access  Private
router.get('/notifications', protect, async (req, res) => {
  try {
    const Notification = require('../models/Notification');
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);
    
    res.json({
      success: true,
      notifications
    });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// @desc    Mark notification as read
// @route   PATCH /api/users/notifications/:id/read
// @access  Private
router.patch('/notifications/:id/read', protect, async (req, res) => {
  try {
    const Notification = require('../models/Notification');
    const notification = await Notification.findById(req.params.id);
    
    if (!notification) {
      return res.status(404).json({ 
        success: false, 
        message: 'Notification not found' 
      });
    }
    
    if (notification.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        success: false, 
        message: 'Not authorized' 
      });
    }
    
    notification.read = true;
    notification.readAt = new Date();
    await notification.save();
    
    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('Mark notification error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error'
    });
  }
});

// ==================== ADMIN ROUTES ====================

// Import controller functions
const {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  updateUserPermissions,
  getUserStats
} = require('../controllers/userController');

// @desc    Get all users (admin only)
// @route   GET /api/users
// @access  Private/Admin
router.get('/', protect, authorize('admin'), getAllUsers);

// @desc    Get user by ID (admin only)
// @route   GET /api/users/:id
// @access  Private/Admin
router.get('/:id', protect, authorize('admin'), getUserById);

// @desc    Create new user (admin only)
// @route   POST /api/users
// @access  Private/Admin
router.post('/', protect, authorize('admin'), createUser);

// @desc    Update user (admin only)
// @route   PUT /api/users/:id
// @access  Private/Admin
router.put('/:id', protect, authorize('admin'), updateUser);

// @desc    Delete user (admin only)
// @route   DELETE /api/users/:id
// @access  Private/Admin
router.delete('/:id', protect, authorize('admin'), deleteUser);

// @desc    Toggle user status (admin only)
// @route   PATCH /api/users/:id/toggle-status
// @access  Private/Admin
router.patch('/:id/toggle-status', protect, authorize('admin'), toggleUserStatus);

// @desc    Update user permissions (admin only)
// @route   PATCH /api/users/:id/permissions
// @access  Private/Admin
router.patch('/:id/permissions', protect, authorize('admin'), updateUserPermissions);

// @desc    Update user password (admin only)
// @route   PATCH /api/users/:id/password
// @access  Private/Admin
router.patch('/:id/password', protect, authorize('admin'), async (req, res) => {
  try {
    const { password } = req.body;
    
    // Validate password
    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }
    
    // Find the user
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // Update password (this will trigger the pre('save') middleware)
    user.password = password;
    user.updatedAt = Date.now();
    await user.save();
    
    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get user statistics (admin only)
// @route   GET /api/users/stats
// @access  Private/Admin
router.get('/stats', protect, authorize('admin'), getUserStats);

module.exports = router;