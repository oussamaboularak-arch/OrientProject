import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { getTasks, addTask, deleteTask, updateTask } from '../models/Task';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport } from 'react-icons/fa';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function Missions() {
  const { auth } = useContext(AuthContext);
  const [tasks, setTasks] = useState([]);
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showForeignKeyError, setShowForeignKeyError] = useState(false);
  const [showDeleteError, setShowDeleteError] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [formData, setFormData] = useState({
    task_code: '',
    task_name: '',
    distance: '',
    task_price: '',
    driver_payment: '',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFilters, setExportFilters] = useState({
    exportFormat: 'xlsx' // 'xlsx' or 'pdf'
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    loadTasks();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleMissionsSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Missions search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('missionsSearch', handleMissionsSearch);
    
    return () => {
      window.removeEventListener('missionsSearch', handleMissionsSearch);
    };
  }, []);

  useEffect(() => {
    setFilteredTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    if (!selectedTaskId) return;
    const exists = tasks.some((task) => task.id === selectedTaskId);
    if (!exists) {
      setSelectedTaskId(null);
    }
  }, [tasks, selectedTaskId]);

  // Debounced filtering effect for better performance
  useEffect(() => {
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredTasks(tasks);
      return;
    }

    setIsFiltering(false); // Remove loading state for immediate results
    const filtered = tasks.filter(task => 
      task.task_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.task_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredTasks(filtered);
  }, [searchTerm, tasks]);

  

  const loadTasks = async () => {
    setLoading(true);
    const allTasks = await getTasks();
    setTasks(allTasks);
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    // Validation
    const errors = {};
    if (!formData.task_code.trim()) {
      errors.task_code = 'Task code is required';
    } else if (formData.task_code.length < 3) {
      errors.task_code = 'Task code must be at least 3 characters';
    }

    if (!formData.task_name.trim()) {
      errors.task_name = 'Task name is required';
    } else if (formData.task_name.length < 2) {
      errors.task_name = 'Task name must be at least 2 characters';
    }

    if (formData.distance < 0) {
      errors.distance = 'Distance cannot be negative';
    }

    if (formData.task_price < 0) {
      errors.task_price = 'Transport price cannot be negative';
    }

    if (formData.driver_payment < 0) {
      errors.driver_payment = 'Driver payment cannot be negative';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      let result;
      if (editingTask) {
        result = await updateTask(editingTask.id, formData);
      } else {
        result = await addTask(formData);
      }

      if (result) {
        const wasEditing = !!editingTask;
        await loadTasks();
        handleCloseModal();
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      } else {
        setFormErrors({ submit: 'Failed to save task. Please try again.' });
      }
    } catch (error) {
      console.error('Error saving task:', error);

      // Handle specific database constraint errors
      if (error.message.includes('Task code already exists')) {
        setFormErrors({ task_code: error.message });
      } else if (error.message.includes('Task name already exists')) {
        setFormErrors({ task_name: error.message });
      } else {
        setFormErrors({ submit: error.message || 'An error occurred while saving the task.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTask(id);
      await loadTasks();
      setSelectedTaskId(null);
      setTaskToDelete(null);
      setShowDeleteConfirm(false);
      setShowDeleteNotification(true);
      setTimeout(() => {
        setShowDeleteNotification(false);
      }, 2500);
    } catch (error) {
      console.error('Error deleting task:', error);
      if (error.message.includes('FOREIGN KEY constraint failed') || error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || error.message.includes('SQLITE_CONSTRAINT_FOREIGNKEY')) {
        setShowForeignKeyError(true);
      } else {
        setDeleteErrorMessage(error.message);
        setShowForeignKeyError(true);
      }
    }
  };


  const handleEdit = (task) => {
    setEditingTask(task);
    setFormData({
      task_code: task.task_code,
      task_name: task.task_name,
      distance: task.distance || 0,
      task_price: task.task_price || 0,
      driver_payment: task.driver_payment || 0,
      description: task.description || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedTaskId) return;
    const task = tasks.find((t) => t.id === selectedTaskId);
    if (task) {
      handleEdit(task);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedTaskId) return;
    const task = tasks.find((t) => t.id === selectedTaskId);
    if (task) {
      setTaskToDelete(task);
      setShowDeleteConfirm(true);
    }
  };


  const generateTaskCode = () => {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `TRIP${timestamp}${random}`;
  };

  const handleTaskCodeChange = (e) => {
    const value = e.target.value.toUpperCase();
    setFormData({ ...formData, task_code: value });
    if (formErrors.task_code) {
      setFormErrors({ ...formErrors, task_code: '' });
    }
  };

  const handleTaskNameChange = (e) => {
    setFormData({ ...formData, task_name: e.target.value });
    if (formErrors.task_name) {
      setFormErrors({ ...formErrors, task_name: '' });
    }
  };

  const handleNumericChange = (field, value) => {
    const numValue = parseFloat(value) || 0;
    setFormData({ ...formData, [field]: numValue });
    if (formErrors[field]) {
      setFormErrors({ ...formErrors, [field]: '' });
    }
  };

  const handleDescriptionChange = (e) => {
    setFormData({ ...formData, description: e.target.value });
  };


  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTask(null);
    setFormData({
      task_code: '',
      task_name: '',
      distance: '',
      task_price: '',
      driver_payment: '',
      description: '',
    });
    setFormErrors({});
  };

  // Move focus to next input when Enter is pressed inside the form (except in textarea)
  const handleFormKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    const target = e.target;
    if (!target) return;
    // Allow Enter inside textareas
    if (target.tagName === 'TEXTAREA') return;
    // If the active element is a button or the form itself, do nothing
    if (target.tagName === 'BUTTON') return;

    // Prevent default submit behavior
    e.preventDefault();
    e.stopPropagation();

    // currentTarget should be the form when handler is attached to form
    const form = e.currentTarget;
    if (!form) return;

    const selector = 'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const nodes = Array.from(form.querySelectorAll(selector)).filter((el) => {
      return !el.disabled && el.offsetParent !== null && !(el.getAttribute('aria-hidden') === 'true');
    });

    // find the element that is or contains the event target
    let idx = nodes.indexOf(target);
    if (idx === -1) {
      idx = nodes.findIndex((el) => el.contains(target));
    }

    const next = nodes[idx + 1] || nodes.find((el) => el.type === 'submit') || nodes[0];
    if (next) {
      next.focus();
    }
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
    return filteredTasks.map(task => ({
      'ID': task.id,
      'Code': task.task_code || '',
      'Name': task.task_name || '',
      'Distance (km)': task.distance || 0,
      'Transport (DZD)': task.task_price || 0,
      'Driver (DZD)': task.driver_payment || 0,
      'Description': task.description || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();
      
      const formattedData = data.map(item => ({
        'ID': item['ID'],
        'Code': item['Code'],
        'Name': item['Name'],
        'Distance (km)': Number(item['Distance (km)']),
        'Transport (DZD)': Number(Number(item['Transport (DZD)']).toFixed(2)),
        'Driver (DZD)': Number(Number(item['Driver (DZD)']).toFixed(2)),
        'Description': item['Description']
      }));
      
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['ID', 'Code', 'Name', 'Distance (km)', 'Transport (DZD)', 'Driver (DZD)', 'Description'] 
      });
      
      const colWidths = [
        { wch: 8 },  // ID
        { wch: 15 }, // Code
        { wch: 30 }, // Name
        { wch: 15 }, // Distance
        { wch: 18 }, // Transport
        { wch: 18 }, // Driver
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
      
      for (let R = 1; R <= range.e.r; R++) {
        // Distance column
        const distanceCell = XLSX.utils.encode_cell({ r: R, c: 3 });
        if (ws[distanceCell]) {
          ws[distanceCell].t = 'n';
          ws[distanceCell].s = { ...(ws[distanceCell].s || {}), alignment: { horizontal: 'right' } };
        }
        // Transport column
        const transportCell = XLSX.utils.encode_cell({ r: R, c: 4 });
        if (ws[transportCell]) {
          ws[transportCell].t = 'n';
          ws[transportCell].z = '0.00';
          ws[transportCell].s = { ...(ws[transportCell].s || {}), alignment: { horizontal: 'right' } };
        }
        // Driver column
        const driverCell = XLSX.utils.encode_cell({ r: R, c: 5 });
        if (ws[driverCell]) {
          ws[driverCell].t = 'n';
          ws[driverCell].z = '0.00';
          ws[driverCell].s = { ...(ws[driverCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }
      
      XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
      const fileName = `Tasks_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx', type: 'array' });
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const loadJsPDF = () => {
    return new Promise((resolve, reject) => {
      // Check if jsPDF is already loaded (multiple possible ways)
      if (window.jspdf) {
        if (window.jspdf.jsPDF) {
          resolve(window.jspdf);
          return;
        }
        if (typeof window.jspdf === 'function') {
          resolve({ jsPDF: window.jspdf });
          return;
        }
      }
      if (window.jsPDF && typeof window.jsPDF === 'function') {
        resolve({ jsPDF: window.jsPDF });
        return;
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="jspdf"]');
      if (existingScript) {
        // Wait for it to load
        const checkInterval = setInterval(() => {
          if (window.jspdf) {
            if (window.jspdf.jsPDF || typeof window.jspdf === 'function') {
              clearInterval(checkInterval);
              resolve(window.jspdf.jsPDF ? window.jspdf : { jsPDF: window.jspdf });
            }
          } else if (window.jsPDF && typeof window.jsPDF === 'function') {
            clearInterval(checkInterval);
            resolve({ jsPDF: window.jsPDF });
          }
        }, 100);
        
        const timeout = setTimeout(() => {
          clearInterval(checkInterval);
          reject(new Error('jsPDF loading timeout'));
        }, 10000);
        
        existingScript.addEventListener('load', () => {
          setTimeout(() => {
            if (window.jspdf && window.jspdf.jsPDF) {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              resolve(window.jspdf);
            }
          }, 100);
        });
        
        existingScript.addEventListener('error', () => {
          clearInterval(checkInterval);
          clearTimeout(timeout);
          reject(new Error('Failed to load jsPDF'));
        });
        
        return;
      }

      // Create script element
      const script = document.createElement('script');
      // Use unpkg CDN as alternative, more reliable
      script.src = 'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js';
      script.async = true;
      
      const timeout = setTimeout(() => {
        reject(new Error('jsPDF loading timeout. Please check your internet connection.'));
      }, 10000);
      
      script.onload = () => {
        // Wait a bit for the library to initialize - UMD modules need time
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds total
        
        const checkInterval = setInterval(() => {
          attempts++;
          
          // Check multiple possible ways jsPDF might be exposed
          if (window.jspdf) {
            if (window.jspdf.jsPDF) {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              resolve(window.jspdf);
              return;
            }
            // Sometimes it's exposed directly
            if (typeof window.jspdf === 'function') {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              resolve({ jsPDF: window.jspdf });
              return;
            }
          }
          
          // Check if it's exposed as window.jsPDF directly
          if (window.jsPDF && typeof window.jsPDF === 'function') {
            clearInterval(checkInterval);
            clearTimeout(timeout);
            resolve({ jsPDF: window.jsPDF });
            return;
          }
          
          if (attempts >= maxAttempts) {
            clearInterval(checkInterval);
            clearTimeout(timeout);
            console.error('jsPDF not found after loading. window.jspdf:', window.jspdf);
            reject(new Error('jsPDF failed to initialize. Check console for details.'));
          }
        }, 100);
      };
      
      script.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Failed to load jsPDF script. Please check your internet connection.'));
      };
      
      document.head.appendChild(script);
    });
  };

  const downloadPDF = async (data) => {
    try {
      const jspdfModule = await loadJsPDF();
      
      // Try different ways to access jsPDF
      let jsPDF;
      if (jspdfModule.jsPDF) {
        jsPDF = jspdfModule.jsPDF;
      } else if (jspdfModule.default && jspdfModule.default.jsPDF) {
        jsPDF = jspdfModule.default.jsPDF;
      } else if (window.jspdf && window.jspdf.jsPDF) {
        jsPDF = window.jspdf.jsPDF;
      } else {
        throw new Error('jsPDF constructor not found');
      }
      
      if (!jsPDF || typeof jsPDF !== 'function') {
        console.error('jsPDF is not a function:', jsPDF);
        throw new Error('jsPDF constructor is not available');
      }
      
      const doc = new jsPDF();
      const title = 'Tasks Report';
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(title, 14, 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Total Tasks: ${data.length}`, 14, 30);
      
      const headers = ['ID', 'Code', 'Name', 'Distance (km)', 'Transport (DZD)', 'Driver (DZD)', 'Description'];
      const tableData = data.map(task => ({
        id: task['ID'],
        code: task['Code'] || '',
        name: task['Name'] || '',
        distance: task['Distance (km)'] || 0,
        transport: formatAmount(task['Transport (DZD)'] || 0),
        driver: formatAmount(task['Driver (DZD)'] || 0),
        description: task['Description'] || ''
      }));
      
      const startY = 40;
      const rowHeight = 10;
      const margin = 14;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const colWidths = [
        15,  // ID
        20,  // Code
        40,  // Name
        25,  // Distance
        30,  // Transport
        30,  // Driver
        pageWidth - 2 * margin - 160  // Description
      ];
      
      doc.setFillColor(79, 70, 229);
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      
      let x = margin;
      headers.forEach((header, i) => {
        doc.rect(x, startY, colWidths[i], rowHeight, 'F');
        doc.text(header, x + 2, startY + 7);
        x += colWidths[i];
      });
      
      doc.setFillColor(255, 255, 255);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      let currentY = startY + rowHeight;
      
      tableData.forEach((row, rowIndex) => {
        if (currentY > pageHeight - 20) {
          doc.addPage();
          currentY = startY;
          
          doc.setFillColor(79, 70, 229);
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          x = margin;
          headers.forEach((header, i) => {
            doc.rect(x, startY, colWidths[i], rowHeight, 'F');
            doc.text(header, x + 2, startY + 7);
            x += colWidths[i];
          });
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(0, 0, 0);
        }
        
        x = margin;
        doc.setFillColor(rowIndex % 2 === 0 ? 255 : 245, 245, 245);
        doc.rect(x, currentY, pageWidth - 2 * margin, rowHeight, 'F');
        
        [row.id, row.code, row.name, row.distance, row.transport, row.driver, row.description].forEach((cell, i) => {
          doc.rect(x, currentY, colWidths[i], rowHeight);
          const textX = (i === 3 || i === 4 || i === 5) ? x + (colWidths[i] / 2) : x + 2;
          const textOptions = (i === 3 || i === 4 || i === 5) ? { align: 'center' } : {};
          doc.text(cell !== undefined && cell !== null ? String(cell) : '', textX, currentY + 7, textOptions);
          x += colWidths[i];
        });
        
        currentY += rowHeight;
      });
      
      const totalPages = doc.internal.getNumberOfPages();
      const date = new Date().toLocaleDateString();
      
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text(`Page ${i} of ${totalPages}`, margin, pageHeight - 10);
        const dateText = `Generated on: ${date}`;
        const dateWidth = doc.getTextWidth(dateText);
        doc.text(dateText, pageWidth - margin - dateWidth - 10, pageHeight - 10);
      }
      
      doc.save(`Tasks_${new Date().toISOString().split('T')[0]}.pdf`);
      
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
    { field: 'task_code', headerName: 'Code', minWidth: 110, flex: 0.6 },
    { field: 'task_name', headerName: 'Name', minWidth: 180, flex: 1.2 },
    {
      field: 'distance',
      headerName: 'Distance (km)',
      type: 'number',
      width: 130,
      valueGetter: (value, row) => row.distance || 0,
    },
    {
      field: 'task_price',
      headerName: 'Transport (DZD)',
      type: 'number',
      width: 140,
      valueGetter: (value, row) => row.task_price || 0,
      renderCell: (params) => (
        <span className="font-semibold">{formatAmount(params.value)}</span>
      ),
    },
    {
      field: 'driver_payment',
      headerName: 'Driver (DZD)',
      type: 'number',
      width: 130,
      valueGetter: (value, row) => row.driver_payment || 0,
      renderCell: (params) => (
        <span className="font-semibold">{formatAmount(params.value)}</span>
      ),
    },
    {
      field: 'description',
      headerName: 'Description',
      minWidth: 220,
      flex: 1.2,
      valueGetter: (value, row) => row.description || '',
    },
  ];

  const rows = filteredTasks.map((t, index) => ({ 
    ...t, 
    id: t.id || `task-${index}` 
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
          <h1 className="text-2xl font-semibold text-gray-800">Task Management</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedTaskId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTaskId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedTaskId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedTaskId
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
              onRowClick={(params) => setSelectedTaskId(params.row.id)}
              onRowDoubleClick={(params) => {
                setSelectedTaskId(params.row.id);
                handleEditSelected();
              }}
              getRowClassName={(params) => 
                selectedTaskId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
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
          <div className="bg-white rounded-xl w-full max-w-4xl shadow-2xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingTask ? 'Edit Task' : 'Add New Task'}</h2>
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
                {/* Task Code - 30% width */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Task Code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.task_code}
                      onChange={handleTaskCodeChange}
                      placeholder="e.g., TRIP001"
                      className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                        formErrors.task_code ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, task_code: generateTaskCode() })}
                      className="px-4 py-3 bg-gray-100 text-gray-600 rounded-lg font-medium hover:bg-gray-200 transition-colors whitespace-nowrap"
                      title="Generate Task Code"
                    >
                      Generate
                    </button>
                  </div>
                  {formErrors.task_code && (
                    <p className="text-red-500 text-sm">{formErrors.task_code}</p>
                  )}
                </div>

                {/* Task Name - 70% width */}
                <div className="col-span-12 md:col-span-8 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Task Name</label>
                  <input
                    type="text"
                    value={formData.task_name}
                    onChange={handleTaskNameChange}
                    placeholder="e.g., Casablanca to Rabat"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.task_name ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.task_name && (
                    <p className="text-red-500 text-sm">{formErrors.task_name}</p>
                  )}
                </div>
              </div>

              {/* Second Row */}
              <div className="grid grid-cols-12 gap-4">
                {/* Distance - 30% width */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Distance (km)</label>
                  <input
                    type="number"
                    value={formData.distance}
                    onChange={(e) => handleNumericChange('distance', e.target.value)}
                    placeholder="0.0"
                    min="0"
                    step="0.1"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.distance ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.distance && (
                    <p className="text-red-500 text-sm">{formErrors.distance}</p>
                  )}
                </div>

                {/* Transport Price - 30% width */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Transport Price (DZD)</label>
                  <input
                    type="number"
                    value={formData.task_price}
                    onChange={(e) => handleNumericChange('task_price', e.target.value)}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.task_price ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.task_price && (
                    <p className="text-red-500 text-sm">{formErrors.task_price}</p>
                  )}
                </div>

                {/* Driver Payment - 40% width */}
                <div className="col-span-12 md:col-span-4 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Driver Payment (DZD)</label>
                  <input
                    type="number"
                    value={formData.driver_payment}
                    onChange={(e) => handleNumericChange('driver_payment', e.target.value)}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.driver_payment ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.driver_payment && (
                    <p className="text-red-500 text-sm">{formErrors.driver_payment}</p>
                  )}
                </div>

              </div>

              {/* Third Row - Full-width Description */}
              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Note (Optional)</label>
                <textarea
                  value={formData.description}
                  onChange={handleDescriptionChange}
                  placeholder="Enter any additional notes or details about this task"
                  rows="3"
                  className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 resize-none ${
                    formErrors.description ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.description && (
                  <p className="text-red-500 text-sm">{formErrors.description}</p>
                )}
              </div>

              <div className="flex gap-4 pt-4 border-t border-gray-200">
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
                  className="flex-1 px-3 py-3 bg-blue-500 text-white rounded-lg font-semibold transition-all hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  )}
                  {isSubmitting ? 'Saving...' : (editingTask ? 'Update' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}


      {showDeleteConfirm && taskToDelete && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Delete Task</h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete task
                <span className="font-semibold"> {taskToDelete.task_name}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setTaskToDelete(null);
                }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(taskToDelete.id)}
                className="px-4 py-2 rounded-lg bg-red-500 text-sm font-semibold text-white hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {(showSaveNotification || showDeleteNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Task {saveMessage || 'added'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Task deleted successfully.</span>
            </div>
          )}
        </div>
      )}

      {showForeignKeyError && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-md mx-4 shadow-2xl">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">Cannot Delete Task</h2>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-yellow-800 font-medium mb-2">This task cannot be deleted because:</p>
                <ul className="text-sm text-yellow-700 space-y-1 list-disc list-inside">
                  <li>It is referenced by other records in the system</li>
                  <li>Task trackings or payments are associated with this task</li>
                  <li>Weekly missions depend on this task</li>
                </ul>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800 font-medium mb-2">To resolve this issue:</p>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Delete related task trackings first</li>
                  <li>Remove associated payments</li>
                  <li>End or delete weekly missions using this task</li>
                  <li>Then try deleting the task again</li>
                </ol>
              </div>
              
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowForeignKeyError(false);
                    setDeleteErrorMessage('');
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
    </>
  );
}

export default Missions;
