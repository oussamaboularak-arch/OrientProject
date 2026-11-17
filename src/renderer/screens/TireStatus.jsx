import React, { useState, useEffect, useContext, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport } from 'react-icons/fa';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function TireStatus() {
  const { auth } = useContext(AuthContext);
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [tireTypes, setTireTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showDeleteError, setShowDeleteError] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const [formData, setFormData] = useState({
    date: '',
    truck_id: '',
    tire: '',
    amount: '',
    note: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  // Searchable tire dropdown options loaded from tire types
  // configured in Settings > Tire Management (Tire Code + Tire Name/Type)
  const tireOptions = useMemo(() => {
    return [...tireTypes].sort((a, b) => String(a.tire_code).localeCompare(String(b.tire_code)));
  }, [tireTypes]);

  // Resolve a stored tire value (tire code) to its "CODE - Name" display.
  // Falls back to the raw value for legacy free-text rows.
  const getTireDisplay = (tireValue) => {
    if (tireValue === null || tireValue === undefined) return '';
    const v = String(tireValue).trim();
    if (!v) return '';
    const byCode = tireTypes.find((t) => t.tire_code === v);
    if (byCode) return `${byCode.tire_code} - ${byCode.tire_name}`;
    const full = `${v}`;
    const byFull = tireTypes.find((t) => `${t.tire_code} - ${t.tire_name}` === full);
    if (byFull) return full;
    const byName = tireTypes.find((t) => String(t.tire_name).toLowerCase() === v.toLowerCase());
    if (byName) return `${byName.tire_code} - ${byName.tire_name}`;
    return v;
  };

  // Normalize tire input to the configured tire code when it matches a
  // tire type (by "CODE - Name", code, or name); otherwise keep raw text.
  const normalizeTireInput = (input) => {
    const v = String(input || '').trim();
    if (!v) return '';
    const byFull = tireTypes.find((t) => `${t.tire_code} - ${t.tire_name}` === v);
    if (byFull) return byFull.tire_code;
    const byCode = tireTypes.find((t) => t.tire_code.toLowerCase() === v.toLowerCase());
    if (byCode) return byCode.tire_code;
    const byName = tireTypes.find((t) => String(t.tire_name).toLowerCase() === v.toLowerCase());
    if (byName) return byName.tire_code;
    return v;
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredRecords(records);
      return;
    }

    setIsFiltering(false);
    const filtered = records.filter(record => {
      const tireDisplay = getTireDisplay(record.tire).toLowerCase();
      const q = searchTerm.toLowerCase();
      return (
        tireDisplay.includes(q) ||
        (record.truck_number && record.truck_number.toLowerCase().includes(q)) ||
        (record.note && record.note.toLowerCase().includes(q))
      );
    });
    setFilteredRecords(filtered);
  }, [searchTerm, records, tireTypes]);

  useEffect(() => {
    const handleSearch = (event) => {
      const { searchTerm } = event.detail;
      setSearchTerm(searchTerm);
    };

    window.addEventListener('tireStatusSearch', handleSearch);

    return () => {
      window.removeEventListener('tireStatusSearch', handleSearch);
    };
  }, []);

  useEffect(() => {
    if (!selectedRecordId) return;
    const exists = records.some((record) => record.id === selectedRecordId);
    if (!exists) {
      setSelectedRecordId(null);
    }
  }, [records, selectedRecordId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recordsResult, trucksResult, tireTypesResult] = await Promise.all([
        window.electronAPI.getTireStatuses(),
        window.electronAPI.getTrucks(),
        window.electronAPI.getTireTypes()
      ]);

      if (recordsResult.success) {
        setRecords(recordsResult.data);
      }
      if (trucksResult.success) {
        setTrucks(trucksResult.data);
      }
      if (tireTypesResult.success) {
        setTireTypes(tireTypesResult.data);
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
    if (!formData.date || !String(formData.date).trim()) {
      errors.date = 'Date is required';
    }

    if (!formData.tire || !String(formData.tire).trim()) {
      errors.tire = 'Tire is required';
    } else if (tireTypes.length > 0) {
      const normalized = normalizeTireInput(formData.tire);
      const known = tireTypes.some((t) => t.tire_code === normalized);
      if (!known) {
        errors.tire = 'Please select a tire from the list (managed in Settings > Tire Management)';
      }
    }

    if (formData.amount !== '' && Number(formData.amount) < 0) {
      errors.amount = 'Amount cannot be negative';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      let result;
      const payload = { ...formData, tire: normalizeTireInput(formData.tire) };
      if (editingRecord) {
        result = await window.electronAPI.updateTireStatus(editingRecord.id, payload);
      } else {
        result = await window.electronAPI.addTireStatus(payload);
      }

      if (result.success) {
        const wasEditing = !!editingRecord;
        await loadData();
        handleCloseModal();
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      } else {
        setFormErrors({ submit: 'Failed to save tire status. Please try again.' });
      }
    } catch (error) {
      console.error('Error saving tire status:', error);
      setFormErrors({ submit: error.message || 'An error occurred while saving the tire status.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteTireStatus(id);
      if (result.success) {
        await loadData();
        setSelectedRecordId(null);
        setRecordToDelete(null);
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
      console.error('Error deleting tire status:', error);
      setDeleteErrorMessage(error.message);
      setShowDeleteError(true);
    }
  };

  const handleEdit = (record) => {
    setEditingRecord(record);
    setFormData({
      date: record.date || '',
      truck_id: record.truck_id || '',
      tire: record.tire || '',
      amount: record.amount !== null && record.amount !== undefined ? record.amount : '',
      note: record.note || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedRecordId) return;
    const record = records.find((r) => r.id === selectedRecordId);
    if (record) {
      handleEdit(record);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedRecordId) return;
    const record = records.find((r) => r.id === selectedRecordId);
    if (record) {
      setRecordToDelete(record);
      setShowDeleteConfirm(true);
    }
  };

  const handleDateChange = (e) => {
    setFormData({ ...formData, date: e.target.value });
    if (formErrors.date) {
      setFormErrors({ ...formErrors, date: '' });
    }
  };

  const handleTruckChange = (e) => {
    setFormData({ ...formData, truck_id: e.target.value });
  };

  const handleTireChange = (e) => {
    setFormData({ ...formData, tire: e.target.value });
    if (formErrors.tire) {
      setFormErrors({ ...formErrors, tire: '' });
    }
  };

  const handleAmountChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, amount: value === '' ? '' : parseFloat(value) });
    if (formErrors.amount) {
      setFormErrors({ ...formErrors, amount: '' });
    }
  };

  const handleAdd = () => {
    const today = new Date().toISOString().split('T')[0];
    setFormData({
      date: today,
      truck_id: '',
      tire: '',
      amount: '',
      note: '',
    });
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingRecord(null);
    setFormData({
      date: '',
      truck_id: '',
      tire: '',
      amount: '',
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
    return filteredRecords.map(record => ({
      'ID': record.id,
      'Date': record.date || '',
      'Truck': record.truck_number || 'N/A',
      'Tire': getTireDisplay(record.tire),
      'Amount (DZD)': record.amount || 0,
      'Note': record.note || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();

      const formattedData = data.map(item => ({
        'ID': item['ID'],
        'Date': item['Date'],
        'Truck': item['Truck'],
        'Tire': item['Tire'],
        'Amount (DZD)': Number(Number(item['Amount (DZD)']).toFixed(2)),
        'Note': item['Note']
      }));

      const ws = XLSX.utils.json_to_sheet(formattedData, {
        header: ['ID', 'Date', 'Truck', 'Tire', 'Amount (DZD)', 'Note']
      });

      const colWidths = [
        { wch: 8 },  // ID
        { wch: 15 }, // Date
        { wch: 20 }, // Truck
        { wch: 25 }, // Tire
        { wch: 18 }, // Amount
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
        // Amount col index = 4
        const amountCell = XLSX.utils.encode_cell({ r: R, c: 4 });
        if (ws[amountCell]) {
          ws[amountCell].t = 'n';
          ws[amountCell].z = '0.00';
          ws[amountCell].s = { ...(ws[amountCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }

      XLSX.utils.book_append_sheet(wb, ws, 'Tire Status');
      const fileName = `TireStatus_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });

    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    {
      field: 'date',
      headerName: 'Date',
      minWidth: 130,
      flex: 0.8,
      valueGetter: (value, row) => row.date || '',
    },
    {
      field: 'truck_number',
      headerName: 'Truck',
      minWidth: 130,
      flex: 0.8,
      valueGetter: (value, row) => row.truck_number || 'N/A',
    },
    {
      field: 'tire',
      headerName: 'Tire',
      minWidth: 200,
      flex: 1.2,
      valueGetter: (value, row) => getTireDisplay(row.tire),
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
      field: 'note',
      headerName: 'Note',
      minWidth: 200,
      flex: 1.5,
      valueGetter: (value, row) => row.note || '',
    },
  ];

  const rows = filteredRecords.map((r, index) => ({
    ...r,
    id: r.id || `tire-status-${index}`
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
          <h1 className="text-2xl font-semibold text-gray-800">Tire Status</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleAdd}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedRecordId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedRecordId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedRecordId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedRecordId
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
              onRowClick={(params) => setSelectedRecordId(params.row.id)}
              onRowDoubleClick={(params) => {
                setSelectedRecordId(params.row.id);
                handleEditSelected();
              }}
              getRowClassName={(params) =>
                selectedRecordId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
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
              <h2 className="text-gray-800 text-2xl font-semibold">{editingRecord ? 'Edit Tire Status' : 'Add New Tire Status'}</h2>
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

                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Truck (Optional)</label>
                  <select
                    value={formData.truck_id}
                    onChange={handleTruckChange}
                    className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200"
                  >
                    <option value="">Select a truck (optional)</option>
                    {trucks.map(truck => (
                      <option key={truck.id} value={truck.id}>
                        {truck.truck_number} - {truck.model || 'N/A'} ({truck.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Tire</label>
                  <select
                    value={tireTypes.some((t) => t.tire_code === formData.tire) ? formData.tire : ''}
                    onChange={handleTireChange}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.tire ? 'border-red-500' : 'border-gray-200'
                    }`}
                  >
                    <option value="">Select a tire</option>
                    {tireOptions.map((tireType) => (
                      <option key={tireType.id} value={tireType.tire_code}>
                        {tireType.tire_code} - {tireType.tire_name}
                      </option>
                    ))}
                  </select>
                  <p className="text-gray-500 text-xs">
                    {tireTypes.length > 0
                      ? `${tireTypes.length} tire type${tireTypes.length > 1 ? 's' : ''} available (Settings > Tire Management)`
                      : 'No tire types configured yet — manage them in Settings > Tire Management'}
                  </p>
                  {formErrors.tire && (
                    <p className="text-red-500 text-sm">{formErrors.tire}</p>
                  )}
                </div>

                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Amount (DZD)</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={handleAmountChange}
                    placeholder="0"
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
                  {isSubmitting ? 'Saving...' : (editingRecord ? 'Update Status' : 'Add Status')}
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
              Are you sure you want to delete this tire status? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(recordToDelete.id)}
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
              {deleteErrorMessage || 'An error occurred while deleting the tire status.'}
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
              Tire status {saveMessage} successfully!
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
              Tire status deleted successfully!
            </p>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default TireStatus;
