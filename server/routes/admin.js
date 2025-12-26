const express = require('express');
const { getDb } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Admin Dashboard Stats
router.get('/dashboard', authenticate, requireAdmin, (req, res) => {
  const db = getDb();

  const stats = {};

  // Total registered users
  db.get('SELECT COUNT(*) as count FROM users WHERE role = ?', ['customer'], (err, result) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    stats.totalUsers = result.count;

    // Active warranties
    db.get(
      `SELECT COUNT(*) as count FROM warranties 
       WHERE status = 'active' AND end_date > datetime('now')`,
      [],
      (err, result) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        stats.activeWarranties = result.count;

        // Expired warranties
        db.get(
          `SELECT COUNT(*) as count FROM warranties 
           WHERE end_date < datetime('now')`,
          [],
          (err, result) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            stats.expiredWarranties = result.count;

            // Pending claims
            db.get(
              "SELECT COUNT(*) as count FROM claims WHERE status = 'pending'",
              [],
              (err, result) => {
                if (err) return res.status(500).json({ error: 'Database error' });
                stats.pendingClaims = result.count;

                // Approved claims
                db.get(
                  "SELECT COUNT(*) as count FROM claims WHERE status = 'approved'",
                  [],
                  (err, result) => {
                    if (err) return res.status(500).json({ error: 'Database error' });
                    stats.approvedClaims = result.count;

                    // Pending extension requests
                    db.get(
                      "SELECT COUNT(*) as count FROM extension_requests WHERE status = 'pending'",
                      [],
                      (err, result) => {
                        if (err) return res.status(500).json({ error: 'Database error' });
                        stats.pendingExtensions = result.count;

                        // Current credit balance
                        db.get(
                          'SELECT balance FROM credit_balance WHERE admin_id = ?',
                          [req.user.id],
                          (err, result) => {
                            if (err) return res.status(500).json({ error: 'Database error' });
                            stats.creditBalance = result ? result.balance : 0;

                            res.json({ stats });
                          }
                        );
                      }
                    );
                  }
                );
              }
            );
          }
        );
      }
    );
  });
});

// Get warranty details by order_id
router.get('/warranty/:orderId', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const { orderId } = req.params;

  db.get(
    `SELECT w.*, u.mobile as user_mobile, u.id as user_id
     FROM warranties w
     JOIN users u ON w.user_id = u.id
     WHERE w.order_id = ?`,
    [orderId],
    (err, warranty) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      if (!warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      const now = new Date();
      const endDate = new Date(warranty.end_date);
      const isExpired = endDate < now;

      res.json({
        warranty: {
          ...warranty,
          status: isExpired ? 'expired' : warranty.status,
          isExtended: warranty.is_extended === 1
        }
      });
    }
  );
});

// Get all warranties with filters
router.get('/warranties', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const { status, extended } = req.query;

  let query = `
    SELECT w.*, u.mobile as user_mobile
    FROM warranties w
    JOIN users u ON w.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (status === 'active') {
    query += " AND w.status = 'active' AND w.end_date > datetime('now')";
  } else if (status === 'expired') {
    query += " AND w.end_date < datetime('now')";
  }

  if (extended === 'true') {
    query += ' AND w.is_extended = 1';
  }

  query += ' ORDER BY w.created_at DESC';

  db.all(query, params, (err, warranties) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch warranties' });
    }

    const now = new Date();
    const formattedWarranties = warranties.map(w => {
      const endDate = new Date(w.end_date);
      const isExpired = endDate < now;
      return {
        ...w,
        status: isExpired ? 'expired' : w.status,
        isExtended: w.is_extended === 1
      };
    });

    res.json({ warranties: formattedWarranties });
  });
});

// Get warranty details
router.get('/warranties/:id', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  db.get(
    `SELECT w.*, u.mobile as user_mobile, u.id as user_id
     FROM warranties w
     JOIN users u ON w.user_id = u.id
     WHERE w.id = ?`,
    [id],
    (err, warranty) => {
      if (err || !warranty) {
        return res.status(404).json({ error: 'Warranty not found' });
      }

      const now = new Date();
      const endDate = new Date(warranty.end_date);
      const isExpired = endDate < now;

      res.json({
        warranty: {
          ...warranty,
          status: isExpired ? 'expired' : warranty.status,
          isExtended: warranty.is_extended === 1
        }
      });
    }
  );
});

// Get all claims
router.get('/claims', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const { status } = req.query;

  let query = `
    SELECT c.*, w.serial_number, u.mobile as user_mobile
    FROM claims c
    JOIN warranties w ON c.warranty_id = w.id
    JOIN users u ON c.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    query += ' AND c.status = ?';
    params.push(status);
  }

  query += ' ORDER BY c.created_at DESC';

  db.all(query, params, (err, claims) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch claims' });
    }

    res.json({ claims });
  });
});

