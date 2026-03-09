const mongoose = require('mongoose');

const heroContentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    default: 'Mobile Advertising on Wheels'
  },
  subtitle: {
    type: String,
    required: true,
    default: 'Transform your brand visibility with our auto rickshaw advertising services. Reach millions daily across major cities with cost-effective mobile campaigns.'
  },
  primaryBtnText: {
    type: String,
    default: 'Get Free Quote'
  },
  primaryBtnLink: {
    type: String,
    default: '/booking'
  },
  secondaryBtnText: {
    type: String,
    default: 'View Our Work'
  },
  secondaryBtnLink: {
    type: String,
    default: '/portfolio'
  },
  videoBtnText: {
    type: String,
    default: 'Watch Video'
  },
  imageUrl: {
    type: String,
    default: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcShHp_9T7aB0DmbT6Dz_tbLW_c_e_gSD_GM7g&s'
  },
  badgeText: {
    type: String,
    default: 'Starting at ₹999/day'
  },
  trustBadges: [{
    type: String
  }],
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
});

module.exports = mongoose.model('HeroContent', heroContentSchema);