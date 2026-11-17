const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');

let mainWindow = null;
const { 
  initDatabase, 
  getUsers, 
  addUser, 
  updateUser, 
  deleteUser, 
  validateLogin,
  getTrucks,
  addTruck,
  updateTruck,
  deleteTruck,
  getTasks,
  addTask,
  updateTask,
  deleteTask,
  getDrivers,
  addDriver,
  updateDriver,
  deleteDriver,
  getDriverBalance,
  getWeeklyMissions,
  addWeeklyMission,
  updateWeeklyMission,
  deleteWeeklyMission,
  getTaskTrackings,
  getAllTaskTrackings,
  addTaskTracking,
  updateTaskTracking,
  deleteTaskTracking,
  getDriverPayments,
  getAllDriverPayments,
  addDriverPayment,
  updateDriverPayment,
  deleteDriverPayment,
  getExpenseTypes,
  addExpenseType,
  updateExpenseType,
  deleteExpenseType,
  getTransportExpenses,
  getTransportExpenseById,
  addTransportExpense,
  updateTransportExpense,
  deleteTransportExpense,
  getTransportExpensesByDateRange,
  getTotalExpensesByDateRange,
  getDriverFile,
  getAllDriverFiles,
  uploadDriverFile,
  deleteDriverFile,
  updateDriverFile,
  driverHasFile,
  getTrailerFile,
  getAllTrailerFiles,
  uploadTrailerFile,
  deleteTrailerFile,
  updateTrailerFile,
  trailerHasFile,
  getTruckFile,
  getAllTruckFiles,
  uploadTruckFile,
  deleteTruckFile,
  updateTruckFile,
  truckHasFile,
  getTrailers,
  addTrailer,
  updateTrailer,
  deleteTrailer
} = require('./db');
const { getStatus: getLicenseStatus, activate: activateLicense, ensureInitialized: ensureLicense } = require('./license');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, '..', 'renderer', 'assets', 'styles', 'orient.ico'),
    show: false, // Don't show until ready-to-show
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Always load from built files (desktop-only app)
  const indexPath = path.join(__dirname, '..', '..', 'dist', 'index.html');
  
  win.loadFile(indexPath).then(() => {
    console.log('Desktop app loaded successfully');
  }).catch(err => {
    console.error('Failed to load desktop app:', err);
    // Show error in window
    win.loadURL(`data:text/html,<h1>Error Loading Desktop App</h1><p>${err.message}</p><pre>${err.stack}</pre>`);
  });

  // Maximize window after ready-to-show event
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  // Log any loading errors
  win.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
  });

  // Open DevTools with F12
  win.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
    if (input.key === 'F12') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // Handle window close attempt
  win.on('close', (event) => {
    // Prevent the window from closing
    event.preventDefault();
    
    // Send message to renderer to show confirmation dialog
    win.webContents.send('show-close-confirmation');
  });

  return win;
}

