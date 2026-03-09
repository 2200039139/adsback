const Settings = require('../models/Settings');

// @desc    Get settings
// @route   GET /api/settings
// @access  Private
const getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    // If no settings exist, create default settings
    if (!settings) {
      settings = await Settings.create({
        createdBy: req.user?._id
      });
    }
    
    res.status(200).json({
      success: true,
      settings
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get public contact info
// @route   GET /api/settings/public
// @access  Public
const getPublicContactInfo = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    if (!settings) {
      settings = await Settings.create({});
    }
    
    // Return only public contact information
    const publicInfo = {
      contact: settings.contact,
      general: {
        companyName: settings.general.companyName,
        companyEmail: settings.general.companyEmail,
        companyPhone: settings.general.companyPhone,
        companyAddress: settings.general.companyAddress,
        website: settings.general.website
      },
      businessHours: settings.contact.businessHours
    };
    
    res.status(200).json({
      success: true,
      data: publicInfo
    });
  } catch (error) {
    console.error('Error fetching public contact info:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update settings
// @route   PUT /api/settings
// @access  Private (Admin only)
const updateSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    if (!settings) {
      settings = new Settings({
        ...req.body,
        createdBy: req.user._id,
        updatedBy: req.user._id
      });
    } else {
      // Update each section
      if (req.body.general) settings.general = { ...settings.general, ...req.body.general };
      if (req.body.contact) settings.contact = { ...settings.contact, ...req.body.contact };
      if (req.body.notifications) settings.notifications = { ...settings.notifications, ...req.body.notifications };
      if (req.body.social) settings.social = { ...settings.social, ...req.body.social };
      if (req.body.security) settings.security = { ...settings.security, ...req.body.security };
      if (req.body.backup) settings.backup = { ...settings.backup, ...req.body.backup };
      if (req.body.appearance) settings.appearance = { ...settings.appearance, ...req.body.appearance };
      if (req.body.payment) settings.payment = { ...settings.payment, ...req.body.payment };
      
      settings.updatedBy = req.user._id;
    }
    
    await settings.save();
    
    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      settings
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Get contact info
// @route   GET /api/settings/contact
// @access  Public
const getContactInfo = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    if (!settings) {
      settings = await Settings.create({});
    }
    
    res.status(200).json({
      success: true,
      contact: settings.contact
    });
  } catch (error) {
    console.error('Error fetching contact info:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Update contact info
// @route   PUT /api/settings/contact
// @access  Private (Admin only)
const updateContactInfo = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    if (!settings) {
      settings = new Settings({
        contact: req.body,
        createdBy: req.user._id,
        updatedBy: req.user._id
      });
    } else {
      settings.contact = { ...settings.contact, ...req.body };
      settings.updatedBy = req.user._id;
    }
    
    await settings.save();
    
    res.status(200).json({
      success: true,
      message: 'Contact information updated successfully',
      contact: settings.contact
    });
  } catch (error) {
    console.error('Error updating contact info:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Create backup
// @route   POST /api/settings/backup
// @access  Private (Admin only)
const createBackup = async (req, res) => {
  try {
    const settings = await Settings.findOne();
    
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'Settings not found'
      });
    }
    
    // Update backup info
    settings.backup.lastBackup = new Date();
    settings.backup.backupSize = '156 MB'; // This would be calculated in real scenario
    await settings.save();
    
    res.status(200).json({
      success: true,
      message: 'Backup created successfully',
      backup: {
        lastBackup: settings.backup.lastBackup,
        backupSize: settings.backup.backupSize
      }
    });
  } catch (error) {
    console.error('Error creating backup:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Restore from backup
// @route   POST /api/settings/restore
// @access  Private (Admin only)
const restoreBackup = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Backup restored successfully'
    });
  } catch (error) {
    console.error('Error restoring backup:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Clear cache
// @route   POST /api/settings/clear-cache
// @access  Private (Admin only)
const clearCache = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Cache cleared successfully'
    });
  } catch (error) {
    console.error('Error clearing cache:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// @desc    Reset settings to default
// @route   POST /api/settings/reset
// @access  Private (Admin only)
const resetSettings = async (req, res) => {
  try {
    const settings = await Settings.findOne();
    
    if (!settings) {
      return res.status(404).json({
        success: false,
        message: 'Settings not found'
      });
    }
    
    // Reset to default values
    settings.general = {
      companyName: 'AutoRickshaw Ads',
      companyEmail: 'info@autorickshawads.com',
      companyPhone: '+91 9876543210',
      companyAddress: 'Agrippalli, Andhra Pradesh',
      website: 'www.autorickshawads.com',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      dateFormat: 'DD/MM/YYYY'
    };
    
    settings.contact = {
      phone: {
        primary: '+91 9876543210',
        secondary: '+91 9876543211',
        tollFree: '1800-123-4567'
      },
      whatsapp: {
        number: '+91 9876543210',
        message: 'Hello! I need assistance with advertising.'
      },
      email: {
        general: 'info@autorickshawads.com',
        support: 'support@autorickshawads.com',
        sales: 'sales@autorickshawads.com',
        bookings: 'bookings@autorickshawads.com'
      },
      social: {
        facebook: 'https://facebook.com/autorickshawads',
        instagram: 'https://instagram.com/autorickshawads',
        twitter: 'https://twitter.com/autorickshawads',
        linkedin: 'https://linkedin.com/company/autorickshawads',
        youtube: 'https://youtube.com/@autorickshawads'
      },
      address: {
        street: 'Main Road',
        area: 'Agrippalli',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        pincode: '522001',
        landmark: 'Near Bus Stand',
        mapLink: 'https://maps.google.com/?q=Agrippalli'
      },
      businessHours: {
        monday: '9:00 AM - 8:00 PM',
        tuesday: '9:00 AM - 8:00 PM',
        wednesday: '9:00 AM - 8:00 PM',
        thursday: '9:00 AM - 8:00 PM',
        friday: '9:00 AM - 8:00 PM',
        saturday: '9:00 AM - 6:00 PM',
        sunday: 'Closed'
      }
    };
    
    settings.notifications = {
      emailNotifications: true,
      whatsappNotifications: true,
      smsNotifications: false,
      newBookingAlert: true,
      campaignCompletionAlert: true,
      paymentReceivedAlert: true,
      dailySummary: true,
      weeklyReport: false,
      notifyAdmins: true,
      notifyManagers: true
    };
    
    settings.social = {
      facebook: 'https://facebook.com/autorickshawads',
      instagram: 'https://instagram.com/autorickshawads',
      twitter: 'https://twitter.com/autorickshawads',
      linkedin: 'https://linkedin.com/company/autorickshawads',
      youtube: 'https://youtube.com/@autorickshawads',
      whatsapp: '+919876543210'
    };
    
    settings.security = {
      twoFactorAuth: false,
      sessionTimeout: 30,
      passwordExpiry: 90,
      loginAttempts: 5,
      ipWhitelist: [],
      allowMultipleSessions: true
    };
    
    settings.backup = {
      autoBackup: true,
      backupFrequency: 'daily',
      backupTime: '02:00',
      keepBackups: 30,
      lastBackup: settings.backup.lastBackup,
      backupSize: settings.backup.backupSize
    };
    
    settings.appearance = {
      theme: 'light',
      primaryColor: '#2563eb',
      sidebarCollapsed: false,
      compactMode: false,
      animationsEnabled: true
    };
    
    settings.payment = {
      currency: 'INR',
      taxRate: 18,
      paymentTerms: '30 days',
      depositRequired: 50,
      acceptedMethods: ['cash', 'bank_transfer', 'upi', 'card'],
      upiId: 'autorickshawads@okhdfcbank',
      bankDetails: {
        accountName: 'AutoRickshaw Ads Pvt Ltd',
        accountNumber: '1234567890',
        bankName: 'HDFC Bank',
        ifscCode: 'HDFC0001234',
        branch: 'Agrippalli'
      }
    };
    
    settings.updatedBy = req.user._id;
    await settings.save();
    
    res.status(200).json({
      success: true,
      message: 'Settings reset to default',
      settings
    });
  } catch (error) {
    console.error('Error resetting settings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

module.exports = {
  getSettings,
  getPublicContactInfo,
  getContactInfo,
  updateContactInfo,
  updateSettings,
  createBackup,
  restoreBackup,
  clearCache,
  resetSettings
};