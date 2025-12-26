const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../config/database');
const { authenticate, requireCustomer, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Configure multer for payment proof uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'payments');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'payment-' + uniqueSuffix + path.extname(file.originalname));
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

// Request warranty extension (Customer)
router.post('/request', authenticate, requireCustomer, upload.single('paymentProof'), [
  body('warrantyId').isInt().withMessage('Valid warranty ID is required'),
  body('months').isIn([1, 2, 3]).withMessage('Extension must be 1, 2, or 3 months')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Payment proof is required' });
    }

    const { warrantyId, months } = req.body;
    const userId = req.user.id;
    const db = getDb();
    const paymentProof = `/uploads/payments/${req.file.filename}`;
    const amount = 99; // Fixed amount per extension

    // Check if warranty exists and belongs to user
    db.get('SELECT * FROM warranties WHERE id = ? AND user_id = ?', [warrantyId, userId], (err, warranty) => {
      if (err || !warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      const now = new Date();
      const endDate = new Date(warranty.end_date);
      
      // Check if warranty is still active
      if (endDate < now) {
        return res.status(400).json({ error: 'Cannot extend expired warranty' });
      }

      // Check if there's already a pending extension request
      db.get(
        'SELECT * FROM extension_requests WHERE warranty_id = ? AND status = ?',
        [warrantyId, 'pending'],
        (err, existing) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          if (existing) {
            return res.status(400).json({ error: 'Extension request already pending' });
          }

          // Create extension request
          db.run(
            `INSERT INTO extension_requests (warranty_id, user_id, months, amount, payment_proof, status) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [warrantyId, userId, months, amount, paymentProof, 'pending'],
            function(err) {
              if (err) {
                return res.status(500).json({ error: 'Failed to submit extension request' });
              }

              res.json({
                message: 'Extension request submitted successfully. Waiting for admin approval.',
                request: {
                  id: this.lastID,
                  warrantyId,
                  months,
                  amount,
                  status: 'pending'
                }
              });
            }
          );
        }
      );
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's extension requests (Customer)
router.get('/my-requests', authenticate, requireCustomer, (req, res) => {
  const userId = req.user.id;
  const db = getDb();

  db.all(
    `SELECT er.*, w.serial_number, w.end_date as warranty_end_date
     FROM extension_requests er
     JOIN warranties w ON er.warranty_id = w.id
     WHERE er.user_id = ?
     ORDER BY er.created_at DESC`,
    [userId],
    (err, requests) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch extension requests' });
      }

      res.json({ requests });
    }
  );
});

// Get all extension requests (Admin)
router.get('/all', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const { status } = req.query;

  let query = `
    SELECT er.*, w.serial_number, u.mobile as user_mobile
    FROM extension_requests er
    JOIN warranties w ON er.warranty_id = w.id
    JOIN users u ON er.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    query += ' AND er.status = ?';
    params.push(status);
  }

  query += ' ORDER BY er.created_at DESC';

  db.all(query, params, (err, requests) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch extension requests' });
    }

    res.json({ requests });
  });
});

// Approve extension request (Admin)
router.post('/:id/approve', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  // Get extension request
  db.get('SELECT * FROM extension_requests WHERE id = ?', [id], (err, request) => {
    if (err || !request) {
      return res.status(404).json({ error: 'Extension request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is already processed' });
    }

    // Get warranty
    db.get('SELECT * FROM warranties WHERE id = ?', [request.warranty_id], (err, warranty) => {
      if (err || !warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      // Calculate new end date
      const endDate = new Date(warranty.end_date);
      const newEndDate = new Date(endDate);
      newEndDate.setMonth(newEndDate.getMonth() + parseInt(request.months));

      // Update warranty
      db.run(
        'UPDATE warranties SET end_date = ?, is_extended = 1, extension_months = extension_months + ? WHERE id = ?',
        [newEndDate.toISOString(), request.months, request.warranty_id],
        (err) => {
          if (err) {
            return res.status(500).json({ error: 'Failed to extend warranty' });
          }

          // Update extension request status
          db.run(
            'UPDATE extension_requests SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            ['approved', req.body.notes || null, id],
            (err) => {
              if (err) {
                return res.status(500).json({ error: 'Failed to update request status' });
              }

              res.json({ message: 'Extension request approved successfully' });
            }
          );
        }
      );
    });
  });
});

// Reject extension request (Admin)
router.post('/:id/reject', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  // Get extension request
  db.get('SELECT * FROM extension_requests WHERE id = ?', [id], (err, request) => {
    if (err || !request) {
      return res.status(404).json({ error: 'Extension request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request is already processed' });
    }

    // Update extension request status
    db.run(
      'UPDATE extension_requests SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['rejected', req.body.notes || null, id],
      (err) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to reject request' });
        }

        res.json({ message: 'Extension request rejected' });
      }
    );
  });
});

module.exports = router;

