const { getDatabase } = require('./database');

// Get all fuel expenses with related data
function getFuelExpenses() {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT fe.*, t.truck_number
      FROM FuelExpenses fe
      LEFT JOIN Trucks t ON fe.truck_id = t.id
      ORDER BY fe.start_date DESC, fe.created_at DESC
    `).all();
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting fuel expenses:', error);
    return { success: false, error: error.message };
  }
}

// Get fuel expense by ID
function getFuelExpenseById(id) {
  try {
    const db = getDatabase();
    const expense = db.prepare(`
      SELECT fe.*, t.truck_number
      FROM FuelExpenses fe
      LEFT JOIN Trucks t ON fe.truck_id = t.id
      WHERE fe.id = ?
    `).get(id);
    return { success: true, data: expense };
  } catch (error) {
    console.error('Error getting fuel expense by ID:', error);
    return { success: false, error: error.message };
  }
}

// Add new fuel expense
function addFuelExpense(expenseData) {
  try {
    const db = getDatabase();
    const { payment_type, start_date, end_date, amount, mileage, fuel_quantity, note, truck_id } = expenseData;
    
    const result = db.prepare(`
      INSERT INTO FuelExpenses (payment_type, start_date, end_date, amount, mileage, fuel_quantity, note, truck_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(payment_type, start_date, end_date, amount, mileage, fuel_quantity !== '' && fuel_quantity !== undefined ? fuel_quantity : null, note || null, truck_id || null);
    
    const newExpense = db.prepare(`
      SELECT fe.*, t.truck_number
      FROM FuelExpenses fe
      LEFT JOIN Trucks t ON fe.truck_id = t.id
      WHERE fe.id = ?
    `).get(result.lastInsertRowid);
    
    return { success: true, data: newExpense };
  } catch (error) {
    console.error('Error adding fuel expense:', error);
    return { success: false, error: error.message };
  }
}

// Update fuel expense
function updateFuelExpense(id, expenseData) {
  try {
    const db = getDatabase();
    const { payment_type, start_date, end_date, amount, mileage, fuel_quantity, note, truck_id } = expenseData;
    
    db.prepare(`
      UPDATE FuelExpenses 
      SET payment_type = ?, start_date = ?, end_date = ?, amount = ?, mileage = ?, fuel_quantity = ?, note = ?, truck_id = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(payment_type, start_date, end_date, amount, mileage, fuel_quantity !== '' && fuel_quantity !== undefined ? fuel_quantity : null, note || null, truck_id || null, id);
    
    const updatedExpense = db.prepare(`
      SELECT fe.*, t.truck_number
      FROM FuelExpenses fe
      LEFT JOIN Trucks t ON fe.truck_id = t.id
      WHERE fe.id = ?
    `).get(id);
    
    return { success: true, data: updatedExpense };
  } catch (error) {
    console.error('Error updating fuel expense:', error);
    return { success: false, error: error.message };
  }
}

// Delete fuel expense
function deleteFuelExpense(id) {
  try {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM FuelExpenses WHERE id = ?').run(id);
    return { success: true, data: result.changes > 0 };
  } catch (error) {
    console.error('Error deleting fuel expense:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getFuelExpenses,
  getFuelExpenseById,
  addFuelExpense,
  updateFuelExpense,
  deleteFuelExpense
};
