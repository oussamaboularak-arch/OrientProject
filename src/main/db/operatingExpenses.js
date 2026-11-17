const { getDatabase } = require('./database');

// Get all operating expenses with related data
function getOperatingExpenses() {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      ORDER BY oe.date DESC, oe.created_at DESC
    `).all();
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting operating expenses:', error);
    return { success: false, error: error.message };
  }
}

// Get operating expense by ID
function getOperatingExpenseById(id) {
  try {
    const db = getDatabase();
    const expense = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.id = ?
    `).get(id);
    return { success: true, data: expense };
  } catch (error) {
    console.error('Error getting operating expense by ID:', error);
    return { success: false, error: error.message };
  }
}

// Add new operating expense
function addOperatingExpense(expenseData) {
  try {
    const db = getDatabase();
    const { date, expense_type_id, truck_id, amount, description } = expenseData;
    
    const result = db.prepare(`
      INSERT INTO OperatingExpenses (date, expense_type_id, truck_id, amount, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(date, expense_type_id, truck_id || null, amount, description || '');
    
    // Return the created expense with related data
    const newExpense = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.id = ?
    `).get(result.lastInsertRowid);
    
    return { success: true, data: newExpense };
  } catch (error) {
    console.error('Error adding operating expense:', error);
    return { success: false, error: error.message };
  }
}

// Update operating expense
function updateOperatingExpense(id, expenseData) {
  try {
    const db = getDatabase();
    const { date, expense_type_id, truck_id, amount, description } = expenseData;
    
    db.prepare(`
      UPDATE OperatingExpenses 
      SET date = ?, expense_type_id = ?, truck_id = ?, amount = ?, description = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(date, expense_type_id, truck_id || null, amount, description || '', id);
    
    // Return the updated expense with related data
    const updatedExpense = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.id = ?
    `).get(id);
    
    return { success: true, data: updatedExpense };
  } catch (error) {
    console.error('Error updating operating expense:', error);
    return { success: false, error: error.message };
  }
}

// Delete operating expense
function deleteOperatingExpense(id) {
  try {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM OperatingExpenses WHERE id = ?').run(id);
    return { success: true, data: result.changes > 0 };
  } catch (error) {
    console.error('Error deleting operating expense:', error);
    return { success: false, error: error.message };
  }
}

// Get operating expenses by date range
function getOperatingExpensesByDateRange(startDate, endDate) {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.date BETWEEN ? AND ?
      ORDER BY oe.date DESC
    `).all(startDate, endDate);
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting operating expenses by date range:', error);
    return { success: false, error: error.message };
  }
}

// Get total operating expenses by date range
function getTotalOperatingExpensesByDateRange(startDate, endDate) {
  try {
    const db = getDatabase();
    const result = db.prepare(`
      SELECT 
        SUM(amount) as total_amount,
        COUNT(*) as total_expenses
      FROM OperatingExpenses
      WHERE date BETWEEN ? AND ?
    `).get(startDate, endDate);
    return { success: true, data: result };
  } catch (error) {
    console.error('Error getting total operating expenses by date range:', error);
    return { success: false, error: error.message };
  }
}

// Get operating expenses by expense type
function getOperatingExpensesByType(expenseTypeId) {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.expense_type_id = ?
      ORDER BY oe.date DESC
    `).all(expenseTypeId);
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting operating expenses by type:', error);
    return { success: false, error: error.message };
  }
}

// Get operating expenses by truck
function getOperatingExpensesByTruck(truckId) {
  try {
    const db = getDatabase();
    const expenses = db.prepare(`
      SELECT oe.*, et.expense_type, t.truck_number
      FROM OperatingExpenses oe
      LEFT JOIN ExpenseTypes et ON oe.expense_type_id = et.id
      LEFT JOIN Trucks t ON oe.truck_id = t.id
      WHERE oe.truck_id = ?
      ORDER BY oe.date DESC
    `).all(truckId);
    return { success: true, data: expenses };
  } catch (error) {
    console.error('Error getting operating expenses by truck:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getOperatingExpenses,
  getOperatingExpenseById,
  addOperatingExpense,
  updateOperatingExpense,
  deleteOperatingExpense,
  getOperatingExpensesByDateRange,
  getTotalOperatingExpensesByDateRange,
  getOperatingExpensesByType,
  getOperatingExpensesByTruck
};