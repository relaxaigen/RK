/**
 * Migration script to fix serial_number NOT NULL constraint
 * This script recreates the warranties table to allow NULL serial_number
 * 
 * WARNING: This will recreate the table. Make sure to backup your database first!
 * 
 * Usage: node scripts/migrate-warranties.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'database.sqlite');

if (!fs.existsSync(dbPath)) {
  console.log('Database file not found. Nothing to migrate.');
  process.exit(0);
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }
  console.log('Connected to database');
});

db.serialize(() => {
  // Create backup table
  console.log('Creating backup table...');
  db.run(`CREATE TABLE IF NOT EXISTS warranties_backup AS SELECT * FROM warranties`, (err) => {
    if (err) {
      console.error('Error creating backup:', err);
      db.close();
      process.exit(1);
    }
    console.log('Backup created successfully');
  });

  // Get all data
  db.all(`SELECT * FROM warranties`, (err, rows) => {
    if (err) {
      console.error('Error reading warranties:', err);
      db.close();
      process.exit(1);
    }

    console.log(`Found ${rows.length} warranty records`);

    // Drop old table
    console.log('Dropping old table...');
    db.run(`DROP TABLE IF EXISTS warranties`, (err) => {
      if (err) {
        console.error('Error dropping table:', err);
        db.close();
        process.exit(1);
      }

      // Create new table with nullable serial_number
      console.log('Creating new table...');
      db.run(`CREATE TABLE warranties (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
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
      )`, (err) => {
        if (err) {
          console.error('Error creating new table:', err);
          db.close();
          process.exit(1);
        }

        // Restore data
        console.log('Restoring data...');
        const stmt = db.prepare(`INSERT INTO warranties (
          id, user_id, serial_number, product_image, product_cost, warranty_duration, 
          payment_amount, start_date, end_date, is_extended, extension_months, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

        let restored = 0;
        rows.forEach((row) => {
          stmt.run([
            row.id,
            row.user_id,
            row.serial_number || null,
            row.product_image,
            row.product_cost || null,
            row.warranty_duration || 3,
            row.payment_amount || null,
            row.start_date,
            row.end_date,
            row.is_extended || 0,
            row.extension_months || 0,
            row.status || 'active',
            row.created_at
          ], (err) => {
            if (err) {
              console.error('Error restoring row:', err);
            } else {
              restored++;
            }
          });
        });

        stmt.finalize((err) => {
          if (err) {
            console.error('Error finalizing statement:', err);
          } else {
            console.log(`Successfully restored ${restored} warranty records`);
            console.log('Migration completed successfully!');
            console.log('You can now delete warranties_backup table if everything looks good.');
          }
          db.close();
        });
      });
    });
  });
});

