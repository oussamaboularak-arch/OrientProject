const { getDatabase } = require('./database');

function getDriverPayments(weeklyMissionId) {
  try {
    const db = getDatabase();
    const driverPayments = db.prepare(`
      SELECT
        dp.id,
        dp.weeklymissions_id,
        dp.driver_id,
        d.driver_name,
        dp.payment_type,
        dp.date,
        dp.amount,
        dp."description " as description,
        dp.task_tracking_id,
        tt.truck_id,
        tr.truck_number,
        tt.task_id,
        tk.task_name,
        tk.task_code,
        dp.created_at,
        dp.updated_at
      FROM "DriverPayments " dp
      LEFT JOIN Drivers d ON dp.driver_id = d.id
      LEFT JOIN TaskTracking tt ON dp.task_tracking_id = tt.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      LEFT JOIN Tasks tk ON tt.task_id = tk.id
      WHERE dp.weeklymissions_id = ?
      ORDER BY dp.date DESC
    `).all(weeklyMissionId);
    return { success: true, data: driverPayments };
  } catch (error) {
    console.error('Error getting driver payments:', error);
    return { success: false, error: error.message };
  }
}

// Get all driver payments for balance calculation
function getAllDriverPayments() {
  try {
    const db = getDatabase();
    const driverPayments = db.prepare(`
      SELECT
        dp.id,
        dp.weeklymissions_id,
        dp.driver_id,
        d.driver_name,
        dp.payment_type,
        dp.date,
        dp.amount,
        dp."description " as description,
        dp.task_tracking_id,
        tt.truck_id,
        tr.truck_number,
        tt.task_id,
        tk.task_name,
        tk.task_code,
        dp.created_at,
        dp.updated_at
      FROM "DriverPayments " dp
      LEFT JOIN Drivers d ON dp.driver_id = d.id
      LEFT JOIN TaskTracking tt ON dp.task_tracking_id = tt.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      LEFT JOIN Tasks tk ON tt.task_id = tk.id
      ORDER BY dp.date DESC
    `).all();
    return { success: true, data: driverPayments };
  } catch (error) {
    console.error('Error getting all driver payments:', error);
    return { success: false, error: error.message };
  }
}

