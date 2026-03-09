@echo off
echo ========================================
echo MongoDB Auto Backup
echo ========================================
echo.

REM Check if .env file exists
if not exist .env (
    echo ❌ .env file not found!
    echo Please create a .env file with your MongoDB URI.
    echo.
    echo Example:
    echo MONGODB_URI=mongodb+srv://Admin:Admin@cluster0.q2gb2ki.mongodb.net/autorickshawads_db?retryWrites=true&w=majority&appName=Cluster0
    echo.
    pause
    exit /b 1
)

REM Run the backup script
echo Starting backup script...
echo.
node scripts/auto-backup.js

echo.
pause
