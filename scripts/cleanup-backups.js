// backend/scripts/cleanup-backups.js
const fs = require('fs');
const path = require('path');

const BACKUP_DIR = path.join(__dirname, '../backups');

console.log('Cleaning up backups directory...');

if (fs.existsSync(BACKUP_DIR)) {
    const items = fs.readdirSync(BACKUP_DIR);
    
    items.forEach(item => {
        const itemPath = path.join(BACKUP_DIR, item);
        const stats = fs.statSync(itemPath);
        
        // If it's a file (not a directory), delete it
        if (!stats.isDirectory()) {
            console.log(`Deleting file: ${item}`);
            fs.unlinkSync(itemPath);
        }
    });
    
    console.log('Cleanup complete!');
} else {
    console.log('Backups directory does not exist');
}