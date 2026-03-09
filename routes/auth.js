// routes/auth.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// Test route
router.get('/test', (req, res) => {
  res.json({ 
    success: true,
    message: 'Auth route working', 
    timestamp: new Date(),
    endpoints: {
      login: 'POST /api/auth/login',
      profile: 'GET /api/auth/profile (protected)'
    }
  });
});

// @desc    Login admin/staff
// @route   POST /api/auth/login
// @access  Public
router.post('/login', async (req, res) => {
  console.log('='.repeat(50));
  console.log('🔐 LOGIN ENDPOINT HIT');
  console.log('='.repeat(50));
  
  try {
    console.log('Request body:', req.body);
    console.log('Request headers:', req.headers['content-type']);
    
    const { email, password } = req.body;

    console.log('👑 Admin login attempt:', email);

    // Validate input
    if (!email || !password) {
      console.log('❌ Missing email or password');
      return res.status(400).json({ 
        success: false, 
        message: 'Email and password are required' 
      });
    }

    // Find user - case insensitive
    const searchEmail = email.toLowerCase().trim();
    console.log('Searching for email:', searchEmail);
    
    const user = await User.findOne({ email: searchEmail });
    
    if (!user) {
      console.log('❌ User not found in database:', searchEmail);
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    console.log('✅ User found in database:');
    console.log('  - ID:', user._id);
    console.log('  - Email:', user.email);
    console.log('  - Name:', user.name);
    console.log('  - UserType:', user.userType);
    console.log('  - Role:', user.role);
    console.log('  - Active:', user.isActive);
    console.log('  - Password hash exists:', !!user.password);

    // Check if user is admin/staff (not customer)
    if (user.userType === 'customer') {
      console.log('❌ Customer attempted admin login');
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. Admin privileges required.' 
      });
    }

    // Check password
    console.log('🔐 Verifying password...');
    const isMatch = await user.comparePassword(password);
    console.log('Password verification result:', isMatch);
    
    if (!isMatch) {
      console.log('❌ Password does not match');
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password' 
      });
    }

    console.log('✅ Password verified successfully');

    // Check if active
    if (!user.isActive) {
      console.log('❌ Account is deactivated');
      return res.status(401).json({ 
        success: false, 
        message: 'Account is deactivated. Please contact support.' 
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();
    console.log('✅ Last login updated');

    // Generate token
    const jwtSecret = process.env.JWT_SECRET || 'your_jwt_secret';
    console.log('Using JWT secret:', jwtSecret.substring(0, 5) + '...');
    
    const token = jwt.sign(
      { id: user._id },
      jwtSecret,
      { expiresIn: '7d' }
    );

    console.log('✅ Token generated successfully');

    const responseData = {
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: user.permissions || []
      }
    };

    console.log('✅ Sending success response');
    console.log('Response data:', {
      success: true,
      token: token.substring(0, 20) + '...',
      user: responseData.user
    });

    res.json(responseData);
    
  } catch (error) {
    console.error('❌ ERROR in login endpoint:');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    res.status(500).json({ 
      success: false, 
      message: 'Server error during login',
      error: error.message 
    });
  }
  
  console.log('='.repeat(50));
});

// @desc    Get admin profile
// @route   GET /api/auth/profile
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

module.exports = router;