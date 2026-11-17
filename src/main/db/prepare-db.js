/**
 * Prepare Database for Distribution
 * 
 * This script checkpoints the WAL file back into the main database
 * so it can be safely copied without losing data.
 * 
 * Run this before copying app.db:
 * node db/prepare-db.js
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'app.db');


try {
  const db = new Database(dbPath);
  
  // Show current tables
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  console.log('Tables in database:', tables.map(t => t.name));
  
  // Checkpoint WAL to main database file
  console.log('Checkpointing WAL...');
  db.pragma('wal_checkpoint(FULL)');
  console.log('WAL checkpoint complete');
  
  // Disable WAL temporarily to consolidate everything
  db.pragma('journal_mode = DELETE');
  console.log('Journal mode set to DELETE');
  
  // Re-enable WAL
  db.pragma('journal_mode = WAL');
  console.log('Journal mode set back to WAL');
  
  // Remove task_id column from DriverPayments table (migration for UI changes)
  console.log('Checking for task_id column in DriverPayments table...');
  try {
    const columns = db.prepare("PRAGMA table_info('DriverPayments ')").all();
    const hasTaskId = columns.some(col => col.name === 'task_id');

    if (hasTaskId) {
      console.log('Removing task_id column from DriverPayments table...');
      // Create a backup table without task_id column
      db.prepare(`
        CREATE TABLE IF NOT EXISTS "DriverPayments_backup" AS
        SELECT id, weeklymissions_id, driver_id, payment_type, date, amount, "description ", created_at, updated_at
        FROM "DriverPayments "
      `).run();

      // Drop the old table
      db.prepare('DROP TABLE "DriverPayments "').run();

      // Recreate the table without task_id
      db.prepare(`
        CREATE TABLE "DriverPayments " (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "weeklymissions_id" INTEGER NOT NULL,
          "driver_id" INTEGER NOT NULL,
          "payment_type" TEXT NOT NULL,
          "date" DATE NOT NULL,
          "amount" NUMERIC NOT NULL,
          "description " TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          FOREIGN KEY("driver_id") REFERENCES "Drivers"("id")
        )
      `).run();

      // Copy data from backup (excluding task_id)
      db.prepare(`
        INSERT INTO "DriverPayments " (id, weeklymissions_id, driver_id, payment_type, date, amount, "description ", created_at, updated_at)
        SELECT id, weeklymissions_id, driver_id, payment_type, date, amount, "description ", created_at, updated_at
        FROM "DriverPayments_backup"
      `).run();

      // Clean up backup table
      db.prepare('DROP TABLE "DriverPayments_backup"').run();

      console.log('✅ Successfully removed task_id column from DriverPayments table');
    } else {
      console.log('✅ task_id column not found in DriverPayments table (already removed)');
    }
  } catch (error) {
    console.log('Note: Could not remove task_id column (might not exist or already removed):', error.message);
  }
  
  db.close();
  
  console.log('\n✅ Database is ready to be copied!');
  console.log('The app.db file now contains all data and can be safely copied.');
  
} catch (error) {
  console.error('Error preparing database:', error);
  process.exit(1);
}

