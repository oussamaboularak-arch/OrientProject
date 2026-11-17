const { getDatabase } = require('./database');

// Get all trailers
function getTrailers() {
  try {
    const db = getDatabase();
    const trailers = db.prepare('SELECT id, plate, model, scanner_expiration_date, created_at, updated_at FROM Trailers ORDER BY id').all();
    return { success: true, data: trailers };
  } catch (error) {
    console.error('Error getting trailers:', error);
    return { success: false, error: error.message };
  }
}

// Add a new trailer
function addTrailer(trailerData) {
  try {
    const db = getDatabase();
    const { plate, model, scanner_expiration_date } = trailerData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO Trailers (plate, model, scanner_expiration_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(plate, model, scanner_expiration_date, now, now);
    
    const newTrailer = db.prepare('SELECT id, plate, model, scanner_expiration_date, created_at, updated_at FROM Trailers WHERE id = ?').get(result.lastInsertRowid);
    return { success: true, data: newTrailer };
  } catch (error) {
    console.error('Error adding trailer:', error);
    return { success: false, error: error.message };
  }
}

// Update a trailer
function updateTrailer(id, trailerData) {
  try {
    const db = getDatabase();
    const { plate, model, scanner_expiration_date } = trailerData;
    const updates = [];
    const params = [];
    
    if (plate !== undefined) {
      updates.push('plate = ?');
      params.push(plate);
    }
    if (model !== undefined) {
      updates.push('model = ?');
      params.push(model);
    }
    if (scanner_expiration_date !== undefined) {
      updates.push('scanner_expiration_date = ?');
      params.push(scanner_expiration_date);
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE Trailers SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedTrailer = db.prepare('SELECT id, plate, model, scanner_expiration_date, created_at, updated_at FROM Trailers WHERE id = ?').get(id);
    
    return { success: true, data: updatedTrailer };
  } catch (error) {
    console.error('Error updating trailer:', error);
    return { success: false, error: error.message };
  }
}

// Delete a trailer
function deleteTrailer(id) {
  try {
    const db = getDatabase();
    
    // Check if trailer is referenced in other tables
    const tableExists = (tableName) => {
      const result = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tableName);
      return !!result;
    };

    // Check if table has trailer_id column
    const tableHasColumn = (tableName, columnName) => {
      if (!tableExists(tableName)) return false;
      const result = db.prepare(`PRAGMA table_info(${tableName})`).all();
      return result.some(column => column.name === columnName);
    };

    // Check references in TaskTracking if it exists and has trailer_id column
    if (tableHasColumn('TaskTracking', 'trailer_id')) {
      const references = db.prepare('SELECT COUNT(*) as count FROM TaskTracking WHERE trailer_id = ?').get(id);
      if (references.count > 0) {
        return { success: false, error: 'Cannot delete trailer: it is assigned to tasks' };
      }
    }

    // Check references in WeeklyMissions if it exists and has trailer_id column
    if (tableHasColumn('WeeklyMissions', 'trailer_id')) {
      const missionRefs = db.prepare('SELECT COUNT(*) as count FROM WeeklyMissions WHERE trailer_id = ?').get(id);
      if (missionRefs.count > 0) {
        return { success: false, error: 'Cannot delete trailer: it is assigned to missions' };
      }
    }

    db.prepare('DELETE FROM Trailers WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting trailer:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTrailers,
  addTrailer,
  updateTrailer,
  deleteTrailer,
};
