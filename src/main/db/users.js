const { getDatabase } = require('./database');

// Get all users
function getUsers() {
  try {
    const db = getDatabase();
    const users = db.prepare('SELECT ID as id, username, password, role, isActive, created_at, updated_at FROM Users WHERE isActive = 1 ORDER BY ID').all();
    return { success: true, data: users };
  } catch (error) {
    console.error('Error getting users:', error);
    return { success: false, error: error.message };
  }
}

// Add a new user
function addUser(userData) {
  try {
    const db = getDatabase();
    const { username, password, role } = userData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO Users (username, password, role, isActive, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(username, password, role, 1, now, now);
    
    const newUser = db.prepare('SELECT ID as id, username, password, role, isActive, created_at, updated_at FROM Users WHERE ID = ?').get(result.lastInsertRowid);
    return { success: true, data: newUser };
  } catch (error) {
    console.error('Error adding user:', error);
    return { success: false, error: error.message };
  }
}

// Update a user
function updateUser(id, userData) {
  try {
    const db = getDatabase();
    const { username, password, role } = userData;
    const updates = [];
    const params = [];
    
    if (username !== undefined) {
      updates.push('username = ?');
      params.push(username);
    }
    if (password !== undefined) {
      updates.push('password = ?');
      params.push(password);
    }
    if (role !== undefined) {
      updates.push('role = ?');
      params.push(role);
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    // Always update the updated_at timestamp
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE Users SET ${updates.join(', ')} WHERE ID = ?`).run(...params);
    const updatedUser = db.prepare('SELECT ID as id, username, password, role, isActive, created_at, updated_at FROM Users WHERE ID = ?').get(id);
    
    return { success: true, data: updatedUser };
  } catch (error) {
    console.error('Error updating user:', error);
    return { success: false, error: error.message };
  }
}

// Delete a user (soft delete by setting isActive = 0)
function deleteUser(id) {
  try {
    const db = getDatabase();
    // Prevent deletion of admin user
    const user = db.prepare('SELECT * FROM Users WHERE ID = ?').get(id);
    if (user && user.role === 'admin') {
      return { success: false, error: 'Cannot delete admin user' };
    }
    
    // Soft delete: set isActive to 0 instead of deleting
    db.prepare('UPDATE Users SET isActive = 0, updated_at = ? WHERE ID = ?').run(new Date().toISOString(), id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting user:', error);
    return { success: false, error: error.message };
  }
}

// Validate login
function validateLogin(username, password) {
  try {
    const db = getDatabase();
    const user = db.prepare('SELECT * FROM Users WHERE username = ? AND password = ? AND isActive = 1').get(username, password);
    
    if (user) {
      return { 
        success: true, 
        data: { 
          username: user.username, 
          role: user.role 
        } 
      };
    }
    
    return { success: false, error: 'Invalid credentials' };
  } catch (error) {
    console.error('Error validating login:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getUsers,
  addUser,
  updateUser,
  deleteUser,
  validateLogin,
};

