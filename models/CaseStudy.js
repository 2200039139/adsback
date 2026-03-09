const mongoose = require('mongoose');

const caseStudySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String
  },
  stats: [{
    value: String,
    label: String
  }],
  strategy: [{
    type: String
  }],
  results: [{
    type: String
  }],
  isFeatured: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  image: {
    type: String
  },
  pdfReport: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('CaseStudy', caseStudySchema);