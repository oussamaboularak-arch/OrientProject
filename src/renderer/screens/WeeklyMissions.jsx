import React, { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { AuthContext } from "../utils/AuthContext";
import {
  getWeeklyMissions,
  addWeeklyMission,
  deleteWeeklyMission,
  updateWeeklyMission,
  getDrivers,
  getTrucks,
} from "../models/WeeklyMission";
import Pagination from "../components/Pagination";
import { DataGrid } from "@mui/x-data-grid";
import { FaPlus, FaEdit, FaTrashAlt, FaDownload, FaFileExcel, FaFilePdf } from "react-icons/fa";
import { formatAmount, formatWeight } from "../utils/formatters";
import jsPDF from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";

function WeeklyMissions() {
  const { auth } = useContext(AuthContext);
  const navigate = useNavigate();
  const [weeklyMissions, setWeeklyMissions] = useState([]);
  const [filteredMissions, setFilteredMissions] = useState([]);
  const [taskTrackings, setTaskTrackings] = useState([]);
  const [filteredTaskTrackings, setFilteredTaskTrackings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [taskTrackingStartDate, setTaskTrackingStartDate] = useState("");
  const [taskTrackingEndDate, setTaskTrackingEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [taskTrackingCurrentPage, setTaskTrackingCurrentPage] = useState(1);
  const [taskTrackingItemsPerPage, setTaskTrackingItemsPerPage] = useState(100);
  const [showStartModal, setShowStartModal] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [editingMission, setEditingMission] = useState(null);
  const [viewingMission, setViewingMission] = useState(null);
  const [selectedMissionId, setSelectedMissionId] = useState(null);
  const [driverPayments, setDriverPayments] = useState([]); // Store all driver payments
  const [startFormData, setStartFormData] = useState({
    driver_id: "",
    truck_id: "",
    start_date: new Date().toISOString().split('T')[0],
    status: "Active",
  });
  const [endFormData, setEndFormData] = useState({
    end_date: new Date().toISOString().split('T')[0],
    meillage: '',
    status: "Completed",
  });
  const [startFormErrors, setStartFormErrors] = useState({});
  const [endFormErrors, setEndFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [missionToDelete, setMissionToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteErrorModal, setShowDeleteErrorModal] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  
  // Get selected mission to check its status
  const selectedMission = weeklyMissions.find(m => m.id === selectedMissionId);
  const canExport = selectedMission && selectedMission.status === 'Completed';
  const [driverSearchTerm, setDriverSearchTerm] = useState('');
  const [truckSearchTerm, setTruckSearchTerm] = useState('');
  const [filteredDrivers, setFilteredDrivers] = useState([]);
  const [filteredTrucks, setFilteredTrucks] = useState([]);
  const [showDriverDropdown, setShowDriverDropdown] = useState(false);
  const [showTruckDropdown, setShowTruckDropdown] = useState(false);
  const [unifiedSearchTerm, setUnifiedSearchTerm] = useState('');
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    if (!selectedMissionId) return;
    const exists = weeklyMissions.some(
      (mission) => mission.id === selectedMissionId
    );
    if (!exists) {
      setSelectedMissionId(null);
    }
  }, [weeklyMissions, selectedMissionId]);

  useEffect(() => {
    loadData();
  }, []);

  // Listen for search events from header
  useEffect(() => {
    const handleWeeklyMissionsSearch = (event) => {
      const { searchTerm } = event.detail;
      console.log('Weekly missions search event received:', searchTerm); // Debug log
      setSearchTerm(searchTerm);
    };

    window.addEventListener('weeklyMissionsSearch', handleWeeklyMissionsSearch);
    
    return () => {
      window.removeEventListener('weeklyMissionsSearch', handleWeeklyMissionsSearch);
    };
  }, []);

  
  // Debounced filtering effect for better performance
  useEffect(() => {
    if (!unifiedSearchTerm.trim()) {
      setIsFiltering(false);
      return;
    }

    setIsFiltering(true);
    const timeoutId = setTimeout(() => {
      setIsFiltering(false);
    }, 300); // Show loading state for 300ms to give visual feedback

    return () => clearTimeout(timeoutId);
  }, [unifiedSearchTerm]);

  useEffect(() => {
    let filtered = weeklyMissions;
    
    // Apply unified search (driver or truck search)
    if (unifiedSearchTerm.trim()) {
      filtered = filtered.filter(
        (mission) =>
          mission.driver_name?.toLowerCase().includes(unifiedSearchTerm.toLowerCase()) ||
          mission.truck_number?.toLowerCase().includes(unifiedSearchTerm.toLowerCase())
      );
    }
    
    // Apply general search (other fields)
    if (searchTerm.trim()) {
      filtered = filtered.filter(
        (mission) =>
          mission.driver_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          mission.truck_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          mission.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (mission.start_date && mission.start_date.includes(searchTerm)) ||
          (mission.end_date && mission.end_date.includes(searchTerm))
      );
    }
    
    // Sort by start date (descending), then end date (descending), then ID (descending)
    const sorted = filtered.sort((a, b) => {
      // First compare start dates (newest first)
      const aStartDate = a.start_date ? new Date(a.start_date) : new Date(0);
      const bStartDate = b.start_date ? new Date(b.start_date) : new Date(0);
      
      if (aStartDate.getTime() !== bStartDate.getTime()) {
        return bStartDate.getTime() - aStartDate.getTime();
      }
      
      // If start dates are equal, compare end dates (newest first)
      const aEndDate = a.end_date ? new Date(a.end_date) : new Date(0);
      const bEndDate = b.end_date ? new Date(b.end_date) : new Date(0);
      
      if (aEndDate.getTime() !== bEndDate.getTime()) {
        return bEndDate.getTime() - aEndDate.getTime();
      }
      
      // If both dates are equal, compare IDs (highest first)
      return b.id - a.id;
    });
    
    setFilteredMissions(sorted);
  }, [weeklyMissions, searchTerm, unifiedSearchTerm]);

  useEffect(() => {
    const filtered = taskTrackings.filter((tracking) => {
      // Date range filter
      if (taskTrackingStartDate || taskTrackingEndDate) {
        const trackingDate = tracking.date ? new Date(tracking.date) : null;
        if (!trackingDate) return false;

        const trackingDateOnly = new Date(
          trackingDate.getFullYear(),
          trackingDate.getMonth(),
          trackingDate.getDate()
        );

        if (taskTrackingStartDate) {
          const startDate = new Date(taskTrackingStartDate);
          startDate.setHours(0, 0, 0, 0);
          if (trackingDateOnly < startDate) return false;
        }

        if (taskTrackingEndDate) {
          const endDate = new Date(taskTrackingEndDate);
          endDate.setHours(23, 59, 59, 999);
          if (trackingDateOnly > endDate) return false;
        }
      }

      return true;
    });
    setFilteredTaskTrackings(filtered);
    setTaskTrackingCurrentPage(1);
  }, [taskTrackings, taskTrackingStartDate, taskTrackingEndDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [missionsData, driversData, trucksData, trackingsResult, paymentsResult] =
        await Promise.all([
          getWeeklyMissions(),
          getDrivers(),
          getTrucks(),
          window.electronAPI.getAllTaskTrackings(),
          window.electronAPI.getAllDriverPayments(),
        ]);
      setWeeklyMissions(missionsData);
      setDrivers(driversData);
      setTrucks(trucksData);
      setDriverPayments(paymentsResult.success ? paymentsResult.data : []);
      if (trackingsResult.success) {
        setTaskTrackings(trackingsResult.data);
        setFilteredTaskTrackings(trackingsResult.data);
      }
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartSubmit = async (e) => {
    e.preventDefault();
    setStartFormErrors({});
    setIsSubmitting(true);

    // Validation
    const errors = {};
    if (!startFormData.driver_id) {
      errors.driver_id = "Driver is required";
    }
    if (!startFormData.truck_id) {
      errors.truck_id = "Truck is required";
    }
    if (!startFormData.start_date) {
      errors.start_date = "Start date is required";
    }
    if (editingMission && !startFormData.status) {
      errors.status = "Status is required";
    }

    // Check if driver already has an active mission (only for new missions)
    if (!editingMission && startFormData.driver_id) {
      const activeMission = weeklyMissions.find(
        mission => mission.driver_id === parseInt(startFormData.driver_id) && 
        mission.status === 'Active'
      );
      if (activeMission) {
        errors.driver_id = `Driver already has an active mission (#${activeMission.id}). Please end the current mission before starting a new one.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setStartFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      let result;
      
      if (editingMission) {
        // Update existing mission
        result = await updateWeeklyMission(editingMission.id, startFormData);
      } else {
        // Create new mission
        const missionData = {
          ...startFormData,
          status: "Active"
        };
        result = await addWeeklyMission(missionData);
      }
      
      if (result) {
        await loadData();
        handleCloseStartModal();
        setSaveMessage(editingMission ? 'edited' : 'created');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 3000);
      } else {
        setStartFormErrors({
          submit: editingMission 
            ? "Failed to update weekly mission. Please try again."
            : "Failed to start weekly mission. Please try again."
        });
      }
    } catch (error) {
      console.error("Error saving weekly mission:", error);
      if (error.message.includes("FOREIGN KEY constraint failed")) {
        setStartFormErrors({
          submit:
            "Invalid driver or truck selected. Please select valid options.",
        });
      } else if (error.message.includes("UNIQUE constraint failed")) {
        setStartFormErrors({ submit: "This mission already exists." });
      } else {
        setStartFormErrors({
          submit: editingMission
            ? "Failed to update weekly mission. Please try again."
            : "Failed to start weekly mission. Please try again."
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndSubmit = async (e) => {
    e.preventDefault();
    setEndFormErrors({});
    setIsSubmitting(true);

    // Set default end date to current date if not set
    const formData = { ...endFormData };
    if (!formData.end_date) {
      formData.end_date = new Date().toISOString().split('T')[0];
      setEndFormData(formData);
    }

    // Validation
    const errors = {};
    if (!selectedMissionId) {
      errors.submit = "No mission selected";
    }
    if (!formData.end_date) {
      errors.end_date = "End date is required";
    }

    if (Object.keys(errors).length > 0) {
      setEndFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const mission = weeklyMissions.find((m) => m.id === selectedMissionId);
      if (!mission) {
        setEndFormErrors({ submit: "Mission not found" });
        setIsSubmitting(false);
        return;
      }

      const result = await updateWeeklyMission(selectedMissionId, {
        ...mission,
        end_date: endFormData.end_date,
        status: "Completed"
      });

      if (result) {
        await loadData();
        handleCloseEndModal();
        setSaveMessage('finished');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 3000);
      } else {
        setEndFormErrors({
          submit: "Failed to end weekly mission. Please try again.",
        });
      }
    } catch (error) {
      console.error("Error ending weekly mission:", error);
      setEndFormErrors({
        submit:
          error.message || "An error occurred while ending the weekly mission.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    const mission = weeklyMissions.find(m => m.id === id);
    if (mission) {
      setMissionToDelete(mission);
      setShowDeleteConfirm(true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!missionToDelete) return;
    
    try {
      const result = await window.electronAPI.deleteWeeklyMission(missionToDelete.id);
      if (result.success) {
        await loadData();
        setSelectedMissionId(null);
        handleCloseDeleteModal();
        setShowDeleteNotification(true);
        setTimeout(() => {
          setShowDeleteNotification(false);
        }, 3000);
      } else {
        // Show error modal instead of alert
        setDeleteErrorMessage(result.error || 'Failed to delete weekly mission');
        setShowDeleteConfirm(false);
        setShowDeleteErrorModal(true);
      }
    } catch (error) {
      console.error("Error deleting weekly mission:", error);
      setDeleteErrorMessage(error.message || 'An unexpected error occurred');
      setShowDeleteConfirm(false);
      setShowDeleteErrorModal(true);
    }
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteConfirm(false);
    setMissionToDelete(null);
  };

  const handleClearSearch = () => {
    setSearchTerm("");
  };

  const handleEdit = (mission) => {
    setEditingMission(mission);
    setStartFormData({
      driver_id: mission.driver_id,
      truck_id: mission.truck_id,
      start_date: mission.start_date,
      status: mission.status,
    });
    
    // Populate search fields with current values
    const driver = drivers.find(d => d.id === mission.driver_id);
    const truck = trucks.find(t => t.id === mission.truck_id);
    
    setDriverSearchTerm(driver ? `${driver.driver_name} (${driver.license_number})` : '');
    setTruckSearchTerm(truck ? `${truck.truck_number} (${truck.model || "No model"})` : '');
    
    setShowStartModal(true);
  };

  const handleViewDetails = (mission) => {
    navigate(`/weekly-missions/${mission.id}`);
  };

  const handleEditSelected = () => {
    if (!selectedMissionId) return;
    const mission = weeklyMissions.find((m) => m.id === selectedMissionId);
    if (mission) {
      handleEdit(mission);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedMissionId) return;
    handleDelete(selectedMissionId);
  };

  const handleStartDriverChange = (e) => {
    setStartFormData({ ...startFormData, driver_id: e.target.value });
    if (startFormErrors.driver_id) {
      setStartFormErrors({ ...startFormErrors, driver_id: "" });
    }
  };

  const handleStartTruckChange = (e) => {
    setStartFormData({ ...startFormData, truck_id: e.target.value });
    if (startFormErrors.truck_id) {
      setStartFormErrors({ ...startFormErrors, truck_id: "" });
    }
  };

  // Driver search handlers
  const handleDriverInputChange = (value) => {
    setDriverSearchTerm(value);
    if (!value) {
      setFilteredDrivers([]);
      setShowDriverDropdown(false);
      setStartFormData({ ...startFormData, driver_id: "" });
      return;
    }
    
    const filtered = drivers.filter(driver =>
      driver.driver_name.toLowerCase().includes(value.toLowerCase()) ||
      driver.license_number.toLowerCase().includes(value.toLowerCase())
    );
    setFilteredDrivers(filtered);
    setShowDriverDropdown(true);
  };

  const handleDriverSelect = (driver) => {
    setStartFormData({ ...startFormData, driver_id: driver.id });
    setDriverSearchTerm(`${driver.driver_name} (${driver.license_number})`);
    setShowDriverDropdown(false);
    setFilteredDrivers([]);
    if (startFormErrors.driver_id) {
      setStartFormErrors({ ...startFormErrors, driver_id: "" });
    }
  };

  const handleDriverInputFocus = () => {
    setShowDriverDropdown(true);
    if (!driverSearchTerm) {
      setFilteredDrivers(drivers);
    }
  };

  const handleDriverInputBlur = () => {
    setTimeout(() => setShowDriverDropdown(false), 200);
  };

  // Truck search handlers
  const handleTruckInputChange = (value) => {
    setTruckSearchTerm(value);
    if (!value) {
      setFilteredTrucks([]);
      setShowTruckDropdown(false);
      setStartFormData({ ...startFormData, truck_id: "" });
      return;
    }
    
    const filtered = trucks.filter(truck =>
      truck.truck_number.toLowerCase().includes(value.toLowerCase()) ||
      (truck.model && truck.model.toLowerCase().includes(value.toLowerCase()))
    );
    setFilteredTrucks(filtered);
    setShowTruckDropdown(true);
  };

  const handleTruckSelect = (truck) => {
    setStartFormData({ ...startFormData, truck_id: truck.id });
    setTruckSearchTerm(`${truck.truck_number} (${truck.model || "No model"})`);
    setShowTruckDropdown(false);
    setFilteredTrucks([]);
    if (startFormErrors.truck_id) {
      setStartFormErrors({ ...startFormErrors, truck_id: "" });
    }
  };

  const handleTruckInputFocus = () => {
    setShowTruckDropdown(true);
    if (!truckSearchTerm) {
      setFilteredTrucks(trucks);
    }
  };

  const handleTruckInputBlur = () => {
    setTimeout(() => setShowTruckDropdown(false), 200);
  };

  const handleStartDateChange = (value) => {
    setStartFormData({ ...startFormData, start_date: value });
    if (startFormErrors.start_date) {
      setStartFormErrors({ ...startFormErrors, start_date: "" });
    }
  };

  const handleStartStatusChange = (e) => {
    setStartFormData({ ...startFormData, status: e.target.value });
    if (startFormErrors.status) {
      setStartFormErrors({ ...startFormErrors, status: "" });
    }
  };

  const handleEndDateChange = (value) => {
    setEndFormData({ ...endFormData, end_date: value });
    if (endFormErrors.end_date) {
      setEndFormErrors({ ...endFormErrors, end_date: "" });
    }
  };

  const handleMileageChange = (value) => {
    setEndFormData({ ...endFormData, meillage: value });
    if (endFormErrors.meillage) {
      setEndFormErrors({ ...endFormErrors, meillage: "" });
    }
  };

  const handleCloseDetails = () => {
    setViewingMission(null);
  };

  const handleCloseStartModal = () => {
    setShowStartModal(false);
    setEditingMission(null);
    setSelectedMissionId(null);
    setStartFormData({
      driver_id: "",
      truck_id: "",
      start_date: new Date().toISOString().split('T')[0],
      status: "Active",
    });
    setStartFormErrors({});
    // Reset search states
    setDriverSearchTerm('');
    setTruckSearchTerm('');
    setFilteredDrivers([]);
    setFilteredTrucks([]);
    setShowDriverDropdown(false);
    setShowTruckDropdown(false);
  };

  const handleEndMission = () => {
    if (!selectedMissionId) return;
    
    const mission = weeklyMissions.find((m) => m.id === selectedMissionId);
    if (mission) {
      setEndFormData({
        end_date: mission.end_date || new Date().toISOString().split('T')[0],
        meillage: mission.meillage || '',
        status: "Completed"
      });
      setShowEndModal(true);
    }
  };

  const handleCloseEndModal = () => {
    setShowEndModal(false);
    setEndFormData({
      end_date: "",
      meillage: '',
      status: "Completed"
    });
    setEndFormErrors({});
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString();
  };

  const formatCurrency = (amount) => {
    return formatAmount(amount);
  };

  
  const handleClearTaskTrackingDateFilters = () => {
    setTaskTrackingStartDate("");
    setTaskTrackingEndDate("");
  };

  // Export functions
  const getWeeklyMissionReportData = async () => {
    try {
      // Validate that we have a selected completed mission
      if (!selectedMission || selectedMission.status !== 'Completed') {
        throw new Error('No completed mission selected for export');
      }
      
      // Get all driver payments for this mission
      const driverPaymentsResult = await window.electronAPI.getDriverPayments(selectedMission.id);
      const driverPayments = driverPaymentsResult.success ? driverPaymentsResult.data : [];
      
      // Get all driver payments to calculate balance before this mission
      const allDriverPaymentsResult = await window.electronAPI.getAllDriverPayments();
      const allDriverPayments = allDriverPaymentsResult.success ? allDriverPaymentsResult.data : [];
      
      // Calculate driver balance (sum of all payments for this driver)
      const driverBalance = allDriverPayments
        .filter(payment => payment.driver_id === selectedMission.driver_id)
        .reduce((sum, payment) => sum + (payment.amount || 0), 0);
      
      // Calculate driver payments total
      const driverPaymentsTotal = driverPayments.reduce(
        (sum, payment) => sum + (payment.amount || 0), 0
      );

      // Calculate mission-specific counts and totals
      const missionPayments = driverPayments.filter(payment => 
        payment.payment_type === 'mission'
      );
      const missionCount = missionPayments.length;
      const missionTotal = missionPayments.reduce(
        (sum, payment) => sum + (payment.amount || 0), 0
      );

      // Only include driver payments (remove task payments)
      const allPayments = [];
      
      // Add driver payments only
      driverPayments.forEach(payment => {
        allPayments.push({
          date: payment.date,
          paymentType: payment.payment_type || 'Payment',
          taskCode: 'N/A',
          taskName: 'N/A',
          weight: 0,
          amount: payment.amount || 0,
          truckNumber: 'N/A',
          description: payment.description || '' // Leave empty if no description
        });
      });
      
      // Sort all payments by date
      allPayments.sort((a, b) => new Date(a.date) - new Date(b.date));
      
      // Return data structure for the single mission
      return {
        [selectedMission.driver_name]: {
          totalMissions: 1,
          totalAmountPaid: driverPaymentsTotal,
          missions: [{
            missionId: selectedMission.id,
            startDate: selectedMission.start_date,
            endDate: selectedMission.end_date,
            truckNumber: selectedMission.truck_number || 'N/A',
            status: selectedMission.status || 'N/A',
            totalPayments: driverPaymentsTotal,
            driverBalance: driverBalance,
            missionCount: missionCount,
            missionTotal: missionTotal,
            taskCount: 0, // No tasks since we're only showing driver payments
            paymentBreakdown: allPayments
          }]
        }
      };
    } catch (error) {
      console.error("Error generating weekly mission report data:", error);
      throw error;
    }
  };

  const exportToPDF = async () => {
    setIsExporting(true);
    try {
      const doc = new jsPDF();
      const reportData = await getWeeklyMissionReportData();
      
      // Add title
      doc.setFontSize(20);
      doc.text("Weekly Missions Payment Report", 14, 20);
      
      // Add generation date
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);
      
      let yPosition = 45;
      
      // Process each driver
      for (const [driverName, driverData] of Object.entries(reportData)) {
        // Check if we need a new page
        if (yPosition > 220) {
          doc.addPage();
          yPosition = 20;
        }
        
        // Driver header
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(driverName, 14, yPosition);
        yPosition += 10;
        
        // Process each mission for this driver
        for (const mission of driverData.missions) {
          // Check if we need a new page
          if (yPosition > 180) {
            doc.addPage();
            yPosition = 20;
          }
          
          // Mission header
          doc.setFontSize(12);
          doc.setFont(undefined, 'bold');
          doc.text(`Mission #${mission.missionId} (${formatDate(mission.startDate)} - ${formatDate(mission.endDate)})`, 20, yPosition);
          yPosition += 6;
          
          doc.setFontSize(10);
          doc.setFont(undefined, 'normal');
          doc.text(`Truck: ${mission.truckNumber} | Balance: ${formatCurrency(mission.driverBalance)}`, 20, yPosition);
          yPosition += 8;
          
          // Payment breakdown table header
          doc.setFont(undefined, 'bold');
          doc.text("Payment Details:", 14, yPosition);
          yPosition += 5;
          
          doc.setFontSize(9);
          doc.text("Date", 14, yPosition);
          doc.text("Type", 41, yPosition);
          doc.text("Description", 75, yPosition);
          doc.text("Amount", 145, yPosition);
          doc.text("Balance", 170, yPosition);
          yPosition += 4;
          
          // Draw line under header - full width
          doc.setDrawColor(200, 200, 200);
          doc.line(14, yPosition, 196, yPosition);
          yPosition += 5;
          
          // Initialize running balance (only amounts within this mission)
          let runningBalance = 0;
          
          // Payment breakdown rows
          doc.setFont(undefined, 'normal');
          for (const payment of mission.paymentBreakdown) {
            if (yPosition > 160) {
              doc.addPage();
              yPosition = 20;
              // Redraw headers on new page
              doc.setFontSize(9);
              doc.setFont(undefined, 'bold');
              doc.text("Date", 14, yPosition);
              doc.text("Type", 41, yPosition);
              doc.text("Description", 75, yPosition);
              doc.text("Amount", 145, yPosition);
              doc.text("Balance", 170, yPosition);
              yPosition += 4;
              doc.setDrawColor(200, 200, 200);
              doc.line(14, yPosition, 196, yPosition);
              yPosition += 5;
              doc.setFont(undefined, 'normal');
            }
            
            // Update running balance
            runningBalance += (payment.amount || 0);
            
            doc.text(formatDate(payment.date), 14, yPosition);
            doc.text(payment.paymentType, 41, yPosition);
            
            // Handle text wrapping for descriptions
            if (payment.description && payment.description.trim() !== '') {
              const maxLineWidth = 58; // Reduced width to fit Balance column
              const description = payment.description.trim();
              
              // Split text into lines that fit within the column width
              const lines = doc.splitTextToSize(description, maxLineWidth);
              
              // Display each line
              lines.forEach((line, index) => {
                if (index > 0) {
                  // Add new line for wrapped text
                  yPosition += 5;
                  // Check if we need a new page for wrapped text
                  if (yPosition > 160) {
                    doc.addPage();
                    yPosition = 20;
                    // Redraw headers on new page
                    doc.setFontSize(9);
                    doc.setFont(undefined, 'bold');
                    doc.text("Date", 14, yPosition);
                    doc.text("Type", 41, yPosition);
                    doc.text("Description", 75, yPosition);
                    doc.text("Amount", 145, yPosition);
                    doc.text("Balance", 170, yPosition);
                    yPosition += 4;
                    doc.setDrawColor(200, 200, 200);
                    doc.line(14, yPosition, 196, yPosition);
                    yPosition += 5;
                    doc.setFont(undefined, 'normal');
                  }
                }
                doc.text(line, 75, yPosition);
              });
            }
            
            // Amount column (right-aligned within its zone)
            const amountText = formatCurrency(payment.amount);
            const amountTextWidth = doc.getTextWidth(amountText);
            const amountXPosition = 165 - amountTextWidth;
            doc.text(amountText, amountXPosition, yPosition);
            
            // Balance column (right-aligned at right edge)
            const balanceText = formatCurrency(runningBalance);
            const balanceTextWidth = doc.getTextWidth(balanceText);
            const balanceXPosition = 196 - balanceTextWidth - 2;
            doc.text(balanceText, balanceXPosition, yPosition);
            
            yPosition += 5;
          }
          
          // Add total row
          yPosition += 5;
          doc.setDrawColor(100, 100, 100);
          doc.line(14, yPosition, 196, yPosition);
          yPosition += 5;
          
          // Calculate exact total from payment breakdown
          const exactTotal = mission.paymentBreakdown.reduce(
            (sum, payment) => sum + (payment.amount || 0), 0
          );
          
          doc.setFont(undefined, 'bold');
          doc.text("Total", 75, yPosition); // Align with Description column
          
          // Total amount (right-aligned within its zone)
          const totalText = formatCurrency(exactTotal);
          const totalTextWidth = doc.getTextWidth(totalText);
          const totalXPosition = 165 - totalTextWidth;
          doc.text(totalText, totalXPosition, yPosition);
          
          // Final balance (right-aligned at right edge)
          const finalBalanceText = formatCurrency(runningBalance);
          const finalBalanceWidth = doc.getTextWidth(finalBalanceText);
          doc.text(finalBalanceText, 196 - finalBalanceWidth - 2, yPosition);
          
          yPosition += 8;
        }
        
        // Add separator between drivers
        yPosition += 5;
        doc.setDrawColor(150, 150, 150);
        doc.line(14, yPosition, 196, yPosition);
        yPosition += 10;
      }
      
      // Generate and display the PDF with mission-specific filename
      const missionId = selectedMission.id;
      const pdfBlob = doc.output('blob');
      const pdfUrl = URL.createObjectURL(pdfBlob);
      
      // Open PDF in new window for preview
      window.open(pdfUrl, '_blank');
    } catch (error) {
      console.error("Error exporting to PDF:", error);
      alert("Error exporting to PDF. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  
  
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "Active":
        return "bg-green-100 text-green-800";
      case "Completed":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Columns and rows for Weekly Missions DataGrid
  const missionColumns = [
    { field: "id", headerName: "ID", width: 80 },
    {
      field: "driver_name",
      headerName: "Driver",
      minWidth: 160,
      flex: 1,
      valueGetter: (value, row) => row.driver_name || "N/A",
    },
    {
      field: "truck_number",
      headerName: "Truck",
      minWidth: 140,
      flex: 0.9,
      valueGetter: (value, row) => row.truck_number || "N/A",
    },
    {
      field: "start_date",
      headerName: "Start Date",
      minWidth: 120,
      flex: 0.8,
      valueGetter: (value, row) => formatDate(row.start_date),
    },
    {
      field: "end_date",
      headerName: "End Date",
      minWidth: 120,
      flex: 0.8,
      valueGetter: (value, row) => formatDate(row.end_date),
    },
    {
      field: "meillage",
      headerName: "Mileage (km)",
      type: "number",
      width: 140,
      valueGetter: (value, row) => {
        const mileage = parseFloat(row.meillage) || 0;
        return mileage.toFixed(2);
      },
    },
    {
      field: "reward",
      headerName: "Reward (DZD)",
      type: "number",
      minWidth: 120,
      flex: 0.8,
      valueGetter: (value, row) => {
        // Calculate reward from payments (mission + bonus + overtime day)
        // This will be populated in the data processing
        return row.calculatedReward || 0;
      },
      renderCell: (params) => (
        <span className="font-semibold text-green-600">
          {formatCurrency(params.value)}
        </span>
      ),
    },
    {
      field: "status",
      headerName: "Status",
      minWidth: 130,
      flex: 0.7,
      renderCell: (params) => (
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(
            params.value
          )}`}
        >
          {params.value}
        </span>
      ),
    },
  ];

  const missionRows = filteredMissions.map((mission, index) => {
    // Calculate reward and fuel for this mission
    let calculatedReward = 0;
    let calculatedFuel = 0;
    
    try {
      // Filter payments for this mission
      const missionPayments = driverPayments.filter(payment => 
        payment.weeklymissions_id === mission.id
      );
      
      // Filter payments by type: "mission", "bonus", or "overtime day" (case-insensitive)
      const rewardPayments = missionPayments.filter(payment => {
        const paymentType = (payment.payment_type || '').toLowerCase().trim();
        return paymentType === 'mission' || paymentType === 'bonus' || paymentType === 'overtime day';
      });
      
      // Sum amounts for reward
      calculatedReward = rewardPayments.reduce((sum, payment) => {
        return sum + (parseFloat(payment.amount) || 0);
      }, 0);
      
      // Calculate fuel from payments with type "fuel" (case-insensitive)
      const fuelPayments = missionPayments.filter(payment => {
        const paymentType = (payment.payment_type || '').toLowerCase().trim();
        return paymentType === 'fuel';
      });
      
      // Sum fuel payment amounts
      calculatedFuel = fuelPayments.reduce((sum, payment) => {
        return sum + (parseFloat(payment.amount) || 0);
      }, 0);
      
    } catch (error) {
      console.error('Error calculating mission totals:', error);
    }
    
    return {
      ...mission,
      id: mission.id || `mission-${index}`,
      calculatedReward,
      calculatedFuel,
    };
  });

  // Columns for Task Tracking DataGrid
  const taskTrackingColumns = [
    {
      field: 'weeklymission_id',
      headerName: 'WeeklyMissions',
      minWidth: 140,
      flex: 0.8,
      renderCell: (params) => (
        <button
          onClick={() => navigate(`/weekly-missions/${params.row.weeklymission_id || params.row.mission_id}`)}
          className="text-blue-600 hover:text-blue-900 font-medium"
        >
          Mission #{params.row.weeklymission_id || params.row.mission_id}
        </button>
      ),
    },
    {
      field: 'date',
      headerName: 'Date',
      width: 120,
      valueGetter: (value, row) => row.date ? formatDate(row.date) : 'N/A',
    },
    {
      field: 'driver_name',
      headerName: 'Driver',
      minWidth: 140,
      flex: 1,
      valueGetter: (value, row) => row.driver_name || 'N/A',
    },
    {
      field: 'truck_number',
      headerName: 'Truck',
      minWidth: 140,
      flex: 1,
      renderCell: (params) => (
        <div>
          <div className="font-medium">{params.row.truck_number || 'N/A'}</div>
          {params.row.truck_model && (
            <div className="text-gray-500 text-xs">{params.row.truck_model}</div>
          )}
        </div>
      ),
    },
    {
      field: 'task_name',
      headerName: 'Task',
      minWidth: 180,
      flex: 1.2,
      renderCell: (params) => (
        <div>
          <div className="font-medium">{params.row.task_name || 'N/A'}</div>
          <div className="text-gray-500">{params.row.task_code || ''}</div>
        </div>
      ),
    },
    {
      field: 'weight',
      headerName: 'Weight (t)',
      width: 120,
      valueGetter: (value, row) => row.weight || 0,
      renderCell: (params) => (
        <span>{formatWeight(params.value)}</span>
      ),
    },
    {
      field: 'driver_payment',
      headerName: 'Driver Pay (DZD)',
      width: 140,
      valueGetter: (value, row) => row.driver_payment || 0,
      renderCell: (params) => (
        <span className="font-semibold">{formatCurrency(params.value)}</span>
      ),
    },
  ];

  const taskTrackingRows = filteredTaskTrackings.map((tracking, index) => ({
    ...tracking,
    id: tracking.id || `tracking-${index}`,
  }));

  if (auth?.role !== "admin" && auth?.role !== "manager") {
    return (
      <div className="p-4">
        <h1 className="text-gray-800 text-3xl mb-2">Access Denied</h1>
        <p className="text-gray-600">
          You don't have permission to view this page.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Header Section */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-3 md:flex-row md:items-center md:justify-between min-h-[72px]">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-semibold text-gray-800">Weekly Missions</h1>
          </div>
    
          <div className="flex flex-wrap gap-3">
            <>
              <button
                onClick={() => setShowStartModal(true)}
                className="flex items-center gap-2 bg-green-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-green-700"
              >
                <FaPlus /> Start
              </button>
              <button
                onClick={() => handleEndMission()}
                disabled={!selectedMissionId}
                className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                  selectedMissionId
                    ? "bg-orange-600 text-white hover:bg-orange-700"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                <FaPlus /> End
              </button>
              <button
                onClick={handleEditSelected}
                disabled={!selectedMissionId}
                className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                  selectedMissionId
                    ? "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                <FaEdit /> Edit
              </button>
              <button
                onClick={handleDeleteSelected}
                disabled={!selectedMissionId}
                className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                  selectedMissionId
                    ? "bg-red-100 text-red-700 hover:bg-red-200"
                    : "bg-gray-100 text-gray-400 cursor-not-allowed"
                }`}
              >
                <FaTrashAlt /> Delete
              </button>
              <button
                  onClick={exportToPDF}
                  disabled={isExporting || !canExport}
                  className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                    isExporting || !canExport
                      ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                  }`}
                >
                  {isExporting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Exporting...
                    </>
                  ) : (
                    <>
                      <FaFilePdf /> PDF
                    </>
                  )}
                </button>
            </>
          </div>
        </div>
      </div>

      {/* Content container */}
      <div className="flex-1">
        <div className="h-full flex flex-col">
          {loading ? (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
              <span className="ml-3 text-gray-600">
                Loading weekly missions...
              </span>
            </div>
          ) : missionRows.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg">
                {searchTerm
                  ? `No missions match "${searchTerm}"`
                  : "No weekly missions found. Add your first mission!"}
              </p>
            </div>
          ) : (
            <div>
              <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg">
                <div style={{ width: '100%', height: 'calc(100vh - 240px)' }}>
                  <DataGrid
                    rows={missionRows}
                    columns={missionColumns}
                    loading={loading}
                    disableRowSelectionOnClick
                    onRowClick={(params) => setSelectedMissionId(params.row.id)}
                    getRowClassName={(params) => 
                      selectedMissionId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
                    }
                    onRowDoubleClick={(params) => handleViewDetails(params.row)}
                    initialState={{
                      pagination: { paginationModel: { page: 0, pageSize: 100 } },
                      columns: {
                        columnVisibilityModel: {
                          id: false,
                          meillage: false,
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
                    
                      '& .MuiDataGrid-row': {
                        cursor: 'pointer',
                        transition: 'background-color 0.2s ease',
                      },
                     '& .MuiDataGrid-footerContainer': {
                        color: '#D1D5DB',
                        backgroundColor: '#F4F4F4',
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
          )}
        </div>
      </div>

      {viewingMission && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="bg-white rounded-xl w-full max-w-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center p-4 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">
                Weekly Mission Details
              </h2>
              <button
                className="text-gray-500 text-3xl leading-none hover:text-gray-800"
                onClick={handleCloseDetails}
              >
                ×
              </button>
            </div>

            <div className="p-4">
              <div className="space-y-4">
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    ID
                  </label>
                  <p className="text-gray-900">{viewingMission.id}</p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Driver
                  </label>
                  <p className="text-gray-900">
                    {viewingMission.driver_name || "N/A"}
                  </p>
                  {viewingMission.license_number && (
                    <p className="text-gray-600 text-sm">
                      License: {viewingMission.license_number}
                    </p>
                  )}
                  {viewingMission.phone_number && (
                    <p className="text-gray-600 text-sm">
                      Phone: {viewingMission.phone_number}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Truck
                  </label>
                  <p className="text-gray-900">
                    {viewingMission.truck_number || "N/A"}
                  </p>
                  {viewingMission.truck_model && (
                    <p className="text-gray-600 text-sm">
                      Model: {viewingMission.truck_model}
                    </p>
                  )}
                  {viewingMission.truck_status && (
                    <p className="text-gray-600 text-sm">
                      Truck Status: {viewingMission.truck_status}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Period
                  </label>
                  <p className="text-gray-900">
                    {formatDate(viewingMission.start_date)} -{" "}
                    {formatDate(viewingMission.end_date)}
                  </p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Mileage
                  </label>
                  <p className="text-gray-900">
                    {viewingMission.meillage || 0} km
                  </p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Status
                  </label>
                  <span
                    className={`ml-2 px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeClass(
                      viewingMission.status
                    )}`}
                  >
                    {viewingMission.status}
                  </span>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Created At
                  </label>
                  <p className="text-gray-900">
                    {new Date(viewingMission.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <label className="text-gray-700 font-medium text-sm">
                    Updated At
                  </label>
                  <p className="text-gray-900">
                    {viewingMission.updated_at
                      ? new Date(viewingMission.updated_at).toLocaleString()
                      : "N/A"}
                  </p>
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
        </div>
      )}

      {showStartModal && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={handleCloseStartModal}
        >
          <div
            className="bg-white rounded-xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">
                {editingMission
                  ? "Edit Weekly Mission"
                  : "Start New Weekly Mission"}
              </h2>
              <button
                className="text-gray-500 text-3xl leading-none hover:text-gray-800"
                onClick={handleCloseStartModal}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleStartSubmit} className="p-6 space-y-6">
              {startFormErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">
                    {startFormErrors.submit}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">
                    Driver
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={driverSearchTerm}
                      onChange={(e) => handleDriverInputChange(e.target.value)}
                      onFocus={handleDriverInputFocus}
                      onBlur={handleDriverInputBlur}
                      placeholder="Search drivers by name or license..."
                      className="w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500"
                    />
                    <div className="absolute right-3 bottom-3">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>

                    {showDriverDropdown && filteredDrivers.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredDrivers.map(driver => (
                          <div
                            key={driver.id}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleDriverSelect(driver);
                            }}
                            className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                          >
                            <div className="font-medium text-gray-900">{driver.driver_name}</div>
                            <div className="text-sm text-gray-500">{driver.license_number}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {showDriverDropdown && filteredDrivers.length === 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg">
                        <div className="px-3 py-2 text-gray-500 text-sm">
                          {driverSearchTerm ? `No drivers found matching "${driverSearchTerm}"` : 'No drivers available'}
                        </div>
                      </div>
                    )}
                  </div>
                  {startFormErrors.driver_id && (
                    <p className="text-red-500 text-sm">
                      {startFormErrors.driver_id}
                    </p>
                  )}
                </div>

                <div className="col-span-2 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">
                    Truck
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={truckSearchTerm}
                      onChange={(e) => handleTruckInputChange(e.target.value)}
                      onFocus={handleTruckInputFocus}
                      onBlur={handleTruckInputBlur}
                      placeholder="Search trucks by number or model..."
                      className="w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500"
                    />
                    <div className="absolute right-3 bottom-3">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>

                    {showTruckDropdown && filteredTrucks.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredTrucks.map(truck => (
                          <div
                            key={truck.id}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleTruckSelect(truck);
                            }}
                            className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                          >
                            <div className="font-medium text-gray-900">{truck.truck_number}</div>
                            <div className="text-sm text-gray-500">{truck.model || "No model"}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {showTruckDropdown && filteredTrucks.length === 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg">
                        <div className="px-3 py-2 text-gray-500 text-sm">
                          {truckSearchTerm ? `No trucks found matching "${truckSearchTerm}"` : 'No trucks available'}
                        </div>
                      </div>
                    )}
                  </div>
                  {startFormErrors.truck_id && (
                    <p className="text-red-500 text-sm">
                      {startFormErrors.truck_id}
                    </p>
                  )}
                </div>

                <div className="col-span-2 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startFormData.start_date}
                    onChange={(e) => handleStartDateChange(e.target.value)}
                    className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      startFormErrors.start_date
                        ? "border-red-500"
                        : "border-gray-200"
                    }`}
                  />
                  {startFormErrors.start_date && (
                    <p className="text-red-500 text-sm">
                      {startFormErrors.start_date}
                    </p>
                  )}
                </div>

                {editingMission && (
                  <div className="col-span-2 flex flex-col gap-2">
                    <label className="text-gray-700 font-medium text-sm">
                      Status
                    </label>
                    <select
                      value={startFormData.status}
                      onChange={handleStartStatusChange}
                      className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                        startFormErrors.status
                          ? "border-red-500"
                          : "border-gray-200"
                      }`}
                    >
                      <option value="Active">Active</option>
                      <option value="Completed">Completed</option>
                    </select>
                    {startFormErrors.status && (
                      <p className="text-red-500 text-sm">
                        {startFormErrors.status}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-4 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleCloseStartModal}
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
                  {editingMission ? "Update Mission" : "Start Mission"}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}

      {showDeleteConfirm && missionToDelete && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={handleCloseDeleteModal}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">Delete Weekly Mission</h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete weekly mission
                <span className="font-semibold"> #{missionToDelete.id}</span>? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseDeleteModal}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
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
                  <h2 className="text-lg font-semibold text-gray-800">Cannot Delete Weekly Mission</h2>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-yellow-800 font-medium mb-2">This weekly mission cannot be deleted because:</p>
                <ul className="text-sm text-yellow-700 space-y-1 list-disc list-inside">
                  <li>The mission is assigned to active tasks</li>
                  <li>Task trackings are associated with this mission</li>
                  <li>Payment records reference this mission</li>
                </ul>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-blue-800 font-medium mb-2">To resolve this issue:</p>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Complete or delete all tasks assigned to this mission</li>
                  <li>Remove all task tracking records for this mission</li>
                  <li>Delete or reassign all payment records</li>
                  <li>Then try deleting the weekly mission again</li>
                </ol>
              </div>
              
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowDeleteErrorModal(false);
                    setDeleteErrorMessage('');
                    setMissionToDelete(null);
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

      {showEndModal && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={handleCloseEndModal}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex justify-between items-center p-6 border-b border-gray-200 bg-white">
              <h2 className="text-gray-800 text-2xl font-semibold">
                End Weekly Mission
              </h2>
              <button
                className="text-gray-500 text-3xl leading-none hover:text-gray-800"
                onClick={handleCloseEndModal}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleEndSubmit} className="p-6 space-y-6">
              {endFormErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{endFormErrors.submit}</p>
                </div>
              )}

              {!selectedMissionId && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-yellow-700 text-sm">
                    Please select a mission to end.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">
                  End Date
                </label>
                <input
                  type="date"
                  value={endFormData.end_date}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    endFormErrors.end_date
                      ? "border-red-500"
                      : "border-gray-200"
                  }`}
                />
                {endFormErrors.end_date && (
                  <p className="text-red-500 text-sm">
                    {endFormErrors.end_date}
                  </p>
                )}
              </div>


              <div className="flex gap-4 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleCloseEndModal}
                  disabled={isSubmitting}
                  className="flex-1 px-3 py-3 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold transition-all hover:border-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedMissionId}
                  className="flex-1 px-3 py-3 bg-orange-500 text-white rounded-lg font-semibold transition-all hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting && (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  )}
                  End Mission
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}

      {/* Notifications */}
      {(showSaveNotification || showDeleteNotification) && (
        <div className="fixed bottom-14 left-4 z-40 flex gap-3">
          {showSaveNotification && (
            <div className="bg-green-600 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-white"></span>
              <span>Weekly mission {saveMessage} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>Weekly mission deleted successfully.</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default WeeklyMissions;
