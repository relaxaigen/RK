const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticate, requireCustomer } = require('../middleware/auth');

const router = express.Router();

// Configure multer for claim uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadDir;
    if (file.fieldname === 'productImage') {
      uploadDir = path.join(__dirname, '..', 'uploads', 'claims', 'images');
    } else if (file.fieldname === 'upiQR') {
      uploadDir = path.join(__dirname, '..', 'uploads', 'claims', 'upi');
    } else {
      uploadDir = path.join(__dirname, '..', 'uploads', 'claims');
    }
    
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB for images
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'productImage' || file.fieldname === 'upiQR') {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed'));
      }
    } else {
      cb(new Error('Invalid file field'));
    }
  }
});

// Submit claim
router.post('/submit', authenticate, requireCustomer, 
  upload.fields([
    { name: 'productImage', maxCount: 1 },
    { name: 'upiQR', maxCount: 1 }
  ]), [
  body('warrantyId').isInt().withMessage('Valid warranty ID is required')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { warrantyId } = req.body;
    const userId = req.user.id;
    const db = getDb();

    // Check required files
    if (!req.files || !req.files.productImage || !req.files.productImage[0]) {
      return res.status(400).json({ error: 'Product image is required' });
    }

    if (!req.files.upiQR || !req.files.upiQR[0]) {
      return res.status(400).json({ error: 'UPI QR code image is required' });
    }

    // Check if warranty exists and belongs to user
    db.get('SELECT * FROM warranties WHERE id = ? AND user_id = ?', [warrantyId, userId], (err, warranty) => {
      if (err || !warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      // Check if warranty is still active
      const now = new Date();
      const endDate = new Date(warranty.end_date);
      if (endDate < now) {
        return res.status(400).json({ error: 'Cannot submit claim for expired warranty' });
      }

      // Check if claim already exists for this warranty
      db.get('SELECT * FROM claims WHERE warranty_id = ?', [warrantyId], (err, existingClaim) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }
        if (existingClaim) {
          return res.status(400).json({ error: 'Claim already submitted for this warranty' });
        }

        const productImage = `/uploads/claims/images/${req.files.productImage[0].filename}`;
        const upiQR = `/uploads/claims/upi/${req.files.upiQR[0].filename}`;

        // Create claim
        db.run(
          `INSERT INTO claims (warranty_id, user_id, product_image, upi_qr, status) 
           VALUES (?, ?, ?, ?, ?)`,
          [warrantyId, userId, productImage, upiQR, 'pending'],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to submit claim' });
            }

            res.json({
              message: 'Claim submitted successfully',
              claim: {
                id: this.lastID,
                warrantyId,
                status: 'pending'
              }
            });
          }
        );
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user claims
router.get('/my-claims', authenticate, requireCustomer, (req, res) => {
  const userId = req.user.id;
  const db = getDb();

  db.all(
    `SELECT c.*, w.serial_number, w.end_date as warranty_end_date
     FROM claims c
     JOIN warranties w ON c.warranty_id = w.id
     WHERE c.user_id = ?
     ORDER BY c.created_at DESC`,
    [userId],
    (err, claims) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch claims' });
      }

      res.json({ claims });
    }
  );
});

// Get claim details
router.get('/:id', authenticate, requireCustomer, (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const db = getDb();

  db.get(
    `SELECT c.*, w.serial_number, w.end_date as warranty_end_date
     FROM claims c
     JOIN warranties w ON c.warranty_id = w.id
     WHERE c.id = ? AND c.user_id = ?`,
    [id, userId],
    (err, claim) => {
      if (err || !claim) {
        return res.status(404).json({ error: 'Claim not found' });
      }

      res.json({ claim });
    }
  );
});

module.exports = router;

