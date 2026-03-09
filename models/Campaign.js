// models/Campaign.js
const mongoose = require('mongoose');

// Function to generate campaign ID
const generateCampaignId = () => {
  const prefix = 'CMP';
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}${timestamp}${random}`;
};

const campaignSchema = new mongoose.Schema({
  campaignId: {
    type: String,
    required: true,
    unique: true,
    default: generateCampaignId
  },
  name: {
    type: String,
    required: [true, 'Campaign name is required'],
    trim: true
  },
  bookingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    default: null
  },
  bookingInfo: {
    bookingId: { type: String },
    customerName: { type: String },
    company: { type: String },
    originalBudget: { type: Number }
  },
  client: {
    name: { type: String, required: true },
    company: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true }
  },
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle',
    required: [true, 'Vehicle must be assigned']
  },
  routeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Route',
    default: null
  },
  design: {
    file: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    notes: { type: String, default: '' }
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required']
  },
  duration: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['scheduled', 'active', 'paused', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  price: {
    total: { type: Number, required: true, min: 0, default: 0 },
    paid: { type: Number, default: 0, min: 0 },
    remaining: { type: Number, default: 0, min: 0 }
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'partial', 'paid', 'overdue'],
    default: 'pending'
  },
  dailyReports: [{
    date: { type: Date, default: Date.now },
    distance: Number,
    impressions: Number,
    photo: String,
    notes: String,
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }],
  performance: {
    totalImpressions: { type: Number, default: 0 },
    averageDailyImpressions: { type: Number, default: 0 },
    totalDistance: { type: String, default: '0 km' },
    photos: [{ type: String }]
  },
  notes: [{
    text: String,
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    addedAt: { type: Date, default: Date.now }
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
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

// Calculate duration before saving
campaignSchema.pre('save', function(next) {
  // Generate campaignId if not provided
  if (!this.campaignId) {
    this.campaignId = generateCampaignId();
  }
  
  // Calculate duration
  if (this.startDate && this.endDate) {
    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    this.duration = diffDays;
  }
  
  // Calculate remaining amount
  this.price.remaining = this.price.total - this.price.paid;
  
  // Set payment status
  if (this.price.remaining <= 0) {
    this.paymentStatus = 'paid';
  } else if (this.price.paid > 0) {
    this.paymentStatus = 'partial';
  } else {
    this.paymentStatus = 'pending';
  }
  
  this.updatedAt = Date.now();
  next();
});

// After saving, update vehicle status and booking
campaignSchema.post('save', async function(doc) {
  try {
    if (doc.vehicleId) {
      const Vehicle = mongoose.model('Vehicle');
      const vehicle = await Vehicle.findById(doc.vehicleId);
      
      if (vehicle) {
        // Add this campaign to vehicle's bookings
        const campaignDates = {
          campaignId: doc._id,
          startDate: doc.startDate,
          endDate: doc.endDate,
          status: doc.status
        };
        
        // Check if already exists
        const existingIndex = vehicle.upcomingBookings.findIndex(
          b => b.campaignId?.toString() === doc._id.toString()
        );
        
        if (existingIndex >= 0) {
          vehicle.upcomingBookings[existingIndex] = campaignDates;
        } else {
          vehicle.upcomingBookings.push(campaignDates);
        }
        
        // Update vehicle status based on campaign status
        if (doc.status === 'completed' || doc.status === 'cancelled') {
          vehicle.status = 'available';
          vehicle.currentCampaign = null;
          console.log(`✅ Vehicle ${vehicle.registration} released - now available`);
        } else if (doc.status === 'active') {
          vehicle.status = 'booked';
          vehicle.currentCampaign = doc._id;
          console.log(`✅ Vehicle ${vehicle.registration} assigned to active campaign`);
        } else if (doc.status === 'scheduled') {
          vehicle.status = 'booked';
          vehicle.currentCampaign = doc._id;
          console.log(`✅ Vehicle ${vehicle.registration} reserved for scheduled campaign`);
        }
        
        await vehicle.save();
        console.log(`✅ Vehicle ${vehicle.registration} updated with campaign dates`);
      }
    }
    
    // Update associated booking status
    if (doc.bookingId) {
      const Booking = mongoose.model('Booking');
      const booking = await Booking.findById(doc.bookingId);
      
      if (booking) {
        booking.status = 'in-progress';
        booking.campaignStatus = doc.status;
        booking.convertedToCampaign = doc._id;
        booking.campaignLink = {
          campaignId: doc._id,
          campaignStatus: doc.status,
          startDate: doc.startDate,
          endDate: doc.endDate
        };
        
        // Add note to booking
        booking.notes.push({
          text: `Campaign created with status: ${doc.status}`,
          addedAt: new Date()
        });
        
        await booking.save();
        console.log(`✅ Booking ${booking.bookingId} updated with campaign status`);
      }
    }
  } catch (error) {
    console.error('Error updating vehicle/booking from campaign:', error);
  }
});

// When campaign status changes, update vehicle
campaignSchema.pre('findOneAndUpdate', async function(next) {
  const update = this.getUpdate();
  const campaignId = this.getQuery()._id;
  
  try {
    const Campaign = mongoose.model('Campaign');
    const Vehicle = mongoose.model('Vehicle');
    const Booking = mongoose.model('Booking');
    
    const campaign = await Campaign.findById(campaignId);
    if (campaign && campaign.vehicleId) {
      const vehicle = await Vehicle.findById(campaign.vehicleId);
      if (vehicle) {
        // Update vehicle based on new status
        if (update.status === 'completed' || update.status === 'cancelled') {
          vehicle.status = 'available';
          vehicle.currentCampaign = null;
          console.log(`✅ Vehicle ${vehicle.registration} released - now available`);
          
          // Remove this campaign from upcoming bookings
          vehicle.upcomingBookings = vehicle.upcomingBookings.filter(
            b => b.campaignId?.toString() !== campaignId.toString()
          );
        } else if (update.status === 'active') {
          vehicle.status = 'booked';
          vehicle.currentCampaign = campaignId;
          console.log(`✅ Vehicle ${vehicle.registration} assigned to active campaign`);
        }
        
        // Update the booking in upcomingBookings if it exists
        const bookingIndex = vehicle.upcomingBookings.findIndex(
          b => b.campaignId?.toString() === campaignId.toString()
        );
        
        if (bookingIndex >= 0) {
          vehicle.upcomingBookings[bookingIndex].status = update.status;
        }
        
        await vehicle.save();
      }
      
      // Update associated booking
      if (campaign.bookingId) {
        const booking = await Booking.findById(campaign.bookingId);
        if (booking) {
          booking.campaignStatus = update.status;
          if (booking.campaignLink) {
            booking.campaignLink.campaignStatus = update.status;
          }
          
          // Add note about status change
          booking.notes.push({
            text: `Campaign status changed to: ${update.status}`,
            addedAt: new Date()
          });
          
          await booking.save();
        }
      }
    }
  } catch (error) {
    console.error('Error updating vehicle on campaign change:', error);
  }
  next();
});

// Virtual populate
campaignSchema.virtual('vehicleDetails', {
  ref: 'Vehicle',
  localField: 'vehicleId',
  foreignField: '_id',
  justOne: true
});

campaignSchema.virtual('routeDetails', {
  ref: 'Route',
  localField: 'routeId',
  foreignField: '_id',
  justOne: true
});

// Ensure virtuals are included in JSON output
campaignSchema.set('toJSON', { virtuals: true });
campaignSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Campaign', campaignSchema);