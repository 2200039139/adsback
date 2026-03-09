const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  // General Settings
  general: {
    companyName: { type: String, default: 'AutoRickshaw Ads' },
    companyEmail: { type: String, default: 'info@autorickshawads.com' },
    companyPhone: { type: String, default: '+91 9876543210' },
    companyAddress: { type: String, default: 'Agrippalli, Andhra Pradesh' },
    website: { type: String, default: 'www.autorickshawads.com' },
    currency: { type: String, default: 'INR' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    dateFormat: { type: String, default: 'DD/MM/YYYY' }
  },

  // Contact Information (Editable by Admin)
  contact: {
    phone: {
      primary: { type: String, default: '+91 9876543210' },
      secondary: { type: String, default: '+91 9876543211' },
      tollFree: { type: String, default: '1800-123-4567' }
    },
    whatsapp: {
      number: { type: String, default: '+91 9876543210' },
      message: { type: String, default: 'Hello! I need assistance with advertising.' }
    },
    email: {
      general: { type: String, default: 'info@autorickshawads.com' },
      support: { type: String, default: 'support@autorickshawads.com' },
      sales: { type: String, default: 'sales@autorickshawads.com' },
      bookings: { type: String, default: 'bookings@autorickshawads.com' }
    },
    social: {
      facebook: { type: String, default: 'https://facebook.com/autorickshawads' },
      instagram: { type: String, default: 'https://instagram.com/autorickshawads' },
      twitter: { type: String, default: 'https://twitter.com/autorickshawads' },
      linkedin: { type: String, default: 'https://linkedin.com/company/autorickshawads' },
      youtube: { type: String, default: 'https://youtube.com/@autorickshawads' }
    },
    address: {
      street: { type: String, default: 'Main Road' },
      area: { type: String, default: 'Agrippalli' },
      city: { type: String, default: 'Guntur' },
      state: { type: String, default: 'Andhra Pradesh' },
      pincode: { type: String, default: '522001' },
      landmark: { type: String, default: 'Near Bus Stand' },
      mapLink: { type: String, default: 'https://maps.google.com/?q=Agrippalli' }
    },
    businessHours: {
      monday: { type: String, default: '9:00 AM - 8:00 PM' },
      tuesday: { type: String, default: '9:00 AM - 8:00 PM' },
      wednesday: { type: String, default: '9:00 AM - 8:00 PM' },
      thursday: { type: String, default: '9:00 AM - 8:00 PM' },
      friday: { type: String, default: '9:00 AM - 8:00 PM' },
      saturday: { type: String, default: '9:00 AM - 6:00 PM' },
      sunday: { type: String, default: 'Closed' }
    }
  },

  // Notification Settings
  notifications: {
    emailNotifications: { type: Boolean, default: true },
    whatsappNotifications: { type: Boolean, default: true },
    smsNotifications: { type: Boolean, default: false },
    newBookingAlert: { type: Boolean, default: true },
    campaignCompletionAlert: { type: Boolean, default: true },
    paymentReceivedAlert: { type: Boolean, default: true },
    dailySummary: { type: Boolean, default: true },
    weeklyReport: { type: Boolean, default: false },
    notifyAdmins: { type: Boolean, default: true },
    notifyManagers: { type: Boolean, default: true }
  },

  // Social Media Settings (Legacy)
  social: {
    facebook: { type: String, default: 'https://facebook.com/autorickshawads' },
    instagram: { type: String, default: 'https://instagram.com/autorickshawads' },
    twitter: { type: String, default: 'https://twitter.com/autorickshawads' },
    linkedin: { type: String, default: 'https://linkedin.com/company/autorickshawads' },
    youtube: { type: String, default: 'https://youtube.com/@autorickshawads' },
    whatsapp: { type: String, default: '+919876543210' }
  },

  // Security Settings
  security: {
    twoFactorAuth: { type: Boolean, default: false },
    sessionTimeout: { type: Number, default: 30 },
    passwordExpiry: { type: Number, default: 90 },
    loginAttempts: { type: Number, default: 5 },
    ipWhitelist: [{ type: String }],
    allowMultipleSessions: { type: Boolean, default: true }
  },

  // Backup Settings
  backup: {
    autoBackup: { type: Boolean, default: true },
    backupFrequency: { type: String, enum: ['hourly', 'daily', 'weekly', 'monthly'], default: 'daily' },
    backupTime: { type: String, default: '02:00' },
    keepBackups: { type: Number, default: 30 },
    lastBackup: { type: Date },
    backupSize: { type: String, default: '0 MB' }
  },

  // Appearance Settings
  appearance: {
    theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'light' },
    primaryColor: { type: String, default: '#2563eb' },
    sidebarCollapsed: { type: Boolean, default: false },
    compactMode: { type: Boolean, default: false },
    animationsEnabled: { type: Boolean, default: true }
  },

  // Payment Settings
  payment: {
    currency: { type: String, default: 'INR' },
    taxRate: { type: Number, default: 18 },
    paymentTerms: { type: String, default: '30 days' },
    depositRequired: { type: Number, default: 50 },
    acceptedMethods: [{ type: String }],
    upiId: { type: String, default: 'autorickshawads@okhdfcbank' },
    bankDetails: {
      accountName: { type: String, default: 'AutoRickshaw Ads Pvt Ltd' },
      accountNumber: { type: String, default: '1234567890' },
      bankName: { type: String, default: 'HDFC Bank' },
      ifscCode: { type: String, default: 'HDFC0001234' },
      branch: { type: String, default: 'Agrippalli' }
    }
  },

  // Metadata
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Ensure only one settings document exists
settingsSchema.pre('save', async function(next) {
  const count = await this.constructor.countDocuments();
  if (count > 0 && this.isNew) {
    const error = new Error('Only one settings document can exist');
    return next(error);
  }
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Settings', settingsSchema);