const { initDatabase, getDatabase } = require('./database');
const drivers = require('./drivers');
const trucks = require('./trucks');

// Algerian data for population
const algerianFirstNames = [
  'Mohamed', 'Ahmed', 'Ali', 'Youssef', 'Hassan', 'Amine', 'Karim',
  'Bilal', 'Omar', 'Sofiane', 'Rachid', 'Noureddine', 'Abdellah', 
  'Mustapha', 'Moussa', 'Farid', 'Samir', 'Tarek', 'Aziz', 'Reda'
];

const algerianLastNames = [
  'Benali', 'Boukhari', 'Brahimi', 'Benzema', 'Chabani', 'Dahmoune',
  'Farouk', 'Ghazali', 'Hadadi', 'Kaddour', 'Lazizi', 'Mazari',
  'Nassim', 'Ouali', 'Rahmani', 'Saadi', 'Touati', 'Ziani', 
  'Benamar', 'Bouali', 'Cherif', 'Derradji', 'Fathallah'
];

const algerianCities = [
  'Algiers', 'Oran', 'Constantine', 'Annaba', 'Blida', 'Batna',
  'Djelfa', 'Sétif', 'Tlemcen', 'Béjaïa', 'Biskra', 'Tizi Ouzou',
  'Sidi Bel Abbès', 'Chlef', 'Skikda', 'Bouira', 'Mostaganem', 'El Eulma'
];

const truckModels = [
  'Mercedes Actros', 'Volvo FH', 'Scania R', 'MAN TGX', 'Iveco Eurocargo',
  'Renault Midlum', 'DAF XF', 'Mercedes Sprinter', 'Iveco Daily', 'Fiat Ducato'
];

