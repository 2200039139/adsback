// routes/quotes.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { 
  calculatePrice, 
  requestQuote, 
  getMyQuotes, 
  downloadQuote,
  generateQuotePDF 
} = require('../controllers/quoteController');

// Public route
router.post('/calculate', calculatePrice);

// Protected routes - all routes below require authentication
router.use(protect);

router.post('/', requestQuote);
router.get('/my-quotes', getMyQuotes);
router.get('/:id/download', downloadQuote);
router.post('/generate-pdf', generateQuotePDF); // This endpoint is now protected

module.exports = router;