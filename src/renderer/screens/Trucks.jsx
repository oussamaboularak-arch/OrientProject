import React, { useState, useEffect, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { getTrucks, addTruck, deleteTruck, updateTruck } from '../models/Truck';
import { getWeeklyMissions } from '../models/WeeklyMission';
import { getTrailers } from '../models/Trailer';
import { FaEdit, FaTrashAlt, FaPlus, FaFileUpload, FaCheck, FaFilePdf, FaFileExport } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { DataGrid } from '@mui/x-data-grid';
import * as XLSX from 'xlsx';

function Trucks() {
  const { auth } = useContext(AuthContext);
  const navigate = useNavigate();
  const [trucks, setTrucks] = useState([]);
  const [filteredTrucks, setFilteredTrucks] = useState([]);
  const [weeklyMissions, setWeeklyMissions] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTruck, setEditingTruck] = useState(null);
  const [viewingTruck, setViewingTruck] = useState(null);
  const [truckToDelete, setTruckToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteErrorModal, setShowDeleteErrorModal] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    truck_number: '',
    model: '',
    scanner_expiration_date: '',
    first_aid_kit_expiration_date: '',
    fire_extinguisher_expiration_date: '',
    trailer_id: '',
    status: 'inactive',
  });
  const [selectedTruckId, setSelectedTruckId] = useState(null);
  const [truckFiles, setTruckFiles] = useState({}); // Store files per truck ID
  const [showFileUploadModal, setShowFileUploadModal] = useState(false);
  const [showFileViewModal, setShowFileViewModal] = useState(false);
  const [showFileNotification, setShowFileNotification] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    loadTrucks();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleTrucksSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Trucks search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('trucksSearch', handleTrucksSearch);
    
    return () => {
      window.removeEventListener('trucksSearch', handleTrucksSearch);
    };
  }, []);

  useEffect(() => {
    setFilteredTrucks(trucks);
  }, [trucks]);

  useEffect(() => {
    if (!selectedTruckId) return;
    const exists = trucks.some((truck) => truck.id === selectedTruckId);
    if (!exists) {
      setSelectedTruckId(null);
    }
  }, [trucks, selectedTruckId]);

  // Debounced filtering effect for better performance
  useEffect(() => {
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredTrucks(trucks);
      return;
    }

    setIsFiltering(false); // Remove loading state for immediate results
    const filtered = trucks.filter(truck => 
      truck.truck_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      truck.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      truck.status?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredTrucks(filtered);
  }, [searchTerm, trucks]);

  // Load truck file when truck is selected
  useEffect(() => {
    if (selectedTruckId) {
      loadTruckFile(selectedTruckId);
    }
  }, [selectedTruckId]);

  // Load all truck files when trucks are loaded
  useEffect(() => {
    if (trucks.length > 0) {
      loadAllTruckFiles();
    }
  }, [trucks]);

  const loadTruckFile = async (truckId) => {
    try {
      const result = await window.electronAPI.getTruckFile(truckId);
      if (result.success && result.data) {
        setTruckFiles(prev => ({
          ...prev,
          [truckId]: result.data
        }));
      } else {
        // Clear file if not found
        setTruckFiles(prev => {
          const newFiles = { ...prev };
          delete newFiles[truckId];
          return newFiles;
        });
      }
    } catch (error) {
      console.error('Error loading truck file:', error);
    }
  };

  const loadAllTruckFiles = async () => {
    try {
      const filePromises = trucks.map(async (truck) => {
        const result = await window.electronAPI.getTruckFile(truck.id);
        return {
          truckId: truck.id,
          data: result.success && result.data ? result.data : null
        };
      });

      const fileResults = await Promise.all(filePromises);
      const newTruckFiles = {};
      
      fileResults.forEach(({ truckId, data }) => {
        if (data) {
          newTruckFiles[truckId] = data;
        }
      });

      setTruckFiles(newTruckFiles);
    } catch (error) {
      console.error('Error loading all truck files:', error);
    }
  };

  const loadTrucks = async () => {
    setLoading(true);
    try {
      // Get all trucks
      const allTrucks = await getTrucks();
      
      // Get all weekly missions to check truck availability
      const missionsResult = await getWeeklyMissions();
      let missions = [];
      if (missionsResult) {
        missions = missionsResult;
      }
      setWeeklyMissions(missions);
      
      // Get all trailers
      const allTrailers = await getTrailers();
      setTrailers(allTrailers);
      
      setTrucks(allTrucks);
    } catch (error) {
      console.error('Error loading trucks:', error);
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
    if (!formData.truck_number.trim()) {
      errors.truck_number = 'Truck plate/number is required';
    } else {
      // Check for duplicate truck plate/number
      const existingTruck = trucks.find(truck => 
        truck.truck_number.toLowerCase() === formData.truck_number.trim().toLowerCase() &&
        (!editingTruck || truck.id !== editingTruck.id) // Exclude current truck when editing
      );
      
      if (existingTruck) {
        errors.truck_number = `Truck plate/number already exists: ${existingTruck.truck_number}`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const wasEditing = !!editingTruck;
      let result;
      if (editingTruck) {
        result = await updateTruck(editingTruck.id, formData);
      } else {
        result = await addTruck(formData);
      }

      if (result) {
        await loadTrucks();
        handleCloseModal();
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      }
    } catch (error) {
      console.error('Error saving truck:', error);
      
      // Handle specific database constraint errors
      if (error.message && error.message.includes('UNIQUE constraint failed')) {
        if (error.message.includes('truck_number')) {
          setFormErrors({ truck_number: 'This truck plate/number is already registered to another truck' });
        } else {
          setFormErrors({ submit: 'A truck with this information already exists' });
        }
      } else {
        setFormErrors({ submit: 'Error saving truck. Please try again.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteTruck(id);
      if (result.success) {
        await loadTrucks();
        setSelectedTruckId(null);
        setTruckToDelete(null);
        setShowDeleteConfirm(false);
        setShowDeleteNotification(true);
        setTimeout(() => {
          setShowDeleteNotification(false);
        }, 2500);
      } else {
        // Show error modal instead of alert
        setDeleteErrorMessage(result.error || 'Failed to delete truck');
        setShowDeleteConfirm(false);
        setShowDeleteErrorModal(true);
      }
    } catch (error) {
      console.error('Error deleting truck:', error);
      setDeleteErrorMessage(error.message || 'An unexpected error occurred');
      setShowDeleteConfirm(false);
      setShowDeleteErrorModal(true);
    }
  };

  const handleEdit = (truck) => {
    setEditingTruck(truck);
    setFormData({
      truck_number: truck.truck_number,
      model: truck.model || '',
      scanner_expiration_date: truck.scanner_expiration_date || '',
      first_aid_kit_expiration_date: truck.first_aid_kit_expiration_date || '',
      fire_extinguisher_expiration_date: truck.fire_extinguisher_expiration_date || '',
      trailer_id: truck.trailer_id || '',
      status: truck.status || 'inactive',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedTruckId) return;
    const truck = trucks.find((t) => t.id === selectedTruckId);
    if (truck) {
      handleEdit(truck);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedTruckId) return;
    const truck = trucks.find((t) => t.id === selectedTruckId);
    if (truck) {
      setTruckToDelete(truck);
      setShowDeleteConfirm(true);
    }
  };

  // File upload handlers
  const handleFileUpload = () => {
    if (!selectedTruckId) {
      alert('Please select a truck first');
      return;
    }
    setShowFileUploadModal(true);
  };

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      // Validate file type
      if (file.type !== 'application/pdf') {
        alert('Only PDF files are allowed');
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        alert('File size must be less than 10MB');
        return;
      }

      uploadFile(file);
    }
  };

  const uploadFile = async (file) => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Read file as buffer
      const buffer = await file.arrayBuffer();
      
      const fileData = {
        originalName: file.name,
        buffer: buffer,
        fileSize: file.size,
        mimeType: file.type
      };

      // Use real database API
      const result = await window.electronAPI.uploadTruckFile(selectedTruckId, fileData);
      
      if (result.success) {
        // Store file for the specific truck
        setTruckFiles(prev => ({
          ...prev,
          [selectedTruckId]: result.data
        }));
        
        setShowFileUploadModal(false);
        setShowFileNotification(true);
        setTimeout(() => {
          setShowFileNotification(false);
        }, 3000);
      } else {
        throw new Error(result.error || 'Failed to upload file');
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      alert(error.message || 'Error uploading file. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteFile = async () => {
    try {
      // Use real database API
      const result = await window.electronAPI.deleteTruckFile(selectedTruckId);
      
      if (result.success) {
        // Remove file for the specific truck from state
        setTruckFiles(prev => {
          const newFiles = { ...prev };
          delete newFiles[selectedTruckId];
          return newFiles;
        });
        
        setShowFileViewModal(false);
        setShowFileNotification(true);
        setTimeout(() => {
          setShowFileNotification(false);
        }, 3000);
      } else {
        throw new Error(result.error || 'Failed to delete file');
      }
    } catch (error) {
      console.error('Error deleting file:', error);
      alert(error.message || 'Error deleting file. Please try again.');
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTruck(null);
    setFormData({ 
      truck_number: '', 
      model: '', 
      scanner_expiration_date: '',
      first_aid_kit_expiration_date: '',
      fire_extinguisher_expiration_date: '',
      trailer_id: '',
      status: 'inactive' 
    });
    setFormErrors({});
  };
  
  // Helper function to get date color based on expiration status
  const getDateColor = (dateString) => {
    if (!dateString) return 'text-gray-500';
    
    const expirationDate = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expirationDate.setHours(0, 0, 0, 0);
    
    const oneMonthFromNow = new Date(today);
    oneMonthFromNow.setMonth(oneMonthFromNow.getMonth() + 1);
    
    if (expirationDate < today) {
      return 'text-red-600 font-semibold'; // Expired - Red
    } else if (expirationDate <= oneMonthFromNow) {
      return 'text-orange-600 font-semibold'; // Approaching expiration (within 1 month) - Orange
    } else {
      return 'text-green-600'; // Valid - Green
    }
  };
  
  // Helper function to format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString();
  };
  
  // Helper function to format file size
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleCloseDetails = () => {
    setViewingTruck(null);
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
    return trucks.map(truck => ({
      'ID': truck.id || '',
      'Truck Number': truck.truck_number || '',
      'Model': truck.model || '',
      'Status': truck.status || 'inactive',
      'Scanner Expiration Date': truck.scanner_expiration_date ? new Date(truck.scanner_expiration_date).toLocaleDateString() : 'No Date',
      'First Aid Kit Expiration': truck.first_aid_kit_expiration_date ? new Date(truck.first_aid_kit_expiration_date).toLocaleDateString() : 'No Date',
      'Fire Extinguisher Expiration': truck.fire_extinguisher_expiration_date ? new Date(truck.fire_extinguisher_expiration_date).toLocaleDateString() : 'No Date',
      'Trailer': truck.trailer_id ? (trailers.find(t => t.id === truck.trailer_id)?.plate || 'Unknown') : 'No Trailer',
      'Has File': truckFiles[truck.id] ? 'Yes' : 'No'
    }));
  };

  const downloadExcel = (exportData) => {
    try {
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Trucks');
      const fileName = `Trucks_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  // Columns for MUI Data Grid
  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'truck_number', headerName: 'Plate', minWidth: 140, flex: 1 },
    { field: 'model', headerName: 'Model', minWidth: 140, flex: 1 },
    {
      field: 'scanner_expiration_date',
      headerName: 'Scanner',
      minWidth: 150,
      flex: 1,
      valueGetter: (value, row) => row.scanner_expiration_date || null,
      renderCell: (params) => (
        <span className={getDateColor(params.value)}>
          {formatDate(params.value)}
        </span>
      ),
    },
    {
      field: 'first_aid_kit_expiration_date',
      headerName: 'First Aid Kit',
      minWidth: 150,
      flex: 1,
      valueGetter: (value, row) => row.first_aid_kit_expiration_date || null,
      renderCell: (params) => (
        <span className={getDateColor(params.value)}>
          {formatDate(params.value)}
        </span>
      ),
    },
    {
      field: 'fire_extinguisher_expiration_date',
      headerName: 'Fire Extinguisher',
      minWidth: 180,
      flex: 1,
      valueGetter: (value, row) => row.fire_extinguisher_expiration_date || null,
      renderCell: (params) => (
        <span className={getDateColor(params.value)}>
          {formatDate(params.value)}
        </span>
      ),
    },
    {
      field: 'trailer',
      headerName: 'Trailer',
      minWidth: 140,
      flex: 1,
      valueGetter: (value, row) => {
        if (row.trailer_plate) {
          return `${row.trailer_plate}${row.trailer_model ? ` - ${row.trailer_model}` : ''}`;
        }
        return 'No Trailer';
      },
      renderCell: (params) => (
        <span className={params.row.trailer_id ? 'text-gray-900' : 'text-gray-500'}>
          {params.row.trailer_plate 
            ? `${params.row.trailer_plate}${params.row.trailer_model ? ` - ${params.row.trailer_model}` : ''}`
            : 'No Trailer'}
        </span>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        // Check if truck has an active weekly mission
        const hasActiveMission = weeklyMissions.some(
          mission => mission.truck_id === params.row.id && mission.status === 'Active'
        );
        
        const isAvailable = !hasActiveMission;
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold capitalize ${
            isAvailable ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          }`}>
            {isAvailable ? 'Available' : 'Not Available'}
          </span>
        );
      },
    },
    {
      field: 'file_upload',
      headerName: 'File Upload',
      width: 140,
      renderCell: (params) => {
        const truckFile = truckFiles[params.row.id];
        if (truckFile) {
          return (
            <button
              onClick={(e) => {
                e.stopPropagation();
                const fileUrl = `file://${truckFile.file_path}`;
                window.open(fileUrl, '_blank');
              }}
              className="flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium underline"
            >
              <FaFilePdf className="text-red-600" />
              Open Document
            </button>
          );
        }
        return (
          <span className="text-gray-400 text-sm">No file</span>
        );
      },
    },
  ];

  const rows = filteredTrucks.map((truck, index) => ({ 
    ...truck, 
    id: truck.id || `truck-${index}` 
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
          <h1 className="text-2xl font-semibold text-gray-800">Trucks Management</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedTruckId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTruckId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedTruckId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTruckId
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaTrashAlt /> Delete
            </button>
            
            {/* File Upload Section */}
            {truckFiles[selectedTruckId] ? (
              <button
                onClick={() => setShowFileViewModal(true)}
                className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2 hover:bg-green-100 transition-colors"
              >
                <FaCheck className="text-green-600 text-xl" />
                <span className="text-sm font-medium text-green-800">File Uploaded</span>
              </button>
            ) : (
              <button
                onClick={handleFileUpload}
                disabled={!selectedTruckId}
                className={`px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 ${
                  selectedTruckId
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                <FaFileUpload />
                Import File
              </button>
            )}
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
              onRowClick={(params) => setSelectedTruckId(params.row.id)}
              onRowDoubleClick={(params) => {
                setSelectedTruckId(params.row.id);
                handleEditSelected();
              }}
              getRowClassName={(params) => 
                selectedTruckId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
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
                  opacity: 1,                },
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
          <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingTruck ? 'Edit Truck' : 'Add New Truck'}</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCloseModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{formErrors.submit}</p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Plate (Truck Number)</label>
                <input
                  type="text"
                  value={formData.truck_number}
                  onChange={(e) => {
                    setFormData({ ...formData, truck_number: e.target.value });
                    if (formErrors.truck_number) {
                      setFormErrors({ ...formErrors, truck_number: '' });
                    }
                  }}
                  placeholder="Enter truck plate/number"
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.truck_number ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.truck_number && (
                  <p className="text-red-500 text-sm">{formErrors.truck_number}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Model</label>
                  <input
                    type="text"
                    value={formData.model}
                    onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                    placeholder="Enter truck model"
                    className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Scanner Expiration Date</label>
                  <input
                    type="date"
                    value={formData.scanner_expiration_date}
                    onChange={(e) => setFormData({ ...formData, scanner_expiration_date: e.target.value })}
                    className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">First Aid Kit Expiration Date</label>
                  <input
                    type="date"
                    value={formData.first_aid_kit_expiration_date}
                    onChange={(e) => setFormData({ ...formData, first_aid_kit_expiration_date: e.target.value })}
                    className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Fire Extinguisher Expiration Date</label>
                  <input
                    type="date"
                    value={formData.fire_extinguisher_expiration_date}
                    onChange={(e) => setFormData({ ...formData, fire_extinguisher_expiration_date: e.target.value })}
                    className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Trailer</label>
                <select
                  value={formData.trailer_id}
                  onChange={(e) => setFormData({ ...formData, trailer_id: e.target.value })}
                  className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                >
                  <option value="">No Trailer</option>
                  {trailers.map(trailer => (
                    <option key={trailer.id} value={trailer.id}>
                      {trailer.plate}{trailer.model ? ` - ${trailer.model}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <input type="hidden" value={formData.status} name="status" />

              <div className="flex gap-4">
                <button 
                  type="button" 
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="flex-1 px-3 py-3 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold transition-all hover:border-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center justify-center gap-2 flex-1 px-3 py-3 bg-blue-500 text-white rounded-lg font-semibold transition-all hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {editingTruck ? 'Updating...' : 'Creating...'}
                    </>
                  ) : editingTruck ? (
                    <>
                      <FaEdit /> Update
                    </>
                  ) : (
                    <>
                      <FaPlus /> Create
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}

      {viewingTruck && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={handleCloseDetails}>
          <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Truck Details</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCloseDetails}>
                ×
              </button>
            </div>

            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="text-gray-700 font-medium text-sm">ID</label>
                  <p className="text-gray-900">{viewingTruck.id}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Plate (Truck Number)</label>
                  <p className="text-gray-900">{viewingTruck.truck_number}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Model</label>
                  <p className="text-gray-900">{viewingTruck.model || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Distance (km)</label>
                  <p className="text-gray-900">{viewingTruck.distance || 0}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Fuel Expenses</label>
                  <p className="text-gray-900">{viewingTruck.fuel_expenses || 0}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Status</label>
                  <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold capitalize ml-2 ${
                    viewingTruck.status === 'Active' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                  }`}>
                    {viewingTruck.status}
                  </span>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Created At</label>
                  <p className="text-gray-900">{new Date(viewingTruck.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">Updated At</label>
                  <p className="text-gray-900">{viewingTruck.updated_at ? new Date(viewingTruck.updated_at).toLocaleString() : 'N/A'}</p>
                </div>
              </div>

              <div className="flex gap-4 mt-6">
                <button 
                  onClick={handleCloseDetails}
                  className="flex-1 px-3 py-3 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold transition-all hover:border-gray-400 hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>, document.body
      )}

      {showDeleteConfirm && truckToDelete && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Delete Truck</h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete truck
                <span className="font-semibold"> {truckToDelete.truck_number}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setTruckToDelete(null);
                }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(truckToDelete.id)}
                className="px-4 py-2 rounded-lg bg-red-500 text-sm font-semibold text-white hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* Delete Error Modal */}
      {showDeleteErrorModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">Cannot Delete Truck</h2>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-yellow-800 font-medium mb-2">This truck cannot be deleted because:</p>
                <ul className="text-sm text-yellow-700 space-y-1 list-disc list-inside">
                  <li>The truck is assigned to active tasks or missions</li>
                  <li>The truck has associated maintenance records</li>
                  <li>Other records in the system reference this truck</li>
                </ul>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800 font-medium mb-2">To resolve this issue:</p>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Complete or reassign all tasks assigned to this truck</li>
                  <li>End or transfer all active missions using this truck</li>
                  <li>Remove any maintenance records or references</li>
                  <li>Then try deleting the truck again</li>
                </ol>
              </div>
              
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowDeleteErrorModal(false);
                    setDeleteErrorMessage('');
                    setTruckToDelete(null);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  I Understand
                </button>
              </div>
            </div>
          </div>
        </div>, document.body
      )}

      {(showSaveNotification || showDeleteNotification || showFileNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Truck {saveMessage || 'added'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Truck deleted successfully.</span>
            </div>
          )}
          {showFileNotification && (
            <div className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>File uploaded successfully.</span>
            </div>
          )}
        </div>
      )}

      {/* File Upload Modal */}
      {showFileUploadModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFileUploadModal(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Import File</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={() => setShowFileUploadModal(false)}>
                ×
              </button>
            </div>

            <div className="p-6">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <FaFileUpload className="text-4xl text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-4">Select a PDF file to import for this truck</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold transition-all hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? 'Uploading...' : 'Choose File'}
                </button>
                <p className="text-xs text-gray-500 mt-4">Only PDF files are allowed (Max 10MB)</p>
              </div>

              {isUploading && (
                <div className="mt-4">
                  <div className="flex justify-between text-sm text-gray-600 mb-1">
                    <span>Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>, document.body
      )}

      {/* File View Modal */}
      {showFileViewModal && truckFiles[selectedTruckId] && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFileViewModal(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Truck File</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={() => setShowFileViewModal(false)}>
                ×
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <FaFilePdf className="text-red-600 text-4xl" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800 truncate">{truckFiles[selectedTruckId].file_name}</h3>
                  <p className="text-sm text-gray-500">{formatFileSize(truckFiles[selectedTruckId].file_size)}</p>
                  <p className="text-xs text-gray-400">
                    Uploaded: {new Date(truckFiles[selectedTruckId].upload_date).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    const fileUrl = `file://${truckFiles[selectedTruckId].file_path}`;
                    window.open(fileUrl, '_blank');
                  }}
                  className="flex-1 bg-blue-600 text-white px-4 py-3 rounded-lg font-semibold transition-all hover:bg-blue-700"
                >
                  View PDF
                </button>
                <button
                  onClick={handleDeleteFile}
                  className="flex-1 bg-red-600 text-white px-4 py-3 rounded-lg font-semibold transition-all hover:bg-red-700"
                >
                  Delete File
                </button>
              </div>
            </div>
          </div>
        </div>, document.body
      )}
    </>
  );
}

export default Trucks;
