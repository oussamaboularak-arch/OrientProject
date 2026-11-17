// Task model - using SQLite database via Electron IPC

// Check if electronAPI is available
const checkElectronAPI = () => {
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('ElectronAPI not available! Make sure preload script is loaded.');
    throw new Error('ElectronAPI not available');
  }
};

// Initialize tasks (database auto-initializes in Electron main process)
export const initializeTasks = async () => {
  try {
    checkElectronAPI();
    // Database is initialized in main process, just return tasks
    const result = await window.electronAPI.getTasks();
    return result.success ? result.data : [];
  } catch (error) {
    console.error('Error initializing tasks:', error);
    return [];
  }
};

// Get all tasks
export const getTasks = async () => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.getTasks();
    if (result.success) {
      // Convert created_at to createdAt for consistency
      return result.data.map(task => ({
        ...task,
        createdAt: task.created_at
      }));
    }
    console.error('Error getting tasks:', result.error);
    return [];
  } catch (error) {
    console.error('Error reading tasks:', error);
    return [];
  }
};

// Add a new task
export const addTask = async (taskData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.addTask(taskData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error adding task:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('UNIQUE constraint failed')) {
      if (result.error.includes('task_code')) {
        throw new Error('Task code already exists. Please use a different code.');
      } else if (result.error.includes('task_name')) {
        throw new Error('Task name already exists. Please use a different name.');
      }
    }

    throw new Error(result.error || 'Failed to add task');
  } catch (error) {
    console.error('Error adding task:', error);
    if (error.message.includes('UNIQUE constraint failed')) {
      if (error.message.includes('task_code')) {
        throw new Error('Task code already exists. Please use a different code.');
      } else if (error.message.includes('task_name')) {
        throw new Error('Task name already exists. Please use a different name.');
      }
    }
    throw error;
  }
};

// Update a task
export const updateTask = async (id, taskData) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.updateTask(id, taskData);
    if (result.success) {
      return {
        ...result.data,
        createdAt: result.data.created_at
      };
    }
    console.error('Error updating task:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('UNIQUE constraint failed')) {
      if (result.error.includes('task_code')) {
        throw new Error('Task code already exists. Please use a different code.');
      } else if (result.error.includes('task_name')) {
        throw new Error('Task name already exists. Please use a different name.');
      }
    }

    throw new Error(result.error || 'Failed to update task');
  } catch (error) {
    console.error('Error updating task:', error);
    if (error.message.includes('UNIQUE constraint failed')) {
      if (error.message.includes('task_code')) {
        throw new Error('Task code already exists. Please use a different code.');
      } else if (error.message.includes('task_name')) {
        throw new Error('Task name already exists. Please use a different name.');
      }
    }
    throw error;
  }
};

// Delete a task
export const deleteTask = async (id) => {
  try {
    checkElectronAPI();
    const result = await window.electronAPI.deleteTask(id);
    if (result.success) {
      return { success: true };
    }
    console.error('Error deleting task:', result.error);

    // Handle specific database errors
    if (result.error && result.error.includes('Cannot delete task')) {
      throw new Error(result.error);
    }

    throw new Error(result.error || 'Failed to delete task');
  } catch (error) {
    console.error('Error deleting task:', error);
    throw error;
  }
};
