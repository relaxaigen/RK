# Deploy to Render - Easy Guide

## ✅ What's Already Done

1. ✅ Server configured to serve React build in production
2. ✅ `render.yaml` configuration file created
3. ✅ Hardcoded localhost URLs fixed to use relative paths

## 🚀 Deployment Steps

### Step 1: Push to GitHub
Make sure your code is pushed to a GitHub repository:
```bash
git add .
git commit -m "Prepare for Render deployment"
git push origin main
```

### Step 2: Deploy on Render

1. **Go to Render**: Visit https://render.com and sign up/login (use GitHub to connect)

2. **Create New Web Service**:
   - Click "New +" button
   - Select "Web Service"
   - Connect your GitHub account if not already connected
   - Select your repository

3. **Configure Service** (Render should auto-detect `render.yaml`, but verify):
   - **Name**: `rk-warranty-app` (or any name you prefer)
   - **Environment**: `Node`
   - **Build Command**: (Auto-filled from render.yaml)
   - **Start Command**: (Auto-filled from render.yaml)
   - **Environment Variables**: 
     - `NODE_ENV` = `production`
     - `PORT` = `10000` (Render sets this automatically)

4. **Click "Create Web Service"**

5. **Wait for Deployment**: 
   - First deployment takes 5-10 minutes
   - Watch the build logs for any errors

### Step 3: Create Admin User

After deployment, you need to create an admin user. You have two options:

**Option A: Using Render Shell (Recommended)**
1. Go to your service on Render
2. Click on "Shell" tab
3. Run:
   ```bash
   cd server
   node scripts/create-admin.js 9999999999 admin123
   ```

**Option B: Add to Build Process**
Add this to your `render.yaml` buildCommand (after the build):
```yaml
buildCommand: |
  npm install
  cd server && npm install && cd ..
  cd client && npm install && npm run build && cd ..
  cd server && node scripts/create-admin.js 9999999999 admin123 || true
```
(The `|| true` ensures build doesn't fail if admin already exists)

### Step 4: Access Your App

Once deployed, Render will give you a URL like:
- `https://rk-warranty-app.onrender.com`

Visit this URL to access your application!

## ⚠️ Important Notes

### Database (SQLite)
- **Warning**: SQLite files are **ephemeral** on Render's free tier
- Your database will be **reset** when the service restarts
- For production, consider upgrading to use **PostgreSQL** (Render offers free PostgreSQL)

### File Uploads
- The `uploads/` folder is also **ephemeral** on free tier
- Files will be **lost** on restart
- For production, consider:
  - **Cloudinary** (free tier available)
  - **AWS S3**
  - **Render Disk Storage** (paid feature)

### Free Tier Limitations
- Services **spin down** after 15 minutes of inactivity
- First request after spin-down takes ~30 seconds (cold start)
- Consider upgrading for production use

## 🔧 Troubleshooting

### Build Fails
- Check build logs in Render dashboard
- Ensure all dependencies are in `package.json`
- Verify Node.js version compatibility

### App Shows API Error
- Check that admin user was created
- Verify database initialized properly
- Check server logs in Render dashboard

### Images/Uploads Not Loading
- Files are stored in ephemeral storage
- They will be lost on restart
- Consider migrating to cloud storage

## 📝 Next Steps (Optional Improvements)

1. **Add PostgreSQL Database**:
   - Create PostgreSQL service on Render
   - Update database config to use PostgreSQL
   - Migrate from SQLite

2. **Add Cloud Storage**:
   - Set up Cloudinary or S3
   - Update upload routes to use cloud storage

3. **Add Environment Variables**:
   - JWT secret
   - Database connection strings
   - Cloud storage credentials

4. **Enable Auto-Deploy**:
   - Render auto-deploys on git push
   - Configure branch (usually `main` or `master`)

## 🎉 You're Done!

Your app should now be live on Render! Share the URL with your users.

