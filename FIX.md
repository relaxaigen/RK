# Quick Fix for Port Issues

## Problem
- Port 5000 shows "Cannot GET /" (this is normal - API server is running)
- Port 3000 shows "This site can't be reached" (React app not starting)

## Solution

The client dependencies are not installed. Run these commands:

### Step 1: Install Client Dependencies
```powershell
cd client
npm install
```

### Step 2: Install Root Dependencies (if not done)
```powershell
cd ..
npm install
```

### Step 3: Start the Application
```powershell
npm run dev
```

## Alternative: Install Everything at Once
```powershell
npm run install-all
```

Then start:
```powershell
npm run dev
```

## What Should Happen

After running `npm run dev`, you should see:
- ✅ Server running on port 5000
- ✅ React app compiling and starting on port 3000
- ✅ Browser should automatically open to http://localhost:3000

## Verify Server is Working

Visit http://localhost:5000 - you should see:
```json
{
  "message": "R.K. Warranty API Server",
  "status": "running",
  ...
}
```

## If Port 3000 Still Doesn't Work

1. Check if port 3000 is already in use:
   ```powershell
   netstat -ano | findstr :3000
   ```

2. Kill the process if needed, or change the port in `client/package.json`:
   Add to scripts: `"start": "set PORT=3001 && react-scripts start"`

3. Make sure you're in the project root when running `npm run dev`

