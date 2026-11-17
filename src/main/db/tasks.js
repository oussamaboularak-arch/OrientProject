const { getDatabase } = require('./database');

// Get all tasks
function getTasks() {
  try {
    const db = getDatabase();
    const tasks = db.prepare('SELECT id, task_code, task_name, distance, task_price, driver_payment, created_at, updated_at FROM Tasks ORDER BY id').all();
    return { success: true, data: tasks };
  } catch (error) {
    console.error('Error getting tasks:', error);
    return { success: false, error: error.message };
  }
}

// Add a new task
function addTask(taskData) {
  try {
    const db = getDatabase();
    const { task_code, task_name, distance, task_price, driver_payment } = taskData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO Tasks (task_code, task_name, distance, task_price, driver_payment, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(task_code, task_name, distance || 0, task_price || 0, driver_payment || 0, now, now);
    
    const newTask = db.prepare('SELECT id, task_code, task_name, distance, task_price, driver_payment, created_at, updated_at FROM Tasks WHERE id = ?').get(result.lastInsertRowid);
    return { success: true, data: newTask };
  } catch (error) {
    console.error('Error adding task:', error);
    return { success: false, error: error.message };
  }
}

// Update a task
function updateTask(id, taskData) {
  try {
    const db = getDatabase();
    const { task_code, task_name, distance, task_price, driver_payment } = taskData;
    const updates = [];
    const params = [];
    
    if (task_code !== undefined) {
      updates.push('task_code = ?');
      params.push(task_code);
    }
    if (task_name !== undefined) {
      updates.push('task_name = ?');
      params.push(task_name);
    }
    if (distance !== undefined) {
      updates.push('distance = ?');
      params.push(distance);
    }
    if (task_price !== undefined) {
      updates.push('task_price = ?');
      params.push(task_price);
    }
    if (driver_payment !== undefined) {
      updates.push('driver_payment = ?');
      params.push(driver_payment);
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE Tasks SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedTask = db.prepare('SELECT id, task_code, task_name, distance, task_price, driver_payment, created_at, updated_at FROM Tasks WHERE id = ?').get(id);
    
    return { success: true, data: updatedTask };
  } catch (error) {
    console.error('Error updating task:', error);
    return { success: false, error: error.message };
  }
}

// Delete a task
function deleteTask(id) {
  try {
    const db = getDatabase();
    
    // Check if task is referenced in TaskTracking
    const tableExists = (tableName) => {
      const result = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tableName);
      return !!result;
    };

    if (tableExists('TaskTracking')) {
      const trackingRefs = db.prepare('SELECT COUNT(*) as count FROM TaskTracking WHERE task_id = ?').get(id);
      if (trackingRefs.count > 0) {
        return { success: false, error: 'Cannot delete task: it is assigned to missions' };
      }
    }

    db.prepare('DELETE FROM Tasks WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting task:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTasks,
  addTask,
  updateTask,
  deleteTask,
};
