import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FaPlus, FaEdit, FaTrashAlt, FaFileExport, FaFileImport } from 'react-icons/fa';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount, formatWeight } from '../utils/formatters';
import * as XLSX from 'xlsx';

function ShipmentTracking() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [taskSearchTerm, setTaskSearchTerm] = useState('');
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [showTaskDropdown, setShowTaskDropdown] = useState(false);
  const [trucks, setTrucks] = useState([]);
  const [truckSearchTerm, setTruckSearchTerm] = useState('');
  const [filteredTrucks, setFilteredTrucks] = useState([]);
  const [showTruckDropdown, setShowTruckDropdown] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportPreview, setShowImportPreview] = useState(false);
  const [importPreviewRows, setImportPreviewRows] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [importImporting, setImportImporting] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);
  const [filteredRows, setFilteredRows] = useState([]);
  const [exportFilters, setExportFilters] = useState({
    startDate: '',
    endDate: '',
    ownershipType: 'both', // 'company', 'rented', 'both'
    taskId: 'all', // 'all' or specific task ID
    truckId: 'all', // 'all' or specific truck ID
    exportFormat: 'xlsx' // 'xlsx' or 'pdf'
  });
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0], // Today's date
    ownershipTruck: 'Company',
    task: '',
    task_id: null,
    truck: '',
    truck_id: null,
    weight: '',
    price: '', // Add price field for transport price
    amount: '',
    note: ''
  });

  // Load data from database
  useEffect(() => {
    loadExpenses();
    loadTasks();
    loadTrucks();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleExpensesSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('expensesSearch', handleExpensesSearch);
    
    return () => {
      window.removeEventListener('expensesSearch', handleExpensesSearch);
    };
  }, []);

  // Update filtered rows when rows change or when search term changes
  useEffect(() => {
    setFilteredRows(rows);
  }, [rows]);

  // Debounced filtering effect for better performance
  useEffect(() => {
    console.log('Filter effect triggered:', { searchTerm, rowsCount: rows.length }); // Debug log
    
    if (!searchTerm.trim()) {
      setIsFiltering(false);
      setFilteredRows(rows);
      console.log('No search term, showing all rows:', rows.length); // Debug log
      return;
    }

    setIsFiltering(false); // Remove loading state for immediate results
    const filtered = rows.filter(row => 
      row.task?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (row.task_code && row.task_code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (row.truck && row.truck.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredRows(filtered);
    console.log('Filtered results:', { searchTerm, filteredCount: filtered.length }); // Debug log
  }, [searchTerm, rows]);

  // Auto-calculate amount when weight or price changes
  useEffect(() => {
    const weight = parseFloat(formData.weight) || 0;
    const price = parseFloat(formData.price) || 0;
    const calculatedAmount = weight * price;
    
    // Only auto-calculate if both weight and price have values
    if (weight > 0 && price > 0) {
      setFormData(prev => ({
        ...prev,
        amount: calculatedAmount.toFixed(2)
      }));
    }
  }, [formData.weight, formData.price]);

  // Keyboard shortcut for Add button (N key)
  useEffect(() => {
    const handleKeyPress = (event) => {
      console.log('Key pressed:', event.key); // Debug log
      console.log('Active element:', document.activeElement); // Debug log
      console.log('ShowModal:', showModal); // Debug log
      
      // Only trigger when N key is pressed
      if (event.key === 'n' || event.key === 'N') {
        console.log('N key detected'); // Debug log
        
        // Check if the focus is not on an input field
        const activeElement = document.activeElement;
        const isInputFocused = activeElement && (
          activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.tagName === 'SELECT' ||
          activeElement.contentEditable === 'true'
        );
        
        console.log('Is input focused:', isInputFocused); // Debug log
        
        if (!isInputFocused && !showModal) {
          console.log('Opening Add modal'); // Debug log
          handleAdd();
        } else {
          console.log('Not opening modal - input focused or modal already open'); // Debug log
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    
    return () => {
      window.removeEventListener('keydown', handleKeyPress);
    };
  }, [showModal]);

  const loadExpenses = async () => {
    setLoading(true);
    try {
      const result = await window.electronAPI.getTransportExpenses();
      if (result.success) {
        // Transform data to match the frontend structure
        const transformedExpenses = result.data.map(expense => ({
          id: expense.id,
          date: expense.date,
          ownershipTruck: expense.ownership || 'Company', // Default to Company if not set
          task: expense.task_name || 'Unknown Task',
          task_code: expense.task_code || '', // Add task_code field
          truck: expense.truck_number || '',
          weight: expense.weight,
          amount: expense.amount,
          note: expense.description || '',
          created_at: expense.created_at
        }));
        
        // Sort by date first (newest first), then by ID (descending)
        const sortedExpenses = transformedExpenses.sort((a, b) => {
          // First compare dates (newest first)
          const dateCompare = new Date(b.date) - new Date(a.date);
          if (dateCompare !== 0) return dateCompare;
          
          // If dates are the same, compare by ID (descending)
          return b.id - a.id;
        });
        
        setRows(sortedExpenses);
      } else {
        console.error('Error loading expenses:', result.error);
      }
    } catch (error) {
      console.error('Error loading expenses:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTasks = async () => {
    try {
      const result = await window.electronAPI.getTasks();
      if (result.success) {
        setTasks(result.data);
      } else {
        console.error('Error loading tasks:', result.error);
      }
    } catch (error) {
      console.error('Error loading tasks:', error);
    }
  };

  const loadTrucks = async () => {
    try {
      const result = await window.electronAPI.getTrucks();
      if (result.success) {
        setTrucks(result.data);
      } else {
        console.error('Error loading trucks:', result.error);
      }
    } catch (error) {
      console.error('Error loading trucks:', error);
    }
  };

  const handleAdd = () => {
    setEditingExpense(null);
    setFormData({
      date: new Date().toISOString().split('T')[0], // Today's date
      ownershipTruck: 'Company',
      task: '',
      task_id: null,
      truck: '',
      truck_id: null,
      weight: '',
      price: '',
      amount: '',
      note: ''
    });
    setTaskSearchTerm('');
    setTruckSearchTerm('');
    setShowTaskDropdown(false);
    setShowTruckDropdown(false);
    setShowModal(true);
  };

  const handleEdit = () => {
    if (!selectedExpenseId) return;
    const expense = rows.find(r => r.id === selectedExpenseId);
    if (expense) {
      setEditingExpense(expense);
      // Find task_id from the task name
      const selectedTask = tasks.find(t => t.task_name === expense.task);
      // Find truck_id from the truck number
      const selectedTruck = trucks.find(t => t.truck_number === expense.truck);
      
      // Calculate price from existing amount and weight
      const weight = parseFloat(expense.weight) || 0;
      const amount = parseFloat(expense.amount) || 0;
      const calculatedPrice = weight > 0 ? (amount / weight).toFixed(2) : '';
      
      setFormData({
        date: expense.date,
        ownershipTruck: expense.ownershipTruck,
        task: expense.task,
        task_id: selectedTask ? selectedTask.id : null,
        truck: expense.truck,
        truck_id: selectedTruck ? selectedTruck.id : null,
        weight: expense.weight,
        price: calculatedPrice, // Calculate price from amount and weight
        amount: expense.amount,
        note: expense.note
      });
      // Set the search term to show the selected task
      if (selectedTask) {
        setTaskSearchTerm(`${selectedTask.task_name} (${selectedTask.task_code})`);
      } else {
        setTaskSearchTerm(expense.task);
      }
      // Set the search term to show the selected truck
      if (selectedTruck) {
        setTruckSearchTerm(selectedTruck.truck_number);
      } else {
        setTruckSearchTerm(expense.truck);
      }
      setShowTaskDropdown(false);
      setShowTruckDropdown(false);
      setShowModal(true);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteTransportExpense(id);
      if (result.success) {
        await loadExpenses();
        setSelectedExpenseId(null);
        setExpenseToDelete(null);
        setShowDeleteConfirm(false);
        setShowDeleteNotification(true);
        setTimeout(() => {
          setShowDeleteNotification(false);
        }, 2500);
      } else {
        console.error('Error deleting expense:', result.error);
        alert('Error deleting expense: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error deleting expense:', error);
      alert('Error deleting expense: ' + error.message);
    }
  };

  const handleDeleteClick = (id) => {
    const expense = rows.find(exp => exp.id === id);
    if (expense) {
      setExpenseToDelete(expense);
      setShowDeleteConfirm(true);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedExpenseId) return;
    handleDeleteClick(selectedExpenseId);
  };

  const handleSave = async () => {
    try {
      // Find task_id from task name if not already set
      let task_id = formData.task_id;
      if (!task_id && formData.task) {
        const selectedTask = tasks.find(t => t.task_name === formData.task);
        task_id = selectedTask ? selectedTask.id : null;
      }
      
      // If still no task_id, try to find a default task or use the first available task
      if (!task_id && tasks.length > 0) {
        task_id = tasks[0].id; // Use first task as default
      }
      
      if (!task_id) {
        alert('Please select a task');
        return;
      }
      
      const expenseData = {
        date: formData.date,
        ownershipTruck: formData.ownershipTruck,
        task: formData.task,
        weight: parseFloat(formData.weight) || 0,
        amount: parseFloat(formData.amount) || 0,
        note: formData.note,
        task_id: task_id,
        truck_id: formData.truck_id
      };

      let result;
      if (editingExpense) {
        result = await window.electronAPI.updateTransportExpense(editingExpense.id, expenseData);
      } else {
        result = await window.electronAPI.addTransportExpense(expenseData);
      }

      if (result.success) {
        const wasEditing = !!editingExpense;
        setShowModal(false);
        setEditingExpense(null);
        setTaskSearchTerm('');
        setShowTaskDropdown(false);
        // Reload expenses to show the updated data
        await loadExpenses();
        // Set notification message based on whether we were editing
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      } else {
        console.error('Error saving expense:', result.error);
        alert('Error saving expense: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error saving expense:', error);
      alert('Error saving expense: ' + error.message);
    }
  };

  const handleCancel = () => {
    setShowModal(false);
    setEditingExpense(null);
    setTaskSearchTerm('');
    setTruckSearchTerm('');
    setShowTaskDropdown(false);
    setShowTruckDropdown(false);
    // Reset form to initial state
    setFormData({
      date: new Date().toISOString().split('T')[0],
      ownershipTruck: 'Company',
      task: '',
      task_id: null,
      truck: '',
      truck_id: null,
      weight: '',
      price: '',
      amount: '',
      note: ''
    });
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleTaskSelect = (task) => {
    setFormData(prev => ({
      ...prev,
      task: task.task_name,
      task_id: task.id,
      price: task.task_price ? task.task_price.toString() : prev.price // Set price from mission's task_price
    }));
    setTaskSearchTerm(`${task.task_name} (${task.task_code})`);
    setShowTaskDropdown(false);
  };

  const handleTruckSelect = (truck) => {
    setFormData(prev => ({
      ...prev,
      truck: truck.truck_number,
      truck_id: truck.id
    }));
    setTruckSearchTerm(truck.truck_number);
    setShowTruckDropdown(false);
  };

  const handleTaskInputChange = (e) => {
    const value = e.target.value;
    setTaskSearchTerm(value);
    setFormData(prev => ({ ...prev, task_id: null }));
    setShowTaskDropdown(true);
    
    if (value) {
        const filtered = tasks.filter(task => 
          task.task_name.toLowerCase().includes(value.toLowerCase()) ||
          task.task_code.toLowerCase().includes(value.toLowerCase())
        );
      setFilteredTasks(filtered);
      } else {
      setFilteredTasks(tasks);
    }
  };

  const handleTruckInputChange = (e) => {
    const value = e.target.value;
    setTruckSearchTerm(value);
    setFormData(prev => ({ ...prev, truck_id: null }));
    setShowTruckDropdown(true);
    
    if (value) {
      const filtered = trucks.filter(truck => 
        truck.truck_number.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredTrucks(filtered);
    } else {
      setFilteredTrucks(trucks);
    }
  };

  const handleTaskInputFocus = () => {
    setShowTaskDropdown(true);
    if (!taskSearchTerm) {
      setFilteredTasks(tasks);
    }
  };

  const handleTruckInputFocus = () => {
    setShowTruckDropdown(true);
    if (!truckSearchTerm) {
      setFilteredTrucks(trucks);
    }
  };

  const handleTaskInputBlur = () => {
    // Delay hiding dropdown to allow click events
    setTimeout(() => {
      setShowTaskDropdown(false);
    }, 200);
  };

  const handleTruckInputBlur = () => {
    // Delay hiding dropdown to allow click events
    setTimeout(() => {
      setShowTruckDropdown(false);
    }, 200);
  };

  // Export functions
  const handleExport = () => {
    setShowExportModal(true);
  };

  const handleExportFilterChange = (field, value) => {
    setExportFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const applyExportFilters = () => {
    let filteredData = [...filteredRows]; // Use filteredRows instead of rows

    // Apply date range filter
    if (exportFilters.startDate) {
      filteredData = filteredData.filter(expense => 
        expense.date >= exportFilters.startDate
      );
    }
    if (exportFilters.endDate) {
      filteredData = filteredData.filter(expense => 
        expense.date <= exportFilters.endDate
      );
    }

    // Apply ownership type filter
    if (exportFilters.ownershipType !== 'both') {
      filteredData = filteredData.filter(expense => 
        expense.ownershipTruck.toLowerCase() === exportFilters.ownershipType.toLowerCase()
      );
    }

    // Apply task filter
    if (exportFilters.taskId !== 'all') {
      const selectedTask = tasks.find(task => task.id === parseInt(exportFilters.taskId));
      if (selectedTask) {
        filteredData = filteredData.filter(expense => 
          expense.task === selectedTask.task_name
        );
      }
    }

    // Apply truck filter
    if (exportFilters.truckId !== 'all') {
      const selectedTruck = trucks.find(truck => truck.id === parseInt(exportFilters.truckId));
      if (selectedTruck) {
        filteredData = filteredData.filter(expense => 
          expense.truck === selectedTruck.truck_number
        );
      }
    }

    return filteredData;
  };

  const generateExportData = () => {
    const filteredData = applyExportFilters();
    
    return filteredData.map(expense => ({
      Ownership: expense.ownershipTruck || 'Company',
      Date: expense.date,
      Task: expense.task,
      'Task Code': expense.task_code || '', // Add task code to export
      Weight: expense.weight,
      Amount: expense.amount,
      Note: expense.note || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      // Create a new workbook
      const wb = XLSX.utils.book_new();
      
      // Format data with proper number types
      const formattedData = data.map(item => ({
        'Ownership': item.Ownership,
        'Date': item.Date,
        'Task': item.Task,
        'Task Code': item['Task Code'], // Add task code
        'Weight (t)': Number(Number(item.Weight).toFixed(3)), // Convert to number
        'Amount (DZD)': Number(Number(item.Amount).toFixed(2)), // Convert to number
        'Note': item.Note
      }));
      
      // Create worksheet from data
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['Ownership', 'Date', 'Task', 'Task Code', 'Weight (t)', 'Amount (DZD)', 'Note'] 
      });
      
      // Set column widths
      const colWidths = [
        { wch: 15 }, // Ownership
        { wch: 15 }, // Date
        { wch: 30 }, // Task
        { wch: 15 }, // Task Code
        { wch: 15 }, // Weight
        { wch: 15 }, // Amount
        { wch: 40 }  // Note
      ];
      
      // Apply column widths
      if (!ws['!cols']) ws['!cols'] = [];
      ws['!cols'] = colWidths;
      
      // Define styles
      const headerStyle = {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '4F46E5' } }, // indigo-600
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
          top: { style: 'thin', color: { rgb: '312E81' } },
          bottom: { style: 'thin', color: { rgb: '312E81' } },
          left: { style: 'thin', color: { rgb: '312E81' } },
          right: { style: 'thin', color: { rgb: '312E81' } }
        }
      };
      
      // Apply header styles
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = { c: C, r: 0 };
        const cellRef = XLSX.utils.encode_cell(cellAddress);
        if (!ws[cellRef]) continue;
        ws[cellRef].s = headerStyle;
      }
      
      // Apply number formatting to data rows
      for (let R = 1; R <= range.e.r; R++) {
        // Weight column (D)
        const weightCell = XLSX.utils.encode_cell({ r: R, c: 3 });
        if (ws[weightCell]) {
          ws[weightCell].t = 'n';
          ws[weightCell].z = '0.000';
          ws[weightCell].s = { ...(ws[weightCell].s || {}), alignment: { horizontal: 'right' } };
        }
        
        // Amount column (E)
        const amountCell = XLSX.utils.encode_cell({ r: R, c: 4 });
        if (ws[amountCell]) {
          ws[amountCell].t = 'n';
          ws[amountCell].z = '0.00';
          ws[amountCell].s = { ...(ws[amountCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }
      
      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(wb, ws, 'Shipments');
      
      // Calculate totals
      const totalWeight = data.reduce((sum, item) => sum + Number(item.Weight || 0), 0);
      const totalAmount = data.reduce((sum, item) => sum + Number(item.Amount || 0), 0);
      
      // Add total row
      const lastRow = XLSX.utils.decode_range(ws['!ref']).e.r + 1;
      
      // Add total label
      const totalLabelCell = XLSX.utils.encode_cell({ r: lastRow, c: 2 }); // Column C (Task)
      ws[totalLabelCell] = { v: 'TOTAL', t: 's' };
      ws[totalLabelCell].s = { font: { bold: true } };
      
      // Add total weight
      const totalWeightCell = XLSX.utils.encode_cell({ r: lastRow, c: 3 }); // Column D (Weight)
      ws[totalWeightCell] = { v: totalWeight, t: 'n' };
      ws[totalWeightCell].s = { 
        font: { bold: true }, 
        numFmt: '0.000',
        alignment: { horizontal: 'right' }
      };
      
      // Add total amount
      const totalAmountCell = XLSX.utils.encode_cell({ r: lastRow, c: 4 }); // Column E (Amount)
      ws[totalAmountCell] = { v: totalAmount, t: 'n' };
      ws[totalAmountCell].s = { 
        font: { bold: true }, 
        numFmt: '0.00',
        alignment: { horizontal: 'right' }
      };
      
      // Update the worksheet range
      ws['!ref'] = XLSX.utils.encode_range(
        XLSX.utils.decode_range(ws['!ref']).s,
        { r: lastRow, c: XLSX.utils.decode_range(ws['!ref']).e.c }
      );
      
      // Generate XLSX file and trigger download
      const fileName = `Shipments_${new Date().toISOString().split('T')[0]}.xlsx`;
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
      // Load jsPDF from CDN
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
      const title = 'Shipments Report';
      const dateRange = exportFilters.startDate && exportFilters.endDate 
        ? `From: ${exportFilters.startDate} To: ${exportFilters.endDate}`
        : 'All Dates';
      
      // Add title and date range
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(title, 14, 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(dateRange, 14, 30);
      
      // Prepare data for the table
      const headers = ['Ownership', 'Date', 'Task', 'Task Code', 'Weight (t)', 'Amount (DZD)', 'Note'];
      const tableData = data.map(expense => ({
        ownership: expense.Ownership || 'Company',
        date: expense.Date,
        task: expense.Task,
        taskCode: expense['Task Code'] || '', // Add task code
        weight: Number(expense.Weight).toFixed(3), // Display as is, just show 't' unit
        amount: Number(expense.Amount).toFixed(2),
        note: expense.Note || ''
      }));
      
      // Table settings
      const startY = 40;
      const rowHeight = 10;
      const margin = 14;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const colWidths = [
        20,  // Ownership
        25,  // Date
        45,  // Task
        20,  // Task Code
        25,  // Weight
        30,  // Amount
        pageWidth - 2 * margin - 165  // Note (remaining width)
      ];
      
      // Draw table header
      doc.setFillColor(79, 70, 229); // indigo-600
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      
      let x = margin;
      headers.forEach((header, i) => {
        doc.rect(x, startY, colWidths[i], rowHeight, 'F');
        doc.text(header, x + 2, startY + 7);
        x += colWidths[i];
      });
      
      // Draw table rows
      doc.setFillColor(255, 255, 255);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      let currentY = startY + rowHeight;
      
      tableData.forEach((row, rowIndex) => {
        // Check if we need a new page
        if (currentY > pageHeight - 20) {
          doc.addPage();
          currentY = margin;
        }
        
        x = margin;
        
        // Draw row background (alternate colors for better readability)
        doc.setFillColor(rowIndex % 2 === 0 ? 255 : 245, 245, 245);
        doc.rect(x, currentY, pageWidth - 2 * margin, rowHeight, 'F');
        
        // Draw cell borders and content
        [row.ownership, row.date, row.task, row.taskCode, row.weight, row.amount, row.note].forEach((cell, i) => {
          doc.rect(x, currentY, colWidths[i], rowHeight);
          // Center text for numeric values and ownership
          const textX = (i === 4 || i === 5) ? x + (colWidths[i] / 2) : x + 2;
          const textOptions = (i === 4 || i === 5) ? { align: 'center' } : {};
          doc.text(cell.toString(), textX, currentY + 7, textOptions);
          x += colWidths[i];
        });
        
        currentY += rowHeight;
      });
      
      // Add total row
      if (tableData.length > 0) {
        // Calculate totals
        const totalWeight = tableData.reduce((sum, row) => sum + parseFloat(row.weight || 0), 0);
        const totalAmount = tableData.reduce((sum, row) => sum + parseFloat(row.amount || 0), 0);
        
        // Check if we need a new page for the total row
        if (currentY > pageHeight - 30) {
          doc.addPage();
          currentY = margin;
        }
        
        // Draw total row background
        x = margin;
        doc.setFillColor(240, 240, 240); // Light gray background
        doc.rect(x, currentY, pageWidth - 2 * margin, rowHeight, 'F');
        
        // Draw total row borders and content
        doc.setFont('helvetica', 'bold');
        
        // Draw empty cells for Ownership, Date, Task, and Task Code
        doc.rect(x, currentY, colWidths[0], rowHeight);
        x += colWidths[0];
        doc.rect(x, currentY, colWidths[1], rowHeight);
        x += colWidths[1];
        doc.rect(x, currentY, colWidths[2], rowHeight);
        x += colWidths[2];
        doc.rect(x, currentY, colWidths[3], rowHeight);
        x += colWidths[3];
        
        // Draw TOTAL label
        doc.rect(x, currentY, colWidths[4], rowHeight);
        doc.text('TOTAL', x + 2, currentY + 7);
        x += colWidths[4];
        
        // Draw total weight
        doc.rect(x, currentY, colWidths[5], rowHeight);
        doc.text(totalWeight.toFixed(3), x + (colWidths[5] / 2), currentY + 7, { align: 'center' });
        x += colWidths[5];
        
        // Draw total amount
        doc.rect(x, currentY, colWidths[6], rowHeight);
        doc.text(totalAmount.toFixed(2), x + (colWidths[6] / 2), currentY + 7, { align: 'center' });
        x += colWidths[6];
        
        // Draw empty cell for Note
        doc.rect(x, currentY, colWidths[7], rowHeight);
        
        currentY += rowHeight;
      }
      
      // Add footer with page numbers and generation date
      const totalPages = doc.internal.getNumberOfPages();
      const date = new Date().toLocaleDateString();
      
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(100);
        
        // Page number
        doc.text(
          `Page ${i} of ${totalPages}`,
          margin,
          pageHeight - 10
        );
        
        // Generation date
        const dateText = `Generated on: ${date}`;
        const dateWidth = doc.getTextWidth(dateText);
        doc.text(
          dateText,
          pageWidth - margin - dateWidth - 10,
          pageHeight - 10
        );
      }
      
      // Save the PDF
      doc.save(`Shipments_${new Date().toISOString().split('T')[0]}.pdf`);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        windowJspdf: window.jspdf,
        jspdfType: typeof window.jspdf
      });
      alert(`Error generating PDF: ${error.message}. Please check the console for details.`);
    }
  };

  const handleExportSubmit = () => {
    const exportData = generateExportData();
    
    if (exportData.length === 0) {
      alert('No data found matching the selected filters.');
      return;
    }

    if (exportFilters.exportFormat === 'xlsx') {
      downloadExcel(exportData);
    } else {
      downloadPDF(exportData);
    }

    setShowExportModal(false);
  };

  const handleExportCancel = () => {
    setShowExportModal(false);
    // Reset filters
    setExportFilters({
      startDate: '',
      endDate: '',
      ownershipType: 'both',
      taskId: 'all',
      truckId: 'all',
      exportFormat: 'xlsx'
    });
  };

  // Import functions
  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,.xls';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true });

        if (jsonData.length < 2) {
          alert('The Excel file is empty or has no data rows.');
          return;
        }

        // Parse headers (case-insensitive matching)
        const headers = jsonData[0].map(h => String(h).toUpperCase().trim());
        const dateIdx = headers.findIndex(h => h === 'DATE');
        const ownershipIdx = headers.findIndex(h => h === 'OWNERSHIP TRUCK' || h === 'OWNERSHIP');
        const taskCodeIdx = headers.findIndex(h => h === 'CODE TASK' || h === 'TASK CODE' || h === 'CODE_TASK' || h === 'TASK_CODE');
        const truckIdx = headers.findIndex(h => h === 'TRUCK');
        const weightIdx = headers.findIndex(h => h === 'WEIGHT');
        const noteIdx = headers.findIndex(h => h === 'NOTE');

        if (taskCodeIdx === -1) {
          alert('Could not find a "CODE TASK" (task code) column in the Excel file. Expected columns: DATE, OWNERSHIP TRUCK, CODE TASK, TRUCK, WEIGHT, NOTE');
          return;
        }

        const rows = [];
        const errors = [];

        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.every(cell => !cell || String(cell).trim() === '')) continue;

          const ownership = ownershipIdx !== -1 ? String(row[ownershipIdx] || '').trim() : 'Company';
          const task_code = String(row[taskCodeIdx] || '').trim();
          const truck_number = truckIdx !== -1 ? String(row[truckIdx] || '').trim() : '';
          const weight = weightIdx !== -1 ? parseFloat(String(row[weightIdx] || '').replace(',', '.')) : 0;
          const note = noteIdx !== -1 ? String(row[noteIdx] || '').trim() : '';
          const dateRaw = dateIdx !== -1 ? row[dateIdx] : null;

          // Parse date - Excel dates can be numbers (serial) or strings
          let date = '';
          if (dateRaw) {
            if (typeof dateRaw === 'number') {
              const parsed = XLSX.SSF.parse_date_code(dateRaw);
              if (parsed) {
                date = `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
              }
            } else {
              const d = new Date(dateRaw);
              if (!isNaN(d.getTime())) {
                date = d.toISOString().split('T')[0];
              } else {
                const parts = String(dateRaw).split(/[\/\-\.]/);
                if (parts.length === 3) {
                  const day = parseInt(parts[0]);
                  const month = parseInt(parts[1]);
                  const year = parseInt(parts[2]);
                  if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                    date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  }
                }
              }
            }
          }

          if (!task_code) {
            errors.push(`Row ${i + 1}: missing task code`);
            continue;
          }

          const parsedNum = parseInt(task_code, 10);
          const isNumericId = /^\d+$/.test(task_code);

          // Lookup task name for preview
          let taskName = task_code;
          if (isNumericId) {
            const task = tasks.find(t => t.id === parsedNum);
            taskName = task ? `${task.task_name} (${task.task_code})` : `${task_code} (not found)`;
          } else {
            const task = tasks.find(t => t.task_code === task_code);
            taskName = task ? `${task.task_name} (${task.task_code})` : `${task_code} (not found)`;
          }

          rows.push({
            _idx: rows.length + 1,
            date,
            ownership,
            taskName,
            truck_number,
            weight,
            note,
            // raw data for backend
            _task_id: isNumericId ? parsedNum : undefined,
            _task_code: isNumericId ? undefined : task_code,
          });
        }

        if (rows.length === 0) {
          alert('No valid data rows found in the Excel file.');
          return;
        }

        setImportPreviewRows(rows);
        setImportErrors(errors);
        setShowImportPreview(true);
      } catch (error) {
        console.error('Error importing Excel:', error);
        alert('Error reading the Excel file: ' + error.message);
      }
    };
    input.click();
  };

  const handleConfirmImport = async () => {
    setImportImporting(true);

    let inserted = 0;
    let failed = 0;

    try {
      for (const r of importPreviewRows) {
        // Resolve task_id: first try by task_code (CODE TASK values in Excel)
        let resolvedTaskId = null;
        let resolvedTask = null;
        const code = r._task_code || (r._task_id ? String(r._task_id) : null);
        if (code) {
          const task = tasks.find(t => t.task_code === code);
          if (task) {
            resolvedTaskId = task.id;
            resolvedTask = task;
          }
        }
        // Fallback: try by database id
        if (!resolvedTaskId && r._task_id) {
          const task = tasks.find(t => t.id === r._task_id);
          if (task) {
            resolvedTaskId = task.id;
            resolvedTask = task;
          }
        }
        if (!resolvedTaskId) {
          failed++;
          continue;
        }

        // Resolve truck_id
        let resolvedTruckId = null;
        if (r.truck_number) {
          const truck = trucks.find(t => t.truck_number === r.truck_number.toString().trim());
          if (truck) resolvedTruckId = truck.id;
        }

        // Calculate amount based on task price and weight
        let calculatedAmount = 0;
        if (resolvedTask && resolvedTask.task_price) {
          calculatedAmount = parseFloat(r.weight || 0) * parseFloat(resolvedTask.task_price);
        }

        const result = await window.electronAPI.addTransportExpense({
          date: r.date,
          ownershipTruck: r.ownership,
          task: '',
          weight: r.weight,
          amount: calculatedAmount,
          note: r.note,
          task_id: resolvedTaskId,
          truck_id: resolvedTruckId
        });

        if (result.success) inserted++;
        else failed++;
      }
    } catch (error) {
      console.error('Import error:', error);
      failed++;
    }

    setShowImportPreview(false);
    setImportImporting(false);
    setImportPreviewRows([]);
    setImportErrors([]);

    if (failed > 0 && inserted === 0) {
      alert('Import failed: no tasks could be matched. Check that your CODE TASK values exist in the Tasks table.');
    }

    await loadExpenses();
  };

  const handleCancelImport = () => {
    setShowImportPreview(false);
    setImportPreviewRows([]);
    setImportErrors([]);
  };

  const columns = [
    {
      field: 'date',
      headerName: 'Date',
      flex: 0.10, // 10%
      minWidth: 100,
      editable: true,
    },
    {
      field: 'ownershipTruck',
      headerName: 'Ownership Truck',
      flex: 0.12, // 12%
      minWidth: 120,
      editable: true,
      type: 'singleSelect',
      valueOptions: ['Company', 'Rented'],
    },
    {
      field: 'task',
      headerName: 'Task',
      flex: 0.20, // 20%
      minWidth: 150,
      editable: true,
    },
    {
      field: 'truck',
      headerName: 'Truck',
      flex: 0.10, // 10%
      minWidth: 100,
      editable: true,
    },
    {
      field: 'weight',
      headerName: 'Weight',
      flex: 0.10, // 10%
      minWidth: 100,
      editable: true,
      type: 'number',
      valueFormatter: (value) => formatWeight(value),
      renderCell: (params) => (
        <span className="font-bold">{formatWeight(params.value)}</span>
      ),
    },
    {
      field: 'amount',
      headerName: 'Amount (DA)',
      flex: 0.12, // 12%
      minWidth: 110,
      editable: true,
      type: 'number',
      valueFormatter: (value) => formatAmount(value),
      renderCell: (params) => {
        const isCompany = params.row.ownershipTruck === 'Company';
        const isRented = params.row.ownershipTruck === 'Rented';
        return (
          <span className={`font-semibold ${isCompany ? 'text-green-600' : isRented ? 'text-red-600' : 'text-gray-900'}`}>
            {formatAmount(params.value)}
          </span>
        );
      },
    },
    {
      field: 'note',
      headerName: 'Note',
      flex: 0.16, // 16%
      minWidth: 150,
      editable: true,
    },
    {
      field: 'created_at',
      headerName: 'Created At',
      flex: 0.10, // 10%
      minWidth: 120,
      editable: false,
      valueFormatter: (value) => {
        if (!value) return '';
        return new Date(value).toLocaleString();
      },
    },
  ];

  return (
    <>
      {/* Header Section */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Shipment Tracking</h1>      
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleAdd}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEdit}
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
              onClick={handleImport}
              className="flex items-center gap-2 bg-amber-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-amber-700"
            >
              <FaFileImport /> Import
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-2 bg-green-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-green-700"
            >
              <FaFileExport /> Export
            </button>
          </div>
        </div>
      </div>

      {/* DataGrid Table */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg">
        <div style={{ height: 'calc(100vh - 240px)', width: '100%' }}>
          <DataGrid
            rows={filteredRows}
            columns={columns}
            loading={loading}
            disableRowSelectionOnClick
            onRowClick={(params) => setSelectedExpenseId(params.row.id)}
            onRowDoubleClick={(params) => {
              setSelectedExpenseId(params.row.id);
              handleEdit();
            }}
            getRowClassName={(params) => 
              selectedExpenseId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
            }
            initialState={{
              pagination: { paginationModel: { page: 0, pageSize: 100 } },
            }}
            pageSizeOptions={[100]}
            sx={{
              '& .MuiDataGrid-root': {
                backgroundColor: '#FDFDFD',
                border: 'none',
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
                  opacity: 1,              },
              '& .MuiDataGrid-cell': {
                borderBottom: '1px solid #f3f4f6',
                fontSize: '14px',
                color: '#111827',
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

      {/* Add/Edit Modal */}
      {showModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={handleCancel}>
          <div className="bg-white rounded-lg w-full max-w-2xl mx-4" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">
                {editingExpense ? 'Edit Shipment' : 'Add New Shipment'}
              </h2>
              <button 
                className="text-gray-500 text-3xl leading-none hover:text-gray-800" 
                onClick={handleCancel}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <form onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleSave())} className="p-6 space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-4">
                  {/* First Row: Date and Ownership */}
                  <div className="grid grid-cols-2 gap-4">
                <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleInputChange('date', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Ownership</label>
                  <select
                    value={formData.ownershipTruck}
                    onChange={(e) => handleInputChange('ownershipTruck', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value="Company">Company</option>
                    <option value="Rented">Rented</option>
                  </select>
                    </div>
                </div>

                  {/* Second Row: Task (full width) */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Task</label>
                <div className="relative">
                  <input
                    type="text"
                        value={taskSearchTerm}
                        onChange={handleTaskInputChange}
                        onFocus={handleTaskInputFocus}
                    onBlur={handleTaskInputBlur}
                        placeholder="Search tasks..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      {showTaskDropdown && (
                        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none">
                          {filteredTasks.length > 0 ? (
                            filteredTasks.map((task) => (
                        <div
                          key={task.id}
                                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer"
                                onMouseDown={() => handleTaskSelect(task)}
                        >
                                {task.task_name} ({task.task_code})
                        </div>
                            ))
                          ) : (
                            <div className="px-4 py-2 text-sm text-gray-500">No tasks found</div>
                          )}
                    </div>
                  )}
                    </div>
                </div>

                  {/* Third Row: Truck (full width) */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Truck</label>
                <div className="relative">
                  <input
                    type="text"
                        value={truckSearchTerm}
                        onChange={handleTruckInputChange}
                        onFocus={handleTruckInputFocus}
                    onBlur={handleTruckInputBlur}
                        placeholder="Search trucks..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      {showTruckDropdown && (
                        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none">
                          {filteredTrucks.length > 0 ? (
                            filteredTrucks.map((truck) => (
                        <div
                          key={truck.id}
                                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer"
                                onMouseDown={() => handleTruckSelect(truck)}
                        >
                                {truck.truck_number}
                        </div>
                            ))
                          ) : (
                            <div className="px-4 py-2 text-sm text-gray-500">No trucks found</div>
                          )}
                    </div>
                  )}
                    </div>
                </div>

                  {/* Fourth Row: Weight, Price, and Amount */}
                  <div className="grid grid-cols-3 gap-4">
                <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Weight (t)</label>
                  <input
                    type="number"
                    value={formData.weight}
                    onChange={(e) => handleInputChange('weight', e.target.value)}
                        placeholder="0.000"
                        step="0.001"
                        min="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Price (DZD/t)</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => handleInputChange('price', e.target.value)}
                        placeholder="0.00"
                        step="0.01"
                        min="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Amount (DZD)</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => handleInputChange('amount', e.target.value)}
                        placeholder="0.00"
                        step="0.01"
                        min="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 appearance-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                </div>

                  {/* Fourth Row: Note */}
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
                  <textarea
                    value={formData.note}
                    onChange={(e) => handleInputChange('note', e.target.value)}
                      placeholder="Add a note (optional)"
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none"
                    />
                  </div>
                </div>
              </div>
            </form>

            {/* Modal Footer */}
            <div className="flex w-full p-4 border-t border-gray-200 gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="w-1/2 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="w-1/2 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-all"
              >
                Save
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* Export Modal */}
      {showExportModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-md mx-4">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Export Shipments</h2>
              <button 
                className="text-gray-500 text-3xl leading-none hover:text-gray-800" 
                onClick={handleExportCancel}
              >
                ×
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {/* Date Range */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Date Range</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-gray-600 text-xs">Start Date</label>
                    <input
                      type="date"
                      value={exportFilters.startDate}
                      onChange={(e) => handleExportFilterChange('startDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-gray-600 text-xs">End Date</label>
                    <input
                      type="date"
                      value={exportFilters.endDate}
                      onChange={(e) => handleExportFilterChange('endDate', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Ownership Type */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Ownership Type</label>
                <select
                  value={exportFilters.ownershipType}
                  onChange={(e) => handleExportFilterChange('ownershipType', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="both">Both</option>
                  <option value="company">Company</option>
                  <option value="rented">Rented</option>
                </select>
              </div>

              {/* Task Filter */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Task Filter</label>
                <select
                  value={exportFilters.taskId}
                  onChange={(e) => handleExportFilterChange('taskId', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">All Tasks</option>
                  {tasks.map(task => (
                    <option key={task.id} value={task.id}>
                      {task.task_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Truck Filter */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Truck Filter</label>
                <select
                  value={exportFilters.truckId}
                  onChange={(e) => handleExportFilterChange('truckId', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">All Trucks</option>
                  {trucks.map(truck => (
                    <option key={truck.id} value={truck.id}>
                      {truck.truck_number}
                    </option>
                  ))}
                </select>
              </div>

              {/* Export Format */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Export Format</label>
                <select
                  value={exportFilters.exportFormat}
                  onChange={(e) => handleExportFilterChange('exportFormat', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="xlsx">Excel (XLSX)</option>
                  <option value="pdf">PDF</option>
                </select>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                type="button"
                onClick={handleExportCancel}
                className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExportSubmit}
                className="px-5 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-all"
              >
                Export
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {showDeleteConfirm && expenseToDelete && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Delete Shipment</h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete the shipment for
                <span className="font-semibold"> {expenseToDelete.task}</span> on {expenseToDelete.date}?
                This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setExpenseToDelete(null);
                }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(expenseToDelete.id)}
                className="px-4 py-2 rounded-lg bg-red-500 text-sm font-semibold text-white hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* Import Preview Modal */}
      {showImportPreview && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={handleCancelImport}>
          <div className="bg-white rounded-lg w-full max-w-5xl mx-4 max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-4 border-b border-gray-200">
              <h2 className="text-gray-800 text-xl font-semibold">
                Import Preview — {importPreviewRows.length} row(s)
              </h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCancelImport}>×</button>
            </div>
            <div className="overflow-auto flex-1 p-4">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-200 px-3 py-2 text-left">#</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">Date</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">Ownership</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">Task</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">Truck</th>
                    <th className="border border-gray-200 px-3 py-2 text-right">Weight (t)</th>
                    <th className="border border-gray-200 px-3 py-2 text-left">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {importPreviewRows.map((r) => (
                    <tr key={r._idx} className="hover:bg-gray-50">
                      <td className="border border-gray-200 px-3 py-1.5">{r._idx}</td>
                      <td className="border border-gray-200 px-3 py-1.5">{r.date || '-'}</td>
                      <td className="border border-gray-200 px-3 py-1.5">{r.ownership}</td>
                      <td className="border border-gray-200 px-3 py-1.5">{r.taskName}</td>
                      <td className="border border-gray-200 px-3 py-1.5">{r.truck_number || '-'}</td>
                      <td className="border border-gray-200 px-3 py-1.5 text-right">{r.weight}</td>
                      <td className="border border-gray-200 px-3 py-1.5">{r.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {importErrors.length > 0 && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm font-medium text-yellow-800">Skipped rows:</p>
                  <ul className="list-disc list-inside text-sm text-yellow-700">
                    {importErrors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 p-4 border-t border-gray-200">
              <button
                onClick={handleCancelImport}
                className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmImport}
                disabled={importImporting || importPreviewRows.length === 0}
                className="px-5 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {importImporting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
                {importImporting ? 'Importing...' : 'Confirm Import'}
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
              <span>Shipment {saveMessage || 'added'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Shipment deleted successfully.</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default ShipmentTracking;
