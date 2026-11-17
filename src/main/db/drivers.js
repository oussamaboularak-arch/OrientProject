const { getDatabase } = require('./database');

// Get all drivers with balance and truck information
function getDrivers() {
  try {
    const db = getDatabase();
    const drivers = db.prepare(`
      SELECT d.id, d.driver_name, d.license_number, d.phone_number, d.truck_id, 
             d.created_at, d.updated_at,
             t.truck_number, t.model as truck_model, t.status as truck_status
      FROM Drivers d
      LEFT JOIN Trucks t ON d.truck_id = t.id
      ORDER BY d.id
    `).all();
    
    // Calculate balance for each driver
    const driversWithBalance = drivers.map(driver => {
      // Sum of payments from DriverPayments table
      const paymentsResult = db.prepare('SELECT COALESCE(SUM(amount), 0) as balance FROM "DriverPayments " WHERE driver_id = ?').get(driver.id);
      
      // Sum of driver_payment from Tasks completed by this driver via TaskTracking
      const taskPaymentsResult = db.prepare(`
        SELECT COALESCE(SUM(t.driver_payment), 0) as task_balance 
        FROM TaskTracking tt
        LEFT JOIN Tasks t ON tt.task_id = t.id
        WHERE tt.driver_id = ?
      `).get(driver.id);
      
      // Total balance = payments + task payments
      const totalBalance = (paymentsResult.balance || 0) + (taskPaymentsResult.task_balance || 0);
      
      return {
        ...driver,
        balance: totalBalance
      };
    });
    
    return { success: true, data: driversWithBalance };
  } catch (error) {
    console.error('Error getting drivers:', error);
    return { success: false, error: error.message };
  }
}

// Add a new driver
function addDriver(driverData) {
  try {
    const db = getDatabase();
    const { driver_name, license_number, phone_number, truck_id } = driverData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO Drivers (driver_name, license_number, phone_number, truck_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(driver_name, license_number, phone_number, truck_id || null, now, now);
    
    const newDriver = db.prepare(`
      SELECT d.id, d.driver_name, d.license_number, d.phone_number, d.truck_id, 
             d.created_at, d.updated_at,
             t.truck_number, t.model as truck_model, t.status as truck_status
      FROM Drivers d
      LEFT JOIN Trucks t ON d.truck_id = t.id
      WHERE d.id = ?
    `).get(result.lastInsertRowid);
    return { success: true, data: newDriver };
  } catch (error) {
    console.error('Error adding driver:', error);
    return { success: false, error: error.message };
  }
}

// Update a driver
function updateDriver(id, driverData) {
  try {
    const db = getDatabase();
    const { driver_name, license_number, phone_number, truck_id } = driverData;
    const updates = [];
    const params = [];
    
    if (driver_name !== undefined) {
      updates.push('driver_name = ?');
      params.push(driver_name);
    }
    if (license_number !== undefined) {
      updates.push('license_number = ?');
      params.push(license_number);
    }
    if (phone_number !== undefined) {
      updates.push('phone_number = ?');
      params.push(phone_number);
    }
    if (truck_id !== undefined) {
      updates.push('truck_id = ?');
      params.push(truck_id || null);
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    // Always update the updated_at timestamp
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE Drivers SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedDriver = db.prepare(`
      SELECT d.id, d.driver_name, d.license_number, d.phone_number, d.truck_id, 
             d.created_at, d.updated_at,
             t.truck_number, t.model as truck_model, t.status as truck_status
      FROM Drivers d
      LEFT JOIN Trucks t ON d.truck_id = t.id
      WHERE d.id = ?
    `).get(id);
    
    return { success: true, data: updatedDriver };
  } catch (error) {
    console.error('Error updating driver:', error);
    return { success: false, error: error.message };
  }
}

// Delete a driver
function deleteDriver(id) {
  try {
    const db = getDatabase();
    // Check if driver has any payments or missions
    const hasPayments = db.prepare('SELECT COUNT(*) as count FROM "DriverPayments " WHERE driver_id = ?').get(id);
    const hasMissions = db.prepare('SELECT COUNT(*) as count FROM WeeklyMissions WHERE driver_id = ?').get(id);
    
    if (hasPayments.count > 0 || hasMissions.count > 0) {
      return { success: false, error: 'Cannot delete driver with existing payments or missions' };
    }
    
    db.prepare('DELETE FROM Drivers WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting driver:', error);
    return { success: false, error: error.message };
  }
}

// Get driver balance
function getDriverBalance(driverId) {
  try {
    const db = getDatabase();
    
    // Sum of payments from DriverPayments table
    const paymentsResult = db.prepare('SELECT COALESCE(SUM(amount), 0) as balance FROM "DriverPayments " WHERE driver_id = ?').get(driverId);
    
    // Sum of driver_payment from Tasks completed by this driver via TaskTracking
    const taskPaymentsResult = db.prepare(`
      SELECT COALESCE(SUM(t.driver_payment), 0) as task_balance 
      FROM TaskTracking tt
      LEFT JOIN Tasks t ON tt.task_id = t.id
      WHERE tt.driver_id = ?
    `).get(driverId);
    
    // Total balance = payments + task payments
    const totalBalance = (paymentsResult.balance || 0) + (taskPaymentsResult.task_balance || 0);
    
    return { success: true, data: { balance: totalBalance } };
  } catch (error) {
    console.error('Error getting driver balance:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getDrivers,
  addDriver,
  updateDriver,
  deleteDriver,
  getDriverBalance,
};

