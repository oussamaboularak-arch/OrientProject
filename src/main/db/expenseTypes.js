const { getDatabase } = require('./database');

// Get all expense types
function getExpenseTypes() {
  try {
    const db = getDatabase();
    const expenseTypes = db.prepare('SELECT id, expense_type, category, is_default, created_at, updated_at FROM ExpenseTypes ORDER BY is_default DESC, id').all();
    
    return { success: true, data: expenseTypes };
  } catch (error) {
    console.error('Error getting expense types:', error);
    return { success: false, error: error.message };
  }
}

// Add a new expense type
function addExpenseType(expenseTypeData) {
  try {
    const db = getDatabase();
    const { expense_type, category = 'Direct costs' } = expenseTypeData;
    const now = new Date().toISOString();
    
    // Check if expense type already exists
    const existing = db.prepare('SELECT id FROM ExpenseTypes WHERE expense_type = ?').get(expense_type);
    if (existing) {
      return { success: false, error: 'Expense type already exists' };
    }
    
    const result = db.prepare(`
      INSERT INTO ExpenseTypes (expense_type, category, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(expense_type, category, now, now);
    
    const newExpenseType = db.prepare('SELECT id, expense_type, category, is_default, created_at, updated_at FROM ExpenseTypes WHERE id = ?').get(result.lastInsertRowid);
    return { success: true, data: newExpenseType };
  } catch (error) {
    console.error('Error adding expense type:', error);
    return { success: false, error: error.message };
  }
}

// Update an expense type
function updateExpenseType(id, expenseTypeData) {
  try {
    const db = getDatabase();
    
    // Check if this is a default expense type
    const expenseType = db.prepare('SELECT is_default FROM ExpenseTypes WHERE id = ?').get(id);
    if (!expenseType) {
      return { success: false, error: 'Expense type not found' };
    }
    
    if (expenseType.is_default === 1) {
      return { success: false, error: 'Cannot edit default expense types' };
    }
    
    const { expense_type, category } = expenseTypeData;
    
    // Check if new expense type already exists (excluding current record)
    if (expense_type !== undefined) {
      const existing = db.prepare('SELECT id FROM ExpenseTypes WHERE expense_type = ? AND id != ?').get(expense_type, id);
      if (existing) {
        return { success: false, error: 'Expense type already exists' };
      }
    }
    
    const updates = [];
    const params = [];
    
    if (expense_type !== undefined) {
      updates.push('expense_type = ?');
      params.push(expense_type);
    }
    if (category !== undefined) {
      updates.push('category = ?');
      params.push(category || 'Direct costs');
    }
    
    if (updates.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    // Always update the updated_at timestamp
    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    
    db.prepare(`UPDATE ExpenseTypes SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updatedExpenseType = db.prepare('SELECT id, expense_type, category, is_default, created_at, updated_at FROM ExpenseTypes WHERE id = ?').get(id);
    
    return { success: true, data: updatedExpenseType };
  } catch (error) {
    console.error('Error updating expense type:', error);
    return { success: false, error: error.message };
  }
}

// Delete an expense type
function deleteExpenseType(id) {
  try {
    const db = getDatabase();
    
    // Check if this is a default expense type
    const expenseType = db.prepare('SELECT is_default FROM ExpenseTypes WHERE id = ?').get(id);
    if (!expenseType) {
      return { success: false, error: 'Expense type not found' };
    }
    
    if (expenseType.is_default === 1) {
      return { success: false, error: 'Cannot delete default expense types' };
    }
    
    // Check if expense type is used in any payments
    const hasPayments = db.prepare('SELECT COUNT(*) as count FROM "DriverPayments " WHERE payment_type = (SELECT expense_type FROM ExpenseTypes WHERE id = ?)').get(id);
    
    if (hasPayments.count > 0) {
      return { success: false, error: 'Cannot delete expense type that is used in payments' };
    }
    
    db.prepare('DELETE FROM ExpenseTypes WHERE id = ?').run(id);
    return { success: true };
  } catch (error) {
    console.error('Error deleting expense type:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  getExpenseTypes,
  addExpenseType,
  updateExpenseType,
  deleteExpenseType,
};