function setupApplicationMenu() {
  const template = [
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'Learn More',
          click: async () => {
            const { shell } = require('electron');
            await shell.openExternal('https://www.electronjs.org');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// Initialize database and set up IPC handlers
app.whenReady().then(() => {
  // Initialize database
  initDatabase();

  // Initialize license state
  ensureLicense();

  // Create main window
  mainWindow = createWindow();

  // Apply a custom application menu without the fullscreen toggle
  setupApplicationMenu();

  // Set up IPC handlers for database operations
  ipcMain.handle('db:getUsers', () => getUsers());
  ipcMain.handle('db:addUser', (event, userData) => addUser(userData));
  ipcMain.handle('db:updateUser', (event, id, userData) => updateUser(id, userData));
  ipcMain.handle('db:deleteUser', (event, id) => deleteUser(id));
  ipcMain.handle('db:validateLogin', (event, username, password) => validateLogin(username, password));
  
  // Driver IPC handlers
  ipcMain.handle('db:getDrivers', () => getDrivers());
  ipcMain.handle('db:addDriver', (event, driverData) => addDriver(driverData));
  ipcMain.handle('db:updateDriver', (event, id, driverData) => updateDriver(id, driverData));
  ipcMain.handle('db:deleteDriver', (event, id) => deleteDriver(id));
  ipcMain.handle('db:getDriverBalance', (event, driverId) => getDriverBalance(driverId));

  // WeeklyMissions IPC handlers
  ipcMain.handle('db:getWeeklyMissions', () => getWeeklyMissions());
  ipcMain.handle('db:addWeeklyMission', (event, missionData) => addWeeklyMission(missionData));
  ipcMain.handle('db:updateWeeklyMission', (event, id, missionData) => updateWeeklyMission(id, missionData));
  ipcMain.handle('db:deleteWeeklyMission', (event, id) => deleteWeeklyMission(id));

  // TaskTracking IPC handlers
  ipcMain.handle('db:getTaskTrackings', (event, weeklyMissionId) => getTaskTrackings(weeklyMissionId));
  ipcMain.handle('db:getAllTaskTrackings', () => getAllTaskTrackings());
  ipcMain.handle('db:addTaskTracking', (event, trackingData) => addTaskTracking(trackingData));
  ipcMain.handle('db:updateTaskTracking', (event, id, trackingData) => updateTaskTracking(id, trackingData));
  ipcMain.handle('db:deleteTaskTracking', (event, id) => deleteTaskTracking(id));

  // DriverPayments IPC handlers
  ipcMain.handle('db:getDriverPayments', (event, weeklyMissionId) => getDriverPayments(weeklyMissionId));
  ipcMain.handle('db:getAllDriverPayments', () => getAllDriverPayments());
  ipcMain.handle('db:addDriverPayment', (event, paymentData) => addDriverPayment(paymentData));
  ipcMain.handle('db:updateDriverPayment', (event, id, paymentData) => updateDriverPayment(id, paymentData));
  ipcMain.handle('db:deleteDriverPayment', (event, id) => deleteDriverPayment(id));

  // Set up IPC handlers for truck operations
  ipcMain.handle('db:getTrucks', () => getTrucks());
  ipcMain.handle('db:addTruck', (event, truckData) => addTruck(truckData));
  ipcMain.handle('db:updateTruck', (event, id, truckData) => updateTruck(id, truckData));
  ipcMain.handle('db:deleteTruck', (event, id) => deleteTruck(id));

  // Set up IPC handlers for task operations
  ipcMain.handle('db:getTasks', () => getTasks());
  ipcMain.handle('db:addTask', (event, taskData) => addTask(taskData));
  ipcMain.handle('db:updateTask', (event, id, taskData) => updateTask(id, taskData));
  ipcMain.handle('db:deleteTask', (event, id) => deleteTask(id));

  // Set up IPC handlers for expense type operations
  ipcMain.handle('db:getExpenseTypes', () => getExpenseTypes());
  ipcMain.handle('db:addExpenseType', (event, expenseTypeData) => addExpenseType(expenseTypeData));
  ipcMain.handle('db:updateExpenseType', (event, id, expenseTypeData) => updateExpenseType(id, expenseTypeData));
  ipcMain.handle('db:deleteExpenseType', (event, id) => deleteExpenseType(id));

  // Set up IPC handlers for transport expenses operations
  ipcMain.handle('db:getTransportExpenses', () => getTransportExpenses());
  ipcMain.handle('db:getTransportExpenseById', (event, id) => getTransportExpenseById(id));
  ipcMain.handle('db:addTransportExpense', (event, expenseData) => addTransportExpense(expenseData));
  ipcMain.handle('db:updateTransportExpense', (event, id, expenseData) => updateTransportExpense(id, expenseData));
  ipcMain.handle('db:deleteTransportExpense', (event, id) => deleteTransportExpense(id));
  ipcMain.handle('db:getTransportExpensesByDateRange', (event, startDate, endDate) => getTransportExpensesByDateRange(startDate, endDate));
  ipcMain.handle('db:getTotalExpensesByDateRange', (event, startDate, endDate) => getTotalExpensesByDateRange(startDate, endDate));

  // Set up IPC handlers for operating expenses operations
  const { 
    getOperatingExpenses, 
    getOperatingExpenseById, 
    addOperatingExpense, 
    updateOperatingExpense, 
    deleteOperatingExpense,
    getOperatingExpensesByDateRange,
    getTotalOperatingExpensesByDateRange,
    getOperatingExpensesByType,
    getOperatingExpensesByTruck
  } = require('./db/operatingExpenses');
  
  ipcMain.handle('db:getOperatingExpenses', () => getOperatingExpenses());
  ipcMain.handle('db:getOperatingExpenseById', (event, id) => getOperatingExpenseById(id));
  ipcMain.handle('db:addOperatingExpense', (event, expenseData) => addOperatingExpense(expenseData));
  ipcMain.handle('db:updateOperatingExpense', (event, id, expenseData) => updateOperatingExpense(id, expenseData));
  ipcMain.handle('db:deleteOperatingExpense', (event, id) => deleteOperatingExpense(id));
  ipcMain.handle('db:getOperatingExpensesByDateRange', (event, startDate, endDate) => getOperatingExpensesByDateRange(startDate, endDate));
  ipcMain.handle('db:getTotalOperatingExpensesByDateRange', (event, startDate, endDate) => getTotalOperatingExpensesByDateRange(startDate, endDate));
  ipcMain.handle('db:getOperatingExpensesByType', (event, expenseTypeId) => getOperatingExpensesByType(expenseTypeId));
  ipcMain.handle('db:getOperatingExpensesByTruck', (event, truckId) => getOperatingExpensesByTruck(truckId));

  // Set up IPC handlers for fuel expenses operations
  const {
    getFuelExpenses,
    getFuelExpenseById,
    addFuelExpense,
    updateFuelExpense,
    deleteFuelExpense
  } = require('./db/fuelExpenses');

  ipcMain.handle('db:getFuelExpenses', () => getFuelExpenses());
  ipcMain.handle('db:getFuelExpenseById', (event, id) => getFuelExpenseById(id));
  ipcMain.handle('db:addFuelExpense', (event, expenseData) => addFuelExpense(expenseData));
  ipcMain.handle('db:updateFuelExpense', (event, id, expenseData) => updateFuelExpense(id, expenseData));
  ipcMain.handle('db:deleteFuelExpense', (event, id) => deleteFuelExpense(id));

  // Set up IPC handlers for tire status operations
  const {
    getTireStatuses,
    getTireStatusById,
    addTireStatus,
    updateTireStatus,
    deleteTireStatus
  } = require('./db/tireStatus');

  ipcMain.handle('db:getTireStatuses', () => getTireStatuses());
  ipcMain.handle('db:getTireStatusById', (event, id) => getTireStatusById(id));
  ipcMain.handle('db:addTireStatus', (event, statusData) => addTireStatus(statusData));
  ipcMain.handle('db:updateTireStatus', (event, id, statusData) => updateTireStatus(id, statusData));
  ipcMain.handle('db:deleteTireStatus', (event, id) => deleteTireStatus(id));

  // Set up IPC handlers for tire types operations (managed under Settings)
  const {
    getTireTypes,
    addTireType,
    updateTireType,
    deleteTireType
  } = require('./db/tireTypes');

  ipcMain.handle('db:getTireTypes', () => getTireTypes());
  ipcMain.handle('db:addTireType', (event, tireTypeData) => addTireType(tireTypeData));
  ipcMain.handle('db:updateTireType', (event, id, tireTypeData) => updateTireType(id, tireTypeData));
  ipcMain.handle('db:deleteTireType', (event, id) => deleteTireType(id));

  // Set up IPC handlers for driver file operations
  ipcMain.handle('db:getDriverFile', async (event, driverId) => {
    try {
      const result = getDriverFile(driverId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getDriverFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:getAllDriverFiles', async () => {
    try {
      const result = getAllDriverFiles();
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getAllDriverFiles IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:uploadDriverFile', async (event, driverId, fileData) => {
    try {
      const result = await uploadDriverFile(driverId, fileData);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in uploadDriverFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:deleteDriverFile', async (event, driverId) => {
    try {
      const result = await deleteDriverFile(driverId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in deleteDriverFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:updateDriverFile', (event, driverId, fileData) => updateDriverFile(driverId, fileData));
  ipcMain.handle('db:driverHasFile', (event, driverId) => driverHasFile(driverId));

  // Set up IPC handlers for trailer operations
  ipcMain.handle('db:getTrailers', () => getTrailers());
  ipcMain.handle('db:addTrailer', (event, trailerData) => addTrailer(trailerData));
  ipcMain.handle('db:updateTrailer', (event, id, trailerData) => updateTrailer(id, trailerData));
  ipcMain.handle('db:deleteTrailer', (event, id) => deleteTrailer(id));

  // Set up IPC handlers for trailer file operations
  ipcMain.handle('db:getTrailerFile', async (event, trailerId) => {
    try {
      const result = getTrailerFile(trailerId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getTrailerFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:getAllTrailerFiles', async () => {
    try {
      const result = getAllTrailerFiles();
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getAllTrailerFiles IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:uploadTrailerFile', async (event, trailerId, fileData) => {
    try {
      const result = await uploadTrailerFile(trailerId, fileData);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in uploadTrailerFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:deleteTrailerFile', async (event, trailerId) => {
    try {
      const result = await deleteTrailerFile(trailerId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in deleteTrailerFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:updateTrailerFile', (event, trailerId, fileData) => updateTrailerFile(trailerId, fileData));
  ipcMain.handle('db:trailerHasFile', (event, trailerId) => trailerHasFile(trailerId));

  // Set up IPC handlers for truck file operations
  ipcMain.handle('db:getTruckFile', async (event, truckId) => {
    try {
      const result = getTruckFile(truckId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getTruckFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:getAllTruckFiles', async () => {
    try {
      const result = getAllTruckFiles();
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in getAllTruckFiles IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:uploadTruckFile', async (event, truckId, fileData) => {
    try {
      const result = await uploadTruckFile(truckId, fileData);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in uploadTruckFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:deleteTruckFile', async (event, truckId) => {
    try {
      const result = await deleteTruckFile(truckId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in deleteTruckFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:updateTruckFile', async (event, truckId, fileData) => {
    try {
      const result = await updateTruckFile(truckId, fileData);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in updateTruckFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });
  ipcMain.handle('db:truckHasFile', async (event, truckId) => {
    try {
      const result = truckHasFile(truckId);
      return { success: true, data: result };
    } catch (error) {
      console.error('Error in truckHasFile IPC handler:', error);
      return { success: false, error: error.message };
    }
  });

  // License IPC handlers
  ipcMain.handle('license:getStatus', () => getLicenseStatus());
  ipcMain.handle('license:activate', (event, code) => activateLicense(code));

  // App close confirmation IPC handler
  ipcMain.handle('app-close-confirmed', () => {
    if (mainWindow) {
      // Allow the window to close
      mainWindow.removeAllListeners('close');
      mainWindow.close();
    }
  });

  app.on('activate', () => {
    // macOS specific
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // quit app except on macOS
  if (process.platform !== 'darwin') app.quit();
});
