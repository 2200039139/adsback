// controllers/quoteController.js
const Quote = require('../models/Quote');
const User = require('../models/User');
const Service = require('../models/Service');
const Notification = require('../models/Notification');
const PDFDocument = require('pdfkit'); // Move import to top

// @desc    Calculate estimated price
// @route   POST /api/quotes/calculate
// @access  Public
exports.calculatePrice = async (req, res) => {
  try {
    const { serviceType, duration, numberOfAutos, routeId, additionalServices, designRequired } = req.body;
    
    console.log('Calculating price for:', { serviceType, duration, numberOfAutos, routeId });
    
    // Get service pricing
    const service = await Service.findOne({ 
      $or: [
        { name: serviceType },
        { category: serviceType }
      ]
    });
    
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }
    
    // Calculate base price
    let basePrice = service.pricing.daily * duration * (numberOfAutos || 1);
    
    // Apply duration discount
    let discountPercentage = 0;
    if (duration >= 90) discountPercentage = 25;
    else if (duration >= 30) discountPercentage = 20;
    else if (duration >= 7) discountPercentage = 10;
    
    const discountAmount = basePrice * (discountPercentage / 100);
    
    // Route multiplier (if route selected)
    let routeMultiplier = 1;
    if (routeId) {
      const Route = require('../models/Route');
      const route = await Route.findById(routeId);
      if (route) {
        // Define route multipliers based on category
        const routeMultipliers = {
          highway: 1.3,
          town: 1.2,
          commercial: 1.15,
          rural: 1.0,
          residential: 0.9,
          educational: 1.1,
          market: 1.15,
          religious: 1.05
        };
        routeMultiplier = routeMultipliers[route.category] || 1.0;
      }
    }
    
    // Additional services costs
    let additionalCosts = 0;
    if (designRequired) additionalCosts += 5000;
    if (additionalServices?.includes('photography')) additionalCosts += 5000;
    if (additionalServices?.includes('videography')) additionalCosts += 10000;
    if (additionalServices?.includes('socialMedia')) additionalCosts += 3000;
    if (additionalServices?.includes('performanceTracking')) additionalCosts += 2000;
    
    // Calculate final price
    const subtotal = (basePrice - discountAmount) * routeMultiplier + additionalCosts;
    const gst = subtotal * 0.18; // 18% GST
    const total = subtotal + gst;
    
    const breakdown = {
      basePrice,
      discountPercentage,
      discount: discountAmount,
      routeMultiplier,
      additionalCosts,
      subtotal,
      gst,
      total: Math.round(total)
    };
    
    res.json({
      success: true,
      estimate: {
        service,
        duration,
        numberOfAutos,
        routeType: routeId ? 'selected' : 'standard',
        additionalServices,
        designRequired,
        breakdown
      }
    });
  } catch (error) {
    console.error('Calculate price error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Request a quote
// @route   POST /api/quotes
// @access  Private
exports.requestQuote = async (req, res) => {
  try {
    const quoteData = {
      ...req.body,
      userId: req.user._id,
      userEmail: req.user.email,
      userName: req.user.name,
      userPhone: req.user.phone,
      status: 'pending'
    };
    
    const quote = await Quote.create(quoteData);
    
    // Update user stats
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { 'stats.totalQuotes': 1 }
    });
    
    // Create notification for admin
    await Notification.create({
      userId: null,
      type: 'quote',
      title: 'New Quote Request',
      message: `New quote request from ${req.user.name}`,
      data: { quoteId: quote._id }
    });
    
    res.status(201).json({
      success: true,
      message: 'Quote requested successfully',
      quote
    });
  } catch (error) {
    console.error('Request quote error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get user's quotes
// @route   GET /api/quotes/my-quotes
// @access  Private
exports.getMyQuotes = async (req, res) => {
  try {
    const quotes = await Quote.find({ userId: req.user._id })
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      count: quotes.length,
      quotes
    });
  } catch (error) {
    console.error('Get my quotes error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Download quote PDF
// @route   GET /api/quotes/:id/download
// @access  Private
exports.downloadQuote = async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id);
    
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }
    
    // Check if user owns this quote or is admin
    if (quote.userId.toString() !== req.user._id.toString() && !req.user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this quote'
      });
    }
    
    // Generate PDF quote
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument();
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=quote-${quote.quoteId}.pdf`);
    
    doc.pipe(res);
    
    // Add content to PDF
    doc.fontSize(20).text('Quote', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Quote ID: ${quote.quoteId}`);
    doc.text(`Date: ${new Date(quote.createdAt).toLocaleDateString()}`);
    doc.text(`Customer: ${quote.userName}`);
    doc.text(`Email: ${quote.userEmail}`);
    doc.text(`Phone: ${quote.userPhone}`);
    doc.moveDown();
    doc.text(`Service: ${quote.serviceType}`);
    doc.text(`Duration: ${quote.duration} days`);
    doc.text(`Number of Autos: ${quote.numberOfAutos}`);
    if (quote.budget) {
      doc.text(`Estimated Budget: ₹${quote.budget}`);
    }
    if (quote.description) {
      doc.moveDown();
      doc.text('Description:');
      doc.text(quote.description);
    }
    if (quote.quotedPrice && quote.quotedPrice.amount) {
      doc.moveDown();
      doc.fontSize(14).text(`Quoted Amount: ₹${quote.quotedPrice.amount}`);
      if (quote.quotedPrice.validUntil) {
        doc.text(`Valid Until: ${new Date(quote.quotedPrice.validUntil).toLocaleDateString()}`);
      }
    }
    
    doc.end();
  } catch (error) {
    console.error('Download quote error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Generate PDF quote from booking data
// @route   POST /api/quotes/generate-pdf
// @access  Private
// controllers/quoteController.js - Update generateQuotePDF function

// @desc    Generate PDF quote from booking data
// @route   POST /api/quotes/generate-pdf
// @access  Private
exports.generateQuotePDF = async (req, res) => {
  try {
    console.log('='.repeat(50));
    console.log('📄 GENERATING PDF QUOTE');
    console.log('='.repeat(50));
    
    const { bookingData, estimatedPrice, user } = req.body;
    
    console.log('Request body received:');
    console.log('- bookingData:', bookingData ? 'Present' : 'MISSING');
    console.log('- estimatedPrice:', estimatedPrice ? 'Present' : 'MISSING');
    console.log('- user:', user ? 'Present' : 'MISSING');
    
    // Validate required data
    if (!bookingData) {
      console.error('❌ Missing bookingData');
      return res.status(400).json({
        success: false,
        message: 'Booking data is required'
      });
    }
    
    if (!estimatedPrice) {
      console.error('❌ Missing estimatedPrice');
      return res.status(400).json({
        success: false,
        message: 'Estimated price is required'
      });
    }
    
    console.log('Booking Data Details:');
    console.log('- name:', bookingData.name || 'MISSING');
    console.log('- email:', bookingData.email || 'MISSING');
    console.log('- phone:', bookingData.phone || 'MISSING');
    console.log('- serviceType:', bookingData.serviceType || 'MISSING');
    console.log('- duration:', bookingData.duration || 'MISSING');
    
    console.log('Estimated Price Details:');
    console.log('- breakdown:', estimatedPrice.breakdown ? 'Present' : 'MISSING');
    console.log('- total:', estimatedPrice.breakdown?.total || 'MISSING');
    
    // Create PDF document
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ 
      margin: 50,
      size: 'A4',
      info: {
        Title: 'Advertising Quote',
        Author: 'Mohan Advertisements',
        Subject: 'Quote for Auto Rickshaw Advertising'
      }
    });
    
    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=quote-${Date.now()}.pdf`);
    
    // Pipe the PDF to the response
    doc.pipe(res);
    
    // Helper function for number to words
    const numberToWords = (num) => {
      if (!num) return 'Zero';
      const numValue = Math.round(parseFloat(num));
      
      const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
      const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      
      if (numValue === 0) return 'Zero';
      
      const convertLessThanThousand = (n) => {
        if (n < 20) return ones[n];
        if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
        return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + convertLessThanThousand(n % 100) : '');
      };
      
      if (numValue < 1000) return convertLessThanThousand(numValue);
      
      let result = '';
      let remaining = numValue;
      
      if (remaining >= 10000000) { // Crore
        const crore = Math.floor(remaining / 10000000);
        result += convertLessThanThousand(crore) + ' Crore ';
        remaining %= 10000000;
      }
      
      if (remaining >= 100000) { // Lakh
        const lakh = Math.floor(remaining / 100000);
        result += convertLessThanThousand(lakh) + ' Lakh ';
        remaining %= 100000;
      }
      
      if (remaining >= 1000) { // Thousand
        const thousand = Math.floor(remaining / 1000);
        result += convertLessThanThousand(thousand) + ' Thousand ';
        remaining %= 1000;
      }
      
      if (remaining > 0) {
        result += convertLessThanThousand(remaining);
      }
      
      return result.trim();
    };
    
    // Company Header
    doc.fontSize(24).font('Helvetica-Bold').fillColor('#2563eb')
      .text('Mohan Advertisements', { align: 'center' });
    
    doc.fontSize(14).font('Helvetica').fillColor('#4b5563')
      .text('Auto Rickshaw Advertising Solutions', { align: 'center' });
    
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#6b7280')
      .text('GST: 37ABCDE1234F1Z5 | Phone: 8121477008 | Email: mohan@mohanadvertisements.com', { align: 'center' });
    
    // Decorative line
    doc.moveDown();
    doc.strokeColor('#2563eb').lineWidth(2).moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown();
    
    // Quote Title
    doc.fontSize(18).font('Helvetica-Bold').fillColor('#1f2937')
      .text('ADVERTISING QUOTE', { align: 'center' });
    doc.moveDown();
    
    // Quote Reference
    const quoteNumber = 'Q' + Date.now().toString().slice(-8);
    const currentDate = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const validUntil = new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString('en-IN');
    
    doc.fontSize(10).font('Helvetica').fillColor('#374151');
    doc.text(`Quote No: ${quoteNumber}`, 50, doc.y);
    doc.text(`Date: ${currentDate}`, 400, doc.y - 15);
    doc.text(`Valid Until: ${validUntil}`, 400, doc.y);
    doc.moveDown(2);
    
    // Customer Details Section
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#1f2937')
      .text('Customer Details', 50, doc.y);
    doc.moveDown(0.5);
    
    doc.fontSize(11).font('Helvetica').fillColor('#374151');
    doc.text(`Name: ${bookingData.name || user?.name || 'N/A'}`, 50, doc.y);
    doc.text(`Email: ${bookingData.email || user?.email || 'N/A'}`, 200, doc.y - 15);
    doc.text(`Phone: ${bookingData.phone || user?.phone || 'N/A'}`, 400, doc.y - 30);
    
    if (bookingData.company) {
      doc.text(`Company: ${bookingData.company}`, 50, doc.y + 5);
    }
    doc.moveDown(2);
    
    // Campaign Details Section
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#1f2937')
      .text('Campaign Details', 50, doc.y);
    doc.moveDown(0.5);
    
    const startY = doc.y;
    doc.fontSize(11).font('Helvetica').fillColor('#374151');
    doc.text(`Service: ${bookingData.serviceType || 'Full Body Wrap'}`, 50, startY);
    doc.text(`Duration: ${bookingData.duration || 30} days`, 250, startY);
    doc.text(`Industry: ${bookingData.industry || 'Not Specified'}`, 400, startY);
    
    doc.text(`Start Date: ${bookingData.startDate ? new Date(bookingData.startDate).toLocaleDateString('en-IN') : 'TBD'}`, 50, startY + 20);
    doc.text(`Vehicles: ${bookingData.numberOfAutos || 1}`, 250, startY + 20);
    
    if (bookingData.routeId) {
      doc.text(`Route: Selected`, 400, startY + 20);
    }
    doc.moveDown(3);
    
    // Price Breakdown Table
    const tableTop = doc.y;
    const col1 = 50;
    const col2 = 250;
    const col3 = 450;
    
    // Table Header
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#1f2937');
    doc.text('Description', col1, tableTop);
    doc.text('Details', col2, tableTop);
    doc.text('Amount (₹)', col3, tableTop);
    
    // Header underline
    doc.strokeColor('#2563eb').lineWidth(1)
      .moveTo(50, tableTop + 15)
      .lineTo(550, tableTop + 15)
      .stroke();
    
    let y = tableTop + 25;
    
    // Get price values with safe defaults
    const breakdown = estimatedPrice.breakdown || {};
    const totalAmount = breakdown.total || 0;
    const basePrice = breakdown.basePrice || (500 * (bookingData.duration || 30));
    const discount = breakdown.discount || 0;
    const discountPercentage = breakdown.discountPercentage || 0;
    const additionalCosts = breakdown.additionalCosts || 0;
    const gst = breakdown.gst || Math.round(totalAmount * 0.18 / 1.18);
    const subtotal = breakdown.subtotal || (basePrice - discount + additionalCosts);
    
    doc.fontSize(10).font('Helvetica').fillColor('#374151');
    
    // Base Price
    doc.text('Base Price', col1, y);
    doc.text(`${bookingData.duration || 30} days @ ₹500/day`, col2, y);
    doc.text(`₹${basePrice.toLocaleString()}`, col3, y);
    y += 20;
    
    // Duration Discount
    if (discount > 0) {
      doc.text('Duration Discount', col1, y);
      doc.text(`${discountPercentage}% off`, col2, y);
      doc.fillColor('#10b981').text(`-₹${discount.toLocaleString()}`, col3, y);
      doc.fillColor('#374151');
      y += 20;
    }
    
    // Design Service
    if (bookingData.designRequired) {
      doc.text('Design Service', col1, y);
      doc.text('Professional design', col2, y);
      doc.text('+₹5,000', col3, y);
      y += 20;
    }
    
    // Additional Services
    if (bookingData.additionalServices?.includes('photography')) {
      doc.text('Photography', col1, y);
      doc.text('Professional photography', col2, y);
      doc.text('+₹5,000', col3, y);
      y += 20;
    }
    if (bookingData.additionalServices?.includes('videography')) {
      doc.text('Videography', col1, y);
      doc.text('Professional videography', col2, y);
      doc.text('+₹10,000', col3, y);
      y += 20;
    }
    if (bookingData.additionalServices?.includes('socialMedia')) {
      doc.text('Social Media', col1, y);
      doc.text('Social media coverage', col2, y);
      doc.text('+₹3,000', col3, y);
      y += 20;
    }
    if (bookingData.additionalServices?.includes('performanceTracking')) {
      doc.text('Performance Tracking', col1, y);
      doc.text('Real-time tracking', col2, y);
      doc.text('+₹2,000', col3, y);
      y += 20;
    }
    
    // Subtotal
    doc.fontSize(11).font('Helvetica-Bold');
    doc.text('Subtotal', col1, y);
    doc.text('', col2, y);
    doc.text(`₹${subtotal.toLocaleString()}`, col3, y);
    y += 20;
    
    // GST
    doc.fontSize(10).font('Helvetica');
    doc.text('GST (18%)', col1, y);
    doc.text('', col2, y);
    doc.text(`₹${gst.toLocaleString()}`, col3, y);
    y += 25;
    
    // Total
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#2563eb');
    doc.text('TOTAL AMOUNT', 50, y);
    doc.text(`₹${totalAmount.toLocaleString()}`, 450, y);
    y += 25;
    
    // Amount in words
    doc.fontSize(10).font('Helvetica').fillColor('#4b5563');
    doc.text(`Amount in Words: Rupees ${numberToWords(totalAmount)} Only`, 50, y);
    y += 30;
    
    // Terms and Conditions
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#1f2937')
      .text('Terms & Conditions', 50, y);
    y += 20;
    
    doc.fontSize(9).font('Helvetica').fillColor('#6b7280');
    const terms = [
      '• This quote is valid for 30 days from the date of issue',
      '• 50% advance payment is required to confirm the booking',
      '• Balance 50% must be paid before campaign start date',
      '• All prices mentioned are inclusive of GST',
      '• Creative design charges are extra if opted',
      '• 25% cancellation fee applicable within 7 days of booking',
      '• Any damage to the vehicle wrap will be billed to the advertiser',
      '• Campaign monitoring and weekly reports are included',
      '• Extended operating hours may incur additional charges'
    ];
    
    terms.forEach(term => {
      doc.text(term, 50, y);
      y += 15;
    });
    
    // Footer
    if (y < 730) {
      y = 730;
    }
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#2563eb')
      .text('Thank you for choosing Mohan Advertisements!', 50, y, { align: 'center', width: 500 });
    doc.fontSize(9).font('Helvetica').fillColor('#6b7280')
      .text('Your trusted partner for Auto Rickshaw Advertising', 50, y + 15, { align: 'center', width: 500 });
    
    // Finalize PDF
    doc.end();
    
    console.log('✅ PDF generated successfully');
    
  } catch (error) {
    console.error('❌ Error generating PDF:', error);
    console.error('Error stack:', error.stack);
    
    // Only send error response if headers haven't been sent
    if (!res.headersSent) {
      res.status(500).json({ 
        success: false, 
        message: 'Failed to generate PDF: ' + error.message,
        error: error.message
      });
    }
  }
};