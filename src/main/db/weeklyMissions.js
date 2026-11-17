const { getDatabase } = require('./database');

// Get all weekly missions with driver and truck details
function getWeeklyMissions() {
  try {
    const db = getDatabase();
    const weeklyMissions = db.prepare(`
      SELECT
        wm.id,
        wm.driver_id,
        wm.truck_id,
        wm.start_date,
        wm.end_date,
        wm.meillage,
        wm.status,
        wm.created_at,
        wm.updated_at,
        d.driver_name,
        d.license_number,
        d.phone_number,
        t.truck_number,
        t.model,
        t.status as truck_status
      FROM WeeklyMissions wm
      LEFT JOIN Drivers d ON wm.driver_id = d.id
      LEFT JOIN Trucks t ON wm.truck_id = t.id
      ORDER BY wm.id DESC
    `).all();
    return { success: true, data: weeklyMissions };
  } catch (error) {
    console.error('Error getting weekly missions:', error);
    return { success: false, error: error.message };
  }
}

// Add a new weekly mission
function addWeeklyMission(missionData) {
  try {
    const db = getDatabase();
    const { driver_id, truck_id, start_date, end_date, meillage, status = 'Active' } = missionData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO WeeklyMissions (driver_id, truck_id, start_date, end_date, meillage, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(driver_id, truck_id, start_date, end_date, meillage || 0, status, now, now);

    const newMission = db.prepare(`
      SELECT
        wm.id,
        wm.driver_id,
        wm.truck_id,
        wm.start_date,
        wm.end_date,
        wm.meillage,
        wm.status,
        wm.created_at,
        wm.updated_at,
        d.driver_name,
        d.license_number,
        d.phone_number,
        t.truck_number,
        t.model,
        t.status as truck_status
      FROM WeeklyMissions wm
      LEFT JOIN Drivers d ON wm.driver_id = d.id
      LEFT JOIN Trucks t ON wm.truck_id = t.id
      WHERE wm.id = ?
    `).get(result.lastInsertRowid);

    return { success: true, data: newMission };
  } catch (error) {
    console.error('Error adding weekly mission:', error);
    return { success: false, error: error.message };
  }
}

// Update a weekly mission
function updateWeeklyMission(id, missionData) {
  try {
    const db = getDatabase();
    const { driver_id, truck_id, start_date, end_date, meillage, status } = missionData;
    const updates = [];
    const params = [];

    if (driver_id !== undefined) {
      updates.push('driver_id = ?');
      params.push(driver_id);
    }
    if (truck_id !== undefined) {
      updates.push('truck_id = ?');
      params.push(truck_id);
    }
    if (start_date !== undefined) {
      updates.push('start_date = ?');
      params.push(start_date);
    }
    if (end_date !== undefined) {
      updates.push('end_date = ?');
      params.push(end_date);
    }
    if (meillage !== undefined) {
      updates.push('meillage = ?');
      params.push(meillage);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    db.prepare(`UPDATE WeeklyMissions SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedMission = db.prepare(`
      SELECT
        wm.id,
        wm.driver_id,
        wm.truck_id,
        wm.start_date,
        wm.end_date,
        wm.meillage,
        wm.status,
        wm.created_at,
        wm.updated_at,
        d.driver_name,
        d.license_number,
        d.phone_number,
        t.truck_number,
        t.model,
        t.status as truck_status
      FROM WeeklyMissions wm
      LEFT JOIN Drivers d ON wm.driver_id = d.id
      LEFT JOIN Trucks t ON wm.truck_id = t.id
      WHERE wm.id = ?
    `).get(id);

    return { success: true, data: updatedMission };
  } catch (error) {
    console.error('Error updating weekly mission:', error);
    return { success: false, error: error.message };
  }
}

// Delete a weekly mission
function deleteWeeklyMission(id) {
  try {
    const db = getDatabase();
    
    // Check if weekly mission is referenced in TaskTracking
    const tableExists = (tableName) => {
      const result = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tableName);
      return !!result;
    };

    if (tableExists('TaskTracking')) {
      const trackingRefs = db.prepare('SELECT COUNT(*) as count FROM TaskTracking WHERE weeklymission_id = ?').get(id);
      if (trackingRefs.count > 0) {
        return { success: false, error: 'Cannot delete weekly mission: it has assigned tasks' };
      }
    }

    // Check if weekly mission has driver payments
    if (tableExists('DriverPayments ')) {
      const paymentRefs = db.prepare('SELECT COUNT(*) as count FROM "DriverPayments " WHERE weeklymissions_id = ?').get(id);
      if (paymentRefs.count > 0) {
        return { success: false, error: 'Cannot delete weekly mission: it has driver payments' };
      }
    }

    db.prepare('DELETE FROM WeeklyMissions WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting weekly mission:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getWeeklyMissions,
  addWeeklyMission,
  updateWeeklyMission,
  deleteWeeklyMission,
};
