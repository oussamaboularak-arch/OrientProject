const { contextBridge, ipcRenderer } = require('electron');

// Expose database API to renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  getUsers: () => ipcRenderer.invoke('db:getUsers'),
  addUser: (userData) => ipcRenderer.invoke('db:addUser', userData),
  updateUser: (id, userData) => ipcRenderer.invoke('db:updateUser', id, userData),
  deleteUser: (id) => ipcRenderer.invoke('db:deleteUser', id),
  validateLogin: (username, password) => ipcRenderer.invoke('db:validateLogin', username, password),
  getTrucks: () => ipcRenderer.invoke('db:getTrucks'),
  addTruck: (truckData) => ipcRenderer.invoke('db:addTruck', truckData),
  updateTruck: (id, truckData) => ipcRenderer.invoke('db:updateTruck', id, truckData),
  deleteTruck: (id) => ipcRenderer.invoke('db:deleteTruck', id),
  getTasks: () => ipcRenderer.invoke('db:getTasks'),
  addTask: (taskData) => ipcRenderer.invoke('db:addTask', taskData),
  updateTask: (id, taskData) => ipcRenderer.invoke('db:updateTask', id, taskData),
  deleteTask: (id) => ipcRenderer.invoke('db:deleteTask', id),
  
  // Driver methods
  getDrivers: () => ipcRenderer.invoke('db:getDrivers'),
  addDriver: (driverData) => ipcRenderer.invoke('db:addDriver', driverData),
  updateDriver: (id, driverData) => ipcRenderer.invoke('db:updateDriver', id, driverData),
  deleteDriver: (id) => ipcRenderer.invoke('db:deleteDriver', id),
  getDriverBalance: (driverId) => ipcRenderer.invoke('db:getDriverBalance', driverId),

  // WeeklyMissions methods
  getWeeklyMissions: () => ipcRenderer.invoke('db:getWeeklyMissions'),
  addWeeklyMission: (missionData) => ipcRenderer.invoke('db:addWeeklyMission', missionData),
  updateWeeklyMission: (id, missionData) => ipcRenderer.invoke('db:updateWeeklyMission', id, missionData),
  deleteWeeklyMission: (id) => ipcRenderer.invoke('db:deleteWeeklyMission', id),

  // TaskTracking methods
  getTaskTrackings: (weeklyMissionId) => ipcRenderer.invoke('db:getTaskTrackings', weeklyMissionId),
  getAllTaskTrackings: () => ipcRenderer.invoke('db:getAllTaskTrackings'),
  addTaskTracking: (trackingData) => ipcRenderer.invoke('db:addTaskTracking', trackingData),
  updateTaskTracking: (id, trackingData) => ipcRenderer.invoke('db:updateTaskTracking', id, trackingData),
  deleteTaskTracking: (id) => ipcRenderer.invoke('db:deleteTaskTracking', id),

  // DriverPayments methods
  getDriverPayments: (weeklyMissionId) => ipcRenderer.invoke('db:getDriverPayments', weeklyMissionId),
  getAllDriverPayments: () => ipcRenderer.invoke('db:getAllDriverPayments'),
  addDriverPayment: (paymentData) => ipcRenderer.invoke('db:addDriverPayment', paymentData),
  updateDriverPayment: (id, paymentData) => ipcRenderer.invoke('db:updateDriverPayment', id, paymentData),
  deleteDriverPayment: (id) => ipcRenderer.invoke('db:deleteDriverPayment', id),

  // ExpenseTypes methods
  getExpenseTypes: () => ipcRenderer.invoke('db:getExpenseTypes'),
  addExpenseType: (expenseTypeData) => ipcRenderer.invoke('db:addExpenseType', expenseTypeData),
  updateExpenseType: (id, expenseTypeData) => ipcRenderer.invoke('db:updateExpenseType', id, expenseTypeData),
  deleteExpenseType: (id) => ipcRenderer.invoke('db:deleteExpenseType', id),

  // TransportExpenses methods
  getTransportExpenses: () => ipcRenderer.invoke('db:getTransportExpenses'),
  getTransportExpenseById: (id) => ipcRenderer.invoke('db:getTransportExpenseById', id),
  addTransportExpense: (expenseData) => ipcRenderer.invoke('db:addTransportExpense', expenseData),
  updateTransportExpense: (id, expenseData) => ipcRenderer.invoke('db:updateTransportExpense', id, expenseData),
  deleteTransportExpense: (id) => ipcRenderer.invoke('db:deleteTransportExpense', id),
  getTransportExpensesByDateRange: (startDate, endDate) => ipcRenderer.invoke('db:getTransportExpensesByDateRange', startDate, endDate),
  getTotalExpensesByDateRange: (startDate, endDate) => ipcRenderer.invoke('db:getTotalExpensesByDateRange', startDate, endDate),

  // OperatingExpenses methods
  getOperatingExpenses: () => ipcRenderer.invoke('db:getOperatingExpenses'),
  getOperatingExpenseById: (id) => ipcRenderer.invoke('db:getOperatingExpenseById', id),
  addOperatingExpense: (expenseData) => ipcRenderer.invoke('db:addOperatingExpense', expenseData),
  updateOperatingExpense: (id, expenseData) => ipcRenderer.invoke('db:updateOperatingExpense', id, expenseData),
  deleteOperatingExpense: (id) => ipcRenderer.invoke('db:deleteOperatingExpense', id),
  getOperatingExpensesByDateRange: (startDate, endDate) => ipcRenderer.invoke('db:getOperatingExpensesByDateRange', startDate, endDate),
  getTotalOperatingExpensesByDateRange: (startDate, endDate) => ipcRenderer.invoke('db:getTotalOperatingExpensesByDateRange', startDate, endDate),
  getOperatingExpensesByType: (expenseTypeId) => ipcRenderer.invoke('db:getOperatingExpensesByType', expenseTypeId),
  getOperatingExpensesByTruck: (truckId) => ipcRenderer.invoke('db:getOperatingExpensesByTruck', truckId),

  // FuelExpenses methods
  getFuelExpenses: () => ipcRenderer.invoke('db:getFuelExpenses'),
  getFuelExpenseById: (id) => ipcRenderer.invoke('db:getFuelExpenseById', id),
  addFuelExpense: (expenseData) => ipcRenderer.invoke('db:addFuelExpense', expenseData),
  updateFuelExpense: (id, expenseData) => ipcRenderer.invoke('db:updateFuelExpense', id, expenseData),
  deleteFuelExpense: (id) => ipcRenderer.invoke('db:deleteFuelExpense', id),

  // TireStatus methods
  getTireStatuses: () => ipcRenderer.invoke('db:getTireStatuses'),
  getTireStatusById: (id) => ipcRenderer.invoke('db:getTireStatusById', id),
  addTireStatus: (statusData) => ipcRenderer.invoke('db:addTireStatus', statusData),
  updateTireStatus: (id, statusData) => ipcRenderer.invoke('db:updateTireStatus', id, statusData),
  deleteTireStatus: (id) => ipcRenderer.invoke('db:deleteTireStatus', id),

  // TireTypes methods (managed under Settings > Tire Management)
  getTireTypes: () => ipcRenderer.invoke('db:getTireTypes'),
  addTireType: (tireTypeData) => ipcRenderer.invoke('db:addTireType', tireTypeData),
  updateTireType: (id, tireTypeData) => ipcRenderer.invoke('db:updateTireType', id, tireTypeData),
  deleteTireType: (id) => ipcRenderer.invoke('db:deleteTireType', id),

  // DriverFiles methods
  getDriverFile: (driverId) => ipcRenderer.invoke('db:getDriverFile', driverId),
  getAllDriverFiles: () => ipcRenderer.invoke('db:getAllDriverFiles'),
  uploadDriverFile: (driverId, fileData) => ipcRenderer.invoke('db:uploadDriverFile', driverId, fileData),
  deleteDriverFile: (driverId) => ipcRenderer.invoke('db:deleteDriverFile', driverId),
  updateDriverFile: (driverId, fileData) => ipcRenderer.invoke('db:updateDriverFile', driverId, fileData),
  driverHasFile: (driverId) => ipcRenderer.invoke('db:driverHasFile', driverId),

  // TrailerFiles methods
  getTrailerFile: (trailerId) => ipcRenderer.invoke('db:getTrailerFile', trailerId),
  getAllTrailerFiles: () => ipcRenderer.invoke('db:getAllTrailerFiles'),
  uploadTrailerFile: (trailerId, fileData) => ipcRenderer.invoke('db:uploadTrailerFile', trailerId, fileData),
  deleteTrailerFile: (trailerId) => ipcRenderer.invoke('db:deleteTrailerFile', trailerId),
  updateTrailerFile: (trailerId, fileData) => ipcRenderer.invoke('db:updateTrailerFile', trailerId, fileData),
  trailerHasFile: (trailerId) => ipcRenderer.invoke('db:trailerHasFile', trailerId),

  // TruckFiles methods
  getTruckFile: (truckId) => ipcRenderer.invoke('db:getTruckFile', truckId),
  getAllTruckFiles: () => ipcRenderer.invoke('db:getAllTruckFiles'),
  uploadTruckFile: (truckId, fileData) => ipcRenderer.invoke('db:uploadTruckFile', truckId, fileData),
  deleteTruckFile: (truckId) => ipcRenderer.invoke('db:deleteTruckFile', truckId),
  updateTruckFile: (truckId, fileData) => ipcRenderer.invoke('db:updateTruckFile', truckId, fileData),
  truckHasFile: (truckId) => ipcRenderer.invoke('db:truckHasFile', truckId),

  // Trailers methods
  getTrailers: () => ipcRenderer.invoke('db:getTrailers'),
  addTrailer: (trailerData) => ipcRenderer.invoke('db:addTrailer', trailerData),
  updateTrailer: (id, trailerData) => ipcRenderer.invoke('db:updateTrailer', id, trailerData),
  deleteTrailer: (id) => ipcRenderer.invoke('db:deleteTrailer', id),

  // License methods
  getLicenseStatus: () => ipcRenderer.invoke('license:getStatus'),
  activateLicense: (code) => ipcRenderer.invoke('license:activate', code),

  // App close confirmation methods
  onCloseConfirmed: () => ipcRenderer.invoke('app-close-confirmed'),
  onCloseRequest: (callback) => ipcRenderer.on('show-close-confirmation', callback),
  removeCloseListener: (callback) => ipcRenderer.removeListener('show-close-confirmation', callback),
  onOpenWeeklyTaskTrackingReport: (callback) => ipcRenderer.on('open-weekly-task-tracking-report', callback),
  removeOpenWeeklyTaskTrackingReportListener: (callback) => ipcRenderer.removeListener('open-weekly-task-tracking-report', callback),
  onOpenWeeklyMissionRewardReport: (callback) => ipcRenderer.on('open-weekly-mission-reward-report', callback),
  removeOpenWeeklyMissionRewardReportListener: (callback) => ipcRenderer.removeListener('open-weekly-mission-reward-report', callback),
  onOpenShipmentOverviewReport: (callback) => ipcRenderer.on('open-shipment-overview-report', callback),
  removeOpenShipmentOverviewReportListener: (callback) => ipcRenderer.removeListener('open-shipment-overview-report', callback),
  onOpenShipmentTrackingReport: (callback) => ipcRenderer.on('open-shipment-tracking-report', callback),
  removeOpenShipmentTrackingReportListener: (callback) => ipcRenderer.removeListener('open-shipment-tracking-report', callback),
  onOpenDriverPaymentsReport: (callback) => ipcRenderer.on('open-driver-payments-report', callback),
  removeOpenDriverPaymentsReportListener: (callback) => ipcRenderer.removeListener('open-driver-payments-report', callback),
  onOpenMissionExpensesReport: (callback) => ipcRenderer.on('open-mission-expenses-report', callback),
  removeOpenMissionExpensesReportListener: (callback) => ipcRenderer.removeListener('open-mission-expenses-report', callback),
  onOpenExpenseSummaryReport: (callback) => ipcRenderer.on('open-expense-summary-report', callback),
  removeOpenExpenseSummaryReportListener: (callback) => ipcRenderer.removeListener('open-expense-summary-report', callback),
});

window.addEventListener('DOMContentLoaded', () => {
});
