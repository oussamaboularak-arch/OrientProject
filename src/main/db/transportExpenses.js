const { getDatabase } = require('./database');

// Get all transport expenses
function getTransportExpenses() {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT te.*, t.task_code, t.task_name, t.task_price, tr.truck_number
      FROM TransportExpenses te
      LEFT JOIN Tasks t ON te.task_id = t.id
      LEFT JOIN Trucks tr ON te.truck_id = tr.id
      ORDER BY te.created_at DESC
    `).all();
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting transport expenses:', error);
    return { success: false, error: error.message };
  }
}

// Get transport expense by ID
function getTransportExpenseById(id) {
  try {
    const db = getDatabase();
    const expense = db.prepare(`
      SELECT te.*, t.task_code, t.task_name, t.task_price, tr.truck_number
      FROM TransportExpenses te
      LEFT JOIN Tasks t ON te.task_id = t.id
      LEFT JOIN Trucks tr ON te.truck_id = tr.id
      WHERE te.id = ?
    `).get(id);
    return { success: true, data: expense };
  } catch (error) {
    console.error('Error getting transport expense by ID:', error);
    return { success: false, error: error.message };
  }
}

// Add new transport expense
function addTransportExpense(expenseData) {
  try {
    const db = getDatabase();
    const { date, ownershipTruck, task, weight, amount, note, task_id, truck_id } = expenseData;
    
    const result = db.prepare(`
      INSERT INTO TransportExpenses (task_id, truck_id, date, weight, amount, description, ownership, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(task_id || null, truck_id || null, date, weight, amount, note || '', ownershipTruck || 'Company');
    
    // Return the created expense with ID
    const newExpense = db.prepare(`
      SELECT te.*, t.task_code, t.task_name, t.task_price, tr.truck_number
      FROM TransportExpenses te
      LEFT JOIN Tasks t ON te.task_id = t.id
      LEFT JOIN Trucks tr ON te.truck_id = tr.id
      WHERE te.id = ?
    `).get(result.lastID);
    
    return { success: true, data: newExpense };
  } catch (error) {
    console.error('Error adding transport expense:', error);
    return { success: false, error: error.message };
  }
}

// Update transport expense
function updateTransportExpense(id, expenseData) {
  try {
    const db = getDatabase();
    const { date, ownershipTruck, task, weight, amount, note, task_id, truck_id } = expenseData;
    
    db.prepare(`
      UPDATE TransportExpenses 
      SET task_id = ?, truck_id = ?, date = ?, weight = ?, amount = ?, description = ?, ownership = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(task_id || null, truck_id || null, date, weight, amount, note || '', ownershipTruck || 'Company', id);
    
    // Return the updated expense
    const updatedExpense = db.prepare(`
      SELECT te.*, t.task_code, t.task_name, t.task_price, tr.truck_number
      FROM TransportExpenses te
      LEFT JOIN Tasks t ON te.task_id = t.id
      LEFT JOIN Trucks tr ON te.truck_id = tr.id
      WHERE te.id = ?
    `).get(id);
    
    return { success: true, data: updatedExpense };
  } catch (error) {
    console.error('Error updating transport expense:', error);
    return { success: false, error: error.message };
  }
}

// Delete transport expense
function deleteTransportExpense(id) {
  try {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM TransportExpenses WHERE id = ?').run(id);
    return { success: true, data: result.changes > 0 };
  } catch (error) {
    console.error('Error deleting transport expense:', error);
    return { success: false, error: error.message };
  }
}

// Get transport expenses by date range
function getTransportExpensesByDateRange(startDate, endDate) {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT te.*, t.task_code, t.task_name, t.task_price, tr.truck_number
      FROM TransportExpenses te
      LEFT JOIN Tasks t ON te.task_id = t.id
      LEFT JOIN Trucks tr ON te.truck_id = tr.id
      WHERE te.date BETWEEN ? AND ?
      ORDER BY te.date DESC
    `).all(startDate, endDate);
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting transport expenses by date range:', error);
    return { success: false, error: error.message };
  }
}

// Get total expenses by date range
function getTotalExpensesByDateRange(startDate, endDate) {
  try {
    const db = getDatabase();
    const result = db.prepare(`
      SELECT 
        SUM(amount) as total_amount,
        SUM(weight) as total_weight,
        COUNT(*) as total_expenses
      FROM TransportExpenses
      WHERE date BETWEEN ? AND ?
    `).get(startDate, endDate);
    return { success: true, data: result };
  } catch (error) {
    console.error('Error getting total expenses by date range:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getTransportExpenses,
  getTransportExpenseById,
  addTransportExpense,
  updateTransportExpense,
  deleteTransportExpense,
  getTransportExpensesByDateRange,
  getTotalExpensesByDateRange
};
