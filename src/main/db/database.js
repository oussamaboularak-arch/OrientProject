const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

let db = null;

// Resolve the correct database path for dev and packaged builds
function resolveDatabasePath() {
  // In dev, use the db that lives next to this file
  if (!app.isPackaged) {
    return path.join(__dirname, 'app.db');
  }

  // In production, keep a writable copy in userData
  const userDataDir = app.getPath('userData');
  const targetDbPath = path.join(userDataDir, 'app.db');

  // If the DB doesn't exist yet, copy the template from resources
  if (!fs.existsSync(targetDbPath)) {
    try {
      const bundledDbPath = path.join(process.resourcesPath, 'app.db');
      if (fs.existsSync(bundledDbPath)) {
        fs.copyFileSync(bundledDbPath, targetDbPath);
        console.log('Copied bundled app.db to userData:', targetDbPath);
      } else {
        console.warn('Bundled app.db not found at', bundledDbPath, '- a new empty DB will be created.');
      }
    } catch (err) {
      console.error('Failed to copy bundled app.db to userData:', err);
    }
  }

  return targetDbPath;
}

// Initialize database - connects to existing / or creates new app.db
function initDatabase() {
  const dbPath = resolveDatabasePath();

  db = new Database(dbPath);
  
  // Set global db for other modules to access
  global.db = db;
  
  // Check if database has tables
  let tablesExist = false;
  try {
    const userTableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    tablesExist = userTableExists.length > 0;
  } catch (error) {
    console.error('Error checking tables:', error);
  }
  
  // Migrate TransportExpenses table if it has the wrong column name
  if (tablesExist) {
    try {
      // Clean up any leftover migration tables
      try {
        const leftoverTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TransportExpenses_new'").get();
        if (leftoverTable) {
          console.log('Cleaning up leftover TransportExpenses_new table...');
          db.exec('DROP TABLE IF EXISTS "TransportExpenses_new"');
        }
      } catch (error) {
        // Ignore errors during cleanup
      }
      
      // Check if TransportExpenses table exists
      const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TransportExpenses'").get();
      if (tableCheck) {
        const tableInfo = db.prepare("PRAGMA table_info(TransportExpenses)").all();
        const hasAmountWithoutSpace = tableInfo.some(col => col.name === 'amount');
        const hasOwnershipColumn = tableInfo.some(col => col.name === 'ownership');
        
        // Check all column names to see what we have
        const columnNames = tableInfo.map(col => col.name);
        console.log('TransportExpenses columns:', columnNames);
        
        // Migrate if amount column has issues OR if ownership column is missing
        if (!hasAmountWithoutSpace || !hasOwnershipColumn) {
          console.log('Migrating TransportExpenses table...');
          // Find the amount column (might have trailing space or other variation)
          const amountColumn = tableInfo.find(col => {
            const name = col.name.trim().toLowerCase();
            return name === 'amount' || name.includes('amount');
          });
          
          if (amountColumn) {
            const oldAmountCol = amountColumn.name;
            // Find the updated_at column (might be updated_ad due to typo)
            const updatedCol = tableInfo.find(col => {
              const name = col.name.trim().toLowerCase();
              return name.includes('updated');
            });
            const oldUpdatedCol = updatedCol ? updatedCol.name : 'updated_at';
            
            console.log(`Found amount column with name: "${oldAmountCol}", migrating...`);
            console.log(`Using updated column: "${oldUpdatedCol}"`);
            console.log(`Adding ownership column: ${!hasOwnershipColumn}`);
            
            // SQLite doesn't support RENAME COLUMN in older versions, so we need to recreate the table
            db.exec(`
              CREATE TABLE IF NOT EXISTS "TransportExpenses_new" (
                "id" INTEGER,
                "task_id" INTEGER NOT NULL,
                "date" DATE NOT NULL,
                "weight" REAL NOT NULL,
                "amount" REAL NOT NULL,
                "description" TEXT NOT NULL,
                "ownership" TEXT DEFAULT 'Company',
                "created_at" DATETIME,
                "updated_at" DATETIME,
                PRIMARY KEY("id" AUTOINCREMENT),
                FOREIGN KEY("task_id") REFERENCES "Tasks"("id")
              );
            `);
            
            // Copy data - use the actual column names from the old table (with quotes to handle spaces)
            // If ownership column doesn't exist, use default 'Company'
            if (hasOwnershipColumn) {
              db.exec(`
                INSERT INTO "TransportExpenses_new" (id, task_id, date, weight, amount, description, ownership, created_at, updated_at)
                SELECT id, task_id, date, weight, "${oldAmountCol}", description, ownership, created_at, "${oldUpdatedCol}"
                FROM "TransportExpenses";
              `);
            } else {
              db.exec(`
                INSERT INTO "TransportExpenses_new" (id, task_id, date, weight, amount, description, ownership, created_at, updated_at)
                SELECT id, task_id, date, weight, "${oldAmountCol}", description, 'Company', created_at, "${oldUpdatedCol}"
                FROM "TransportExpenses";
              `);
            }
            
            db.exec(`
              DROP TABLE "TransportExpenses";
              ALTER TABLE "TransportExpenses_new" RENAME TO "TransportExpenses";
            `);
            console.log('TransportExpenses table migrated successfully');
          } else {
            console.error('Could not find amount column in TransportExpenses table');
          }
        }
      }
    } catch (error) {
      console.error('Error migrating TransportExpenses table:', error);
    }
    
    // Create OperatingExpenses table if it doesn't exist (for existing databases)
    try {
      const operatingTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='OperatingExpenses'").get();
      if (!operatingTableCheck) {
        console.log('Creating OperatingExpenses table...');
        db.exec(`
          CREATE TABLE "OperatingExpenses" (
            "id" INTEGER NOT NULL,
            "date" DATE NOT NULL,
            "expense_type_id" INTEGER NOT NULL,
            "truck_id" INTEGER,
            "amount" REAL NOT NULL,
            "description" TEXT,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("expense_type_id") REFERENCES "ExpenseTypes"("id"),
            FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
          );
        `);
        console.log('OperatingExpenses table created successfully');
      }
    } catch (error) {
      console.error('Error creating OperatingExpenses table:', error);
    }
    
    // Migrate Drivers table to add truck_id column if needed
    try {
      const driversTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Drivers'").get();
      if (driversTableCheck) {
        const driversTableInfo = db.prepare("PRAGMA table_info(Drivers)").all();
        const hasTruckIdColumn = driversTableInfo.some(col => col.name === 'truck_id');
        
        if (!hasTruckIdColumn) {
          console.log('Adding truck_id column to Drivers table...');
          db.exec('ALTER TABLE Drivers ADD COLUMN truck_id INTEGER');
          console.log('Drivers table migrated successfully');
        }
      }
    } catch (error) {
      console.error('Error migrating Drivers table:', error);
    }
    
    // Migrate TransportExpenses table to add truck_id column if needed
    try {
      const expensesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TransportExpenses'").get();
      if (expensesTableCheck) {
        const expensesTableInfo = db.prepare("PRAGMA table_info(TransportExpenses)").all();
        const hasTruckIdColumn = expensesTableInfo.some(col => col.name === 'truck_id');
        
        if (!hasTruckIdColumn) {
          console.log('Adding truck_id column to TransportExpenses table...');
          db.exec('ALTER TABLE TransportExpenses ADD COLUMN truck_id INTEGER');
          console.log('TransportExpenses table migrated successfully');
        }
      }
    } catch (error) {
      console.error('Error migrating TransportExpenses table:', error);
    }
    
    // Insert default expense types if they don't exist
    try {
      const defaultExpenseTypes = [
        { type: 'Advance', category: 'Balance' },
        { type: 'Supplementary advance', category: 'Balance' },
        { type: 'Unused balance', category: 'Balance' },
        { type: 'Mission', category: 'Direct costs' },
        { type: 'Fuel', category: 'Direct costs' },
        { type: 'Overtime day', category: 'Direct costs' },
        { type: 'Tyre repair', category: 'Direct costs' },
        { type: 'Extra cost', category: 'Direct costs' },
        { type: 'Equipment', category: 'Direct costs' },
        { type: 'Oil Change', category: 'Truck-Related Expenses' },
        { type: 'Tires', category: 'Truck-Related Expenses' },
        { type: 'Repairs & Maintenance', category: 'Truck-Related Expenses' },
        { type: 'Spare Parts', category: 'Truck-Related Expenses' },
        { type: 'Vehicle Insurance', category: 'Truck-Related Expenses' },
        { type: 'Technical Inspection', category: 'Truck-Related Expenses' },
        { type: 'Salaries', category: 'Administrative Expenses' },
        { type: 'Social Security Contributions', category: 'Administrative Expenses' }
      ];
      
      for (const expenseTypeObj of defaultExpenseTypes) {
        const expenseType = expenseTypeObj.type;
        const category = expenseTypeObj.category || 'Direct costs';
        try {
          const existing = db.prepare('SELECT id FROM ExpenseTypes WHERE expense_type = ?').get(expenseType);
          if (!existing) {
            db.prepare(`
              INSERT INTO ExpenseTypes (expense_type, category, is_default, created_at, updated_at)
              VALUES (?, ?, 1, ?, ?)
            `).run(expenseType, category, new Date().toISOString(), new Date().toISOString());
          }
        } catch (error) {
          // Ignore duplicate insertion errors
          if (!error.message.includes('UNIQUE constraint')) {
            console.error(`Error inserting default expense type "${expenseType}":`, error);
          }
        }
      }
      console.log('Default expense types initialized successfully');
    } catch (error) {
      console.error('Error initializing default expense types:', error);
    }
    
    // Migrate ExpenseTypes table to add is_default/category columns if needed
    try {
      const expenseTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ExpenseTypes'").get();
      if (expenseTableCheck) {
        const expenseTableInfo = db.prepare("PRAGMA table_info(ExpenseTypes)").all();
        const hasIsDefaultColumn = expenseTableInfo.some(col => col.name === 'is_default');
        const hasCategoryColumn = expenseTableInfo.some(col => col.name === 'category');
        
        if (!hasIsDefaultColumn) {
          console.log('Adding is_default column to ExpenseTypes table...');
          db.exec('ALTER TABLE ExpenseTypes ADD COLUMN is_default INTEGER DEFAULT 0');
          
          // Mark existing default types
          const defaultExpenseTypes = ['Fuel', 'Advance', 'Bonus', 'Mission'];
          for (const expenseType of defaultExpenseTypes) {
            try {
              db.prepare('UPDATE ExpenseTypes SET is_default = 1 WHERE expense_type = ?').run(expenseType);
            } catch (e) {
              // Type might not exist yet
            }
          }
          console.log('ExpenseTypes table migrated successfully');
        }

        if (!hasCategoryColumn) {
          console.log('Adding category column to ExpenseTypes table...');
          db.exec("ALTER TABLE ExpenseTypes ADD COLUMN category TEXT DEFAULT 'Direct costs'");
          db.exec("UPDATE ExpenseTypes SET category = 'Direct costs' WHERE category IS NULL");
          console.log('ExpenseTypes category migration complete');
        } else {
          // Migrate existing categories to new category system
          console.log('Migrating ExpenseTypes categories to new system...');
          
          // Define category mappings
          const balanceTypes = ['Advance', 'Supplementary advance', 'Unused balance'];
          const truckRelatedTypes = ['Oil Change', 'Tires', 'Repairs & Maintenance', 'Spare Parts', 'Vehicle Insurance', 'Technical Inspection'];
          const administrativeTypes = ['Salaries', 'Social Security Contributions'];
          
          // Update Balance category types
          for (const type of balanceTypes) {
            try {
              db.prepare("UPDATE ExpenseTypes SET category = 'Balance' WHERE expense_type = ?").run(type);
            } catch (e) {
              // Type might not exist
            }
          }
          
          // Update Truck-Related Expenses category types
          for (const type of truckRelatedTypes) {
            try {
              db.prepare("UPDATE ExpenseTypes SET category = 'Truck-Related Expenses' WHERE expense_type = ?").run(type);
            } catch (e) {
              // Type might not exist
            }
          }
          
          // Update Administrative Expenses category types
          for (const type of administrativeTypes) {
            try {
              db.prepare("UPDATE ExpenseTypes SET category = 'Administrative Expenses' WHERE expense_type = ?").run(type);
            } catch (e) {
              // Type might not exist
            }
          }
          
          // Migrate all other categories to 'Direct costs' (except valid categories)
          try {
            db.exec(`
              UPDATE ExpenseTypes 
              SET category = 'Direct costs' 
              WHERE category IS NULL 
                 OR category NOT IN ('Balance', 'Direct costs', 'Truck-Related Expenses', 'Administrative Expenses')
            `);
            console.log('ExpenseTypes categories migrated successfully');
          } catch (error) {
            console.error('Error migrating ExpenseTypes categories:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error migrating ExpenseTypes table:', error);
    }
    
    // Create DriverFiles table if it doesn't exist
    try {
      const driverFilesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='DriverFiles'").get();
      if (!driverFilesTableCheck) {
        console.log('Creating DriverFiles table...');
        db.exec(`
          CREATE TABLE "DriverFiles" (
            "id" INTEGER NOT NULL,
            "driver_id" INTEGER NOT NULL,
            "file_name" TEXT NOT NULL,
            "file_path" TEXT NOT NULL,
            "file_size" INTEGER NOT NULL,
            "mime_type" TEXT NOT NULL,
            "upload_date" DATETIME NOT NULL,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("driver_id") REFERENCES "Drivers"("id") ON DELETE CASCADE
          );
        `);
        console.log('DriverFiles table created successfully');
      }
    } catch (error) {
      console.error('Error creating DriverFiles table:', error);
    }
    
    // Create TrailerFiles table if it doesn't exist
    try {
      const trailerFilesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TrailerFiles'").get();
      if (!trailerFilesTableCheck) {
        console.log('Creating TrailerFiles table...');
        db.exec(`
          CREATE TABLE "TrailerFiles" (
            "id" INTEGER NOT NULL,
            "trailer_id" INTEGER NOT NULL,
            "file_name" TEXT NOT NULL,
            "file_path" TEXT NOT NULL,
            "file_size" INTEGER NOT NULL,
            "mime_type" TEXT NOT NULL,
            "upload_date" DATETIME NOT NULL,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("trailer_id") REFERENCES "Trailers"("id") ON DELETE CASCADE
          );
        `);
        console.log('TrailerFiles table created successfully');
      }
    } catch (error) {
      console.error('Error creating TrailerFiles table:', error);
    }
    
    // Create Trailers table if it doesn't exist
    try {
      const trailersTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Trailers'").get();
      if (!trailersTableCheck) {
        console.log('Creating Trailers table...');
        db.exec(`
          CREATE TABLE "Trailers" (
            "id" INTEGER NOT NULL,
            "plate" TEXT NOT NULL UNIQUE,
            "model" TEXT,
            "scanner_expiration_date" DATE,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT)
          );
        `);
        console.log('Trailers table created successfully');
      }
    } catch (error) {
      console.error('Error creating Trailers table:', error);
    }
    
    // Migrate Trucks table to add new columns
    try {
      const trucksTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Trucks'").get();
      if (trucksTableCheck) {
        const trucksTableInfo = db.prepare("PRAGMA table_info(Trucks)").all();
        const columnNames = trucksTableInfo.map(col => col.name);
        
        // Add scanner_expiration_date if it doesn't exist
        if (!columnNames.includes('scanner_expiration_date')) {
          console.log('Adding scanner_expiration_date column to Trucks table...');
          db.exec('ALTER TABLE Trucks ADD COLUMN scanner_expiration_date DATE');
        }
        
        // Add first_aid_kit_expiration_date if it doesn't exist
        if (!columnNames.includes('first_aid_kit_expiration_date')) {
          console.log('Adding first_aid_kit_expiration_date column to Trucks table...');
          db.exec('ALTER TABLE Trucks ADD COLUMN first_aid_kit_expiration_date DATE');
        }
        
        // Add fire_extinguisher_expiration_date if it doesn't exist
        if (!columnNames.includes('fire_extinguisher_expiration_date')) {
          console.log('Adding fire_extinguisher_expiration_date column to Trucks table...');
          db.exec('ALTER TABLE Trucks ADD COLUMN fire_extinguisher_expiration_date DATE');
        }
        
        // Add trailer_id if it doesn't exist
        if (!columnNames.includes('trailer_id')) {
          console.log('Adding trailer_id column to Trucks table...');
          db.exec('ALTER TABLE Trucks ADD COLUMN trailer_id INTEGER');
          // Add foreign key constraint if Trailers table exists
          try {
            const trailersExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Trailers'").get();
            if (trailersExists) {
              // SQLite doesn't support adding foreign keys via ALTER TABLE, so we'll handle it in application logic
              console.log('trailer_id column added (foreign key handled in application)');
            }
          } catch (e) {
            console.log('Note: Trailers table may not exist yet');
          }
        }
      }
    } catch (error) {
      console.error('Error migrating Trucks table:', error);
    }
    
    // Create TruckFiles table if it doesn't exist
    try {
      const truckFilesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TruckFiles'").get();
      if (!truckFilesTableCheck) {
        console.log('Creating TruckFiles table...');
        db.exec(`
          CREATE TABLE "TruckFiles" (
            "id" INTEGER NOT NULL,
            "truck_id" INTEGER NOT NULL,
            "file_name" TEXT NOT NULL,
            "file_path" TEXT NOT NULL,
            "file_size" INTEGER NOT NULL,
            "mime_type" TEXT NOT NULL,
            "upload_date" DATETIME NOT NULL,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("truck_id") REFERENCES "Trucks"("id") ON DELETE CASCADE
          );
        `);
        console.log('TruckFiles table created successfully');
      }
    } catch (error) {
      console.error('Error creating TruckFiles table:', error);
    }
    
    // Create FuelExpenses table if it doesn't exist
    try {
      const fuelExpensesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='FuelExpenses'").get();
      if (!fuelExpensesTableCheck) {
        console.log('Creating FuelExpenses table...');
        db.exec(`
          CREATE TABLE "FuelExpenses" (
            "id" INTEGER NOT NULL,
            "payment_type" TEXT NOT NULL,
            "start_date" DATE NOT NULL,
            "end_date" DATE NOT NULL,
            "amount" REAL NOT NULL,
            "mileage" REAL NOT NULL,
            "fuel_quantity" REAL,
            "note" TEXT,
            "truck_id" INTEGER,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
          );
        `);
        console.log('FuelExpenses table created successfully');
      } else {
        // Migrate existing FuelExpenses table to add fuel_quantity if missing
        const fuelExpensesInfo = db.prepare("PRAGMA table_info(FuelExpenses)").all();
        const hasFuelQuantity = fuelExpensesInfo.some(col => col.name === 'fuel_quantity');
        if (!hasFuelQuantity) {
          console.log('Adding fuel_quantity column to FuelExpenses table...');
          db.exec('ALTER TABLE FuelExpenses ADD COLUMN fuel_quantity REAL');
          console.log('FuelExpenses fuel_quantity column added successfully');
        }
      }
    } catch (error) {
      console.error('Error creating/migrating FuelExpenses table:', error);
    }

    // Create TireStatus table if it doesn't exist
    try {
      const tireStatusTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TireStatus'").get();
      if (!tireStatusTableCheck) {
        console.log('Creating TireStatus table...');
        db.exec(`
          CREATE TABLE "TireStatus" (
            "id" INTEGER NOT NULL,
            "date" DATE NOT NULL,
            "truck_id" INTEGER,
            "tire" TEXT,
            "amount" REAL NOT NULL,
            "note" TEXT,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT),
            FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
          );
        `);
        console.log('TireStatus table created successfully');
      }
    } catch (error) {
      console.error('Error creating TireStatus table:', error);
    }

    // Create TireTypes table if it doesn't exist (managed under Settings > Tire Management)
    try {
      const tireTypesTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TireTypes'").get();
      if (!tireTypesTableCheck) {
        console.log('Creating TireTypes table...');
        db.exec(`
          CREATE TABLE "TireTypes" (
            "id" INTEGER NOT NULL,
            "tire_code" TEXT NOT NULL UNIQUE,
            "tire_name" TEXT NOT NULL,
            "created_at" DATETIME,
            "updated_at" DATETIME,
            PRIMARY KEY("id" AUTOINCREMENT)
          );
        `);
        console.log('TireTypes table created successfully');
      }
    } catch (error) {
      console.error('Error creating TireTypes table:', error);
    }
  }
  
  // Only create tables if database is empty
  if (!tablesExist) {
    try {
      // Create schema directly from app.db structure
      db.exec(`
        CREATE TABLE IF NOT EXISTS "UserActionLog" (
          "id" INTEGER NOT NULL,
          "user_id" INTEGER NOT NULL,
          "action_type" TEXT NOT NULL,
          "target_table" TEXT NOT NULL,
          "details" TEXT NOT NULL,
          "timestamp" DATETIME NOT NULL,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("user_id") REFERENCES "Users"("ID")
        );
        
        CREATE TABLE IF NOT EXISTS "Drivers" (
          "id" INTEGER NOT NULL,
          "driver_name" TEXT NOT NULL,
          "license_number" TEXT NOT NULL UNIQUE,
          "phone_number" TEXT NOT NULL,
          "truck_id" INTEGER,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY ("truck_id") REFERENCES "Trucks" ("id")
        );
        
        CREATE TABLE IF NOT EXISTS "Trucks" (
          "id" INTEGER NOT NULL,
          "truck_number" TEXT NOT NULL UNIQUE,
          "model" TEXT,
          "distance" REAL DEFAULT 0,
          "fuel_expenses" REAL DEFAULT 0,
          "status" TEXT DEFAULT 'Active',
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT)
        );
        
        CREATE TABLE IF NOT EXISTS "Users" (
          "ID" INTEGER NOT NULL,
          "username" TEXT NOT NULL,
          "password" TEXT NOT NULL,
          "role" TEXT NOT NULL,
          "isActive" BLOB NOT NULL,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("ID" AUTOINCREMENT)
        );
        
        CREATE TABLE IF NOT EXISTS "TransportExpenses" (
          "id" INTEGER,
          "task_id" INTEGER NOT NULL,
          "date" DATE NOT NULL,
          "weight" REAL NOT NULL,
          "amount" REAL NOT NULL,
          "description" TEXT NOT NULL,
          "ownership" TEXT DEFAULT 'Company',
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("task_id") REFERENCES "Tasks"("id")
        );
        
        CREATE TABLE IF NOT EXISTS "OperatingExpenses" (
          "id" INTEGER NOT NULL,
          "date" DATE NOT NULL,
          "expense_type_id" INTEGER NOT NULL,
          "truck_id" INTEGER,
          "amount" REAL NOT NULL,
          "description" TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("expense_type_id") REFERENCES "ExpenseTypes"("id"),
          FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
        );
        
        CREATE TABLE IF NOT EXISTS "Tasks" (
          "id" INTEGER,
          "task_code" TEXT NOT NULL UNIQUE,
          "task_name" TEXT NOT NULL UNIQUE,
          "distance" REAL NOT NULL,
          "task_price" REAL NOT NULL,
          "driver_payment" REAL NOT NULL,
          "description" TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT)
        );
        
        CREATE TABLE IF NOT EXISTS "WeeklyMissions" (
          "id" INTEGER,
          "driver_id" INTEGER NOT NULL,
          "truck_id" INTEGER NOT NULL,
          "start_date" DATE,
          "end_date" DATE,
          "meillage" REAL,
          "status" TEXT NOT NULL,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("driver_id") REFERENCES "Drivers"("id"),
          FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
        );
        
        CREATE TABLE IF NOT EXISTS "TaskTracking" (
          "id" INTEGER,
          "weeklymission_id" INTEGER NOT NULL,
          "task_id" INTEGER NOT NULL,
          "driver_id" INTEGER NOT NULL,
          "truck_id" INTEGER NOT NULL,
          "date" DATE NOT NULL,
          "weight" REAL,
          "notes" TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("driver_id") REFERENCES "Drivers"("id"),
          FOREIGN KEY("task_id") REFERENCES "Tasks"("id"),
          FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
        );
        
        CREATE TABLE IF NOT EXISTS "DriverPayments " (
          "id" INTEGER,
          "weeklymissions_id" INTEGER NOT NULL,
          "driver_id" INTEGER NOT NULL,
          "payment_type" TEXT NOT NULL,
          "date" DATE NOT NULL,
          "amount" NUMERIC NOT NULL,
          "description " TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("driver_id") REFERENCES "Drivers"("id")
        );
        
        CREATE TABLE IF NOT EXISTS "ExpenseTypes" (
          "id" INTEGER NOT NULL,
          "expense_type" TEXT NOT NULL UNIQUE,
          "is_default" INTEGER DEFAULT 0,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT)
        );
        
        CREATE TABLE IF NOT EXISTS "DriverFiles" (
          "id" INTEGER NOT NULL,
          "driver_id" INTEGER NOT NULL,
          "file_name" TEXT NOT NULL,
          "file_path" TEXT NOT NULL,
          "file_size" INTEGER NOT NULL,
          "mime_type" TEXT NOT NULL,
          "upload_date" DATETIME NOT NULL,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("driver_id") REFERENCES "Drivers"("id") ON DELETE CASCADE
        );
        
        CREATE TABLE IF NOT EXISTS "TrailerFiles" (
          "id" INTEGER NOT NULL,
          "trailer_id" INTEGER NOT NULL,
          "file_name" TEXT NOT NULL,
          "file_path" TEXT NOT NULL,
          "file_size" INTEGER NOT NULL,
          "mime_type" TEXT NOT NULL,
          "upload_date" DATETIME NOT NULL,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("trailer_id") REFERENCES "Trailers"("id") ON DELETE CASCADE
        );
        
        CREATE TABLE IF NOT EXISTS "Trailers" (
          "id" INTEGER NOT NULL,
          "plate" TEXT NOT NULL UNIQUE,
          "model" TEXT,
          "scanner_expiration_date" DATE,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT)
        );
        
        CREATE TABLE IF NOT EXISTS "FuelExpenses" (
          "id" INTEGER NOT NULL,
          "payment_type" TEXT NOT NULL,
          "date" DATE NOT NULL,
          "amount" REAL NOT NULL,
          "mileage" REAL NOT NULL,
          "truck_id" INTEGER,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
        );

        CREATE TABLE IF NOT EXISTS "TireStatus" (
          "id" INTEGER NOT NULL,
          "date" DATE NOT NULL,
          "truck_id" INTEGER,
          "tire" TEXT,
          "amount" REAL NOT NULL,
          "note" TEXT,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT),
          FOREIGN KEY("truck_id") REFERENCES "Trucks"("id")
        );

        CREATE TABLE IF NOT EXISTS "TireTypes" (
          "id" INTEGER NOT NULL,
          "tire_code" TEXT NOT NULL UNIQUE,
          "tire_name" TEXT NOT NULL,
          "created_at" DATETIME,
          "updated_at" DATETIME,
          PRIMARY KEY("id" AUTOINCREMENT)
        );
      `);
      
      // Verify tables were created
      const createdTables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
      
      // Check and add columns to Trucks if missing
      try {
        const truckColumns = db.prepare("PRAGMA table_info(Trucks)").all();
        const columnNames = truckColumns.map(col => col.name);

        if (!columnNames.includes('model')) {
          db.exec("ALTER TABLE Trucks ADD COLUMN model TEXT DEFAULT ''");
        }
        if (!columnNames.includes('distance')) {
          db.exec("ALTER TABLE Trucks ADD COLUMN distance REAL DEFAULT 0");
        }
        if (!columnNames.includes('fuel_expenses')) {
          db.exec("ALTER TABLE Trucks ADD COLUMN fuel_expenses REAL DEFAULT 0");
        }
        if (!columnNames.includes('status')) {
          db.exec("ALTER TABLE Trucks ADD COLUMN status TEXT DEFAULT 'Active'");
        }
      } catch (error) {
        console.error('Error adding columns to Trucks table:', error);
      }

      // Check and add columns to Tasks if missing (simplified)
      try {
        db.exec("ALTER TABLE Tasks ADD COLUMN description TEXT DEFAULT ''");
      } catch (e) {
        // Column might already exist, that's okay
      }

    } catch (error) {
      console.error('Error creating database schema:', error);
    }
  }
  
  // Migrate DriverPayments table to add task_tracking_id column (runs regardless of whether tables exist)
  try {
    const paymentTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='DriverPayments '").get();
    if (paymentTableCheck) {
      const paymentColumns = db.prepare("PRAGMA table_info(\"DriverPayments \")").all();
      const columnNames = paymentColumns.map(col => col.name);

      if (!columnNames.includes('task_tracking_id')) {
        db.exec('ALTER TABLE "DriverPayments " ADD COLUMN task_tracking_id INTEGER');
        console.log('Added task_tracking_id column to DriverPayments table');
      }
    }
  } catch (error) {
    console.error('Error adding task_tracking_id column to DriverPayments table:', error);
  }

  // Check if admin exists, if not create it
  try {
    const adminExists = db.prepare('SELECT COUNT(*) as count FROM Users WHERE username = ?').get('admin');

    if (adminExists.count === 0) {
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO Users (username, password, role, isActive, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run('admin', 'admin', 'admin', 1, now, now);
    }
  } catch (error) {
    console.error('Error checking/creating admin user:', error);
  }

  // Add stock data for Tasks table (simplified)
  try {
    const taskCount = db.prepare('SELECT COUNT(*) as count FROM Tasks').get();
    if (taskCount.count === 0) {
      const now = new Date().toISOString();
      const stockTasks = [
        { task_code: 'TRIP001', task_name: 'Algiers to Oran', distance: 432, task_price: 600.00, driver_payment: 480.00, description: 'Major transport route from Algiers to Oran' },
        { task_code: 'TRIP002', task_name: 'Algiers to Constantine', distance: 430, task_price: 595.00, driver_payment: 476.00, description: 'Central route from Algiers to Constantine' },
        { task_code: 'TRIP003', task_name: 'Algiers to Annaba', distance: 600, task_price: 850.00, driver_payment: 680.00, description: 'Long distance route to northeastern Algeria' },
        { task_code: 'TRIP004', task_name: 'Oran to Mostaganem', distance: 90, task_price: 150.00, driver_payment: 120.00, description: 'Short coastal route in western Algeria' },
        { task_code: 'TRIP005', task_name: 'Constantine to Setif', distance: 120, task_price: 180.00, driver_payment: 144.00, description: 'Regional transport route in eastern Algeria' }
      ];

      for (const task of stockTasks) {
        try {
          db.prepare(`
            INSERT INTO Tasks (task_code, task_name, distance, task_price, driver_payment, description, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(task.task_code, task.task_name, task.distance, task.task_price, task.driver_payment, task.description, now, now);
        } catch (e) {
          // Task might already exist, skip it
        }
      }
      console.log('Added stock data to Tasks table');
    }
  } catch (error) {
      console.error('Error adding stock data to Tasks table:', error);
    }

  // Add stock data for ExpenseTypes table
  try {
    const expenseTypeCount = db.prepare('SELECT COUNT(*) as count FROM ExpenseTypes').get();
    const now = new Date().toISOString();
    
    // Check for default expense types and add missing ones
    const defaultExpenseTypes = ['Fuel', 'Advance', 'Bonus', 'Mission'];
    
    for (const expenseType of defaultExpenseTypes) {
      try {
        const existing = db.prepare('SELECT id FROM ExpenseTypes WHERE expense_type = ?').get(expenseType);
        if (!existing) {
          db.prepare(`
            INSERT INTO ExpenseTypes (expense_type, is_default, created_at, updated_at)
            VALUES (?, 1, ?, ?)
          `).run(expenseType, now, now);
        } else {
          // Update existing to mark as default
          db.prepare('UPDATE ExpenseTypes SET is_default = 1 WHERE expense_type = ?').run(expenseType);
        }
      } catch (e) {
        // Expense type might already exist, skip it
      }
    }
    
    if (expenseTypeCount.count === 0) {
      console.log('Added stock data to ExpenseTypes table');
    }
  } catch (error) {
    console.error('Error adding stock data to ExpenseTypes table:', error);
  }
  
  return db;
}

// Get database instance
function getDatabase() {
  return db;
}

module.exports = {
  initDatabase,
  getDatabase
};
