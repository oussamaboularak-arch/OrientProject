// Driver model - using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Get all drivers
export const getDrivers = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getDrivers();
    if (result.success) {
      return result.data.map(driver => ({
        ...driver,
        createdAt: driver.created_at
      }));
    }
    console.error('Error getting drivers:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading drivers:', error);
    return [];
  }
};

// Add a new driver
export const addDriver = async (driverData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addDriver(driverData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error adding driver:', result.error);
    alert('Error adding driver: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error adding driver:', error);
    alert('Error adding driver: ' + error.message);
    return null;
  }
};

// Update a driver
export const updateDriver = async (id, driverData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateDriver(id, driverData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error updating driver:', result.error);
    alert('Error updating driver: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error updating driver:', error);
    alert('Error updating driver: ' + error.message);
    return null;
  }
};

// Delete a driver
export const deleteDriver = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteDriver(id);
    if (!result.success) {
      console.error('Error deleting driver:', result.error);
      alert('Error deleting driver: ' + result.error);
    }
    return result.success;
  } catch (error) {
    console.error('Error deleting driver:', error);
    alert('Error deleting driver: ' + error.message);
    return false;
  }
};

// Get driver balance
export const getDriverBalance = async (driverId) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getDriverBalance(driverId);
    if (result.success) {
      return result.data.balance;
    }
    console.error('Error getting driver balance:', result.error);
    return 0;
  } catch (error) {
    console.error('Error getting driver balance:', error);
    return 0;
  }
};

