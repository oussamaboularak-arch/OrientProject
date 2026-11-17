// Trailer model - using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Get all trailers
export const getTrailers = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getTrailers();
    if (result.success) {
      // Convert created_at to createdAt for consistency
      return result.data.map(trailer => ({
        ...trailer,
        createdAt: trailer.created_at
      }));
    }
    console.error('Error getting trailers:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading trailers:', error);
    return [];
  }
};

// Add a new trailer
export const addTrailer = async (trailerData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addTrailer(trailerData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error adding trailer:', result.error);
    alert('Error adding trailer: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error adding trailer:', error);
    alert('Error adding trailer: ' + error.message);
    return null;
  }
};

// Update a trailer
export const updateTrailer = async (id, trailerData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateTrailer(id, trailerData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error updating trailer:', result.error);
    alert('Error updating trailer: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error updating trailer:', error);
    alert('Error updating trailer: ' + error.message);
    return null;
  }
};

// Delete a trailer
export const deleteTrailer = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteTrailer(id);
    if (!result.success) {
      console.error('Error deleting trailer:', result.error);
      alert('Error deleting trailer: ' + result.error);
    }
    return result.success;
  } catch (error) {
    console.error('Error deleting trailer:', error);
    alert('Error deleting trailer: ' + error.message);
    return false;
  }
};
