// WeeklyMission model - using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Initialize weekly missions (database auto-initializes in Electron main process)
export const initializeWeeklyMissions = async () => {
  try {
    checkElectronAPI();
    // Database is initialized in main process, just return weekly missions
    const result = await window.electronAPI.getWeeklyMissions();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error initializing weekly missions:', error);
    return [];
  }
};

// Get all weekly missions
export const getWeeklyMissions = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getWeeklyMissions();
    if (result.success) {
      // Convert created_at to createdAt for consistency
      return result.data.map(mission => ({
        ...mission,
        createdAt: mission.created_at,
        driverName: mission.driver_name,
        licenseNumber: mission.license_number,
        phoneNumber: mission.phone_number,
        truckNumber: mission.truck_number,
        truckModel: mission.model,
        truckStatus: mission.truck_status
      }));
    }
    console.error('Error getting weekly missions:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading weekly missions:', error);
    return [];
  }
};

// Get available drivers
export const getDrivers = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getDrivers();
    if (result.success) {
      // Convert created_at to createdAt for consistency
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

// Get available trucks
export const getTrucks = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getTrucks();
    if (result.success) {
      // Convert created_at to createdAt for consistency
      return result.data.map(truck => ({
        ...truck,
        createdAt: truck.created_at
      }));
    }
    console.error('Error getting trucks:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading trucks:', error);
    return [];
  }
};

// Add a new weekly mission
export const addWeeklyMission = async (missionData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addWeeklyMission(missionData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at,
        driverName: result.data.driver_name,
        licenseNumber: result.data.license_number,
        phoneNumber: result.data.phone_number,
        truckNumber: result.data.truck_number,
        truckModel: result.data.model,
        truckStatus: result.data.truck_status
      };
    }
    console.error('Error adding weekly mission:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('FOREIGN KEY constraint failed')) {
      throw new Error('Invalid driver or truck selected. Please select valid options.');
    }

    throw new Error(result.error || 'Failed to add weekly mission');
  } catch (error) {
    console.error('Error adding weekly mission:', error);
    throw error;
  }
};

// Update a weekly mission
export const updateWeeklyMission = async (id, missionData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateWeeklyMission(id, missionData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at,
        driverName: result.data.driver_name,
        licenseNumber: result.data.license_number,
        phoneNumber: result.data.phone_number,
        truckNumber: result.data.truck_number,
        truckModel: result.data.model,
        truckStatus: result.data.truck_status
      };
    }
    console.error('Error updating weekly mission:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('FOREIGN KEY constraint failed')) {
      throw new Error('Invalid driver or truck selected. Please select valid options.');
    }

    throw new Error(result.error || 'Failed to update weekly mission');
  } catch (error) {
    console.error('Error updating weekly mission:', error);
    throw error;
  }
};

// Delete a weekly mission
export const deleteWeeklyMission = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteWeeklyMission(id);
    if (result.success) {
      return { success: true };
    }
    console.error('Error deleting weekly mission:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('Cannot delete')) {
      throw new Error(result.error);
    }

    throw new Error(result.error || 'Failed to delete weekly mission');
  } catch (error) {
    console.error('Error deleting weekly mission:', error);
    throw error;
  }
};
