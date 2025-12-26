const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'database.sqlite');
let db = null;

const init = () => {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      console.log('Connected to SQLite database');
      createTables().then(resolve).catch(reject);
    });
  });
};

const createTables = () => {
  return new Promise((resolve, reject) => {
    let errorOccurred = false;
    
    db.serialize(() => {
      // Users table
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mobile TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer',
        is_verified INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // OTP table
      db.run(`CREATE TABLE IF NOT EXISTS otps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mobile TEXT NOT NULL,
        otp TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Warranties table
      db.run(`CREATE TABLE IF NOT EXISTS warranties (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        order_id TEXT UNIQUE,
        serial_number TEXT,
        product_image TEXT,
        product_cost REAL,
        warranty_duration INTEGER DEFAULT 3,
        payment_amount REAL,
        start_date DATETIME NOT NULL,
        end_date DATETIME NOT NULL,
        is_extended INTEGER DEFAULT 0,
        extension_months INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      // Add new columns if they don't exist (migration)
      db.run(`ALTER TABLE warranties ADD COLUMN order_id TEXT`, () => {});
      db.run(`ALTER TABLE warranties ADD COLUMN product_cost REAL`, () => {});
      db.run(`ALTER TABLE warranties ADD COLUMN warranty_duration INTEGER DEFAULT 3`, () => {});
      db.run(`ALTER TABLE warranties ADD COLUMN payment_amount REAL`, () => {});

      // Migration: Handle serial_number NOT NULL constraint for existing databases
      // Check if serial_number column exists and has NOT NULL constraint
      db.all(`PRAGMA table_info(warranties)`, (err, columns) => {
        if (!err && columns) {
          const serialNumberCol = columns.find(col => col.name === 'serial_number');
          // If serial_number exists and is NOT NULL, we need to handle it
          // SQLite doesn't support ALTER COLUMN, so we'll handle NULL inserts in the application
          // The INSERT statement will explicitly set serial_number to NULL
        }
      });

      // Claims table
      db.run(`CREATE TABLE IF NOT EXISTS claims (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        warranty_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        product_image TEXT,
        video_proof TEXT,
        upi_id TEXT,
        upi_qr TEXT,
        status TEXT DEFAULT 'pending',
        admin_notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (warranty_id) REFERENCES warranties(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      // Credits table
      db.run(`CREATE TABLE IF NOT EXISTS credits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL,
        amount INTEGER NOT NULL,
        type TEXT NOT NULL,
        reason TEXT NOT NULL,
        reference_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES users(id)
      )`);

      // Credit balance cache
      db.run(`CREATE TABLE IF NOT EXISTS credit_balance (
        admin_id INTEGER PRIMARY KEY,
        balance INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES users(id)
      )`);

      // Extension requests table
      db.run(`CREATE TABLE IF NOT EXISTS extension_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        warranty_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        months INTEGER NOT NULL,
        amount INTEGER NOT NULL DEFAULT 99,
        payment_proof TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        admin_notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (warranty_id) REFERENCES warranties(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      // Create indexes
      db.run(`CREATE INDEX IF NOT EXISTS idx_warranty_user ON warranties(user_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_warranty_status ON warranties(status)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_claim_warranty ON claims(warranty_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_claim_status ON claims(status)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_credit_admin ON credits(admin_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_extension_warranty ON extension_requests(warranty_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_extension_status ON extension_requests(status)`, (err) => {
        if (err) {
          console.error('Error creating index:', err);
          if (!errorOccurred) {
            errorOccurred = true;
            reject(err);
          }
        } else {
          console.log('Database tables created successfully');
          resolve();
        }
      });
    });
  });
};

const getDb = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

module.exports = { init, getDb };

