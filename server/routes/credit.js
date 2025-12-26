const express = require('express');
const { getDb } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get credit balance
router.get('/balance', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const adminId = req.user.id;

  db.get('SELECT balance FROM credit_balance WHERE admin_id = ?', [adminId], (err, result) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch balance' });
    }

    res.json({ balance: result ? result.balance : 0 });
  });
});

// Get credit ledger
router.get('/ledger', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const adminId = req.user.id;

  db.all(
    `SELECT * FROM credits 
     WHERE admin_id = ? 
     ORDER BY created_at DESC`,
    [adminId],
    (err, credits) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch ledger' });
      }

      const ledger = credits.map(credit => ({
        id: credit.id,
        amount: credit.amount,
        type: credit.type,
        reason: credit.reason,
        referenceId: credit.reference_id,
        date: credit.created_at
      }));

      res.json({ ledger });
    }
  );
});

module.exports = router;

