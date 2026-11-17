const { initDatabase } = require('./database');
const users = require('./users');
const drivers = require('./drivers');
const trucks = require('./trucks');
const tasks = require('./tasks');
const weeklyMissions = require('./weeklyMissions');
const taskTracking = require('./taskTracking');
const driverPayments = require('./driverPayments');
const expenseTypes = require('./expenseTypes');
const transportExpenses = require('./transportExpenses');
const driverFiles = require('./driverFiles');
const trailerFiles = require('./trailerFiles');
const truckFiles = require('./truckFiles');
const trailers = require('./trailers');
const operatingExpenses = require('./operatingExpenses');
const fuelExpenses = require('./fuelExpenses');
const tireStatus = require('./tireStatus');
const tireTypes = require('./tireTypes');

// Export all database operations
module.exports = {
  initDatabase,
  ...users,
  ...drivers,
  ...trucks,
  ...tasks,
  ...weeklyMissions,
  ...taskTracking,
  ...driverPayments,
  ...expenseTypes,
  ...transportExpenses,
  ...driverFiles,
  ...trailerFiles,
  ...truckFiles,
  ...trailers,
  ...operatingExpenses,
  ...fuelExpenses,
  ...tireStatus,
  ...tireTypes,
};