// Get claim details
router.get('/claims/:id', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  db.get(
    `SELECT c.*, w.serial_number, w.end_date as warranty_end_date, u.mobile as user_mobile
     FROM claims c
     JOIN warranties w ON c.warranty_id = w.id
     JOIN users u ON c.user_id = u.id
     WHERE c.id = ?`,
    [id],
    (err, claim) => {
      if (err || !claim) {
        return res.status(404).json({ error: 'Claim not found' });
      }

      res.json({ claim });
    }
  );
});

// Approve claim
router.post('/claims/:id/approve', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  // Get claim details
  db.get('SELECT * FROM claims WHERE id = ?', [id], (err, claim) => {
    if (err || !claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    if (claim.status !== 'pending') {
      return res.status(400).json({ error: 'Claim is already processed' });
    }

    // Update claim status
    db.run(
      'UPDATE claims SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['approved', req.body.notes || null, id],
      (err) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to approve claim' });
        }

        // Deduct credits (only once per warranty)
        db.get('SELECT * FROM warranties WHERE id = ?', [claim.warranty_id], (err, warranty) => {
          if (!err && warranty) {
            // Check if credits were already deducted for this warranty
            db.get(
              'SELECT * FROM credits WHERE reference_id = ? AND reason = ? AND type = ?',
              [claim.warranty_id, 'claim_approved', 'debit'],
              (err, existingCredit) => {
                if (!err && !existingCredit) {
                  // Deduct credits
                  db.run(
                    'INSERT INTO credits (admin_id, amount, type, reason, reference_id) VALUES (?, ?, ?, ?, ?)',
                    [req.user.id, -9, 'debit', 'claim_approved', claim.warranty_id],
                    () => {
                      // Update balance
                      db.get('SELECT * FROM credit_balance WHERE admin_id = ?', [req.user.id], (err, existing) => {
                        if (existing) {
                          db.run(
                            'UPDATE credit_balance SET balance = balance - 9, updated_at = CURRENT_TIMESTAMP WHERE admin_id = ?',
                            [req.user.id]
                          );
                        } else {
                          db.run(
                            'INSERT INTO credit_balance (admin_id, balance) VALUES (?, -9)',
                            [req.user.id]
                          );
                        }
                      });
                    }
                  );
                }
              }
            );
          }
        });

        res.json({ message: 'Claim approved successfully' });
      }
    );
  });
});

// Reject claim
router.post('/claims/:id/reject', authenticate, requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = getDb();

  // Get claim details
  db.get('SELECT * FROM claims WHERE id = ?', [id], (err, claim) => {
    if (err || !claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    if (claim.status !== 'pending') {
      return res.status(400).json({ error: 'Claim is already processed' });
    }

    // Update claim status
    db.run(
      'UPDATE claims SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['rejected', req.body.notes || null, id],
      (err) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to reject claim' });
        }

        res.json({ message: 'Claim rejected successfully' });
      }
    );
  });
});

module.exports = router;

