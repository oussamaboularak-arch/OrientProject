const { getDatabase } = require('./database');
const { addDriverPayment } = require('./driverPayments');

// Get task trackings for a weekly mission
function getTaskTrackings(weeklyMissionId) {
  try {
    const db = getDatabase();
    const taskTrackings = db.prepare(`
      SELECT
        tt.id,
        tt.weeklymission_id,
        tt.task_id,
        tt.driver_id,
        tt.truck_id,
        tt.date,
        tt.weight,
        tt.notes,
        tt.created_at,
        tt.updated_at,
        t.task_code,
        t.task_name,
        t.distance,
        t.task_price,
        t.driver_payment,
        tr.truck_number,
        tr.model as truck_model
      FROM TaskTracking tt
      LEFT JOIN Tasks t ON tt.task_id = t.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      WHERE tt.weeklymission_id = ?
      ORDER BY tt.date DESC
    `).all(weeklyMissionId);
    return { success: true, data: taskTrackings };
  } catch (error) {
    console.error('Error getting task trackings:', error);
    return { success: false, error: error.message };
  }
}

// Get all task trackings across all missions
function getAllTaskTrackings() {
  try {
    const db = getDatabase();
    const taskTrackings = db.prepare(`
      SELECT
        tt.id,
        tt.weeklymission_id,
        tt.task_id,
        tt.driver_id,
        tt.truck_id,
        tt.date,
        tt.weight,
        tt.notes,
        tt.created_at,
        tt.updated_at,
        t.task_code,
        t.task_name,
        t.distance,
        t.task_price,
        t.driver_payment,
        tr.truck_number,
        tr.model as truck_model,
        wm.id as mission_id,
        d.driver_name
      FROM TaskTracking tt
      LEFT JOIN Tasks t ON tt.task_id = t.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      LEFT JOIN WeeklyMissions wm ON tt.weeklymission_id = wm.id
      LEFT JOIN Drivers d ON tt.driver_id = d.id
      ORDER BY tt.date DESC
    `).all();
    return { success: true, data: taskTrackings };
  } catch (error) {
    console.error('Error getting all task trackings:', error);
    return { success: false, error: error.message };
  }
}

// Add a new task tracking
function addTaskTracking(trackingData, skipPaymentCreation = false) {
  try {
    const db = getDatabase();
    const { weeklymission_id, task_id, driver_id, truck_id, date, weight, notes } = trackingData;
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO TaskTracking (weeklymission_id, task_id, driver_id, truck_id, date, weight, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(weeklymission_id, task_id, driver_id, truck_id, date, weight || 0, notes || '', now, now);

    const newTracking = db.prepare(`
      SELECT
        tt.id,
        tt.weeklymission_id,
        tt.task_id,
        tt.driver_id,
        tt.truck_id,
        tt.date,
        tt.weight,
        tt.notes,
        tt.created_at,
        tt.updated_at,
        t.task_code,
        t.task_name,
        t.distance,
        t.task_price,
        t.driver_payment,
        tr.truck_number,
        tr.model as truck_model
      FROM TaskTracking tt
      LEFT JOIN Tasks t ON tt.task_id = t.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      WHERE tt.id = ?
    `).get(result.lastInsertRowid);

    // Automatically create a payment with type "Mission" (unless skipped)
    if (!skipPaymentCreation && newTracking && newTracking.driver_payment !== null) {
      try {
        const paymentAmount = newTracking.driver_payment || 0;
        const paymentData = {
          weeklymissions_id: weeklymission_id,
          driver_id: driver_id,
          payment_type: 'Mission',
          date: date,
          amount: paymentAmount,
          description: newTracking.task_name || 'Mission Payment',
          task_tracking_id: newTracking.id // Store the task tracking ID in the payment
        };
        
        const paymentResult = addDriverPayment(paymentData);
        if (!paymentResult.success) {
          console.error('Error creating automatic payment for task tracking:', paymentResult.error);
          // Don't fail the task tracking creation if payment creation fails
        }
      } catch (paymentError) {
        console.error('Error creating automatic payment for task tracking:', paymentError);
        // Don't fail the task tracking creation if payment creation fails
      }
    }

    return { success: true, data: newTracking };
  } catch (error) {
    console.error('Error adding task tracking:', error);
    return { success: false, error: error.message };
  }
}

function updateTaskTracking(id, trackingData) {
  try {
    const db = getDatabase();
    const { weeklymission_id, task_id, driver_id, truck_id, date, weight, notes } = trackingData;
    const updates = [];
    const params = [];

    if (task_id !== undefined) {
      updates.push('task_id = ?');
      params.push(task_id);
    }
    if (truck_id !== undefined) {
      updates.push('truck_id = ?');
      params.push(truck_id);
    }
    if (date !== undefined) {
      updates.push('date = ?');
      params.push(date);
    }
    if (weight !== undefined) {
      updates.push('weight = ?');
      params.push(weight);
    }
    if (notes !== undefined) {
      updates.push('notes = ?');
      params.push(notes);
    }

    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    db.prepare(`UPDATE TaskTracking SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedTracking = db.prepare(`
      SELECT
        tt.id,
        tt.weeklymission_id,
        tt.task_id,
        tt.driver_id,
        tt.truck_id,
        tt.date,
        tt.weight,
        tt.notes,
        tt.created_at,
        tt.updated_at,
        t.task_code,
        t.task_name,
        t.distance,
        t.task_price,
        t.driver_payment,
        tr.truck_number,
        tr.model as truck_model
      FROM TaskTracking tt
      LEFT JOIN Tasks t ON tt.task_id = t.id
      LEFT JOIN Trucks tr ON tt.truck_id = tr.id
      WHERE tt.id = ?
    `).get(id);

    return { success: true, data: updatedTracking };
  } catch (error) {
    console.error('Error updating task tracking:', error);
    return { success: false, error: error.message };
  }
}

// Delete a task tracking
function deleteTaskTracking(id) {
  try {
    const db = getDatabase();
    db.prepare('DELETE FROM TaskTracking WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting task tracking:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTaskTrackings,
  getAllTaskTrackings,
  addTaskTracking,
  updateTaskTracking,
  deleteTaskTracking,
};
