const { getDatabase } = require('./database');

// Get all tire statuses with related truck and tire-type data
function getTireStatuses() {
  try {
    const db = getDatabase();
    const records = db.prepare(`
      SELECT ts.*, t.truck_number, tt.tire_code AS tire_type_code, tt.tire_name AS tire_type_name
      FROM TireStatus ts
      LEFT JOIN Trucks t ON ts.truck_id = t.id
      LEFT JOIN TireTypes tt ON ts.tire = tt.tire_code
      ORDER BY ts.date DESC, ts.created_at DESC
    `).all();
    return { success: true, data: records };
  } catch (error) {
    console.error('Error getting tire statuses:', error);
    return { success: false, error: error.message };
  }
}

// Get tire status by ID
function getTireStatusById(id) {
  try {
    const db = getDatabase();
    const record = db.prepare(`
      SELECT ts.*, t.truck_number, tt.tire_code AS tire_type_code, tt.tire_name AS tire_type_name
      FROM TireStatus ts
      LEFT JOIN Trucks t ON ts.truck_id = t.id
      LEFT JOIN TireTypes tt ON ts.tire = tt.tire_code
      WHERE ts.id = ?
    `).get(id);
    return { success: true, data: record };
  } catch (error) {
    console.error('Error getting tire status by ID:', error);
    return { success: false, error: error.message };
  }
}

// Add new tire status
function addTireStatus(statusData) {
  try {
    const db = getDatabase();
    const { date, truck_id, tire, amount, note } = statusData;

    const result = db.prepare(`
      INSERT INTO TireStatus (date, truck_id, tire, amount, note, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(date, truck_id || null, tire || null, amount, note || null);

    const newRecord = db.prepare(`
      SELECT ts.*, t.truck_number, tt.tire_code AS tire_type_code, tt.tire_name AS tire_type_name
      FROM TireStatus ts
      LEFT JOIN Trucks t ON ts.truck_id = t.id
      LEFT JOIN TireTypes tt ON ts.tire = tt.tire_code
      WHERE ts.id = ?
    `).get(result.lastInsertRowid);

    return { success: true, data: newRecord };
  } catch (error) {
    console.error('Error adding tire status:', error);
    return { success: false, error: error.message };
  }
}

// Update tire status
function updateTireStatus(id, statusData) {
  try {
    const db = getDatabase();
    const { date, truck_id, tire, amount, note } = statusData;

    db.prepare(`
      UPDATE TireStatus
      SET date = ?, truck_id = ?, tire = ?, amount = ?, note = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(date, truck_id || null, tire || null, amount, note || null, id);

    const updatedRecord = db.prepare(`
      SELECT ts.*, t.truck_number, tt.tire_code AS tire_type_code, tt.tire_name AS tire_type_name
      FROM TireStatus ts
      LEFT JOIN Trucks t ON ts.truck_id = t.id
      LEFT JOIN TireTypes tt ON ts.tire = tt.tire_code
      WHERE ts.id = ?
    `).get(id);

    return { success: true, data: updatedRecord };
  } catch (error) {
    console.error('Error updating tire status:', error);
    return { success: false, error: error.message };
  }
}

// Delete tire status
function deleteTireStatus(id) {
  try {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM TireStatus WHERE id = ?').run(id);
    return { success: true, data: result.changes > 0 };
  } catch (error) {
    console.error('Error deleting tire status:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTireStatuses,
  getTireStatusById,
  addTireStatus,
  updateTireStatus,
  deleteTireStatus
};
