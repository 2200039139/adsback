// models/Vehicle.js
const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  registration: {
    type: String,
    required: [true, 'Registration number is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  model: {
    type: String,
    required: [true, 'Model is required'],
    trim: true
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: 2000,
    max: new Date().getFullYear() + 1
  },
  type: {
    type: String,
    enum: ['CNG', 'Electric', 'Diesel'],
    required: [true, 'Vehicle type is required']
  },
  status: {
    type: String,
    enum: ['available', 'booked', 'maintenance', 'inactive'],
    default: 'available'
  },
  currentCampaign: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Campaign',
    default: null
  },
  upcomingBookings: [{
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' },
    startDate: Date,
    endDate: Date,
    status: String
  }],
  driver: {
    name: {
      type: String,
      trim: true
    },
    phone: {
      type: String,
      trim: true
    },
    experience: {
      type: String,
      trim: true
    },
    license: {
      type: String,
      trim: true
    }
  },
  location: {
    type: String,
    trim: true
  },
  lastService: {
    type: Date
  },
  nextService: {
    type: Date
  },
  totalDistance: {
    type: String,
    trim: true
  },
  fuelEfficiency: {
    type: String,
    trim: true
  },
  features: [{
    type: String,
    trim: true
  }],
  documents: {
    insurance: {
      type: String,
      trim: true
    },
    registration: {
      type: String,
      trim: true
    },
    permit: {
      type: String,
      trim: true
    }
  },
  images: [{
    type: String
  }],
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

// Method to check vehicle availability for specific dates
vehicleSchema.methods.isAvailableForDates = function(startDate, endDate) {
  const requestedStart = new Date(startDate);
  const requestedEnd = new Date(endDate);
  
  // Check current campaign
  if (this.currentCampaign && this.status === 'booked') {
    return false;
  }
  
  // Check upcoming bookings for date conflicts
  for (const booking of this.upcomingBookings) {
    const bookingStart = new Date(booking.startDate);
    const bookingEnd = new Date(booking.endDate);
    
    // Check for overlap
    if (requestedStart <= bookingEnd && requestedEnd >= bookingStart) {
      return false;
    }
  }
  
  return true;
};

// Method to get all unavailable dates for this vehicle
vehicleSchema.methods.getUnavailableDates = function() {
  const unavailableDates = [];
  
  this.upcomingBookings.forEach(booking => {
    const start = new Date(booking.startDate);
    const end = new Date(booking.endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      unavailableDates.push(new Date(d));
    }
  });
  
  return unavailableDates;
};

// Update vehicle status based on campaign
vehicleSchema.methods.updateStatusFromCampaign = function(campaign) {
  const now = new Date();
  const startDate = new Date(campaign.startDate);
  const endDate = new Date(campaign.endDate);

  if (now >= startDate && now <= endDate) {
    this.status = 'booked';
    this.currentCampaign = campaign._id;
  } else if (now < startDate) {
    // Upcoming campaign - keep available but store booking
    this.status = 'available';
    // Add to upcoming bookings if not already there
    const existingBooking = this.upcomingBookings.find(
      b => b.campaignId?.toString() === campaign._id.toString()
    );
    if (!existingBooking) {
      this.upcomingBookings.push({
        campaignId: campaign._id,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        status: campaign.status
      });
    }
  } else if (now > endDate) {
    // Campaign completed
    this.status = 'available';
    this.currentCampaign = null;
    // Remove from upcoming bookings
    this.upcomingBookings = this.upcomingBookings.filter(
      b => b.campaignId?.toString() !== campaign._id.toString()
    );
  }
  
  this.updatedAt = Date.now();
};

// Update the updatedAt timestamp before saving
vehicleSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Vehicle', vehicleSchema);