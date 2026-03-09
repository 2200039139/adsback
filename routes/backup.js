// backend/routes/backup.js
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const Settings = require('../models/Settings');

const BACKUP_DIR = path.join(__dirname, '../backups');
const DB_URI = process.env.MONGODB_URI;
const MONGODUMP_PATH = 'C:\\Program Files\\MongoDB\\Tools\\100\\bin\\mongodump.exe';
const MONGO_RESTORE_PATH = 'C:\\Program Files\\MongoDB\\Tools\\100\\bin\\mongorestore.exe';

// Helper to ensure backup directory exists
const ensureBackupDir = () => {
    if (!fs.existsSync(BACKUP_DIR)) {
        fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
};

// Helper to get only directory backups (filter out files)
const getBackupDirectories = () => {
    if (!fs.existsSync(BACKUP_DIR)) return [];
    
    return fs.readdirSync(BACKUP_DIR)
        .filter(item => {
            const itemPath = path.join(BACKUP_DIR, item);
            return fs.statSync(itemPath).isDirectory() && item.startsWith('backup-');
        });
};

// Helper to get directory size
const getDirSize = (dirPath) => {
    let total = 0;
    const items = fs.readdirSync(dirPath);
    items.forEach(item => {
        const itemPath = path.join(dirPath, item);
        const stats = fs.statSync(itemPath);
        if (stats.isDirectory()) {
            total += getDirSize(itemPath);
        } else {
            total += stats.size;
        }
    });
    return total;
};

// Helper to clean old backups
const cleanOldBackups = (keepDays = 30) => {
    const backups = getBackupDirectories()
        .map(f => ({
            name: f,
            path: path.join(BACKUP_DIR, f),
            time: fs.statSync(path.join(BACKUP_DIR, f)).mtime
        }))
        .sort((a, b) => b.time - a.time);

    const keepMs = keepDays * 24 * 60 * 60 * 1000;
    const now = Date.now();
    let deleted = 0;

    backups.forEach(backup => {
        if (now - backup.time.getTime() > keepMs) {
            fs.rmSync(backup.path, { recursive: true, force: true });
            deleted++;
        }
    });

    return deleted;
};

// @desc    Create a new backup
// @route   POST /api/backup/create
// @access  Private/Admin
router.post('/create', protect, authorize('admin'), async (req, res) => {
    try {
        ensureBackupDir();
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const backupPath = path.join(BACKUP_DIR, `backup-${timestamp}`);
        
        console.log(`Starting backup to: ${backupPath}`);
        
        // Run mongodump
        const command = `"${MONGODUMP_PATH}" --uri="${DB_URI}" --out="${backupPath}" --gzip`;
        
        exec(command, async (error, stdout, stderr) => {
            if (error) {
                console.error('Backup failed:', error);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Backup failed',
                    error: error.message 
                });
            }
            
            // Backup uploads folder
            const uploadsDir = path.join(__dirname, '../uploads');
            const backupUploadsDir = path.join(backupPath, 'uploads');
            
            if (fs.existsSync(uploadsDir)) {
                fs.cpSync(uploadsDir, backupUploadsDir, { recursive: true });
            }
            
            // Calculate backup size
            const size = getDirSize(backupPath);
            const sizeMB = (size / (1024 * 1024)).toFixed(2);
            
            // Update settings with last backup info
            const settings = await Settings.findOne();
            if (settings) {
                settings.backup.lastBackup = new Date();
                settings.backup.backupSize = `${sizeMB} MB`;
                await settings.save();
            }
            
            // Clean old backups based on settings
            const keepDays = settings?.backup?.keepBackups || 30;
            const deleted = cleanOldBackups(keepDays);
            
            res.json({
                success: true,
                message: 'Backup created successfully',
                backup: {
                    path: backupPath,
                    size: `${sizeMB} MB`,
                    timestamp: new Date(),
                    oldBackupsRemoved: deleted
                }
            });
        });
    } catch (error) {
        console.error('Backup error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// @desc    Restore from backup
// @route   POST /api/backup/restore
// @access  Private/Admin
router.post('/restore', protect, authorize('admin'), async (req, res) => {
    try {
        const { backupName } = req.body;
        
        let backupPath, selectedBackupName;
        
        if (!backupName) {
            // If no backup specified, use the latest
            const backups = getBackupDirectories().sort().reverse();
            
            if (backups.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'No backups found' 
                });
            }
            
            selectedBackupName = backups[0];
            backupPath = path.join(BACKUP_DIR, selectedBackupName);
        } else {
            selectedBackupName = backupName;
            backupPath = path.join(BACKUP_DIR, backupName);
        }
        
        if (!fs.existsSync(backupPath)) {
            return res.status(404).json({ 
                success: false, 
                message: 'Backup not found' 
            });
        }
        
        console.log(`Restoring from: ${backupPath}`);
        
        // Run mongorestore
        const command = `"${MONGO_RESTORE_PATH}" --uri="${DB_URI}" --drop --gzip "${backupPath}"`;
        
        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error('Restore failed:', error);
                return res.status(500).json({ 
                    success: false, 
                    message: 'Restore failed',
                    error: error.message 
                });
            }
            
            // Restore uploads folder
            const backupUploadsDir = path.join(backupPath, 'uploads');
            const uploadsDir = path.join(__dirname, '../uploads');
            
            if (fs.existsSync(backupUploadsDir)) {
                // Clear existing uploads
                if (fs.existsSync(uploadsDir)) {
                    fs.rmSync(uploadsDir, { recursive: true, force: true });
                }
                fs.cpSync(backupUploadsDir, uploadsDir, { recursive: true });
            }
            
            res.json({
                success: true,
                message: 'Backup restored successfully',
                backup: selectedBackupName
            });
        });
    } catch (error) {
        console.error('Restore error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// @desc    List all backups
// @route   GET /api/backup/list
// @access  Private/Admin
router.get('/list', protect, authorize('admin'), (req, res) => {
    try {
        ensureBackupDir();
        
        const backups = getBackupDirectories()
            .map(f => {
                const backupPath = path.join(BACKUP_DIR, f);
                const stats = fs.statSync(backupPath);
                const size = getDirSize(backupPath);
                return {
                    name: f,
                    path: backupPath,
                    size: `${(size / (1024 * 1024)).toFixed(2)} MB`,
                    created: stats.mtime,
                    collections: getCollectionsInBackup(backupPath)
                };
            })
            .sort((a, b) => b.created - a.created);
        
        res.json({
            success: true,
            backups
        });
    } catch (error) {
        console.error('List backups error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Helper to get collections in backup
const getCollectionsInBackup = (backupPath) => {
    const dbFolder = path.join(backupPath, 'autorickshawads_db');
    if (!fs.existsSync(dbFolder)) return [];
    
    return fs.readdirSync(dbFolder)
        .filter(f => f.endsWith('.bson.gz'))
        .map(f => f.replace('.bson.gz', ''));
};

// @desc    Clear cache
// @route   POST /api/backup/clear-cache
// @access  Private/Admin
router.post('/clear-cache', protect, authorize('admin'), (req, res) => {
    try {
        const cacheDir = path.join(__dirname, '../cache');
        const uploadsCacheDir = path.join(__dirname, '../uploads/cache');
        const tempDir = path.join(__dirname, '../temp');
        
        // Clear cache directory
        if (fs.existsSync(cacheDir)) {
            fs.rmSync(cacheDir, { recursive: true, force: true });
            fs.mkdirSync(cacheDir, { recursive: true });
        }
        
        // Clear uploads cache
        if (fs.existsSync(uploadsCacheDir)) {
            fs.rmSync(uploadsCacheDir, { recursive: true, force: true });
        }
        
        // Clear temp files
        if (fs.existsSync(tempDir)) {
            const tempFiles = fs.readdirSync(tempDir);
            tempFiles.forEach(file => {
                const filePath = path.join(tempDir, file);
                const stats = fs.statSync(filePath);
                // Only delete files older than 1 hour
                if (Date.now() - stats.mtimeMs > 60 * 60 * 1000) {
                    fs.rmSync(filePath, { recursive: true, force: true });
                }
            });
        }
        
        res.json({
            success: true,
            message: 'Cache cleared successfully'
        });
    } catch (error) {
        console.error('Clear cache error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// @desc    Get backup status
// @route   GET /api/backup/status
// @access  Private/Admin
router.get('/status', protect, authorize('admin'), async (req, res) => {
    try {
        ensureBackupDir();
        
        const settings = await Settings.findOne();
        const backupFolders = getBackupDirectories();
        
        const totalBackups = backupFolders.length;
        
        const totalSize = backupFolders.reduce((total, f) => {
            const size = getDirSize(path.join(BACKUP_DIR, f));
            return total + size;
        }, 0);
        
        // Get latest backup info
        let latestBackup = null;
        if (totalBackups > 0) {
            const latest = backupFolders.sort().reverse()[0];
            const latestPath = path.join(BACKUP_DIR, latest);
            const stats = fs.statSync(latestPath);
            latestBackup = {
                name: latest,
                size: `${(getDirSize(latestPath) / (1024 * 1024)).toFixed(2)} MB`,
                created: stats.mtime
            };
        }
        
        res.json({
            success: true,
            status: {
                totalBackups,
                totalSize: `${(totalSize / (1024 * 1024)).toFixed(2)} MB`,
                lastBackup: settings?.backup?.lastBackup || null,
                latestBackup,
                autoBackup: settings?.backup?.autoBackup || false,
                backupFrequency: settings?.backup?.backupFrequency || 'daily',
                keepBackups: settings?.backup?.keepBackups || 30,
                backupLocation: settings?.backup?.backupLocation || 'local'
            }
        });
    } catch (error) {
        console.error('Backup status error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// @desc    Delete a specific backup
// @route   DELETE /api/backup/:name
// @access  Private/Admin
router.delete('/:name', protect, authorize('admin'), (req, res) => {
    try {
        const { name } = req.params;
        const backupPath = path.join(BACKUP_DIR, name);
        
        if (!fs.existsSync(backupPath)) {
            return res.status(404).json({ 
                success: false, 
                message: 'Backup not found' 
            });
        }
        
        // Only allow deleting backup directories
        if (!fs.statSync(backupPath).isDirectory()) {
            return res.status(400).json({ 
                success: false, 
                message: 'Not a backup directory' 
            });
        }
        
        fs.rmSync(backupPath, { recursive: true, force: true });
        
        res.json({
            success: true,
            message: 'Backup deleted successfully'
        });
    } catch (error) {
        console.error('Delete backup error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;