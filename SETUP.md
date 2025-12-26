# Quick Setup Guide

## Step 1: Install Dependencies

**Important:** Make sure all dependencies are installed:

```powershell
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install
cd ..

# Install client dependencies
cd client
npm install
cd ..
```

**OR use the shortcut:**
```powershell
npm run install-all
```

## Step 2: Create Admin User
```bash
cd server
npm run create-admin 9999999999 admin123
```

Or manually:
```bash
cd server
node scripts/create-admin.js 9999999999 admin123
```

## Step 3: Start the Application
```powershell
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend React app on http://localhost:3000

**Note:** The first time starting the React app may take a few minutes to compile. Wait for the message "Compiled successfully!" before opening the browser.

## Step 4: Access the Application
1. Open http://localhost:3000
2. Register as a customer or login as admin
3. For demo OTP, check the server console (OTP is logged for testing)

## Important Notes

- **OTP**: In development, OTP is logged to console. Check server terminal for the OTP code.
- **Admin Login**: Use the mobile number and password you set in Step 2
- **File Uploads**: Make sure `server/uploads/` directory exists (created automatically)
- **Database**: SQLite database is created automatically at `server/database.sqlite`

## Troubleshooting

1. **Port 3000 not accessible**: 
   - Make sure client dependencies are installed: `cd client && npm install`
   - Wait for React app to compile (first time takes 2-3 minutes)
   - Check console for compilation errors

2. **Port 5000 shows "Cannot GET /"**: 
   - This is normal! The API server is running
   - Visit http://localhost:5000 to see API info
   - Use http://localhost:3000 for the web app

3. **Port already in use**: 
   - Change PORT in `server/.env` or kill the process using the port
   - For React: Change port in `client/package.json` scripts

4. **Module not found**: 
   - Run `npm install` in root, `server/`, and `client/` directories
   - Or use: `npm run install-all`

5. **Database errors**: 
   - Delete `server/database.sqlite` and restart the server
   - Make sure to create admin user after database is initialized

