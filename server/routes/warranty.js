const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticate, requireCustomer } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'products');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get user dashboard
router.get('/dashboard', authenticate, requireCustomer, (req, res) => {
  const db = getDb();
  const userId = req.user.id;

  // Get all warranties for user
  db.all(
    `SELECT w.*, 
     (SELECT COUNT(*) FROM claims WHERE warranty_id = w.id) as claim_count,
     (SELECT status FROM claims WHERE warranty_id = w.id ORDER BY created_at DESC LIMIT 1) as latest_claim_status
     FROM warranties w 
     WHERE w.user_id = ? 
     ORDER BY w.created_at DESC`,
    [userId],
    (err, warranties) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch warranties' });
      }

      const now = new Date();
      const dashboardData = warranties.map(w => {
        const endDate = new Date(w.end_date);
        const isExpired = endDate < now;
        const remainingDays = isExpired ? 0 : Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));
        
        return {
          id: w.id,
          serialNumber: w.serial_number,
          productImage: w.product_image,
          startDate: w.start_date,
          endDate: w.end_date,
          status: isExpired ? 'expired' : w.status,
          remainingDays,
          isExtended: w.is_extended === 1,
          extensionMonths: w.extension_months,
          claimCount: w.claim_count,
          latestClaimStatus: w.latest_claim_status || 'none'
        };
      });

      res.json({ warranties: dashboardData });
    }
  );
});

// Activate warranty
router.post('/activate', authenticate, requireCustomer, upload.single('productImage'), [
  body('productCost').isFloat({ min: 0.01 }).withMessage('Product cost must be a positive number'),
  body('warrantyDuration').isInt({ min: 1, max: 3 }).withMessage('Warranty duration must be 1, 2, or 3 months')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Product image is required' });
    }

    const { productCost, warrantyDuration } = req.body;
    const userId = req.user.id;
    const db = getDb();
    const productImage = `/uploads/products/${req.file.filename}`;

    // Calculate payment amount (70% of product cost)
    const cost = parseFloat(productCost);
    const paymentAmount = cost * 0.7;
    const duration = parseInt(warrantyDuration);

    // Calculate dates based on warranty duration
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + duration);

    // Generate unique order ID
    const orderId = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Get UPI ID from environment or use default
    const upiId = process.env.UPI_ID || 'merchant@upi';
    const merchantName = process.env.MERCHANT_NAME || 'Warranty Service';

    // Generate UPI payment URL
    const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchantName)}&am=${paymentAmount.toFixed(2)}&cu=INR&tn=Warranty%20Activation%20Payment`;

    // Generate QR code as base64
    let qrCodeBase64;
    try {
      qrCodeBase64 = await QRCode.toDataURL(upiUrl, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        quality: 0.92,
        margin: 1,
        width: 300
      });
    } catch (qrError) {
      console.error('Error generating QR code:', qrError);
      return res.status(500).json({ error: 'Failed to generate payment QR code' });
    }

    // Create warranty
    db.run(
      `INSERT INTO warranties (user_id, order_id, serial_number, product_image, product_cost, warranty_duration, payment_amount, start_date, end_date, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, orderId, null, productImage, cost, duration, paymentAmount, startDate.toISOString(), endDate.toISOString(), 'pending'],
      function(err) {
        if (err) {
          console.error('Database error:', err);
          // Check if it's a NOT NULL constraint error on serial_number
          if (err.code === 'SQLITE_CONSTRAINT' && err.message.includes('serial_number')) {
            return res.status(500).json({ 
              error: 'Database schema needs to be updated. Please contact administrator or delete database.sqlite to recreate it.' 
            });
          }
          return res.status(500).json({ error: 'Failed to activate warranty' });
        }

        const warrantyId = this.lastID;

        // Award credits to admin after payment is confirmed (for now, we'll keep the structure)
        // Note: Credits should be awarded only after payment confirmation
        // This will be handled separately when payment verification is implemented

        res.json({
          message: 'Warranty activation initiated. Please complete the payment.',
          warranty: {
            id: warrantyId,
            orderId: orderId,
            productImage,
            productCost: cost,
            warrantyDuration: duration,
            paymentAmount: paymentAmount,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            status: 'pending'
          },
          upiQRCode: qrCodeBase64,
          paymentAmount: paymentAmount
        });
      }
    );
  } catch (error) {
    console.error('Error in warranty activation:', error);
    res.status(500).json({ error: error.message });
  }
});

// Activate warranty (change status from pending to active)
router.put('/:id/activate', authenticate, requireCustomer, (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const db = getDb();

  db.get('SELECT * FROM warranties WHERE id = ? AND user_id = ?', [id, userId], (err, warranty) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!warranty) {
      return res.status(404).json({ error: 'Warranty not found' });
    }

    if (warranty.status !== 'pending') {
      return res.status(400).json({ error: 'Warranty is already activated or cannot be activated' });
    }

    db.run(
      'UPDATE warranties SET status = ? WHERE id = ? AND user_id = ?',
      ['active', id, userId],
      function(updateErr) {
        if (updateErr) {
          return res.status(500).json({ error: 'Failed to activate warranty' });
        }

        // Award credits to admin
        db.get('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin'], (err, admin) => {
          if (!err && admin) {
            db.run(
              'INSERT INTO credits (admin_id, amount, type, reason, reference_id) VALUES (?, ?, ?, ?, ?)',
              [admin.id, 9, 'credit', 'warranty_activation', id],
              () => {
                db.get('SELECT * FROM credit_balance WHERE admin_id = ?', [admin.id], (err, existing) => {
                  if (existing) {
                    db.run(
                      'UPDATE credit_balance SET balance = balance + 9, updated_at = CURRENT_TIMESTAMP WHERE admin_id = ?',
                      [admin.id]
                    );
                  } else {
                    db.run(
                      'INSERT INTO credit_balance (admin_id, balance) VALUES (?, 9)',
                      [admin.id]
                    );
                  }
                });
              }
            );
          }
        });

        res.json({
          message: 'Warranty activated successfully',
          warranty: {
            id: warranty.id,
            status: 'active'
          }
        });
      }
    );
  });
});

// Note: Warranty extension now requires payment proof and admin approval
// See /api/extension routes for extension requests

// Get warranty details
router.get('/:id', authenticate, requireCustomer, (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const db = getDb();

  db.get(
    `SELECT w.*, 
     (SELECT COUNT(*) FROM claims WHERE warranty_id = w.id) as claim_count
     FROM warranties w 
     WHERE w.id = ? AND w.user_id = ?`,
    [id, userId],
    (err, warranty) => {
      if (err || !warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      const now = new Date();
      const endDate = new Date(warranty.end_date);
      const isExpired = endDate < now;
      const remainingDays = isExpired ? 0 : Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

      res.json({
        warranty: {
          ...warranty,
          status: isExpired ? 'expired' : warranty.status,
          remainingDays,
          isExtended: warranty.is_extended === 1
        }
      });
    }
  );
});

module.exports = router;