// Add a new driver payment
function addDriverPayment(paymentData) {
  try {
    const db = getDatabase();
    const { weeklymissions_id, driver_id, payment_type, date, amount, description, task_id, truck_id, task_tracking_id } = paymentData;
    const now = new Date().toISOString();
    let taskTrackingId = task_tracking_id || null;
    
    // If payment type is "Mission" and task_id/truck_id are provided, automatically create a task tracking entry
    // Skip payment creation in addTaskTracking to avoid duplicate payments
    // Use lazy require to avoid circular dependency with taskTracking.js
    const parsedTaskId = task_id ? parseInt(task_id) : null;
    const parsedTruckId = truck_id ? parseInt(truck_id) : null;
    const hasTaskId = parsedTaskId !== null && !isNaN(parsedTaskId) && parsedTaskId > 0;
    const hasTruckId = parsedTruckId !== null && !isNaN(parsedTruckId) && parsedTruckId > 0;
    
    if (payment_type === 'Mission' && hasTaskId && hasTruckId) {
      try {
        // Lazy require to break circular dependency
        const { addTaskTracking } = require('./taskTracking');
        console.log('Creating task tracking for Mission payment:', { 
          weeklymissions_id, 
          task_id: parsedTaskId, 
          truck_id: parsedTruckId, 
          driver_id, 
          date 
        });
        const trackingData = {
          weeklymission_id: weeklymissions_id,
          task_id: parsedTaskId,
          driver_id: driver_id,
          truck_id: parsedTruckId,
          date: date,
          weight: 0,
          notes: ''
        };
        
        const trackingResult = addTaskTracking(trackingData, true); // Skip payment creation
        if (!trackingResult.success) {
          console.error('Error creating automatic task tracking for Mission payment:', trackingResult.error);
          // Don't fail the payment creation if task tracking creation fails
        } else {
          taskTrackingId = trackingResult.data.id;
          console.log('Successfully created task tracking for Mission payment:', trackingResult.data);
        }
      } catch (trackingError) {
        console.error('Error creating automatic task tracking for Mission payment:', trackingError);
        // Don't fail the payment creation if task tracking creation fails
      }
    } else {
      console.log('Skipping task tracking creation:', { 
        payment_type, 
        task_id, 
        truck_id, 
        parsedTaskId, 
        parsedTruckId,
        hasTaskId, 
        hasTruckId 
      });
    }

    const result = db.prepare(`
      INSERT INTO "DriverPayments " (weeklymissions_id, driver_id, payment_type, date, amount, "description ", task_tracking_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(weeklymissions_id, driver_id, payment_type, date, amount, description || '', taskTrackingId, now, now);

    const newPayment = db.prepare(`
      SELECT
        dp.id,
        dp.weeklymissions_id,
        dp.driver_id,
        dp.payment_type,
        dp.date,
        dp.amount,
        dp."description " as description,
        dp.task_tracking_id,
        dp.created_at,
        dp.updated_at
      FROM "DriverPayments " dp
      WHERE dp.id = ?
    `).get(result.lastInsertRowid);

    return { success: true, data: newPayment };
  } catch (error) {
    console.error('Error adding driver payment:', error);
    return { success: false, error: error.message };
  }
}

// Update a driver payment
function updateDriverPayment(id, paymentData) {
  try {
    const db = getDatabase();
    const { payment_type, date, amount, description, task_id, truck_id, task_tracking_id } = paymentData;
    const updates = [];
    const params = [];

    if (payment_type !== undefined) {
      updates.push('payment_type = ?');
      params.push(payment_type);
    }
    if (date !== undefined) {
      updates.push('date = ?');
      params.push(date);
    }
    if (amount !== undefined) {
      updates.push('amount = ?');
      params.push(amount);
    }
    if (description !== undefined) {
      updates.push('"description " = ?');
      params.push(description);
    }

    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    db.prepare(`UPDATE "DriverPayments " SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    
    // If payment type is "Mission" and has task_tracking_id, update the associated task tracking
    if (payment_type === 'Mission' && task_tracking_id && task_id && truck_id) {
      try {
        // Lazy require to break circular dependency
        const { updateTaskTracking } = require('./taskTracking');
        
        // Get the payment to get driver_id and weeklymissions_id
        const payment = db.prepare(`
          SELECT weeklymissions_id, driver_id 
          FROM "DriverPayments " 
          WHERE id = ?
        `).get(id);
        
        if (payment) {
          const trackingData = {
            task_id: parseInt(task_id),
            truck_id: parseInt(truck_id),
            date: date,
            // Don't update weight and notes when updating from payment
          };
          
          const trackingResult = updateTaskTracking(task_tracking_id, trackingData);
          if (!trackingResult.success) {
            console.error('Error updating associated task tracking:', trackingResult.error);
            // Don't fail the payment update if task tracking update fails
          } else {
            console.log('Successfully updated associated task tracking:', trackingResult.data);
          }
        }
      } catch (trackingError) {
        console.error('Error updating associated task tracking:', trackingError);
        // Don't fail the payment update if task tracking update fails
      }
    }
    
    const updatedPayment = db.prepare(`
      SELECT
        dp.id,
        dp.weeklymissions_id,
        dp.driver_id,
        dp.payment_type,
        dp.date,
        dp.amount,
        dp."description " as description,
        dp.task_tracking_id,
        dp.created_at,
        dp.updated_at
      FROM "DriverPayments " dp
      WHERE dp.id = ?
    `).get(id);

    return { success: true, data: updatedPayment };
  } catch (error) {
    console.error('Error updating driver payment:', error);
    return { success: false, error: error.message };
  }
}

// Delete a driver payment
function deleteDriverPayment(id) {
  try {
    const db = getDatabase();
    
    // First, get the payment to check if it has an associated task tracking entry
    const payment = db.prepare(`
      SELECT task_tracking_id 
      FROM "DriverPayments " 
      WHERE id = ?
    `).get(id);
    
    // Delete the payment
    db.prepare('DELETE FROM "DriverPayments " WHERE id = ?').run(id);
    
    // If there's an associated task tracking entry, delete it too
    if (payment && payment.task_tracking_id) {
      try {
        // Lazy require to break circular dependency
        const { deleteTaskTracking } = require('./taskTracking');
        const deleteResult = deleteTaskTracking(payment.task_tracking_id);
        if (!deleteResult.success) {
          console.error('Error deleting associated task tracking:', deleteResult.error);
          // Don't fail the payment deletion if task tracking deletion fails
        } else {
          console.log('Successfully deleted associated task tracking:', payment.task_tracking_id);
        }
      } catch (trackingError) {
        console.error('Error deleting associated task tracking:', trackingError);
        // Don't fail the payment deletion if task tracking deletion fails
      }
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error deleting driver payment:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getDriverPayments,
  getAllDriverPayments,
  addDriverPayment,
  updateDriverPayment,
  deleteDriverPayment,
};
