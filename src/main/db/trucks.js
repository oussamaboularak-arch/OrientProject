const { getDatabase } = require('./database');

// Get all trucks
function getTrucks() {
  try {
    const db = getDatabase();
    const trucks = db.prepare(`
      SELECT t.id, t.truck_number, t.model, t.status, t.scanner_expiration_date, 
             t.first_aid_kit_expiration_date, t.fire_extinguisher_expiration_date, 
             t.trailer_id, t.created_at, t.updated_at,
             tr.plate as trailer_plate, tr.model as trailer_model
      FROM Trucks t
      LEFT JOIN Trailers tr ON t.trailer_id = tr.id
      ORDER BY t.id
    `).all();
    return { success: true, data: trucks };
  } catch (error) {
    console.error('Error getting trucks:', error);
    return { success: false, error: error.message };
  }
}

// Add a new truck
function addTruck(truckData) {
  try {
    const db = getDatabase();
    const { 
      truck_number, 
      model, 
      status = 'Available',
      scanner_expiration_date,
      first_aid_kit_expiration_date,
      fire_extinguisher_expiration_date,
      trailer_id
    } = truckData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO Trucks (truck_number, model, status, scanner_expiration_date, 
                         first_aid_kit_expiration_date, fire_extinguisher_expiration_date, 
                         trailer_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      truck_number, 
      model, 
      status,
      scanner_expiration_date || null,
      first_aid_kit_expiration_date || null,
      fire_extinguisher_expiration_date || null,
      trailer_id || null,
      now, 
      now
    );
    
    const newTruck = db.prepare(`
      SELECT t.id, t.truck_number, t.model, t.status, t.scanner_expiration_date, 
             t.first_aid_kit_expiration_date, t.fire_extinguisher_expiration_date, 
             t.trailer_id, t.created_at, t.updated_at,
             tr.plate as trailer_plate, tr.model as trailer_model
      FROM Trucks t
      LEFT JOIN Trailers tr ON t.trailer_id = tr.id
      WHERE t.id = ?
    `).get(result.lastInsertRowid);
    return { success: true, data: newTruck };
  } catch (error) {
    console.error('Error adding truck:', error);
    return { success: false, error: error.message };
  }
}

// Update a truck
function updateTruck(id, truckData) {
  try {
    const db = getDatabase();
    const { 
      truck_number, 
      model, 
      status,
      scanner_expiration_date,
      first_aid_kit_expiration_date,
      fire_extinguisher_expiration_date,
      trailer_id
    } = truckData;
    const updates = [];
    const params = [];
    
    if (truck_number !== undefined) {
      updates.push('truck_number = ?');
      params.push(truck_number);
    }
    if (model !== undefined) {
      updates.push('model = ?');
      params.push(model);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }
    if (scanner_expiration_date !== undefined) {
      updates.push('scanner_expiration_date = ?');
      params.push(scanner_expiration_date || null);
    }
    if (first_aid_kit_expiration_date !== undefined) {
      updates.push('first_aid_kit_expiration_date = ?');
      params.push(first_aid_kit_expiration_date || null);
    }
    if (fire_extinguisher_expiration_date !== undefined) {
      updates.push('fire_extinguisher_expiration_date = ?');
      params.push(fire_extinguisher_expiration_date || null);
    }
    if (trailer_id !== undefined) {
      updates.push('trailer_id = ?');
      params.push(trailer_id || null);
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE Trucks SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedTruck = db.prepare(`
      SELECT t.id, t.truck_number, t.model, t.status, t.scanner_expiration_date, 
             t.first_aid_kit_expiration_date, t.fire_extinguisher_expiration_date, 
             t.trailer_id, t.created_at, t.updated_at,
             tr.plate as trailer_plate, tr.model as trailer_model
      FROM Trucks t
      LEFT JOIN Trailers tr ON t.trailer_id = tr.id
      WHERE t.id = ?
    `).get(id);
    
    return { success: true, data: updatedTruck };
  } catch (error) {
    console.error('Error updating truck:', error);
    return { success: false, error: error.message };
  }
}

// Delete a truck
function deleteTruck(id) {
  try {
    const db = getDatabase();
    
    // Check if truck is referenced in TaskTracking if the table exists
    const tableExists = (tableName) => {
      const result = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tableName);
      return !!result;
    };

    if (tableExists('TaskTracking')) {
      const references = db.prepare('SELECT COUNT(*) as count FROM TaskTracking WHERE truck_id = ?').get(id);
      if (references.count > 0) {
        return { success: false, error: 'Cannot delete truck: it is assigned to tasks' };
      }
    }

    // Check if truck is referenced in WeeklyMissions
    const missionRefs = db.prepare('SELECT COUNT(*) as count FROM WeeklyMissions WHERE truck_id = ?').get(id);
    if (missionRefs.count > 0) {
      return { success: false, error: 'Cannot delete truck: it is assigned to missions' };
    }

    db.prepare('DELETE FROM Trucks WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting truck:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTrucks,
  addTruck,
  updateTruck,
  deleteTruck,
};
