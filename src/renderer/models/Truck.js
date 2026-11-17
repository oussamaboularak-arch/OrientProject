// Truck model - using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Initialize trucks (database auto-initializes in Electron main process)
export const initializeTrucks = async () => {
  try {
    checkElectronAPI();
    // Database is initialized in main process, just return trucks
    const result = await window.electronAPI.getTrucks();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error initializing trucks:', error);
    return [];
  }
};

// Get all trucks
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

// Add a new truck
export const addTruck = async (truckData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addTruck(truckData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error adding truck:', result.error);
    alert('Error adding truck: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error adding truck:', error);
    alert('Error adding truck: ' + error.message);
    return null;
  }
};

// Update a truck
export const updateTruck = async (id, truckData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateTruck(id, truckData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error updating truck:', result.error);
    alert('Error updating truck: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error updating truck:', error);
    alert('Error updating truck: ' + error.message);
    return null;
  }
};

// Delete a truck
export const deleteTruck = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteTruck(id);
    if (!result.success) {
      console.error('Error deleting truck:', result.error);
      alert('Error deleting truck: ' + result.error);
    }
    return result.success;
  } catch (error) {
    console.error('Error deleting truck:', error);
    alert('Error deleting truck: ' + error.message);
    return false;
  }
};
