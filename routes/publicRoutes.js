const express = require('express');
const router = express.Router();
const UserSettings = require('../models/UserSettings');
const Testimonial = require('../models/Testimonial');
const Client = require('../models/Client');
const CaseStudy = require('../models/CaseStudy');
const Stat = require('../models/Stat');
const Feature = require('../models/Feature');
const HowItWorksStep = require('../models/HowItWorksStep');
const HeroContent = require('../models/HeroContent');

// ==================== HERO SECTION ====================

// @desc    Get hero section content
// @route   GET /api/public/hero
// @access  Public
router.get('/hero', async (req, res) => {
  try {
    let hero = await HeroContent.findOne({ isActive: true }).sort({ createdAt: -1 });
    
    // If no hero content exists, get from settings or return default
    if (!hero) {
      const settings = await UserSettings.findOne({ type: 'hero' });
      hero = settings?.data || {
        title: 'Mobile Advertising on Wheels',
        subtitle: 'Transform your brand visibility with our auto rickshaw advertising services. Reach millions daily across major cities with cost-effective mobile campaigns.',
        primaryBtnText: 'Get Free Quote',
        primaryBtnLink: '/booking',
        secondaryBtnText: 'View Our Work',
        secondaryBtnLink: '/portfolio',
        videoBtnText: 'Watch Video',
        imageUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcShHp_9T7aB0DmbT6Dz_tbLW_c_e_gSD_GM7g&s',
        badgeText: 'Starting at ₹999/day',
        trustBadges: [
          '✅ 5+ Years Experience',
          '🏆 1000+ Happy Clients',
          '📱 WhatsApp Quick Support',
          '💰 Best Price Guarantee'
        ]
      };
    }
    
    res.status(200).json({
      success: true,
      data: hero
    });
  } catch (error) {
    console.error('Error fetching hero content:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get hero stats
// @route   GET /api/public/stats/hero
// @access  Public
router.get('/stats/hero', async (req, res) => {
  try {
    const stats = await Stat.find({ 
      isActive: true, 
      section: 'hero' 
    }).sort({ order: 1 });
    
    res.status(200).json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error fetching hero stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== STATISTICS ====================

// @desc    Get all statistics
// @route   GET /api/public/stats
// @access  Public
router.get('/stats', async (req, res) => {
  try {
    const stats = await Stat.find({ 
      isActive: true, 
      section: { $in: ['main', 'statistics'] } 
    }).sort({ order: 1 });
    
    res.status(200).json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== FEATURES ====================

// @desc    Get all features
// @route   GET /api/public/features
// @access  Public
router.get('/features', async (req, res) => {
  try {
    const features = await Feature.find({ isActive: true })
      .sort({ order: 1 });
    
    res.status(200).json({
      success: true,
      features
    });
  } catch (error) {
    console.error('Error fetching features:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== HOW IT WORKS ====================

// @desc    Get how it works steps
// @route   GET /api/public/how-it-works/steps
// @access  Public
router.get('/how-it-works/steps', async (req, res) => {
  try {
    const steps = await HowItWorksStep.find({ isActive: true })
      .sort({ order: 1 });
    
    res.status(200).json({
      success: true,
      steps
    });
  } catch (error) {
    console.error('Error fetching how it works steps:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get how it works CTA section
// @route   GET /api/public/how-it-works/cta
// @access  Public
router.get('/how-it-works/cta', async (req, res) => {
  try {
    const settings = await UserSettings.findOne({ type: 'howItWorksCTA' });
    
    const defaultCta = {
      subtitle: 'Simple Process',
      title: 'How It Works',
      description: 'Get your mobile advertising campaign up and running in 4 easy steps',
      ctaTitle: 'Ready to Start Your Campaign?',
      ctaDescription: 'Join hundreds of successful brands who trust us with their advertising',
      primaryBtnText: 'Start Your Campaign',
      primaryBtnLink: '/booking',
      secondaryBtnText: 'View Case Studies',
      secondaryBtnLink: '/portfolio',
      stats: [
        { value: '24-48 Hours', label: 'Campaign Setup Time' },
        { value: '100%', label: 'Satisfaction Guarantee' },
        { value: 'Free', label: 'Design Consultation' }
      ]
    };
    
    res.status(200).json({
      success: true,
      data: settings?.data || defaultCta
    });
  } catch (error) {
    console.error('Error fetching how it works CTA:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== WHY CHOOSE US ====================

// @desc    Get why choose us features
// @route   GET /api/public/why-choose-us/features
// @access  Public
router.get('/why-choose-us/features', async (req, res) => {
  try {
    const features = await Feature.find({ 
      isActive: true, 
      section: 'why-choose-us' 
    }).sort({ order: 1 });
    
    res.status(200).json({
      success: true,
      features
    });
  } catch (error) {
    console.error('Error fetching why choose us features:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// @desc    Get why choose us USP
// @route   GET /api/public/why-choose-us/usp
// @access  Public
router.get('/why-choose-us/usp', async (req, res) => {
  try {
    const settings = await UserSettings.findOne({ type: 'whyChooseUsUSP' });
    
    const defaultUsp = [
      {
        title: 'Guaranteed Impressions',
        description: 'We provide detailed route maps and estimated daily impressions for complete transparency',
        points: [
          'Daily photo proof of service',
          'Route tracking reports',
          'Performance analytics'
        ]
      },
      {
        title: 'All-in-One Solution',
        description: 'From design to installation and tracking - we handle everything for you',
        points: [
          'Professional design services',
          'Expert installation team',
          'Quality materials',
          'Campaign monitoring'
        ]
      }
    ];
    
    res.status(200).json({
      success: true,
      usp: settings?.data || defaultUsp
    });
  } catch (error) {
    console.error('Error fetching why choose us USP:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== TESTIMONIALS ====================

// @desc    Get all testimonials
// @route   GET /api/public/testimonials
// @access  Public
router.get('/testimonials', async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ 
      isActive: true, 
      isApproved: true 
    }).sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      testimonials
    });
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== CLIENTS ====================

// @desc    Get all clients (for logo scroll)
// @route   GET /api/public/clients
// @access  Public
router.get('/clients', async (req, res) => {
  try {
    const clients = await Client.find({ 
      isActive: true,
      showInLogoScroll: true
    }).sort({ name: 1 });
    
    // If no clients, return default list
    if (!clients || clients.length === 0) {
      const defaultClients = [
        'Dominos', 'Amazon', 'Swiggy', 'Zomato', 'Big Bazaar',
        'Reliance', 'ICICI', 'HDFC', 'Asian Paints', 'Coca Cola',
        'Pepsi', 'Lipton', 'Nike', 'Adidas', 'McDonalds',
        'KFC', 'Starbucks', 'Netflix', 'Spotify', 'Uber'
      ];
      
      return res.status(200).json({
        success: true,
        clients: defaultClients
      });
    }
    
    res.status(200).json({
      success: true,
      clients: clients.map(c => c.name)
    });
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== CASE STUDY ====================

// @desc    Get featured case study
// @route   GET /api/public/case-study
// @access  Public
router.get('/case-study', async (req, res) => {
  try {
    const caseStudy = await CaseStudy.findOne({ 
      isActive: true,
      isFeatured: true 
    }).sort({ createdAt: -1 });
    
    const defaultCaseStudy = {
      title: 'Case Study: Food Delivery App',
      subtitle: '300% increase in app downloads with targeted auto rickshaw advertising',
      stats: [
        { value: '300%', label: 'Increase in Downloads' },
        { value: '45 Days', label: 'Campaign Duration' },
        { value: '1', label: 'Auto Rickshaws' },
        { value: '₹1.5 Lakh', label: 'Campaign Investment' }
      ],
      strategy: [
        'Targeted college and office areas during lunch hours',
        'QR codes for instant app downloads',
        'Special launch offer displayed prominently',
        'Daily performance tracking and route optimization'
      ]
    };
    
    res.status(200).json({
      success: true,
      data: caseStudy || defaultCaseStudy
    });
  } catch (error) {
    console.error('Error fetching case study:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

// ==================== COVERAGE ====================

// @desc    Get coverage information
// @route   GET /api/public/coverage
// @access  Public
router.get('/coverage', async (req, res) => {
  try {
    const settings = await UserSettings.findOne({ type: 'coverage' });
    
    const defaultCoverage = {
      title: 'Our Coverage Area',
      mainArea: 'Agrippalli & Nearby 100km Radius',
      description: 'Our auto rickshaws cover Agrippalli and all major locations within 100km including:',
      centerLabel: 'Agrippalli',
      radiusText: '100km Radius',
      locations: [
        'Agrippalli (Headquarters)',
        'Vijayawada & Surroundings',
        'Commercial Business Districts',
        'Residential Colonies',
        'Educational Institutions',
        'Shopping Malls & Markets',
        'Transport Hubs',
        'Entertainment Zones'
      ]
    };
    
    res.status(200).json({
      success: true,
      data: settings?.data || defaultCoverage
    });
  } catch (error) {
    console.error('Error fetching coverage:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
});

module.exports = router;