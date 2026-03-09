const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

// Import models
const Stat = require('../models/Stat');
const Feature = require('../models/Feature');
const HowItWorksStep = require('../models/HowItWorksStep');
const HeroContent = require('../models/HeroContent');
const Testimonial = require('../models/Testimonial');
const UserSettings = require('../models/UserSettings');

const seedData = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://Admin:Admin@cluster0.q2gb2ki.mongodb.net/autorickshawads_db?retryWrites=true&w=majority&appName=Cluster0');
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await Stat.deleteMany({});
    await Feature.deleteMany({});
    await HowItWorksStep.deleteMany({});
    await HeroContent.deleteMany({});
    await Testimonial.deleteMany({});

    console.log('🗑️ Cleared existing data');

    // Seed Statistics
    const stats = [
      { value: '500+', label: 'Auto Rickshaws', description: 'in our growing fleet', icon: 'FaCar', section: 'main', order: 1 },
      { value: '2M+', label: 'Daily Impressions', description: 'across all vehicles', icon: 'FaEye', section: 'main', order: 2 },
      { value: '10+', label: 'Cities Covered', description: 'major urban areas', icon: 'FaMapMarkedAlt', section: 'main', order: 3 },
      { value: '1,000+', label: 'Happy Clients', description: 'and counting', icon: 'FaSmile', section: 'main', order: 4 }
    ];
    await Stat.insertMany(stats);
    console.log('✅ Seeded statistics');

    // Seed Features
    const features = [
      { icon: '🎯', title: 'Targeted Reach', description: 'Choose specific routes to reach your exact target audience', section: 'features', order: 1 },
      { icon: '💰', title: 'Cost Effective', description: 'Maximum ROI compared to traditional advertising', section: 'features', order: 2 },
      { icon: '🚛', title: 'Mobile Impact', description: 'Eye-level advertising that captures attention', section: 'features', order: 3 },
      { icon: '📊', title: 'Trackable Results', description: 'Real-time performance tracking and reports', section: 'features', order: 4 }
    ];
    await Feature.insertMany(features);
    console.log('✅ Seeded features');

    // Seed Why Choose Us Features
    const whyChooseUsFeatures = [
      { icon: 'FaEye', title: 'High Visibility', description: 'Eye-level advertising in traffic and crowded areas ensures maximum exposure', section: 'why-choose-us', order: 1 },
      { icon: 'FaMoneyBillWave', title: 'Cost Effective', description: 'Get more impressions per rupee compared to traditional advertising mediums', section: 'why-choose-us', order: 2 },
      { icon: 'FaBullseye', title: 'Targeted Reach', description: 'Choose specific routes to reach your exact target audience demographics', section: 'why-choose-us', order: 3 },
      { icon: 'FaMapMarkerAlt', title: 'City-Wide Coverage', description: 'Cover entire cities with our extensive fleet and route network', section: 'why-choose-us', order: 4 },
      { icon: 'FaSignal', title: 'Mobile Impact', description: 'Moving advertisements capture attention better than static billboards', section: 'why-choose-us', order: 5 },
      { icon: 'FaRoute', title: 'Route Flexibility', description: 'Customize routes based on your campaign objectives and target areas', section: 'why-choose-us', order: 6 },
      { icon: 'FaShieldAlt', title: 'Quality Assurance', description: 'Premium materials and professional installation for long-lasting impact', section: 'why-choose-us', order: 7 },
      { icon: 'FaHeadset', title: 'Dedicated Support', description: '24/7 customer support and campaign monitoring for peace of mind', section: 'why-choose-us', order: 8 }
    ];
    await Feature.insertMany(whyChooseUsFeatures);
    console.log('✅ Seeded why choose us features');

    // Seed How It Works Steps
    const steps = [
      { 
        id: 1, 
        icon: 'FaPhoneAlt', 
        title: 'Contact & Consultation', 
        description: 'Get in touch with us and share your advertising requirements. Our experts will guide you through the process.',
        details: ['Free consultation', 'Strategy planning', 'Budget optimization'],
        order: 1
      },
      { 
        id: 2, 
        icon: 'FaPalette', 
        title: 'Design & Approval', 
        description: 'Our design team creates compelling advertisements. Review and approve before production.',
        details: ['Pro design', 'Multiple concepts', 'Unlimited edits'],
        order: 2
      },
      { 
        id: 3, 
        icon: 'FaCar', 
        title: 'Installation & Launch', 
        description: 'Expert installation on selected auto rickshaws. Campaign goes live across chosen routes.',
        details: ['Expert install', 'Quality materials', 'Route optimized'],
        order: 3
      },
      { 
        id: 4, 
        icon: 'FaChartLine', 
        title: 'Track & Analyze', 
        description: 'Monitor campaign performance with regular updates and analytics. Measure your ROI.',
        details: ['Daily updates', 'Performance reports', 'Route tracking'],
        order: 4
      }
    ];
    await HowItWorksStep.insertMany(steps);
    console.log('✅ Seeded how it works steps');

    // Seed Hero Content
    const heroContent = {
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
      ],
      isActive: true
    };
    await HeroContent.create(heroContent);
    console.log('✅ Seeded hero content');

    // Seed Testimonials
    const testimonials = [
      {
        name: 'Rajesh Sharma',
        company: 'Spice Kitchen Restaurant',
        rating: 5,
        text: 'Our restaurant saw a 40% increase in walk-ins after running a month-long campaign with AutoRickshaw Ads. The targeted routes in residential areas worked perfectly for us.',
        image: 'https://randomuser.me/api/portraits/men/32.jpg',
        isApproved: true,
        isActive: true
      },
      {
        name: 'Priya Patel',
        company: 'Urban Fashion Hub',
        rating: 5,
        text: 'The design service was exceptional and the campaign coverage exceeded our expectations. We received multiple inquiries daily during the campaign period.',
        image: 'https://randomuser.me/api/portraits/women/44.jpg',
        isApproved: true,
        isActive: true
      },
      {
        name: 'Amit Verma',
        company: 'TechStart Solutions',
        rating: 4,
        text: 'Cost-effective and highly visible. Our app downloads increased significantly in the targeted areas. The performance reports were detailed and helpful.',
        image: 'https://randomuser.me/api/portraits/men/46.jpg',
        isApproved: true,
        isActive: true
      }
    ];
    await Testimonial.insertMany(testimonials);
    console.log('✅ Seeded testimonials');

    console.log('🎉 All data seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

seedData();