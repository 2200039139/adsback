const mongoose = require('mongoose');

// Check if the model already exists to prevent overwrite error
const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['hero', 'howItWorksCTA', 'whyChooseUsUSP', 'coverage', 'contact', 'social', 'general', 'business', 'notifications']
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
}));

module.exports = UserSettings;