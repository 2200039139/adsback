const mongoose = require('mongoose');

const testimonialSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  company: {
    type: String,
    required: true
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5
  },
  text: {
    type: String,
    required: true
  },
  initial: {
    type: String
  },
  image: {
    type: String
  },
  isApproved: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  order: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Generate initial from name before saving
testimonialSchema.pre('save', function(next) {
  if (this.name && !this.initial) {
    const nameParts = this.name.split(' ');
    this.initial = nameParts.map(part => part[0]).join('').toUpperCase().substring(0, 2);
  }
  next();
});

module.exports = mongoose.model('Testimonial', testimonialSchema);