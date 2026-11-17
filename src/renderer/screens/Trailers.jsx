import React, { useState, useEffect, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { getTrailers, addTrailer, deleteTrailer, updateTrailer } from '../models/Trailer';
import { FaEdit, FaEye, FaTrashAlt, FaPlus, FaFileUpload, FaFilePdf, FaCheck, FaFileExport } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { DataGrid } from '@mui/x-data-grid';
import * as XLSX from 'xlsx';

function Trailers() {
  const { auth } = useContext(AuthContext);
  const navigate = useNavigate();
  const [trailers, setTrailers] = useState([]);
  const [filteredTrailers, setFilteredTrailers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTrailer, setEditingTrailer] = useState(null);
  const [trailerToDelete, setTrailerToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    plate: '',
    model: '',
    scanner_expiration_date: '',
  });
  const [selectedTrailerId, setSelectedTrailerId] = useState(null);
  const [trailerFiles, setTrailerFiles] = useState({}); // Store files per trailer ID
  const [showFileUploadModal, setShowFileUploadModal] = useState(false);
  const [showFileViewModal, setShowFileViewModal] = useState(false);
  const [showFileNotification, setShowFileNotification] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFilters, setExportFilters] = useState({
    exportFormat: 'xlsx' // 'xlsx' or 'pdf'
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    loadTrailers();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleTrailersSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Trailers search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('trailersSearch', handleTrailersSearch);
    
    return () => {
      window.removeEventListener('trailersSearch', handleTrailersSearch);
    };
  }, []);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadTrailers();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setFilteredTrailers(trailers);
  }, [trailers]);

  // Load all trailer files when trailers are loaded
  useEffect(() => {
    if (trailers.length > 0) {
      loadAllTrailerFiles(trailers);
    }
  }, [trailers]);

  useEffect(() => {
    if (!selectedTrailerId) return;
    const exists = trailers.some((trailer) => trailer.id === selectedTrailerId);
    if (!exists) {
      setSelectedTrailerId(null);
    }
  }, [trailers, selectedTrailerId]);

  // Debounced filtering effect for better performance
  useEffect(() => {
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredTrailers(trailers);
      return;
    }

    setIsFiltering(false); // Remove loading state for immediate results
    const filtered = trailers.filter(trailer => 
      trailer.plate?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trailer.model?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredTrailers(filtered);
  }, [searchTerm, trailers]);

  // Load trailer file when trailer is selected
  useEffect(() => {
    if (selectedTrailerId) {
      loadTrailerFile(selectedTrailerId);
    }
  }, [selectedTrailerId]);

  const loadTrailerFile = async (trailerId) => {
    try {
      const result = await window.electronAPI.getTrailerFile(trailerId);
      if (result.success && result.data) {
        setTrailerFiles(prev => ({
          ...prev,
          [trailerId]: result.data
        }));
      }
    } catch (error) {
      console.error('Error loading trailer file:', error);
    }
  };

  const loadAllTrailerFiles = async (trailers) => {
    try {
      const filePromises = trailers.map(async (trailer) => {
        const result = await window.electronAPI.getTrailerFile(trailer.id);
        return {
          trailerId: trailer.id,
          data: result.success && result.data ? result.data : null
        };
      });

      const fileResults = await Promise.all(filePromises);
      const newTrailerFiles = {};
      
      fileResults.forEach(({ trailerId, data }) => {
        if (data) {
          newTrailerFiles[trailerId] = data;
        }
      });

      setTrailerFiles(newTrailerFiles);
    } catch (error) {
      console.error('Error loading trailer files:', error);
    }
  };

  const loadTrailers = async () => {
    setLoading(true);
    try {
      const allTrailers = await getTrailers();
      setTrailers(allTrailers);
      // Load all trailer files to show checkmarks
      await loadAllTrailerFiles(allTrailers);
    } catch (error) {
      console.error('Error loading trailers:', error);
    } finally {
      setLoading(false);
    }
  };

  const getScannerStatus = (expirationDate) => {
    if (!expirationDate) return { status: 'unknown', color: 'gray', text: 'No Date' };
    
    const today = new Date();
    const expiration = new Date(expirationDate);
    const diffTime = expiration - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return { status: 'expired', color: 'red', text: 'Expired' };
    } else if (diffDays <= 30) {
      return { status: 'expiring', color: 'orange', text: 'Expiring Soon' };
    } else {
      return { status: 'valid', color: 'green', text: 'Valid' };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    // Validation
    const errors = {};
    if (!formData.plate.trim()) {
      errors.plate = 'Trailer plate is required';
    } else {
      // Check for duplicate trailer plate
      const existingTrailer = trailers.find(trailer => 
        trailer.plate.toLowerCase() === formData.plate.trim().toLowerCase() &&
        (!editingTrailer || trailer.id !== editingTrailer.id) // Exclude current trailer when editing
      );
      
      if (existingTrailer) {
        errors.plate = `Trailer plate already exists: ${existingTrailer.plate}`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const wasEditing = !!editingTrailer;
      if (editingTrailer) {
        await updateTrailer(editingTrailer.id, formData);
      } else {
        await addTrailer(formData);
      }

      await loadTrailers();
      handleCloseModal();
      setSaveMessage(wasEditing ? 'edited' : 'added');
      setShowSaveNotification(true);
      setTimeout(() => {
        setShowSaveNotification(false);
      }, 2500);
    } catch (error) {
      console.error('Error saving trailer:', error);
      
      // Handle specific database constraint errors
      if (error.message && error.message.includes('UNIQUE constraint failed')) {
        if (error.message.includes('plate')) {
          setFormErrors({ plate: 'This trailer plate is already registered to another trailer' });
        } else {
          setFormErrors({ submit: 'A trailer with this information already exists' });
        }
      } else {
        setFormErrors({ submit: 'Error saving trailer. Please try again.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    await deleteTrailer(id);
    await loadTrailers();
    setSelectedTrailerId(null);
    setTrailerToDelete(null);
    setShowDeleteConfirm(false);
    setShowDeleteNotification(true);
    setTimeout(() => {
      setShowDeleteNotification(false);
    }, 2500);
  };

  const handleEdit = (trailer) => {
    setEditingTrailer(trailer);
    setFormData({
      plate: trailer.plate,
      model: trailer.model || '',
      scanner_expiration_date: trailer.scanner_expiration_date || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedTrailerId) return;
    const trailer = trailers.find((t) => t.id === selectedTrailerId);
    if (trailer) {
      handleEdit(trailer);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedTrailerId) return;
    const trailer = trailers.find((t) => t.id === selectedTrailerId);
    if (trailer) {
      setTrailerToDelete(trailer);
      setShowDeleteConfirm(true);
    }
  };


  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTrailer(null);
    setFormData({ plate: '', model: '', scanner_expiration_date: '' });
    setFormErrors({});
  };

  // File upload handlers
  const handleFileUpload = () => {
    if (!selectedTrailerId) {
      alert('Please select a trailer first');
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
      const result = await window.electronAPI.uploadTrailerFile(selectedTrailerId, fileData);
      
      if (result.success) {
        // Store file for the specific trailer
        setTrailerFiles(prev => ({
          ...prev,
          [selectedTrailerId]: result.data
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
      const result = await window.electronAPI.deleteTrailerFile(selectedTrailerId);
      
      if (result.success) {
        // Remove file for the specific trailer from state
        setTrailerFiles(prev => {
          const newFiles = { ...prev };
          delete newFiles[selectedTrailerId];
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

  const handleReplaceFile = () => {
    if (trailerFile) {
      if (confirm('This will replace the existing file. Do you want to continue?')) {
        handleDeleteFile().then(() => {
          setTimeout(() => handleFileUpload(), 100);
        });
      }
    } else {
      handleFileUpload();
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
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
    return trailers.map(trailer => ({
      'ID': trailer.id || '',
      'Plate': trailer.plate || '',
      'Model': trailer.model || '',
      'Scanner Expiration Date': trailer.scanner_expiration_date ? new Date(trailer.scanner_expiration_date).toLocaleDateString() : 'No Date',
      'Scanner Status': getScannerStatus(trailer.scanner_expiration_date).text || 'Unknown',
      'Has File': trailerFiles[trailer.id] ? 'Yes' : 'No'
    }));
  };

  const downloadExcel = (exportData) => {
    try {
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Trailers');
      const fileName = `Trailers_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const loadJsPDF = () => {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.onload = () => {
        const script2 = document.createElement('script');
        script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js';
        script2.onload = () => resolve(window.jspdf.jsPDF);
        script2.onerror = reject;
        document.head.appendChild(script2);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  };

  const downloadPDF = async (exportData) => {
    try {
      const jsPDF = await loadJsPDF();
      const doc = new jsPDF();
      
      // Add title
      doc.setFontSize(16);
      doc.text('Trailers Report', 14, 15);
      
      // Add date
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 25);
      
      // Add table
      const tableColumns = Object.keys(exportData[0] || {});
      const tableData = exportData.map(row => Object.values(row));
      
      doc.autoTable({
        head: [tableColumns],
        body: tableData,
        startY: 35,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] }
      });
      
      const fileName = `Trailers_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    }
  };

  const handleExportCancel = () => {
    setShowExportModal(false);
    setExportFilters({
      exportFormat: 'xlsx'
    });
  };


  // Columns for MUI Data Grid
  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'plate', headerName: 'Plate', minWidth: 140, flex: 1 },
    { field: 'model', headerName: 'Model', minWidth: 140, flex: 1 },
    {
      field: 'scanner_expiration_date',
      headerName: 'Scanner Expiration',
      minWidth: 140,
      flex: 1,
      renderCell: (params) => {
        const statusInfo = getScannerStatus(params.row.scanner_expiration_date);
        const dateText = params.value ? new Date(params.value).toLocaleDateString() : 'No Date';
        
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${
            statusInfo.color === 'green' ? 'bg-green-50 text-green-700' :
            statusInfo.color === 'orange' ? 'bg-orange-50 text-orange-700' :
            statusInfo.color === 'red' ? 'bg-red-50 text-red-700' :
            'bg-gray-50 text-gray-700'
          }`}>
            {dateText}
          </span>
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      minWidth: 140,
      flex: 1,
      renderCell: (params) => {
        const statusInfo = getScannerStatus(params.row.scanner_expiration_date);
        
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${
            statusInfo.color === 'green' ? 'bg-green-50 text-green-700' :
            statusInfo.color === 'orange' ? 'bg-orange-50 text-orange-700' :
            statusInfo.color === 'red' ? 'bg-red-50 text-red-700' :
            'bg-gray-50 text-gray-700'
          }`}>
            {statusInfo.text}
          </span>
        );
      },
    },
    {
      field: 'file_upload',
      headerName: 'File Upload',
      width: 140,
      renderCell: (params) => {
        const trailerFile = trailerFiles[params.row.id];
        if (trailerFile) {
          return (
            <button
              onClick={(e) => {
                e.stopPropagation();
                const fileUrl = `file://${trailerFile.file_path}`;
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

  const rows = filteredTrailers.map((trailer, index) => ({ 
    ...trailer, 
    id: trailer.id || `trailer-${index}` 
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
          <h1 className="text-2xl font-semibold text-gray-800">Trailers Management</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedTrailerId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTrailerId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedTrailerId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTrailerId
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaTrashAlt /> Delete
            </button>
            
            {/* File Upload Section */}
            {trailerFiles[selectedTrailerId] ? (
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
                disabled={!selectedTrailerId}
                className={`px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 ${
                  selectedTrailerId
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
              onRowClick={(params) => setSelectedTrailerId(params.row.id)}
              onRowDoubleClick={(params) => {
                setSelectedTrailerId(params.row.id);
                handleEditSelected();
              }}
              getRowClassName={(params) => 
                selectedTrailerId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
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
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingTrailer ? 'Edit Trailer' : 'Add New Trailer'}</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCloseModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{formErrors.submit}</p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Plate</label>
                <input
                  type="text"
                  value={formData.plate}
                  onChange={(e) => {
                    setFormData({ ...formData, plate: e.target.value });
                    if (formErrors.plate) {
                      setFormErrors({ ...formErrors, plate: '' });
                    }
                  }}
                  placeholder="Enter trailer plate"
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.plate ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.plate && (
                  <p className="text-red-500 text-sm">{formErrors.plate}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Model</label>
                <input
                  type="text"
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="Enter trailer model"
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

              <div className="flex gap-4 pt-2">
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
                      {editingTrailer ? 'Updating...' : 'Creating...'}
                    </>
                  ) : editingTrailer ? (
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

      
      {showDeleteConfirm && trailerToDelete && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Delete Trailer</h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete trailer
                <span className="font-semibold"> {trailerToDelete.plate}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setTrailerToDelete(null);
                }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(trailerToDelete.id)}
                className="px-4 py-2 rounded-lg bg-red-500 text-sm font-semibold text-white hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {(showSaveNotification || showDeleteNotification || showFileNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Trailer {saveMessage || 'added'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Trailer deleted successfully.</span>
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
                <p className="text-gray-600 mb-4">Select a PDF file to import for this trailer</p>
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
      {showFileViewModal && trailerFiles[selectedTrailerId] && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFileViewModal(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Trailer File</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={() => setShowFileViewModal(false)}>
                ×
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <FaFilePdf className="text-red-600 text-4xl" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800 truncate">{trailerFiles[selectedTrailerId].file_name}</h3>
                  <p className="text-sm text-gray-500">{formatFileSize(trailerFiles[selectedTrailerId].file_size)}</p>
                  <p className="text-xs text-gray-400">
                    Uploaded: {new Date(trailerFiles[selectedTrailerId].upload_date).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    const fileUrl = `file://${trailerFiles[selectedTrailerId].file_path}`;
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

export default Trailers;
