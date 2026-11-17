import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../utils/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getDrivers, addDriver, deleteDriver, updateDriver } from '../models/Driver';
import { getTrucks } from '../models/Truck';
import { getWeeklyMissions } from '../models/WeeklyMission';
import { useDrivers } from '../hooks/useDrivers.jsx';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport, FaFileUpload, FaFilePdf, FaCheck } from 'react-icons/fa';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function Drivers() {
  const { auth } = useContext(AuthContext);
  const navigate = useNavigate();
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [weeklyMissions, setWeeklyMissions] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState(null);
  const [driverToDelete, setDriverToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteErrorModal, setShowDeleteErrorModal] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFilters, setExportFilters] = useState({
    exportFormat: 'xlsx' // 'xlsx' or 'pdf'
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    driver_name: '',
    license_number: '',
    phone_number: '',
    truck_id: '',
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);
  
  // File upload state
  const [driverFiles, setDriverFiles] = useState({});
  const [showFileUploadModal, setShowFileUploadModal] = useState(false);
  const [showFileViewModal, setShowFileViewModal] = useState(false);
  const [showFileNotification, setShowFileNotification] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  
  // Modal drag state
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  

  // Use custom hook for filter and sort logic
  const {
    filteredDrivers,
    setSearchQuery: setHookSearchQuery,
  } = useDrivers(drivers);

  // Update hook search query when header search term changes
  useEffect(() => {
    setHookSearchQuery(searchTerm);
  }, [searchTerm, setHookSearchQuery]);

  useEffect(() => {
    loadDrivers();
    loadTrucks();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleDriversSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Drivers search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('driversSearch', handleDriversSearch);
    
    return () => {
      window.removeEventListener('driversSearch', handleDriversSearch);
    };
  }, []);

  // Load all driver files when drivers are loaded
  useEffect(() => {
    if (drivers.length > 0) {
      loadAllDriverFiles();
    }
  }, [drivers]);

  // Load driver file when driver is selected
  useEffect(() => {
    if (selectedDriverId) {
      loadDriverFile(selectedDriverId);
    }
  }, [selectedDriverId]);

  const loadTrucks = async () => {
    try {
      const trucksData = await getTrucks();
      setTrucks(trucksData);
    } catch (error) {
      console.error('Error loading trucks:', error);
    }
  };

  const loadDriverFile = async (driverId) => {
    try {
      const result = await window.electronAPI.getDriverFile(driverId);
      if (result.success && result.data) {
        setDriverFiles(prev => ({
          ...prev,
          [driverId]: result.data
        }));
      } else {
        // Clear file if not found
        setDriverFiles(prev => {
          const newFiles = { ...prev };
          delete newFiles[driverId];
          return newFiles;
        });
      }
    } catch (error) {
      console.error('Error loading driver file:', error);
    }
  };

  const loadAllDriverFiles = async () => {
    try {
      const filePromises = drivers.map(async (driver) => {
        const result = await window.electronAPI.getDriverFile(driver.id);
        return {
          driverId: driver.id,
          data: result.success && result.data ? result.data : null
        };
      });

      const fileResults = await Promise.all(filePromises);
      const newDriverFiles = {};
      
      fileResults.forEach(({ driverId, data }) => {
        if (data) {
          newDriverFiles[driverId] = data;
        }
      });

      setDriverFiles(newDriverFiles);
    } catch (error) {
      console.error('Error loading all driver files:', error);
    }
  };

  useEffect(() => {
    if (!selectedDriverId) return;
    const exists = drivers.some((driver) => driver.id === selectedDriverId);
    if (!exists) {
      setSelectedDriverId(null);
    }
  }, [drivers, selectedDriverId]);

  const loadDrivers = async () => {
    setLoading(true);
    try {
      // Get all drivers
      const allDrivers = await getDrivers();
      
      // Get all driver payments to calculate balances
      const paymentsResult = await window.electronAPI.getAllDriverPayments();
      let driverPayments = [];
      if (paymentsResult.success) {
        driverPayments = paymentsResult.data;
      }
      
      // Get all weekly missions to check driver availability and calculate fuel averages
      const missionsResult = await getWeeklyMissions();
      let missions = [];
      if (missionsResult) {
        missions = missionsResult;
      }
      setWeeklyMissions(missions);
      
      // Calculate balance and fuel average for each driver
      const driversWithData = allDrivers.map(driver => {
        const driverPaymentRecords = driverPayments.filter(payment => payment.driver_id === driver.id);
        const totalPayments = driverPaymentRecords.reduce((sum, payment) => sum + (payment.amount || 0), 0);
        
        // Calculate fuel average
        const driverMissions = missions.filter(mission => mission.driver_id === driver.id);
        const totalDistance = driverMissions.reduce((sum, mission) => sum + (mission.meillage || mission.distance_covered || 0), 0);
        const totalFuelPayments = driverPaymentRecords
          .filter(payment => payment.payment_type === 'Fuel')
          .reduce((sum, payment) => sum + (payment.amount || 0), 0);
        
        let fuelAverage = 0;
        if (totalFuelPayments > 0) {
          fuelAverage = (1 - (totalDistance / totalFuelPayments) * 10) * 100;
          fuelAverage = fuelAverage > 0 ? parseFloat(fuelAverage.toFixed(2)) : 0;
        }
        
        return {
          ...driver,
          balance: totalPayments,
          fuelAverage: fuelAverage
        };
      });
      
      setDrivers(driversWithData);
    } catch (error) {
      console.error('Error loading drivers:', error);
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
    if (!formData.driver_name.trim()) {
      errors.driver_name = 'Driver name is required';
    }

    if (!formData.license_number.trim()) {
      errors.license_number = 'License number is required';
    } else {
      // Check for duplicate license number
      const existingDriver = drivers.find(driver => 
        driver.license_number.toLowerCase() === formData.license_number.trim().toLowerCase() &&
        (!editingDriver || driver.id !== editingDriver.id) // Exclude current driver when editing
      );
      
      if (existingDriver) {
        errors.license_number = `License number already exists for driver: ${existingDriver.driver_name}`;
      }
    }

    if (!formData.phone_number.trim()) {
      errors.phone_number = 'Phone number is required';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const wasEditing = !!editingDriver;
      if (editingDriver) {
        await updateDriver(editingDriver.id, formData);
      } else {
        await addDriver(formData);
      }

      await loadDrivers();
      handleCloseModal();
      setSaveMessage(wasEditing ? 'edited' : 'created');
      setShowSaveNotification(true);
      setTimeout(() => setShowSaveNotification(false), 3000);
    } catch (error) {
      console.error('Error saving driver:', error);
      
      // Handle specific database constraint errors
      if (error.message && error.message.includes('UNIQUE constraint failed')) {
        if (error.message.includes('license_number')) {
          setFormErrors({ license_number: 'This license number is already registered to another driver' });
        } else {
          setFormErrors({ submit: 'A driver with this information already exists' });
        }
      } else {
        setFormErrors({ submit: 'Error saving driver. Please try again.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteDriver(id);
      if (result.success) {
        await loadDrivers();
        setSelectedDriverId(null);
        setShowDeleteConfirm(false);
        setDriverToDelete(null);
        setShowDeleteNotification(true);
        setTimeout(() => setShowDeleteNotification(false), 3000);
      } else {
        // Show error modal instead of alert
        setDeleteErrorMessage(result.error || 'Failed to delete driver');
        setShowDeleteConfirm(false);
        setShowDeleteErrorModal(true);
      }
    } catch (error) {
      console.error('Error deleting driver:', error);
      setDeleteErrorMessage(error.message || 'An unexpected error occurred');
      setShowDeleteConfirm(false);
      setShowDeleteErrorModal(true);
    }
  };

  const handleDeleteClick = (id) => {
    const driver = drivers.find(d => d.id === id);
    if (driver) {
      setDriverToDelete(driver);
      setShowDeleteConfirm(true);
    }
  };

  const handleEdit = (driver) => {
    setEditingDriver(driver);
    setFormData({
      driver_name: driver.driver_name,
      license_number: driver.license_number,
      phone_number: driver.phone_number,
      truck_id: driver.truck_id || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedDriverId) return;
    const driver = drivers.find((d) => d.id === selectedDriverId);
    if (driver) {
      handleEdit(driver);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedDriverId) return;
    const driver = drivers.find(d => d.id === selectedDriverId);
    if (driver) {
      setDriverToDelete(driver);
      setShowDeleteConfirm(true);
    }
  };

  // File upload handlers
  const handleFileUpload = () => {
    if (!selectedDriverId) {
      alert('Please select a driver first');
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
      const result = await window.electronAPI.uploadDriverFile(selectedDriverId, fileData);
      
      if (result.success) {
        // Store file for the specific driver
        setDriverFiles(prev => ({
          ...prev,
          [selectedDriverId]: result.data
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
      const result = await window.electronAPI.deleteDriverFile(selectedDriverId);
      
      if (result.success) {
        // Remove file for the specific driver from state
        setDriverFiles(prev => {
          const newFiles = { ...prev };
          delete newFiles[selectedDriverId];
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

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };


  const handleCloseModal = () => {
    setShowModal(false);
    setEditingDriver(null);
    setFormData({ driver_name: '', license_number: '', phone_number: '', truck_id: '' });
    setModalPosition({ x: 0, y: 0 }); // Reset position
  };







  // Modal drag handlers
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - modalPosition.x,
      y: e.clientY - modalPosition.y,
    });
  };

  const handleMouseMove = useCallback((e) => {
    if (isDragging) {
      setModalPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const formatCurrency = (amount) => {
    return formatAmount(amount);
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
    return drivers.map(driver => ({
      'Driver Name': driver.driver_name || '',
      'License Number': driver.license_number || '',
      'Phone Number': driver.phone_number || '',
      'Truck': driver.truck_number ? `${driver.truck_number} - ${driver.truck_model || 'N/A'}` : 'No Truck Assigned',
      'Balance (DZD)': driver.balance || 0,
      'Fuel Avg': driver.fuelAverage || 0
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();
      
      const formattedData = data.map(item => ({
        'Driver Name': item['Driver Name'],
        'License Number': item['License Number'],
        'Phone Number': item['Phone Number'],
        'Truck': item['Truck'],
        'Balance (DZD)': Number(Number(item['Balance (DZD)']).toFixed(2)),
        'Fuel Avg': Number(Number(item['Fuel Avg']).toFixed(2))
      }));
      
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['Driver Name', 'License Number', 'Phone Number', 'Truck', 'Balance (DZD)', 'Fuel Avg'] 
      });
      
      const colWidths = [
        { wch: 25 }, // Driver Name
        { wch: 20 }, // License Number
        { wch: 18 }, // Phone Number
        { wch: 25 }, // Truck
        { wch: 18 }, // Balance
        { wch: 15 }  // Fuel Avg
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
        const balanceCell = XLSX.utils.encode_cell({ r: R, c: 4 });
        if (ws[balanceCell]) {
          ws[balanceCell].t = 'n';
          ws[balanceCell].z = '0.00';
          ws[balanceCell].s = { ...(ws[balanceCell].s || {}), alignment: { horizontal: 'right' } };
        }
        const fuelAvgCell = XLSX.utils.encode_cell({ r: R, c: 5 });
        if (ws[fuelAvgCell]) {
          ws[fuelAvgCell].t = 'n';
          ws[fuelAvgCell].z = '0.00';
          ws[fuelAvgCell].s = { ...(ws[fuelAvgCell].s || {}), alignment: { horizontal: 'center' } };
        }
      }
      
      XLSX.utils.book_append_sheet(wb, ws, 'Drivers');
      const fileName = `Drivers_${new Date().toISOString().split('T')[0]}.xlsx`;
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
      const title = 'Drivers Report';
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(title, 14, 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Total Drivers: ${data.length}`, 14, 30);
      
      const headers = ['Driver Name', 'License Number', 'Phone Number', 'Truck', 'Balance (DZD)', 'Fuel Avg'];
      const tableData = data.map(driver => ({
        name: driver['Driver Name'] || '',
        license: driver['License Number'] || '',
        phone: driver['Phone Number'] || '',
        truck: driver['Truck'] || 'No Truck Assigned',
        balance: Number(driver['Balance (DZD)']).toFixed(2),
        fuelAvg: Number(driver['Fuel Avg']).toFixed(2)
      }));
      
      const startY = 40;
      const rowHeight = 10;
      const margin = 14;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const colWidths = [
        45,  // Driver Name
        35,  // License Number
        35,  // Phone Number
        45,  // Truck
        pageWidth - 2 * margin - 175,  // Balance
        30   // Fuel Avg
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
        
        [row.name, row.license, row.phone, row.truck, row.balance, row.fuelAvg].forEach((cell, i) => {
          doc.rect(x, currentY, colWidths[i], rowHeight);
          const textX = i === 4 || i === 5 ? x + (colWidths[i] / 2) : x + 2;
          const textOptions = i === 4 || i === 5 ? { align: 'center' } : {};
          doc.text(cell.toString(), textX, currentY + 7, textOptions);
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
      
      doc.save(`Drivers_${new Date().toISOString().split('T')[0]}.pdf`);
      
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

  const getStatusColor = (balance) => {
    if (balance > 0) return 'bg-green-50 text-green-700';
    if (balance < 0) return 'bg-red-50 text-red-700';
    return 'bg-gray-50 text-gray-700';
  };

  // Columns for MUI Data Grid
  const columns = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'driver_name', headerName: 'Name', minWidth: 180, flex: 1.2 },
    { field: 'license_number', headerName: 'License', minWidth: 140, flex: 0.8 },
    { field: 'phone_number', headerName: 'Phone', minWidth: 140, flex: 0.8 },
    {
      field: 'truck',
      headerName: 'Truck',
      minWidth: 150,
      flex: 0.8,
      valueGetter: (value, row) => {
        if (row.truck_number) {
          return `${row.truck_number} - ${row.truck_model || 'N/A'}`;
        }
        return 'No Truck Assigned';
      },
      renderCell: (params) => (
        <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${
          params.row.truck_id 
            ? 'bg-blue-50 text-blue-700' 
            : 'bg-gray-50 text-gray-500'
        }`}>
          {params.row.truck_number 
            ? `${params.row.truck_number} - ${params.row.truck_model || 'N/A'}`
            : 'No Truck Assigned'
          }
        </span>
      ),
    },
    {
      field: 'balance',
      headerName: 'Balance (DZD)',
      type: 'number',
      width: 120,
      valueGetter: (value, row) => row.balance || 0,
      renderCell: (params) => (
        <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${getStatusColor(params.value)}`}>
          {formatCurrency(params.value)}
        </span>
      ),
    },
    {
      field: 'fuelAverage',
      headerName: 'Fuel Avg',
      type: 'number',
      width: 120,
      align: 'center',
      valueGetter: (value, row) => row.fuelAverage || 0,
      renderCell: (params) => {
        const fuelAvg = params.value || 0;
        const color = fuelAvg > 15 ? 'text-red-600' : fuelAvg > 10 ? 'text-yellow-600' : 'text-green-600';
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${color}`}>
            {fuelAvg.toFixed(2)}
          </span>
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        // Check if driver has an active weekly mission
        const hasActiveMission = weeklyMissions.some(
          mission => mission.driver_id === params.row.id && mission.status === 'Active'
        );
        
        const isAvailable = !hasActiveMission;
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-xs font-semibold ${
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
        const driverFile = driverFiles[params.row.id];
        if (driverFile) {
          return (
            <button
              onClick={(e) => {
                e.stopPropagation();
                const fileUrl = `file://${driverFile.file_path}`;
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

  const rows = filteredDrivers.map((driver, index) => ({ 
    ...driver, 
    id: driver.id || `driver-${index}` 
  }));

  return (
    <>
      {/* Header Section */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Drivers Management</h1>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add
            </button>
            <button
              onClick={handleEditSelected}
              disabled={!selectedDriverId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedDriverId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              disabled={!selectedDriverId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedDriverId
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaTrashAlt /> Delete
            </button>
            
            {/* File Upload Section */}
            {driverFiles[selectedDriverId] ? (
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
                disabled={!selectedDriverId}
                className={`px-4 py-2 rounded-lg font-semibold transition-all flex items-center gap-2 ${
                  selectedDriverId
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
              onRowClick={(params) => setSelectedDriverId(params.row.id)}
              onRowDoubleClick={(params) => {
                const driver = drivers.find(d => d.id === params.row.id);
                if (driver) {
                  navigate(`/driver-accounting/${driver.id}`, { state: { driver } });
                }
              }}
              getRowClassName={(params) => 
                selectedDriverId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
              }
              initialState={{
                pagination: { paginationModel: { page: 0, pageSize: 100 } },
                columns: {
                  columnVisibilityModel: {
                    id: false,
                    fuelAverage: false,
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
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingDriver ? 'Edit Driver' : 'Add New Driver'}</h2>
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

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Driver Name</label>
                <input
                  type="text"
                  value={formData.driver_name}
                  onChange={(e) => setFormData({ ...formData, driver_name: e.target.value })}
                  placeholder="Enter driver name"
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.driver_name ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.driver_name && (
                  <p className="text-red-500 text-sm">{formErrors.driver_name}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">License Number</label>
                <input
                  type="text"
                  value={formData.license_number}
                  onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                  placeholder="Enter license number"
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.license_number ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.license_number && (
                  <p className="text-red-500 text-sm">{formErrors.license_number}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Phone Number</label>
                <input
                  type="tel"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  placeholder="Enter phone number"
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.phone_number ? 'border-red-500' : 'border-gray-200'
                  }`}
                />
                {formErrors.phone_number && (
                  <p className="text-red-500 text-sm">{formErrors.phone_number}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Truck</label>
                <select
                  value={formData.truck_id}
                  onChange={(e) => setFormData({ ...formData, truck_id: e.target.value })}
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.truck_id ? 'border-red-500' : 'border-gray-200'
                  }`}
                >
                  <option value="">Select a truck (optional)</option>
                  {trucks.map(truck => (
                    <option key={truck.id} value={truck.id}>
                      {truck.truck_number} - {truck.model || 'N/A'} ({truck.status})
                    </option>
                  ))}
                </select>
                {formErrors.truck_id && (
                  <p className="text-red-500 text-sm">{formErrors.truck_id}</p>
                )}
              </div>

              <div className="flex gap-4 pt-2">
                <button 
                  type="button" 
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold hover:border-gray-300 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {editingDriver ? 'Updating...' : 'Creating...'}
                    </>
                  ) : editingDriver ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}
      

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && driverToDelete && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
            <div className="px-6 pt-6 pb-4">
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Delete Driver</h2>
              <p className="text-gray-600">
                Are you sure you want to delete driver 
                <span className="font-semibold text-gray-800"> {driverToDelete.driver_name}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 bg-gray-50 rounded-b-xl flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDriverToDelete(null);
                }}
                className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(driverToDelete.id)}
                className="px-4 py-2.5 text-sm font-medium text-white bg-red-600 border border-transparent rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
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
                  <h2 className="text-lg font-semibold text-gray-800">Cannot Delete Driver</h2>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-yellow-800 font-medium mb-2">This driver cannot be deleted because:</p>
                <ul className="text-sm text-yellow-700 space-y-1 list-disc list-inside">
                  <li>The driver has existing payment records</li>
                  <li>The driver is assigned to active or completed missions</li>
                  <li>Other records in the system reference this driver</li>
                </ul>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800 font-medium mb-2">To resolve this issue:</p>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Delete or reassign all payment records for this driver</li>
                  <li>Complete or reassign all missions assigned to this driver</li>
                  <li>Remove any other references to this driver</li>
                  <li>Then try deleting the driver again</li>
                </ol>
              </div>
              
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowDeleteErrorModal(false);
                    setDeleteErrorMessage('');
                    setDriverToDelete(null);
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

      {/* Notifications */}
      {(showSaveNotification || showDeleteNotification || showFileNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Driver {saveMessage || 'created'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Driver deleted successfully.</span>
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
                <p className="text-gray-600 mb-4">Select a PDF file to import for this driver</p>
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
      {showFileViewModal && driverFiles[selectedDriverId] && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowFileViewModal(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Driver File</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={() => setShowFileViewModal(false)}>
                ×
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center gap-4 mb-6">
                <FaFilePdf className="text-red-600 text-4xl" />
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800 truncate">{driverFiles[selectedDriverId].file_name}</h3>
                  <p className="text-sm text-gray-500">{formatFileSize(driverFiles[selectedDriverId].file_size)}</p>
                  <p className="text-xs text-gray-400">
                    Uploaded: {new Date(driverFiles[selectedDriverId].upload_date).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    const fileUrl = `file://${driverFiles[selectedDriverId].file_path}`;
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

export default Drivers;
