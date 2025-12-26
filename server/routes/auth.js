const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Generate OTP (simulated - in production use SMS service)
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP
router.post('/send-otp', [
  body('mobile').isMobilePhone('en-IN').withMessage('Invalid mobile number')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { mobile } = req.body;
    const db = getDb();
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store OTP
    db.run(
      'INSERT INTO otps (mobile, otp, expires_at) VALUES (?, ?, ?)',
      [mobile, otp, expiresAt.toISOString()],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to send OTP' });
        }
        
        // In production, send SMS here
        console.log(`OTP for ${mobile}: ${otp}`);
        
        res.json({ 
          message: 'OTP sent successfully',
          otp: otp // Remove this in production
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Verify OTP and Register
router.post('/register', [
  body('mobile').isMobilePhone('en-IN'),
  body('otp').isLength({ min: 6, max: 6 }),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { mobile, otp, password } = req.body;
    const db = getDb();

    // Verify OTP
    db.get(
      'SELECT * FROM otps WHERE mobile = ? AND otp = ? AND used = 0 AND expires_at > datetime("now") ORDER BY created_at DESC LIMIT 1',
      [mobile, otp],
      async (err, otpRecord) => {
        if (err || !otpRecord) {
          return res.status(400).json({ error: 'Invalid or expired OTP' });
        }

        // Check if user already exists
        db.get('SELECT * FROM users WHERE mobile = ?', [mobile], async (err, user) => {
          if (user) {
            return res.status(400).json({ error: 'User already exists' });
          }

          // Hash password
          const hashedPassword = await bcrypt.hash(password, 10);

          // Create user
          db.run(
            'INSERT INTO users (mobile, password, role, is_verified) VALUES (?, ?, ?, ?)',
            [mobile, hashedPassword, 'customer', 1],
            function(err) {
              if (err) {
                return res.status(500).json({ error: 'Registration failed' });
              }

              // Mark OTP as used
              db.run('UPDATE otps SET used = 1 WHERE id = ?', [otpRecord.id]);

              // Generate token
              const token = jwt.sign(
                { id: this.lastID, mobile, role: 'customer' },
                JWT_SECRET,
                { expiresIn: '30d' }
              );

              res.json({
                message: 'Registration successful',
                token,
                user: { id: this.lastID, mobile, role: 'customer' }
              });
            }
          );
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post('/login', [
  body('mobile').isMobilePhone('en-IN'),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { mobile, password } = req.body;
    const db = getDb();

    db.get('SELECT * FROM users WHERE mobile = ?', [mobile], async (err, user) => {
      if (err || !user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: user.id, mobile: user.mobile, role: user.role },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      res.json({
        token,
        user: {
          id: user.id,
          mobile: user.mobile,
          role: user.role
        }
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Forgot Password - Send OTP
router.post('/forgot-password', [
  body('mobile').isMobilePhone('en-IN')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { mobile } = req.body;
    const db = getDb();

    // Check if user exists
    db.get('SELECT * FROM users WHERE mobile = ?', [mobile], (err, user) => {
      if (err || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const otp = generateOTP();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      db.run(
        'INSERT INTO otps (mobile, otp, expires_at) VALUES (?, ?, ?)',
        [mobile, otp, expiresAt.toISOString()],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to send OTP' });
          }

          console.log(`Reset OTP for ${mobile}: ${otp}`);
          
          res.json({ 
            message: 'OTP sent successfully',
            otp: otp // Remove in production
          });
        }
      );
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reset Password
router.post('/reset-password', [
  body('mobile').isMobilePhone('en-IN'),
  body('otp').isLength({ min: 6, max: 6 }),
  body('password').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { mobile, otp, password } = req.body;
    const db = getDb();

    // Verify OTP
    db.get(
      'SELECT * FROM otps WHERE mobile = ? AND otp = ? AND used = 0 AND expires_at > datetime("now") ORDER BY created_at DESC LIMIT 1',
      [mobile, otp],
      async (err, otpRecord) => {
        if (err || !otpRecord) {
          return res.status(400).json({ error: 'Invalid or expired OTP' });
        }

        // Update password
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(
          'UPDATE users SET password = ? WHERE mobile = ?',
          [hashedPassword, mobile],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to reset password' });
            }

            // Mark OTP as used
            db.run('UPDATE otps SET used = 1 WHERE id = ?', [otpRecord.id]);

            res.json({ message: 'Password reset successful' });
          }
        );
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get('/me', authenticate, (req, res) => {
  const db = getDb();
  db.get('SELECT id, mobile, role, created_at FROM users WHERE id = ?', [req.user.id], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  });
});

module.exports = router;

