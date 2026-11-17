// User model - now using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Initialize users (database auto-initializes in Electron main process)
export const initializeUsers = async () => {
  try {
    checkElectronAPI();
    // Database is initialized in main process, just return users
    const result = await window.electronAPI.getUsers();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error initializing users:', error);
    return [];
  }
};

// Get all users
export const getUsers = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getUsers();
    if (result.success) {
      // Convert created_at to createdAt for consistency with old code
      return result.data.map(user => ({
        ...user,
        createdAt: user.created_at
      }));
    }
    console.error('Error getting users:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading users:', error);
    return [];
  }
};

// Add a new user
export const addUser = async (userData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addUser(userData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error adding user:', result.error);
    alert('Error adding user: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error adding user:', error);
    alert('Error adding user: ' + error.message);
    return null;
  }
};

// Update a user
export const updateUser = async (id, userData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateUser(id, userData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error updating user:', result.error);
    alert('Error updating user: ' + result.error);
    return null;
  } catch (error) {
    console.error('Error updating user:', error);
    alert('Error updating user: ' + error.message);
    return null;
  }
};

// Delete a user
export const deleteUser = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteUser(id);
    if (!result.success) {
      console.error('Error deleting user:', result.error);
      alert('Error deleting user: ' + result.error);
    }
    return result.success;
  } catch (error) {
    console.error('Error deleting user:', error);
    alert('Error deleting user: ' + error.message);
    return false;
  }
};

// Validate login credentials
export const validateLogin = async (username, password) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.validateLogin(username, password);
    if (result.success) {
      return result.data;
    }
    return null;
  } catch (error) {
    console.error('Error validating login:', error);
    return null;
  }
};

