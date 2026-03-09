// models/Booking.js
const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  bookingId: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  customerInfo: {
    name: { type: String, required: true },
    company: { type: String, default: '' },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    whatsapp: { type: String, default: '' }
  },
  campaignDetails: {
    serviceType: { type: String, required: true },
    industry: { type: String, required: true },
    campaignObjective: { type: String, default: '' },
    preferredFormat: [{ type: String }],
    startDate: { type: Date, required: true },
    duration: { type: Number, required: true },
    numberOfAutos: { type: Number, default: 1 },
    budget: { type: Number, required: true },
    targetLocation: { type: String, default: '' },
    peakHours: { type: String, default: '' },
    ageGroup: { type: String, default: '' }
  },
  designRequirements: {
    designRequired: { type: Boolean, default: false },
    requirements: { type: String, default: '' },
    designFile: { type: String, default: null }
  },
  additionalServices: [{
    type: String,
    enum: ['photography', 'videography', 'socialMedia', 'performanceTracking']
  }],
  metadata: {
    source: { type: String, default: 'website' },
    contactPerson: { type: String, default: '' },
    contactMethod: { type: String, default: '' },
    inquiryDate: { type: Date, default: Date.now },
    followUpDate: { type: Date, default: null },
    referredBy: { type: String, default: '' },
    initialNotes: { type: String, default: '' },
    submittedAt: { type: Date, default: Date.now }
  },
  status: {
    type: String,
    enum: ['new', 'contacted', 'quoted', 'confirmed', 'in-progress', 'completed', 'cancelled'],
    default: 'new'
  },
  campaignStatus: {
    type: String,
    enum: ['not-started', 'scheduled', 'active', 'paused', 'completed', 'cancelled'],
    default: 'not-started'
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  notes: [{
    text: String,
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    addedAt: { type: Date, default: Date.now }
  }],
  quotedPrice: {
    amount: Number,
    date: Date,
    expiryDate: Date,
    pdf: String
  },
  convertedToCampaign: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Campaign',
    default: null
  },
  estimatedPrice: {
    type: Number,
    default: 0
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

// Update the updatedAt timestamp before saving
bookingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);