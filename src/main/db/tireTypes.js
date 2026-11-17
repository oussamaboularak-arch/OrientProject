const { getDatabase } = require('./database');

// Get all tire types (Tire Code + Tire Name/Type)
function getTireTypes() {
  try {
    const db = getDatabase();
    const tireTypes = db.prepare(
      'SELECT id, tire_code, tire_name, created_at, updated_at FROM TireTypes ORDER BY tire_code'
    ).all();
    return { success: true, data: tireTypes };
  } catch (error) {
    console.error('Error getting tire types:', error);
    return { success: false, error: error.message };
  }
}

// Add a new tire type
function addTireType(tireTypeData) {
  try {
    const db = getDatabase();
    const { tire_code, tire_name } = tireTypeData;

    if (!tire_code || !String(tire_code).trim()) {
      return { success: false, error: 'Tire code is required' };
    }
    if (!tire_name || !String(tire_name).trim()) {
      return { success: false, error: 'Tire name is required' };
    }

    const code = String(tire_code).trim();
    const name = String(tire_name).trim();
    const now = new Date().toISOString();

    const existing = db.prepare('SELECT id FROM TireTypes WHERE tire_code = ?').get(code);
    if (existing) {
      return { success: false, error: 'Tire code already exists' };
    }

    const result = db.prepare(`
      INSERT INTO TireTypes (tire_code, tire_name, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(code, name, now, now);

    const newTireType = db.prepare(
      'SELECT id, tire_code, tire_name, created_at, updated_at FROM TireTypes WHERE id = ?'
    ).get(result.lastInsertRowid);
    return { success: true, data: newTireType };
  } catch (error) {
    console.error('Error adding tire type:', error);
    return { success: false, error: error.message };
  }
}

// Update a tire type (keeps tire_code unique; propagates new code to TireStatus rows using it)
function updateTireType(id, tireTypeData) {
  try {
    const db = getDatabase();

    const current = db.prepare('SELECT id, tire_code FROM TireTypes WHERE id = ?').get(id);
    if (!current) {
      return { success: false, error: 'Tire type not found' };
    }

    const { tire_code, tire_name } = tireTypeData;

    if (tire_code !== undefined && !String(tire_code).trim()) {
      return { success: false, error: 'Tire code is required' };
    }
    if (tire_name !== undefined && !String(tire_name).trim()) {
      return { success: false, error: 'Tire name is required' };
    }

    if (tire_code !== undefined) {
      const code = String(tire_code).trim();
      const existing = db.prepare('SELECT id FROM TireTypes WHERE tire_code = ? AND id != ?').get(code, id);
      if (existing) {
        return { success: false, error: 'Tire code already exists' };
      }
    }

    const updates = [];
    const params = [];

    if (tire_code !== undefined) {
      updates.push('tire_code = ?');
      params.push(String(tire_code).trim());
    }
    if (tire_name !== undefined) {
      updates.push('tire_name = ?');
      params.push(String(tire_name).trim());
    }

    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    db.prepare(`UPDATE TireTypes SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    // Keep TireStatus history consistent when a code is renamed
    if (tire_code !== undefined && String(tire_code).trim() !== current.tire_code) {
      try {
        db.prepare('UPDATE TireStatus SET tire = ? WHERE tire = ?').run(String(tire_code).trim(), current.tire_code);
      } catch (e) {
        // TireStatus table may not exist in very old databases; ignore
      }
    }

    const updated = db.prepare(
      'SELECT id, tire_code, tire_name, created_at, updated_at FROM TireTypes WHERE id = ?'
    ).get(id);
    return { success: true, data: updated };
  } catch (error) {
    console.error('Error updating tire type:', error);
    return { success: false, error: error.message };
  }
}

// Delete a tire type (blocked while referenced by TireStatus rows)
function deleteTireType(id) {
  try {
    const db = getDatabase();

    const tireType = db.prepare('SELECT id, tire_code FROM TireTypes WHERE id = ?').get(id);
    if (!tireType) {
      return { success: false, error: 'Tire type not found' };
    }

    try {
      const usage = db.prepare('SELECT COUNT(*) as count FROM TireStatus WHERE tire = ?').get(tireType.tire_code);
      if (usage && usage.count > 0) {
        return { success: false, error: 'Cannot delete tire type that is used in tire statuses' };
      }
    } catch (e) {
      // TireStatus table may not exist in very old databases; ignore
    }

    db.prepare('DELETE FROM TireTypes WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting tire type:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTireTypes,
  addTireType,
  updateTireType,
  deleteTireType,
};
