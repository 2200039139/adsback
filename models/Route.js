const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Route name is required'],
    trim: true
  },
  category: {
    type: String,
    enum: ['town', 'rural', 'highway', 'commercial', 'residential', 'educational', 'market', 'religious'],
    required: [true, 'Route category is required']
  },
  area: {
    type: String,
    required: [true, 'Area is required'],
    trim: true
  },
  villages: [{
    type: String,
    trim: true
  }],
  length: {
    type: String,
    trim: true
  },
  duration: {
    type: String,
    trim: true
  },
  stops: {
    type: Number,
    default: 0
  },
  impressions: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  peakHours: [{
    type: String,
    trim: true
  }],
  landmarks: [{
    type: String,
    trim: true
  }],
  coverage: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  coordinates: [{
    lat: Number,
    lng: Number,
    order: Number
  }],
  createdBy: {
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

// Update the updatedAt timestamp before saving
routeSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Route', routeSchema);