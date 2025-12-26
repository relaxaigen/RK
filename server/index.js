const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database initialization
const db = require('./config/database');
db.init();

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/warranty', require('./routes/warranty'));
app.use('/api/claim', require('./routes/claim'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/credit', require('./routes/credit'));
app.use('/api/extension', require('./routes/extension'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Serve React app in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  
  // All API routes should be before this catch-all
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
  });
} else {
  // Root route (development only)
  app.get('/', (req, res) => {
    res.json({ 
      message: 'R.K. Warranty API Server',
      status: 'running',
      endpoints: {
        health: '/api/health',
        auth: '/api/auth',
        warranty: '/api/warranty',
        claim: '/api/claim',
        admin: '/api/admin',
        credit: '/api/credit'
      }
    });
  });
}

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}`);
  console.log(`🔍 Health check: http://localhost:${PORT}/api/health`);
});