function generatePhoneNumber() {
  // Algerian phone number format: 0XX XXX XX XX
  const prefixes = ['5', '6', '7'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const number = Math.floor(10000000 + Math.random() * 90000000);
  return `0${prefix}${number}`;
}

function generateLicenseNumber() {
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const letter1 = letters[Math.floor(Math.random() * letters.length)];
  const letter2 = letters[Math.floor(Math.random() * letters.length)];
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return `${letter1}${letter2}${numbers}`;
}

function generateTruckNumber() {
  const wilaya = String(Math.floor(Math.floor(Math.random() * 58) + 1)).padStart(2, '0');
  const letters = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const letter1 = letters[Math.floor(Math.random() * letters.length)];
  const letter2 = letters[Math.floor(Math.random() * letters.length)];
  const numbers = Math.floor(1000 + Math.random() * 9000);
  return `${wilaya}${letter1}${letter2}${numbers}`;
}

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function randomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

async function populateDrivers(count = 15) {
  console.log(`\nCreating ${count} drivers...`);
  const results = [];

  for (let i = 0; i < count; i++) {
    const firstName = randomElement(algerianFirstNames);
    const lastName = randomElement(algerianLastNames);
    const driverName = `${firstName} ${lastName}`;
    const licenseNumber = generateLicenseNumber();
    const phoneNumber = generatePhoneNumber();

    try {
      const result = drivers.addDriver({
        driver_name: driverName,
        license_number: licenseNumber,
        phone_number: phoneNumber
      });

      if (result.success) {
        results.push(result.data);
        console.log(`✓ Created driver: ${driverName}`);
      }
    } catch (error) {
      console.error(`✗ Error creating driver ${driverName}:`, error.message);
    }
  }

  return results;
}

async function populateTrucks(count = 10) {
  console.log(`\nCreating ${count} trucks...`);
  const results = [];

  for (let i = 0; i < count; i++) {
    const truckNumber = generateTruckNumber();
    const model = randomElement(truckModels);
    const distance = Math.floor(Math.random() * 100000 + 5000);
    const fuelExpenses = Math.floor(Math.random() * 50000 + 1000);
    const status = randomElement(['Active', 'Active', 'Active', 'Maintenance']); // Mostly active

    try {
      const result = trucks.addTruck({
        truck_number: truckNumber,
        model: model,
        distance: distance,
        fuel_expenses: fuelExpenses,
        status: status
      });

      if (result.success) {
        results.push(result.data);
        console.log(`✓ Created truck: ${truckNumber} - ${model}`);
      }
    } catch (error) {
      console.error(`✗ Error creating truck ${truckNumber}:`, error.message);
    }
  }

  return results;
}

async function populateTasks(count = 10) {
  console.log(`\nCreating ${count} tasks...`);
  const results = [];
  const db = getDatabase();

  // Algerian city pairs for tasks
  const taskRoutes = [
    { from: 'Algiers', to: 'Oran', distance: 432 },
    { from: 'Algiers', to: 'Constantine', distance: 430 },
    { from: 'Algiers', to: 'Annaba', distance: 600 },
    { from: 'Oran', to: 'Mostaganem', distance: 90 },
    { from: 'Constantine', to: 'Setif', distance: 120 },
    { from: 'Algiers', to: 'Blida', distance: 50 },
    { from: 'Oran', to: 'Tlemcen', distance: 150 },
    { from: 'Constantine', to: 'Annaba', distance: 100 },
    { from: 'Algiers', to: 'Tizi Ouzou', distance: 120 },
    { from: 'Batna', to: 'Biskra', distance: 180 }
  ];

  for (let i = 0; i < count && i < taskRoutes.length; i++) {
    const route = taskRoutes[i];
    // Start from TRIP006 to avoid conflict with initial stock data (TRIP001-TRIP005)
    const taskCode = `TRIP${String(i + 6).padStart(3, '0')}`;
    const taskName = `${route.from} to ${route.to}`;
    const distance = route.distance;
    
    // Calculate prices based on distance
    const taskPrice = Math.floor(distance * 1.5 + Math.random() * 100);
    const driverPayment = Math.floor(taskPrice * 0.6);
    
    const description = `Transport route from ${route.from} to ${route.to} in Algeria`;

    try {
      const db = getDatabase();
      const now = new Date().toISOString();
      
      // Check if task already exists
      const existing = db.prepare('SELECT id FROM Tasks WHERE task_code = ? OR task_name = ?').get(taskCode, taskName);
      if (existing) {
        console.log(`⊘ Task already exists: ${taskName} (${taskCode}) - skipped`);
        continue;
      }
      
      const result = db.prepare(`
        INSERT INTO Tasks (task_code, task_name, distance, task_price, driver_payment, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(taskCode, taskName, distance, taskPrice, driverPayment, description, now, now);

      const newTask = db.prepare('SELECT * FROM Tasks WHERE id = ?').get(result.lastInsertRowid);
      results.push(newTask);
      console.log(`✓ Created task: ${taskName} (${taskCode}) - ${distance}km`);
    } catch (error) {
      console.error(`✗ Error creating task ${taskName}:`, error.message);
    }
  }

  return results;
}

async function populateDatabase() {
  console.log('🚀 Starting database population with Algerian data...\n');
  console.log('='.repeat(60));

  try {
    // Initialize database
    initDatabase();
    console.log('✓ Database initialized\n');

    // Populate data
    const driversData = await populateDrivers(15);
    const trucksData = await populateTrucks(10);
    const tasksData = await populateTasks(10);

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ Database population completed!');
    console.log('='.repeat(60));
    console.log(`📊 Summary:`);
    console.log(`   - ${driversData.length} Drivers created`);
    console.log(`   - ${trucksData.length} Trucks created`);
    console.log(`   - ${tasksData.length} Tasks created`);
    console.log('='.repeat(60));

    // Show some sample data
    if (driversData.length > 0) {
      console.log('\n📋 Sample Drivers:');
      driversData.slice(0, 3).forEach(d => {
        console.log(`   • ${d.driver_name} (License: ${d.license_number})`);
      });
    }

    if (trucksData.length > 0) {
      console.log('\n🚛 Sample Trucks:');
      trucksData.slice(0, 3).forEach(t => {
        console.log(`   • ${t.truck_number} - ${t.model}`);
      });
    }

    if (tasksData.length > 0) {
      console.log('\n🛣️  Sample Tasks:');
      tasksData.slice(0, 3).forEach(t => {
        console.log(`   • ${t.task_name} (${t.task_code}) - ${t.distance}km`);
      });
    }

    console.log('\n✨ Population complete! You can now use the application.\n');

  } catch (error) {
    console.error('\n❌ Error during database population:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  populateDatabase()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { populateDatabase };
