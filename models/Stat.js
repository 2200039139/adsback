const mongoose = require('mongoose');

const statSchema = new mongoose.Schema({
  value: {
    type: String,
    required: true
  },
  label: {
    type: String,
    required: true
  },
  description: {
    type: String
  },
  icon: {
    type: String,
    enum: ['FaCar', 'FaEye', 'FaMapMarkedAlt', 'FaSmile', 'FaUsers', 'FaRoad', 'FaCity'],
    default: 'FaCar'
  },
  section: {
    type: String,
    enum: ['hero', 'main', 'statistics', 'footer'],
    default: 'main'
  },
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

module.exports = mongoose.model('Stat', statSchema);