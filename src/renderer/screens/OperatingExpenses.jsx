import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport } from 'react-icons/fa';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function OperatingExpenses() {
  const { auth } = useContext(AuthContext);
  const [expenses, setExpenses] = useState([]);
  const [filteredExpenses, setFilteredExpenses] = useState([]);
  const [expenseTypes, setExpenseTypes] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showDeleteError, setShowDeleteError] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [formData, setFormData] = useState({
    date: '',
    expense_type_id: '',
    truck_id: '',
    amount: '',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    console.log('Operating expenses filter effect triggered:', { searchTerm, expensesCount: expenses.length }); // Debug log
    
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredExpenses(expenses);
      console.log('No search term, showing all expenses:', expenses.length); // Debug log
      return;
    }

    setIsFiltering(false); // Remove loading state for immediate results
    const filtered = expenses.filter(expense => 
      expense.expense_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (expense.description && expense.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (expense.truck_number && expense.truck_number.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredExpenses(filtered);
    console.log('Filtered operating expenses:', { searchTerm, filteredCount: filtered.length }); // Debug log
  }, [searchTerm, expenses]);

  useEffect(() => {
    const handleOperatingExpensesSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Operating expenses search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('operatingExpensesSearch', handleOperatingExpensesSearch);
    
    return () => {
      window.removeEventListener('operatingExpensesSearch', handleOperatingExpensesSearch);
    };
  }, []);

  useEffect(() => {
    if (!selectedExpenseId) return;
    const exists = expenses.some((expense) => expense.id === selectedExpenseId);
    if (!exists) {
      setSelectedExpenseId(null);
    }
  }, [expenses, selectedExpenseId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [expensesResult, expenseTypesResult, trucksResult] = await Promise.all([
        window.electronAPI.getOperatingExpenses(),
        window.electronAPI.getExpenseTypes(),
        window.electronAPI.getTrucks()
      ]);

      if (expensesResult.success) {
        setExpenses(expensesResult.data);
      }
      if (expenseTypesResult.success) {
        setExpenseTypes(expenseTypesResult.data);
      }
      if (trucksResult.success) {
        setTrucks(trucksResult.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    // Validation
    const errors = {};
    if (!formData.date.trim()) {
      errors.date = 'Date is required';
    }

    if (!formData.expense_type_id) {
      errors.expense_type_id = 'Expense type is required';
    }

    if (formData.amount < 0) {
      errors.amount = 'Amount cannot be negative';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      let result;
      if (editingExpense) {
        result = await window.electronAPI.updateOperatingExpense(editingExpense.id, formData);
      } else {
        result = await window.electronAPI.addOperatingExpense(formData);
      }

      if (result.success) {
        const wasEditing = !!editingExpense;
        await loadData();
        handleCloseModal();
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      } else {
        setFormErrors({ submit: 'Failed to save expense. Please try again.' });
      }
    } catch (error) {
      console.error('Error saving expense:', error);
      setFormErrors({ submit: error.message || 'An error occurred while saving the expense.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteOperatingExpense(id);
      if (result.success) {
        await loadData();
        setSelectedExpenseId(null);
        setExpenseToDelete(null);
        setShowDeleteConfirm(false);
        setShowDeleteNotification(true);
        setTimeout(() => {
          setShowDeleteNotification(false);
        }, 2500);
      } else {
        setDeleteErrorMessage(result.error);
        setShowDeleteError(true);
      }
    } catch (error) {
      console.error('Error deleting expense:', error);
      setDeleteErrorMessage(error.message);
      setShowDeleteError(true);
    }
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    setFormData({
      date: expense.date || '',
      expense_type_id: expense.expense_type_id || '',
      truck_id: expense.truck_id || '',
      amount: expense.amount || '',
      description: expense.description || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedExpenseId) return;
    const expense = expenses.find((e) => e.id === selectedExpenseId);
    if (expense) {
      handleEdit(expense);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedExpenseId) return;
    const expense = expenses.find((e) => e.id === selectedExpenseId);
    if (expense) {
      setExpenseToDelete(expense);
      setShowDeleteConfirm(true);
    }
  };

  const handleDateChange = (e) => {
    setFormData({ ...formData, date: e.target.value });
    if (formErrors.date) {
      setFormErrors({ ...formErrors, date: '' });
    }
  };

  const handleExpenseTypeChange = (e) => {
    setFormData({ ...formData, expense_type_id: e.target.value });
    if (formErrors.expense_type_id) {
      setFormErrors({ ...formErrors, expense_type_id: '' });
    }
  };

  const handleTruckChange = (e) => {
    setFormData({ ...formData, truck_id: e.target.value });
  };

  const handleAmountChange = (e) => {
    const numValue = parseFloat(e.target.value) || 0;
    setFormData({ ...formData, amount: numValue });
    if (formErrors.amount) {
      setFormErrors({ ...formErrors, amount: '' });
    }
  };

  const handleDescriptionChange = (e) => {
    setFormData({ ...formData, description: e.target.value });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingExpense(null);
    setFormData({
      date: '',
      expense_type_id: '',
      truck_id: '',
      amount: '',
      description: '',
    });
    setFormErrors({});
  };

  // Export functions
  const handleXLSXExport = () => {
    const exportData = generateExportData();
    
    if (exportData.length === 0) {
      alert('No data to export.');
      return;
    }
    
    downloadExcel(exportData);
  };

  const generateExportData = () => {
    return filteredExpenses.map(expense => ({
      'ID': expense.id,
      'Date': expense.date || '',
      'Expense Type': expense.expense_type || '',
      'Truck': expense.truck_number || 'N/A',
      'Amount (DZD)': expense.amount || 0,
      'Description': expense.description || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();
      
      const formattedData = data.map(item => ({
        'ID': item['ID'],
        'Date': item['Date'],
        'Expense Type': item['Expense Type'],
        'Truck': item['Truck'],
        'Amount (DZD)': Number(Number(item['Amount (DZD)']).toFixed(2)),
        'Description': item['Description']
      }));
      
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['ID', 'Date', 'Expense Type', 'Truck', 'Amount (DZD)', 'Description'] 
      });
      
      const colWidths = [
        { wch: 8 },  // ID
        { wch: 15 }, // Date
        { wch: 25 }, // Expense Type
        { wch: 20 }, // Truck
        { wch: 18 }, // Amount
        { wch: 40 }  // Description
      ];
      
      if (!ws['!cols']) ws['!cols'] = [];
      ws['!cols'] = colWidths;
      
      const headerStyle = {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '4F46E5' } },
        alignment: { horizontal: 'center', vertical: 'center' }
      };
      
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = { c: C, r: 0 };
        const cellRef = XLSX.utils.encode_cell(cellAddress);
        if (!ws[cellRef]) continue;
        ws[cellRef].s = headerStyle;
      }
      
      // Amount column formatting
      for (let R = 1; R <= range.e.r; R++) {
        const amountCell = XLSX.utils.encode_cell({ r: R, c: 4 });
        if (ws[amountCell]) {
          ws[amountCell].t = 'n';
          ws[amountCell].z = '0.00';
          ws[amountCell].s = { ...(ws[amountCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }
      
      XLSX.utils.book_append_sheet(wb, ws, 'Operating Expenses');
      const fileName = `OperatingExpenses_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  // Columns for MUI Data Grid
  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    { 
      field: 'date', 
      headerName: 'Date', 
      minWidth: 120, 
      flex: 0.8,
      valueGetter: (value, row) => row.date || '',
    },
    { 
      field: 'expense_type', 
      headerName: 'Expense Type', 
      minWidth: 180, 
      flex: 1.2,
      valueGetter: (value, row) => row.expense_type || '',
    },
    { 
      field: 'truck_number', 
      headerName: 'Truck', 
      minWidth: 120, 
      flex: 0.8,
      valueGetter: (value, row) => row.truck_number || 'N/A',
    },
    {
      field: 'amount',
      headerName: 'Amount (DZD)',
      type: 'number',
      width: 140,
      valueGetter: (value, row) => row.amount || 0,
      renderCell: (params) => (
        <span className="font-semibold">{formatAmount(params.value)}</span>
      ),
    },
    {
      field: 'description',
      headerName: 'Description',
      minWidth: 220,
      flex: 1.5,
      valueGetter: (value, row) => row.description || '',
    },
  ];

  const rows = filteredExpenses.map((e, index) => ({ 
    ...e, 
    id: e.id || `expense-${index}` 
  }));

  if (auth?.role !== 'admin' && auth?.role !== 'manager') {
    return (
      <div className="p-8">
        <h1 className="text-gray-800 text-3xl mb-2">Access Denied</h1>
        <p className="text-gray-600">You don't have permission to view this page.</p>
      </div>
    );
  }

  return (
    <>
      {/* Header Section */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Operating Expenses Management</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedExpenseId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedExpenseId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedExpenseId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedExpenseId
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaTrashAlt /> Delete
            </button>
            <button
              onClick={handleXLSXExport}
              className="flex items-center gap-2 bg-green-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-green-700"
            >
              <FaFileExport /> XLSX
            </button>
          </div>
        </div>
      </div>

      {/* Content container */}
      <div className="mt-4">
        <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg">
          <div style={{ width: '100%', height: 'calc(100vh - 240px)' }}>
            <DataGrid
              rows={rows}
              columns={columns}
              loading={loading}
              disableRowSelectionOnClick
              onRowClick={(params) => setSelectedExpenseId(params.row.id)}
              onRowDoubleClick={(params) => {
                setSelectedExpenseId(params.row.id);
                handleEditSelected();
              }}
              getRowClassName={(params) => 
                selectedExpenseId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
              }
              initialState={{
                pagination: { paginationModel: { page: 0, pageSize: 100 } },
                columns: {
                  columnVisibilityModel: {
                    id: false,
                  },
                },
              }}
              pageSizeOptions={[100]}
              sx={{
                '& .MuiDataGrid-root': {
                  backgroundColor: '#FDFDFD',
                },
                '& .MuiDataGrid-main': {
                  backgroundColor: '#FDFDFD',
                },
                '& .MuiDataGrid-columnHeaders': {
                  backgroundColor: '#F4F4F4',
                  borderBottom: '2px solid #9CA3AF',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: '#374151',
                },
                '& .MuiDataGrid-columnHeader': {
                  backgroundColor: '#F4F4F4',
                  '&:focus': {
                    outline: 'none',
                  },
                  '&:focus-within': {
                    outline: 'none',
                  },
                },
                '& .MuiDataGrid-columnSeparator': {
                  color: '#D1D5DB',
                  opacity: 1,
                },
                '& .MuiDataGrid-footerContainer': {
                  color: '#D1D5DB',
                  backgroundColor: '#F4F4F4',
                },
                '& .MuiDataGrid-row': {
                  cursor: 'pointer',
                  transition: 'background-color 0.2s ease',
                },
                '& .MuiDataGrid-row:hover': {
                  backgroundColor: '#f9fafb',
                },
                '& .MuiDataGrid-row.Mui-selected': {
                  backgroundColor: '#eef2ff',
                  borderLeft: '4px solid #6366f1',
                },
              }}
            />
          </div>
        </div>
      </div>

      {showModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={handleCloseModal}>
          <div className="bg-white rounded-xl w-full max-w-4xl shadow-2xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingExpense ? 'Edit Operating Expense' : 'Add New Operating Expense'}</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCloseModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {formErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{formErrors.submit}</p>
                </div>
              )}

              {/* First Row */}
              <div className="grid grid-cols-12 gap-4">
                {/* Date - 30% width */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Date</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={handleDateChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.date ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.date && (
                    <p className="text-red-500 text-sm">{formErrors.date}</p>
                  )}
                </div>

                {/* Expense Type - 70% width */}
                <div className="col-span-12 md:col-span-8 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Expense Type</label>
                  <select
                    value={formData.expense_type_id}
                    onChange={handleExpenseTypeChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.expense_type_id ? 'border-red-500' : 'border-gray-200'
                    }`}
                  >
                    <option value="">Select expense type</option>
                    {expenseTypes.map(expenseType => (
                      <option key={expenseType.id} value={expenseType.id}>
                        {expenseType.expense_type}
                      </option>
                    ))}
                  </select>
                  {formErrors.expense_type_id && (
                    <p className="text-red-500 text-sm">{formErrors.expense_type_id}</p>
                  )}
                </div>
              </div>

              {/* Second Row */}
              <div className="grid grid-cols-12 gap-4">
                {/* Truck - 50% width */}
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Truck (Optional)</label>
                  <select
                    value={formData.truck_id}
                    onChange={handleTruckChange}
                    className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200"
                  >
                    <option value="">Select truck</option>
                    {trucks.map(truck => (
                      <option key={truck.id} value={truck.id}>
                        {truck.truck_number}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Amount - 50% width */}
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Amount (DZD)</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={handleAmountChange}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.amount ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.amount && (
                    <p className="text-red-500 text-sm">{formErrors.amount}</p>
                  )}
                </div>
              </div>

              {/* Description Row */}
              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Description</label>
                <textarea
                  value={formData.description}
                  onChange={handleDescriptionChange}
                  placeholder="Enter expense description..."
                  rows={3}
                  className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200 resize-none"
                />
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Saving...' : (editingExpense ? 'Update Expense' : 'Add Expense')}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowDeleteConfirm(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-gray-800 text-xl font-semibold mb-4">Confirm Delete</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this operating expense? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(expenseToDelete.id)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Error Modal */}
      {showDeleteError && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowDeleteError(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-gray-800 text-xl font-semibold mb-4">Delete Error</h3>
            <p className="text-gray-600 mb-6">
              {deleteErrorMessage || 'An error occurred while deleting the expense.'}
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => setShowDeleteError(false)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Save Notification */}
      {showSaveNotification && createPortal(
        <div className="fixed top-4 right-4 bg-green-50 border border-green-200 rounded-lg p-4 z-50 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <p className="text-green-700 font-medium">
              Operating expense {saveMessage} successfully!
            </p>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Notification */}
      {showDeleteNotification && createPortal(
        <div className="fixed top-4 right-4 bg-green-50 border border-green-200 rounded-lg p-4 z-50 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <p className="text-green-700 font-medium">
              Operating expense deleted successfully!
            </p>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default OperatingExpenses;