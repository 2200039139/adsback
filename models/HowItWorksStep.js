const mongoose = require('mongoose');

const howItWorksStepSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true
  },
  icon: {
    type: String,
    enum: ['FaPhoneAlt', 'FaPalette', 'FaCar', 'FaChartLine'],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  details: [{
    type: String
  }],
  order: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('HowItWorksStep', howItWorksStepSchema);