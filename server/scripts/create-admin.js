const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const { init, getDb } = require('../config/database');

const mobile = process.argv[2] || '9999999999';
const password = process.argv[3] || 'admin123';

if (!mobile || !password) {
  console.error('Usage: node create-admin.js <mobile> <password>');
  process.exit(1);
}

// Initialize database first
init()
  .then(() => {
    // Hash password
    return new Promise((resolve, reject) => {
      bcrypt.hash(password, 10, (err, hashedPassword) => {
        if (err) {
          reject(err);
        } else {
          resolve(hashedPassword);
        }
      });
    });
  })
  .then((hashedPassword) => {
    const db = getDb();
    
    // Check if admin already exists
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE mobile = ? AND role = ?', [mobile, 'admin'], (err, existing) => {
        if (err) {
          reject(err);
          return;
        }
        
        if (existing) {
          // Update existing admin
          db.run(
            'UPDATE users SET password = ? WHERE mobile = ? AND role = ?',
            [hashedPassword, mobile, 'admin'],
            function(err) {
              if (err) {
                reject(err);
              } else {
                resolve({ updated: true, userId: existing.id });
              }
            }
          );
        } else {
          // Create new admin
          db.run(
            'INSERT INTO users (mobile, password, role, is_verified) VALUES (?, ?, ?, ?)',
            [mobile, hashedPassword, 'admin', 1],
            function(err) {
              if (err) {
                reject(err);
              } else {
                resolve({ updated: false, userId: this.lastID });
              }
            }
          );
        }
      });
    });
  })
  .then((result) => {
    console.log(`\n✅ Admin user ${result.updated ? 'updated' : 'created'} successfully!`);
    console.log(`📱 Mobile: ${mobile}`);
    console.log(`🔑 Password: ${password}`);
    console.log(`🆔 User ID: ${result.userId}`);
    console.log(`\nYou can now login with these credentials.\n`);
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  });

