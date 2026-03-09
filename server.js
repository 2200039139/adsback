// server.js
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();
// const reportsRouter = require('./routes/reports');

// Import routes
const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/bookings');
const vehicleRoutes = require('./routes/vehicles');
const userRoutes = require('./routes/users');
const campaignRoutes = require('./routes/campaigns');
const routeRoutes = require('./routes/routes');
const serviceRoutes = require('./routes/services');
const dashboardRoutes = require('./routes/dashboard');
const settingsRoutes = require('./routes/settings');
const quoteRoutes = require('./routes/quotes');
const reportRoutes = require('./routes/reports');
const backupRoutes = require('./routes/backup');
const publicRoutes = require('./routes/publicRoutes');
const app = express();

// CORS configuration
const corsOptions = {
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000'],
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
console.log('✅ CORS enabled for origins:', corsOptions.origin);

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use('/api/backup', backupRoutes);
// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minutes
  max: 500, // limit each IP to 200 requests per windowMs
  message: { message: 'Too many requests, please try again later.' }
});

app.use('/api/', limiter);

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
app.use(morgan('dev'));

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database connection
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://Admin:Admin@cluster0.q2gb2ki.mongodb.net/autorickshawads_db?retryWrites=true&w=majority&appName=Cluster0', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

connectDB();

// ==================== ROUTES ====================
// Order matters: Public routes first, then protected routes

// 1. Public Routes (no authentication required)
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/settings', settingsRoutes); // Settings has public routes

// 2. Protected Routes (require authentication)
app.use('/api/bookings', bookingRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/users', userRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/routes', routeRoutes); // This route handles both public (active routes) and protected (all routes)
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/quotes', quoteRoutes); // Quotes has both public (calculate) and protected inside
app.use('/api/reports', reportRoutes); // Reports are protected (admin only)
// app.use('/api/reports', reportsRouter);
// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running on port 3000' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Route not found' 
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📡 API URL: http://localhost:${PORT}/api`);
  console.log(`🩺 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔑 Auth API: http://localhost:${PORT}/api/auth`);
  console.log(`📊 Bookings API: http://localhost:${PORT}/api/bookings`);
  console.log(`🚗 Vehicles API: http://localhost:${PORT}/api/vehicles`);
  console.log(`👥 Users API: http://localhost:${PORT}/api/users`);
  console.log(`📈 Campaigns API: http://localhost:${PORT}/api/campaigns`);
  console.log(`🗺️ Routes API: http://localhost:${PORT}/api/routes`);
  console.log(`📉 Dashboard API: http://localhost:${PORT}/api/dashboard`);
  console.log(`📝 Quotes API: http://localhost:${PORT}/api/quotes`);
  console.log(`📊 Reports API: http://localhost:${PORT}/api/reports`);
});

// Debug output to see all registered routes
console.log('\n📋 Registered Routes:');
console.log('--------------------');
app._router.stack.forEach(function(r){
  if (r.route && r.route.path){
    console.log(`${Object.keys(r.route.methods).join(', ').toUpperCase()} /api${r.route.path}`);
  }
});