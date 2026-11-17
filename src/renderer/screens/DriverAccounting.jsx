import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../utils/AuthContext';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus, FaFileExport, FaArrowLeft, FaTrash, FaFilter } from 'react-icons/fa';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';

function DriverAccounting() {
  const { auth } = useContext(AuthContext);
  const { driverId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [driver, setDriver] = useState(location.state?.driver || null);
  const [driverPayments, setDriverPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [exportFilters, setExportFilters] = useState({
    startDate: '',
    endDate: '',
    paymentType: '', // Empty string means all types
    exportFormat: 'xlsx'
  });
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    paymentType: ''
  });
  const [expenseTypes, setExpenseTypes] = useState([]);
  const [paymentTypeSearch, setPaymentTypeSearch] = useState('');
  const [showPaymentTypeDropdown, setShowPaymentTypeDropdown] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    payment_type: '',
    date: '',
    amount: '',
    description: '',
  });

  const loadExpenseTypes = async () => {
    try {
      const result = await window.electronAPI.getExpenseTypes();
      if (result.success) {
        setExpenseTypes(result.data);
        // Set search field to current filter value
        const currentPaymentType = filters.paymentType;
        setPaymentTypeSearch(currentPaymentType);
      }
    } catch (error) {
      console.error('Error loading expense types:', error);
    }
  };

  useEffect(() => {
    if (driverId) {
      loadDriverData();
      loadExpenseTypes();
    }
  }, [driverId, filters]);

  const loadDriverData = async () => {
    setLoading(true);
    try {
      // Get all driver payments and filter by driver ID
      const paymentsResult = await window.electronAPI.getAllDriverPayments();
      if (paymentsResult.success) {
        let filteredPayments = paymentsResult.data
          .filter(payment => payment.driver_id === parseInt(driverId))
          .sort((a, b) => {
            // Sort by date (descending) first, then by ID (descending)
            const dateA = new Date(a.date || '1970-01-01');
            const dateB = new Date(b.date || '1970-01-01');
            
            if (dateB.getTime() !== dateA.getTime()) {
              return dateB.getTime() - dateA.getTime(); // Descending date
            }
            
            // If dates are the same, sort by ID (descending)
            return (b.id || 0) - (a.id || 0);
          });

        // Apply filters
        if (filters.startDate) {
          filteredPayments = filteredPayments.filter(payment => 
            payment.date && new Date(payment.date) >= new Date(filters.startDate)
          );
        }

        if (filters.endDate) {
          filteredPayments = filteredPayments.filter(payment => 
            payment.date && new Date(payment.date) <= new Date(filters.endDate)
          );
        }

        if (filters.paymentType) {
          filteredPayments = filteredPayments.filter(payment => 
            payment.payment_type === filters.paymentType
          );
        }

        setDriverPayments(filteredPayments);
      }
    } catch (error) {
      console.error('Error loading driver data:', error);
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    if (!selectedPaymentId) return;
    const exists = driverPayments.some((payment) => payment.id === selectedPaymentId);
    if (!exists) {
      setSelectedPaymentId(null);
    }
  }, [driverPayments, selectedPaymentId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    // Validation
    const errors = {};
    if (!formData.payment_type.trim()) {
      errors.payment_type = 'Payment type is required';
    }

    if (!formData.date.trim()) {
      errors.date = 'Date is required';
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      errors.amount = 'Amount must be greater than 0';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const paymentData = {
        ...formData,
        driver_id: parseInt(driverId),
        weeklymissions_id: null, // Set to null for direct driver payments
        amount: parseFloat(formData.amount)
      };

      let result;
      if (editingPayment) {
        result = await window.electronAPI.updateDriverPayment(editingPayment.id, paymentData);
      } else {
        result = await window.electronAPI.addDriverPayment(paymentData);
      }

      if (result.success) {
        const wasEditing = !!editingPayment;
        await loadDriverData();
        handleCloseModal();
        setSaveMessage(wasEditing ? 'edited' : 'added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 2500);
      } else {
        setFormErrors({ submit: result.error || 'Failed to save payment. Please try again.' });
      }
    } catch (error) {
      console.error('Error saving payment:', error);
      setFormErrors({ submit: error.message || 'An error occurred while saving the payment.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const result = await window.electronAPI.deleteDriverPayment(id);
      if (result.success) {
        await loadDriverData();
        setSelectedPaymentId(null);
        setPaymentToDelete(null);
        setShowDeleteConfirm(false);
        setShowDeleteNotification(true);
        setTimeout(() => {
          setShowDeleteNotification(false);
        }, 2500);
      } else {
        alert(result.error || 'Failed to delete payment');
      }
    } catch (error) {
      console.error('Error deleting payment:', error);
      alert('Error deleting payment. Please try again.');
    }
  };

  const handleEdit = (payment) => {
    setEditingPayment(payment);
    setFormData({
      payment_type: payment.payment_type || '',
      date: payment.date || '',
      amount: payment.amount || '',
      description: payment.description || '',
    });
    setShowModal(true);
  };

  const handleEditSelected = () => {
    if (!selectedPaymentId) return;
    const payment = driverPayments.find((p) => p.id === selectedPaymentId);
    if (payment) {
      handleEdit(payment);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedPaymentId) return;
    const payment = driverPayments.find(p => p.id === selectedPaymentId);
    if (payment) {
      setPaymentToDelete(payment);
      setShowDeleteConfirm(true);
    }
  };

  const handlePaymentTypeChange = (e) => {
    setFormData({ ...formData, payment_type: e.target.value });
    if (formErrors.payment_type) {
      setFormErrors({ ...formErrors, payment_type: '' });
    }
  };

  const handleDateChange = (e) => {
    setFormData({ ...formData, date: e.target.value });
    if (formErrors.date) {
      setFormErrors({ ...formErrors, date: '' });
    }
  };

  const handleAmountChange = (e) => {
    const value = e.target.value;
    setFormData({ ...formData, amount: value });
    if (formErrors.amount) {
      setFormErrors({ ...formErrors, amount: '' });
    }
  };

  const handleDescriptionChange = (e) => {
    setFormData({ ...formData, description: e.target.value });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingPayment(null);
    setFormData({
      payment_type: '',
      date: '',
      amount: '',
      description: '',
    });
    setFormErrors({});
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

  const generateExportData = () => {
    let filteredData = [...driverPayments];

    // Apply date range filter
    if (exportFilters.startDate) {
      filteredData = filteredData.filter(payment => 
        payment.date && payment.date >= exportFilters.startDate
      );
    }
    if (exportFilters.endDate) {
      filteredData = filteredData.filter(payment => 
        payment.date && payment.date <= exportFilters.endDate
      );
    }

    // Apply payment type filter
    if (exportFilters.paymentType) {
      filteredData = filteredData.filter(payment => 
        payment.payment_type === exportFilters.paymentType
      );
    }

    return filteredData.map(payment => ({
      'ID': payment.id,
      'Payment Type': payment.payment_type || '',
      'Date': payment.date || '',
      'Amount (DZD)': payment.amount || 0,
      'Description': payment.description || ''
    }));
  };

  const downloadExcel = (data) => {
    try {
      const wb = XLSX.utils.book_new();
      
      const formattedData = data.map(item => ({
        'ID': item['ID'],
        'Payment Type': item['Payment Type'],
        'Date': item['Date'],
        'Amount (DZD)': Number(item['Amount (DZD)']).toFixed(2),
        'Description': item['Description']
      }));
      
      const ws = XLSX.utils.json_to_sheet(formattedData, { 
        header: ['ID', 'Payment Type', 'Date', 'Amount (DZD)', 'Description'] 
      });
      
      const colWidths = [
        { wch: 8 },  // ID
        { wch: 20 }, // Payment Type
        { wch: 15 }, // Date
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
      
      for (let R = 1; R <= range.e.r; R++) {
        // Amount column
        const amountCell = XLSX.utils.encode_cell({ r: R, c: 3 });
        if (ws[amountCell]) {
          ws[amountCell].t = 'n';
          ws[amountCell].z = '0.00';
          ws[amountCell].s = { ...(ws[amountCell].s || {}), alignment: { horizontal: 'right' } };
        }
      }
      
      XLSX.utils.book_append_sheet(wb, ws, 'Driver Payments');
      const fileName = `Driver_Payments_${driver?.driver_name || 'Unknown'}_${new Date().toISOString().split('T')[0]}.xlsx`;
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
      const title = `Driver Payments - ${driver?.driver_name || 'Unknown'}`;
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(title, 14, 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100);
      
      // Add date range if filters are applied
      const dateRange = exportFilters.startDate && exportFilters.endDate 
        ? `From: ${exportFilters.startDate} To: ${exportFilters.endDate}`
        : exportFilters.startDate
        ? `From: ${exportFilters.startDate}`
        : exportFilters.endDate
        ? `To: ${exportFilters.endDate}`
        : 'All Dates';
      
      doc.text(`Date Range: ${dateRange}`, 14, 30);
      
      // Add payment type filter if applied
      if (exportFilters.paymentType) {
        doc.text(`Payment Type: ${exportFilters.paymentType}`, 14, 36);
        doc.text(`Total Payments: ${data.length}`, 14, 42);
      } else {
        doc.text(`Total Payments: ${data.length}`, 14, 36);
      }
      
      const headers = ['ID', 'Payment Type', 'Date', 'Amount (DZD)', 'Description'];
      const tableData = data.map(payment => ({
        id: payment['ID'],
        type: payment['Payment Type'] || '',
        date: payment['Date'] || '',
        amount: formatAmount(payment['Amount (DZD)'] || 0),
        description: payment['Description'] || ''
      }));
      
      const startY = exportFilters.paymentType ? 48 : 42;
      const rowHeight = 10;
      const margin = 14;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const colWidths = [
        15,  // ID
        35,  // Payment Type
        30,  // Date
        35,  // Amount
        pageWidth - 2 * margin - 115  // Description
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
      const lineHeight = 5; // Height per line of wrapped text
      const cellPadding = 2; // Padding inside cells
      
      tableData.forEach((row, rowIndex) => {
        // Calculate wrapped text for each cell
        const cellTexts = [
          String(row.id || ''),
          String(row.type || ''),
          String(row.date || ''),
          String(row.amount || ''),
          String(row.description || '')
        ];
        
        // Split text for each column (with padding consideration)
        const wrappedLines = cellTexts.map((text, i) => {
          const cellText = String(text || '').trim();
          
          if (!cellText) {
            return [''];
          }
          
          // Calculate max width for this column (subtract padding)
          // Ensure minimum width of 10 to avoid issues
          const maxWidth = Math.max(10, colWidths[i] - (cellPadding * 2));
          
          try {
            // Check if splitTextToSize is available
            if (typeof doc.splitTextToSize === 'function') {
              // Use splitTextToSize for text wrapping
              const lines = doc.splitTextToSize(cellText, maxWidth);
              // Ensure we always return an array with at least one element
              if (Array.isArray(lines) && lines.length > 0) {
                // Keep all lines, even if some are empty (they might be intentional spacing)
                return lines;
              }
            }
            
            // Fallback: Manual word wrapping
            const textWidth = doc.getTextWidth(cellText);
            if (textWidth <= maxWidth) {
              return [cellText];
            }
            
            // Manual splitting as fallback - split by words
            const words = cellText.split(/\s+/);
            const lines = [];
            let currentLine = '';
            
            words.forEach(word => {
              if (!word) return; // Skip empty words
              
              const testLine = currentLine ? `${currentLine} ${word}` : word;
              const testWidth = doc.getTextWidth(testLine);
              
              if (testWidth <= maxWidth) {
                currentLine = testLine;
              } else {
                if (currentLine) {
                  lines.push(currentLine);
                }
                // If single word is too long, split it by characters
                if (doc.getTextWidth(word) > maxWidth) {
                  // Split long word character by character
                  let charLine = '';
                  for (let char of word) {
                    const testCharLine = charLine + char;
                    if (doc.getTextWidth(testCharLine) <= maxWidth) {
                      charLine = testCharLine;
                    } else {
                      if (charLine) {
                        lines.push(charLine);
                      }
                      charLine = char;
                    }
                  }
                  currentLine = charLine;
                } else {
                  currentLine = word;
                }
              }
            });
            
            if (currentLine) {
              lines.push(currentLine);
            }
            
            return lines.length > 0 ? lines : [cellText];
          } catch (error) {
            console.error('Error wrapping text:', error);
            // Ultimate fallback: return original text
            return [cellText];
          }
        });
        
        // Find the maximum number of lines needed for this row
        const maxLines = Math.max(...wrappedLines.map(lines => lines.length), 1);
        const actualRowHeight = Math.max(rowHeight, maxLines * lineHeight);
        
        // Check if we need a new page before drawing this row
        if (currentY + actualRowHeight > pageHeight - 20) {
          doc.addPage();
          currentY = startY;
          
          // Redraw headers on new page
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
          currentY = startY + rowHeight;
        }
        
        // Draw row background
        x = margin;
        doc.setFillColor(rowIndex % 2 === 0 ? 255 : 245, 245, 245);
        doc.rect(x, currentY, pageWidth - 2 * margin, actualRowHeight, 'F');
        
        // Draw cell borders and content
        wrappedLines.forEach((lines, i) => {
          const cellX = x;
          const cellWidth = colWidths[i];
          
          // Draw cell border
          doc.rect(cellX, currentY, cellWidth, actualRowHeight);
          
          // Draw text lines - render ALL lines, even if empty (to preserve spacing)
          lines.forEach((line, lineIndex) => {
            const textY = currentY + (lineIndex * lineHeight) + 7;
            
            // Only draw if line fits within row height (with small margin)
            if (textY <= currentY + actualRowHeight - 1) {
              try {
                // Render the line (even if empty, to maintain structure)
                const textToRender = line || '';
                if (i === 3) {
                  // Amount column - center aligned
                  if (textToRender) {
                    doc.text(textToRender, cellX + (cellWidth / 2), textY, { align: 'center' });
                  }
                } else {
                  // Other columns - left aligned with padding
                  if (textToRender) {
                    doc.text(textToRender, cellX + cellPadding, textY);
                  }
                }
              } catch (error) {
                console.error(`Error rendering text in column ${i}, line ${lineIndex}:`, error, line);
                // Try to render at least part of the text
                if (line && line.length > 0) {
                  try {
                    doc.text(line.substring(0, Math.min(50, line.length)), cellX + cellPadding, textY);
                  } catch (e) {
                    console.error('Failed to render even truncated text:', e);
                  }
                }
              }
            }
          });
          
          x += cellWidth;
        });
        
        currentY += actualRowHeight;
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
      
      doc.save(`Driver_Payments_${driver?.driver_name || 'Unknown'}_${new Date().toISOString().split('T')[0]}.pdf`);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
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
    setExportFilters({
      startDate: '',
      endDate: '',
      paymentType: '',
      exportFormat: 'xlsx'
    });
  };


  // Calculate total payments
  const totalPayments = driverPayments.reduce((sum, payment) => sum + (payment.amount || 0), 0);

  // Calculate running balance for payments
  const calculateRunningBalance = (payments) => {
    let balance = 0;
    
    // Process payments in chronological order (oldest first)
    const paymentsWithBalance = [];
    
    // Sort payments by date and then by ID to ensure correct order (oldest first)
    const sortedPayments = [...payments].sort((a, b) => {
      const dateA = new Date(a.date || '1970-01-01');
      const dateB = new Date(b.date || '1970-01-01');
      if (dateA.getTime() !== dateB.getTime()) {
        return dateA - dateB;
      }
      // If dates are the same, sort by ID (oldest first)
      return (a.id || 0) - (b.id || 0);
    });
    
    // Calculate running balance
    sortedPayments.forEach(payment => {
      balance += parseFloat(payment.amount || 0);
      paymentsWithBalance.push({
        ...payment,
        balance: balance
      });
    });
    
    // Return in reverse chronological order (newest first) with calculated balances
    return paymentsWithBalance.reverse();
  };

  // Columns for MUI Data Grid
  const columns = [
    { 
      field: 'weeklymissions_id', 
      headerName: 'Weekly Mission', 
      minWidth: 150, 
      flex: 0.15,
      renderCell: (params) => (
        <span className="text-sm">{params.value || 'N/A'}</span>
      ),
    },
    { 
      field: 'date', 
      headerName: 'Date', 
      minWidth: 100, 
      flex: 0.10,
      valueGetter: (value, row) => row.date || '',
      renderCell: (params) => (
        <span className="text-sm">{params.value || 'N/A'}</span>
      ),
    },
    { 
      field: 'payment_type', 
      headerName: 'Type', 
      minWidth: 150, 
      flex: 0.15,
      renderCell: (params) => (
        <span className={`inline-block px-2 py-1 rounded-lg text-xs font-semibold ${
          params.value === 'Salary' ? 'bg-blue-50 text-blue-700' :
          params.value === 'Fuel' ? 'bg-green-50 text-green-700' :
          params.value === 'Advance' ? 'bg-yellow-50 text-yellow-700' :
          params.value === 'Bonus' ? 'bg-purple-50 text-purple-700' :
          'bg-gray-50 text-gray-700'
        }`}>
          {params.value || 'N/A'}
        </span>
      ),
    },
    {
      field: 'amount',
      headerName: 'Amount',
      type: 'number',
      minWidth: 125,
      flex: 0.125,
      valueGetter: (value, row) => row.amount || 0,
      renderCell: (params) => (
        <span className="font-semibold text-sm">{formatAmount(params.value)}</span>
      ),
    },
    {
      field: 'balance',
      headerName: 'Balance',
      type: 'number',
      minWidth: 125,
      flex: 0.125,
      valueGetter: (value, row) => row.balance || 0,
      renderCell: (params) => (
        <span className="font-semibold text-sm">{formatAmount(params.value)}</span>
      ),
    },
    {
      field: 'description',
      headerName: 'Note',
      minWidth: 350,
      flex: 0.35,
      valueGetter: (value, row) => row.description || '',
      renderCell: (params) => (
        <span className="text-sm">{params.value || ''}</span>
      ),
    },
  ];

  // Calculate running balances and create rows
  const paymentsWithBalance = calculateRunningBalance(driverPayments);
  const rows = paymentsWithBalance.map((payment, index) => ({ 
    ...payment, 
    id: payment.id || `payment-${index}` 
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
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/drivers')}
              className="bg-gray-600 text-white p-2 rounded-lg font-semibold transition-all hover:bg-gray-700"
            >
              <FaArrowLeft />
            </button>
            <div>
              <h1 className="text-2xl font-semibold text-gray-800">{driver?.driver_name || 'Unknown Driver'} ({driver?.license_number || 'N/A'})</h1>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFilterModal(true)}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg font-semibold transition-all hover:bg-purple-700 flex items-center gap-2"
            >
              <FaFilter />
              Filter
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


      {/* Content container */}
      <div className="mt-4">
        <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg">
          <div style={{ width: '100%', height: 'calc(100vh - 240px)' }}>
            <DataGrid
              rows={rows}
              columns={columns}
              loading={loading}
              disableRowSelectionOnClick
              getRowClassName={(params) => 'hover:bg-gray-50'}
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
                '& .MuiDataGrid-footerContainer': {
                  color: '#D1D5DB',
                  backgroundColor: '#F4F4F4',
                },
                '& .MuiDataGrid-columnSeparator': {
                  color: '#D1D5DB',
                  opacity: 1,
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

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-6" onClick={handleCloseModal}>
          <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingPayment ? 'Edit Payment' : 'Add New Payment'}</h2>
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
                {/* Payment Type */}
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
                    <option value="Salary">Salary</option>
                    <option value="Fuel">Fuel</option>
                    <option value="Advance">Advance</option>
                    <option value="Bonus">Bonus</option>
                    <option value="Other">Other</option>
                  </select>
                  {formErrors.payment_type && (
                    <p className="text-red-500 text-sm">{formErrors.payment_type}</p>
                  )}
                </div>

                {/* Date */}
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
              </div>

              <div className="grid grid-cols-12 gap-4">
                {/* Amount */}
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

                {/* Description */}
                <div className="col-span-12 md:col-span-6 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Description</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={handleDescriptionChange}
                    placeholder="Enter description (optional)"
                    className="w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 border-gray-200"
                  />
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Saving...' : (editingPayment ? 'Update Payment' : 'Add Payment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && paymentToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-6">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl">
            <div className="p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Confirm Delete</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this payment of <strong>{formatAmount(paymentToDelete.amount)}</strong>?
                This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setPaymentToDelete(null);
                  }}
                  className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(paymentToDelete.id)}
                  className="px-6 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-md mx-4">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">Export Driver Payments</h2>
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

              {/* Payment Type */}
              <div>
                <label className="text-gray-700 font-medium text-sm mb-2 block">Payment Type</label>
                <select
                  value={exportFilters.paymentType}
                  onChange={(e) => handleExportFilterChange('paymentType', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                >
                  <option value="">All Types</option>
                  {expenseTypes.map(type => (
                    <option key={type.id} value={type.expense_type}>
                      {type.expense_type}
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
        </div>
      )}

      {/* Filter Modal */}
      {showFilterModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-6" onClick={() => setShowFilterModal(false)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h3 className="text-xl font-semibold text-gray-800">Filter Payments</h3>
              <button 
                className="text-gray-500 text-3xl leading-none hover:text-gray-800"
                onClick={() => setShowFilterModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className="p-6">
              <div className="space-y-4">
                {/* Start Date */}
                <div>
                  <label className="text-gray-700 font-medium text-sm mb-2 block">Start Date</label>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters({...filters, startDate: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="text-gray-700 font-medium text-sm mb-2 block">End Date</label>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters({...filters, endDate: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>

                {/* Payment Type */}
                <div>
                  <label className="text-gray-700 font-medium text-sm mb-2 block">Payment Type</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={paymentTypeSearch}
                      onChange={(e) => {
                        setPaymentTypeSearch(e.target.value);
                        setShowPaymentTypeDropdown(true);
                      }}
                      onFocus={() => setShowPaymentTypeDropdown(true)}
                      onBlur={() => setTimeout(() => setShowPaymentTypeDropdown(false), 200)}
                      placeholder="Search or select payment type..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                    
                    {showPaymentTypeDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {expenseTypes
                          .filter(type => 
                            type.expense_type.toLowerCase().includes(paymentTypeSearch.toLowerCase())
                          )
                          .map((type) => (
                            <div
                              key={type.id}
                              onClick={() => {
                                setFilters({...filters, paymentType: type.expense_type});
                                setPaymentTypeSearch(type.expense_type);
                                setShowPaymentTypeDropdown(false);
                              }}
                              className="px-3 py-2 hover:bg-purple-50 cursor-pointer transition-colors"
                            >
                              {type.expense_type}
                            </div>
                          ))}
                        
                        {expenseTypes.filter(type => 
                          type.expense_type.toLowerCase().includes(paymentTypeSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="px-3 py-2 text-gray-500 text-sm">
                            No payment types found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-between gap-3 mt-6">
                <button
                  onClick={() => {
                    setFilters({
                      startDate: '',
                      endDate: '',
                      paymentType: ''
                    });
                    setPaymentTypeSearch('');
                  }}
                  className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                >
                  Reset
                </button>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowFilterModal(false)}
                    className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setShowFilterModal(false);
                      // Apply filters will be handled by the loadDriverData function
                    }}
                    className="px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notifications */}
      {(showSaveNotification || showDeleteNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Payment {saveMessage || 'added'} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Payment deleted successfully.</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default DriverAccounting;
