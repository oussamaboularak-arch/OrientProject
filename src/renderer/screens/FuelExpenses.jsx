import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport } from 'react-icons/fa';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function FuelExpenses() {
  const { auth } = useContext(AuthContext);
  const [expenses, setExpenses] = useState([]);
  const [filteredExpenses, setFilteredExpenses] = useState([]);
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
  
  const paymentTypes = ['Company Fuel', 'NAFTAL Card', 'Cash', 'None'];

  const [formData, setFormData] = useState({
    start_date: '',
    end_date: '',
    payment_type: 'Company Fuel',
    truck_id: '',
    amount: '',
    mileage: '',
    fuel_quantity: '',
    note: '',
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
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredExpenses(expenses);
      return;
    }

    setIsFiltering(false);
    const filtered = expenses.filter(expense => 
      (expense.payment_type && expense.payment_type.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (expense.truck_number && expense.truck_number.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredExpenses(filtered);
  }, [searchTerm, expenses]);

  useEffect(() => {
    const handleSearch = (event) => {
      const { searchTerm } = event.detail;
      setSearchTerm(searchTerm);
    };

    window.addEventListener('fuelExpensesSearch', handleSearch);
    
    return () => {
      window.removeEventListener('fuelExpensesSearch', handleSearch);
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
      const [expensesResult, trucksResult] = await Promise.all([
        window.electronAPI.getFuelExpenses(),
        window.electronAPI.getTrucks()
      ]);

      if (expensesResult.success) {
        setExpenses(expensesResult.data);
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

    const errors = {};
    if (!formData.start_date.trim()) {
      errors.start_date = 'Start date is required';
    }

    if (!formData.end_date.trim()) {
      errors.end_date = 'End date is required';
    }

    if (formData.start_date && formData.end_date && formData.start_date > formData.end_date) {
      errors.end_date = 'End date must be on or after start date';
    }

    if (!formData.payment_type) {
      errors.payment_type = 'Payment type is required';
    }

    if (formData.amount !== '' && formData.amount < 0) {
      errors.amount = 'Amount cannot be negative';
    }

    if (formData.mileage !== '' && formData.mileage < 0) {
      errors.mileage = 'Mileage cannot be negative';
    }

    if (formData.fuel_quantity !== '' && formData.fuel_quantity < 0) {
      errors.fuel_quantity = 'Fuel quantity cannot be negative';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      let result;
      if (editingExpense) {
        result = await window.electronAPI.updateFuelExpense(editingExpense.id, formData);
      } else {
        result = await window.electronAPI.addFuelExpense(formData);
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
      const result = await window.electronAPI.deleteFuelExpense(id);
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
      start_date: expense.start_date || '',
      end_date: expense.end_date || '',
      payment_type: expense.payment_type || 'Company Fuel',
      truck_id: expense.truck_id || '',
      amount: expense.amount !== null && expense.amount !== undefined ? expense.amount : '',
      mileage: expense.mileage !== null && expense.mileage !== undefined ? expense.mileage : '',
      fuel_quantity: expense.fuel_quantity !== null && expense.fuel_quantity !== undefined ? expense.fuel_quantity : '',
      note: expense.note || '',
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

  const handleStartDateChange = (e) => {
    setFormData({ ...formData, start_date: e.target.value });
    if (formErrors.start_date) {
      setFormErrors({ ...formErrors, start_date: '' });
    }
  };

  const handleEndDateChange = (e) => {
    setFormData({ ...formData, end_date: e.target.value });
    if (formErrors.end_date) {
      setFormErrors({ ...formErrors, end_date: '' });
    }
  };

  const handlePaymentTypeChange = (e) => {
    setFormData({ ...formData, payment_type: e.target.value });
    if (formErrors.payment_type) {
      setFormErrors({ ...formErrors, payment_type: '' });
    }
  };

  const handleTruckChange = (e) => {
    setFormData({ ...formData, truck_id: e.target.value });
  };

  const handleAmountChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, amount: value === '' ? '' : parseFloat(value) });
    if (formErrors.amount) {
      setFormErrors({ ...formErrors, amount: '' });
    }
  };

  const handleMileageChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, mileage: value === '' ? '' : parseFloat(value) });
    if (formErrors.mileage) {
      setFormErrors({ ...formErrors, mileage: '' });
    }
  };

  const handleFuelQuantityChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, fuel_quantity: value === '' ? '' : parseFloat(value) });
    if (formErrors.fuel_quantity) {
      setFormErrors({ ...formErrors, fuel_quantity: '' });
    }
  };

  const handleAdd = () => {
    const today = new Date().toISOString().split('T')[0];
    setFormData({
      start_date: today,
      end_date: today,
      payment_type: 'Company Fuel',
      truck_id: '',
      amount: '',
      mileage: '',
      fuel_quantity: '',
      note: '',
    });
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingExpense(null);
    setFormData({
      start_date: '',
      end_date: '',
      payment_type: 'Company Fuel',
      truck_id: '',
      amount: '',
      mileage: '',
      fuel_quantity: '',
      note: '',
    });
    setFormErrors({});
  };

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
      'Start Date': expense.start_date || '',
      'End Date': expense.end_date || '',
      'Payment Type': expense.payment_type || '',
      'Truck': expense.truck_number || 'N/A',
      'Fuel Quantity (L)': expense.fuel_quantity !== null && expense.fuel_quantity !== undefined ? expense.fuel_quantity : '',
      'Amount (DZD)': expense.amount || 0,
      'Mileage (km)': expense.mileage || 0,
      'Note': expense.note || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();
      
      const formattedData = data.map(item => ({
        'ID': item['ID'],
        'Start Date': item['Start Date'],
        'End Date': item['End Date'],
        'Payment Type': item['Payment Type'],
        'Truck': item['Truck'],
        'Fuel Quantity (L)': item['Fuel Quantity (L)'] !== '' ? Number(Number(item['Fuel Quantity (L)']).toFixed(2)) : '',
        'Amount (DZD)': Number(Number(item['Amount (DZD)']).toFixed(2)),
        'Mileage (km)': Number(Number(item['Mileage (km)']).toFixed(2)),
        'Note': item['Note']
      }));
      
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['ID', 'Start Date', 'End Date', 'Payment Type', 'Truck', 'Fuel Quantity (L)', 'Amount (DZD)', 'Mileage (km)', 'Note'] 
      });
      
      const colWidths = [
        { wch: 8 },  // ID
        { wch: 15 }, // Start Date
        { wch: 15 }, // End Date
        { wch: 25 }, // Payment Type
        { wch: 20 }, // Truck
        { wch: 20 }, // Fuel Quantity
        { wch: 18 }, // Amount
        { wch: 18 }, // Mileage
        { wch: 40 }  // Note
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
      
      for (let R = 1; R <= range.e.r; R++) {
        // Fuel Quantity col index = 5
        const fuelQtyCell = XLSX.utils.encode_cell({ r: R, c: 5 });
        if (ws[fuelQtyCell] && ws[fuelQtyCell].v !== '') {
          ws[fuelQtyCell].t = 'n';
          ws[fuelQtyCell].z = '0.00';
          ws[fuelQtyCell].s = { ...(ws[fuelQtyCell].s || {}), alignment: { horizontal: 'right' } };
        }
        // Amount col index = 6
        const amountCell = XLSX.utils.encode_cell({ r: R, c: 6 });
        if (ws[amountCell]) {
          ws[amountCell].t = 'n';
          ws[amountCell].z = '0.00';
          ws[amountCell].s = { ...(ws[amountCell].s || {}), alignment: { horizontal: 'right' } };
        }
        // Mileage col index = 7
        const mileageCell = XLSX.utils.encode_cell({ r: R, c: 7 });
        if (ws[mileageCell]) {
          ws[mileageCell].t = 'n';
          ws[mileageCell].z = '0.00';
          ws[mileageCell].s = { ...(ws[mileageCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }
      
      XLSX.utils.book_append_sheet(wb, ws, 'Fuel Expenses');
      const fileName = `FuelExpenses_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    { 
      field: 'start_date', 
      headerName: 'Start Date', 
      minWidth: 120, 
      flex: 0.8,
      valueGetter: (value, row) => row.start_date || '',
    },
    { 
      field: 'end_date', 
      headerName: 'End Date', 
      minWidth: 120, 
      flex: 0.8,
      valueGetter: (value, row) => row.end_date || '',
    },
    { 
      field: 'payment_type', 
      headerName: 'Payment Type', 
      minWidth: 160, 
      flex: 1,
      valueGetter: (value, row) => row.payment_type || '',
    },
    { 
      field: 'truck_number', 
      headerName: 'Truck', 
      minWidth: 120, 
      flex: 0.8,
      valueGetter: (value, row) => row.truck_number || 'N/A',
    },
    {
      field: 'fuel_quantity',
      headerName: 'Fuel Qty (L)',
      type: 'number',
      width: 120,
      valueGetter: (value, row) => (row.fuel_quantity !== null && row.fuel_quantity !== undefined) ? row.fuel_quantity : '',
      renderCell: (params) => (
        <span>{params.value !== '' ? `${Number(params.value).toFixed(1)} L` : '—'}</span>
      ),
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
      field: 'mileage',
      headerName: 'Mileage / Distance',
      type: 'number',
      width: 160,
      valueGetter: (value, row) => row.mileage || 0,
      renderCell: (params) => (
        <span>{params.value} km</span>
      ),
    },
    {
      field: 'note',
      headerName: 'Note',
      minWidth: 200,
      flex: 1.5,
      valueGetter: (value, row) => row.note || '',
    },
  ];

  const rows = filteredExpenses.map((e, index) => ({ 
    ...e, 
    id: e.id || `fuel-expense-${index}` 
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
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Fuel Expenses</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleAdd}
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
          <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingExpense ? 'Edit Fuel Expense' : 'Add New Fuel Expense'}</h2>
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

              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Start Date</label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={handleStartDateChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.start_date ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.start_date && (
                    <p className="text-red-500 text-sm">{formErrors.start_date}</p>
                  )}
                </div>

                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">End Date</label>
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={handleEndDateChange}
                    min={formData.start_date || undefined}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.end_date ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.end_date && (
                    <p className="text-red-500 text-sm">{formErrors.end_date}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Payment Type</label>
                  <select
                    value={formData.payment_type}
                    onChange={handlePaymentTypeChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.payment_type ? 'border-red-500' : 'border-gray-200'
                    }`}
                  >
                    <option value="">Select payment type</option>
                    {paymentTypes.map(type => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  {formErrors.payment_type && (
                    <p className="text-red-500 text-sm">{formErrors.payment_type}</p>
                  )}
                </div>

                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Truck (Optional)</label>
                  <input
                    list="truck-options"
                    value={trucks.find(t => t.id === formData.truck_id)?.truck_number || (formData.truck_id && !trucks.find(t => t.id === formData.truck_id) ? formData.truck_id : '')}
                    onChange={(e) => {
                      const selectedTruck = trucks.find(t => t.truck_number === e.target.value);
                      handleTruckChange({ target: { value: selectedTruck ? selectedTruck.id : e.target.value } });
                    }}
                    placeholder="Type to search truck..."
                    className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200"
                  />
                  <datalist id="truck-options">
                    {trucks.map(truck => (
                      <option key={truck.id} value={truck.truck_number} />
                    ))}
                  </datalist>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Fuel Qty (L)</label>
                  <input
                    type="number"
                    value={formData.fuel_quantity}
                    onChange={handleFuelQuantityChange}
                    placeholder="0"
                    min="0"
                    step="0.1"
                    className={`w-full px-3 py-2.5 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.fuel_quantity ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.fuel_quantity && (
                    <p className="text-red-500 text-sm">{formErrors.fuel_quantity}</p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Amount (DZD)</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={handleAmountChange}
                    placeholder="0"
                    min="0"
                    step="0.01"
                    className={`w-full px-3 py-2.5 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.amount ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.amount && (
                    <p className="text-red-500 text-sm">{formErrors.amount}</p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Distance (km)</label>
                  <input
                    type="number"
                    value={formData.mileage}
                    onChange={handleMileageChange}
                    placeholder="0"
                    min="0"
                    step="0.1"
                    className={`w-full px-3 py-2.5 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.mileage ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.mileage && (
                    <p className="text-red-500 text-sm">{formErrors.mileage}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Note (Optional)</label>
                <textarea
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                  placeholder="Enter any notes..."
                  rows={3}
                  className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200 resize-none"
                />
              </div>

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

      {showDeleteConfirm && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowDeleteConfirm(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-gray-800 text-xl font-semibold mb-4">Confirm Delete</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this fuel expense? This action cannot be undone.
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

      {showSaveNotification && createPortal(
        <div className="fixed top-4 right-4 bg-green-50 border border-green-200 rounded-lg p-4 z-50 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <p className="text-green-700 font-medium">
              Fuel expense {saveMessage} successfully!
            </p>
          </div>
        </div>,
        document.body
      )}

      {showDeleteNotification && createPortal(
        <div className="fixed top-4 right-4 bg-green-50 border border-green-200 rounded-lg p-4 z-50 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <p className="text-green-700 font-medium">
              Fuel expense deleted successfully!
            </p>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default FuelExpenses;
