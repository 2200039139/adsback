const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Service name is required'],
    unique: true,
    trim: true
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['full-wrap', 'side-panel', 'back-panel', 'rooftop', 'interior', 'combo'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Description is required']
  },
  shortDescription: {
    type: String,
    required: [true, 'Short description is required'],
    maxlength: 200
  },
  features: [{
    type: String,
    required: true
  }],
  dimensions: {
    type: String,
    required: [true, 'Dimensions are required']
  },
  material: {
    type: String,
    required: [true, 'Material specification is required']
  },
  visibility: {
    type: String,
    required: [true, 'Visibility rating is required'],
    enum: ['Low', 'Medium', 'High', 'Very High']
  },
  minDuration: {
    type: String,
    required: [true, 'Minimum duration is required']
  },
  pricing: {
    daily: { type: Number, required: true, min: 0 },
    weekly: { type: Number, required: true, min: 0 },
    monthly: { type: Number, required: true, min: 0 },
    quarterly: { type: Number, min: 0 }
  },
  images: [{
    type: String,
    required: true
  }],
  icon: {
    type: String,
    default: '📢'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  popular: {
    type: Boolean,
    default: false
  },
  order: {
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
serviceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Service', serviceSchema);