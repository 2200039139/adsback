const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getSettings,
  getPublicContactInfo,
  getContactInfo,
  updateContactInfo,
  updateSettings,
  createBackup,
  restoreBackup,
  clearCache,
  resetSettings
} = require('../controllers/settingsController');
// const { createBackup } = require('../scripts/backup');
const fs = require('fs');
const path = require('path');
// Public routes
router.get('/public', getPublicContactInfo);
router.get('/contact', getContactInfo);

// Protected routes
router.get('/', protect, getSettings);
router.put('/', protect, authorize('admin'), updateSettings);
router.put('/contact', protect, authorize('admin'), updateContactInfo);

// Admin only routes
router.post('/backup', protect, authorize('admin'), createBackup);
router.post('/restore', protect, authorize('admin'), restoreBackup);
router.post('/clear-cache', protect, authorize('admin'), clearCache);
router.post('/reset', protect, authorize('admin'), resetSettings);
// @desc    Create a new backup
// @route   POST /api/settings/backup
// @access  Private/Admin
router.post('/backup', protect, authorize('admin'), async (req, res) => {
  try {
    const result = await createBackup();
    
    if (result.success) {
      // Update backup info in database
      const settings = await Settings.findOne();
      if (settings) {
        settings.backup.lastBackup = new Date();
        settings.backup.backupSize = await getBackupSize(result.path);
        await settings.save();
      }
      
      res.json({
        success: true,
        message: 'Backup created successfully',
        backup: {
          path: result.path,
          timestamp: new Date()
        }
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Backup failed',
        error: result.error
      });
    }
  } catch (error) {
    console.error('Backup error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Helper function to calculate backup size
const getBackupSize = (backupPath) => {
  const stats = fs.statSync(backupPath);
  const bytes = stats.size;
  
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};
// @desc    Restore from backup
// @route   POST /api/settings/restore
// @access  Private/Admin
router.post('/restore', protect, authorize('admin'), async (req, res) => {
  try {
    const { backupPath } = req.body; // Path to the backup to restore
    
    // Use mongorestore to restore database [citation:2]
    const DB_URI = process.env.MONGODB_URI;
    const command = `mongorestore --uri="${DB_URI}" --drop --gzip "${backupPath}"`;
    
    exec(command, (error, stdout, stderr) => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: 'Restore failed',
          error: error.message
        });
      }
      
      // Also restore uploaded files if they exist
      const backupUploadsDir = path.join(backupPath, 'uploads');
      const uploadsDir = path.join(__dirname, '../uploads');
      
      if (fs.existsSync(backupUploadsDir)) {
        fs.cpSync(backupUploadsDir, uploadsDir, { 
          recursive: true, 
          force: true 
        });
      }
      
      res.json({
        success: true,
        message: 'Backup restored successfully'
      });
    });
  } catch (error) {
    console.error('Restore error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});
module.exports = router;