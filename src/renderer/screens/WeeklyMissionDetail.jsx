import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../utils/AuthContext';
import { getTrucks } from '../models/WeeklyMission';
import { DataGrid } from '@mui/x-data-grid';
import { FaEdit, FaTrashAlt, FaPlus } from 'react-icons/fa';
import { formatAmount, formatWeight } from '../utils/formatters';

function WeeklyMissionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { auth } = useContext(AuthContext);
  const [mission, setMission] = useState(null);
  const [taskTrackings, setTaskTrackings] = useState([]);
  const [driverPayments, setDriverPayments] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [expenseTypes, setExpenseTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('payments');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskFormData, setTaskFormData] = useState({
    task_id: '',
    truck_id: '',
    date: '',
    weight: '',
    notes: ''
  });
  const [truckSearchTerm, setTruckSearchTerm] = useState('');
  const [showTruckDropdown, setShowTruckDropdown] = useState(false);
  const [filteredTrucks, setFilteredTrucks] = useState([]);
  const [taskSearchTerm, setTaskSearchTerm] = useState('');
  const [showTaskDropdown, setShowTaskDropdown] = useState(false);
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [paymentFormData, setPaymentFormData] = useState({
    payment_type: 'Mission', // Set default to Mission
    date: '',
    amount: '',
    description: '',
    task_id: '',
    truck_id: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteType, setDeleteType] = useState('');
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [showDeleteNotification, setShowDeleteNotification] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [paymentTaskSearchTerm, setPaymentTaskSearchTerm] = useState('');
  const [showPaymentTaskDropdown, setShowPaymentTaskDropdown] = useState(false);
  const [filteredPaymentTasks, setFilteredPaymentTasks] = useState([]);
  const [paymentTruckSearchTerm, setPaymentTruckSearchTerm] = useState('');
  const [showPaymentTruckDropdown, setShowPaymentTruckDropdown] = useState(false);
  const [filteredPaymentTrucks, setFilteredPaymentTrucks] = useState([]);

  useEffect(() => {
    loadMissionData();
  }, [id]);

  useEffect(() => {
    // Filter trucks based on search term
    const filtered = trucks.filter(truck =>
      truck.truck_number?.toLowerCase().includes(truckSearchTerm.toLowerCase()) ||
      truck.model?.toLowerCase().includes(truckSearchTerm.toLowerCase())
    );
    setFilteredTrucks(filtered);
  }, [trucks, truckSearchTerm]);

  useEffect(() => {
    // Filter tasks based on search term
    const filtered = tasks.filter(task =>
      task.task_name?.toLowerCase().includes(taskSearchTerm.toLowerCase()) ||
      task.task_code?.toLowerCase().includes(taskSearchTerm.toLowerCase())
    );
    setFilteredTasks(filtered);
  }, [tasks, taskSearchTerm]);

  useEffect(() => {
    // Filter payment tasks based on search term
    const filtered = tasks.filter(task =>
      task.task_name?.toLowerCase().includes(paymentTaskSearchTerm.toLowerCase()) ||
      task.task_code?.toLowerCase().includes(paymentTaskSearchTerm.toLowerCase())
    );
    setFilteredPaymentTasks(filtered);
  }, [tasks, paymentTaskSearchTerm]);

  useEffect(() => {
    // Filter payment trucks based on search term
    const filtered = trucks.filter(truck =>
      truck.truck_number?.toLowerCase().includes(paymentTruckSearchTerm.toLowerCase()) ||
      truck.model?.toLowerCase().includes(paymentTruckSearchTerm.toLowerCase())
    );
    setFilteredPaymentTrucks(filtered);
  }, [trucks, paymentTruckSearchTerm]);

  const loadMissionData = async () => {
    setLoading(true);
    try {
      const missionsResult = await window.electronAPI.getWeeklyMissions();
      if (missionsResult.success) {
        const foundMission = missionsResult.data.find(m => m.id === parseInt(id));
        if (foundMission) {
          setMission({
            ...foundMission,
            createdAt: foundMission.created_at,
            driverName: foundMission.driver_name,
            licenseNumber: foundMission.license_number,
            phoneNumber: foundMission.phone_number,
            truckNumber: foundMission.truck_number,
            truckModel: foundMission.model,
            truckStatus: foundMission.truck_status
          });
        }
      }

      const tasksResult = await window.electronAPI.getTasks();
      if (tasksResult.success) {
        setTasks(tasksResult.data);
      }

      const trucksResult = await window.electronAPI.getTrucks();
      if (trucksResult.success) {
        setTrucks(trucksResult.data);
        setFilteredTrucks(trucksResult.data);
      }

      const trackingsResult = await window.electronAPI.getTaskTrackings(parseInt(id));
      if (trackingsResult.success) {
        // Sort task trackings by date (newest first), then by ID (descending)
        const sortedTaskTrackings = trackingsResult.data.sort((a, b) => {
          // First compare dates (newest first)
          const dateCompare = new Date(b.date) - new Date(a.date);
          if (dateCompare !== 0) return dateCompare;
          
          // If dates are the same, compare by ID (descending)
          return b.id - a.id;
        });
        setTaskTrackings(sortedTaskTrackings);
      }

      const paymentsResult = await window.electronAPI.getDriverPayments(parseInt(id));
      if (paymentsResult.success) {
        setDriverPayments(paymentsResult.data);
      }

      const expenseTypesResult = await window.electronAPI.getExpenseTypes();
      if (expenseTypesResult.success) {
        setExpenseTypes(expenseTypesResult.data);
      }
    } catch (error) {
      console.error('Error loading mission data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTask = () => {
    setEditingTask(null);
    // Set default truck from weekly mission
    const missionTruck = trucks.find(t => t.id === mission.truck_id);
    setTaskFormData({
      task_id: '',
      truck_id: mission.truck_id || '',
      date: new Date().toISOString().split('T')[0],
      weight: '',
      notes: ''
    });
    setFormErrors({});
    setTruckSearchTerm(missionTruck ? `${missionTruck.truck_number}${missionTruck.model ? ` (${missionTruck.model})` : ''}` : '');
    setTaskSearchTerm('');
    setShowTruckDropdown(false);
    setShowTaskDropdown(false);
    setShowTaskModal(true);
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    // Find the truck and task to display their names
    const truck = trucks.find(t => t.id === task.truck_id);
    const taskData = tasks.find(t => t.id === task.task_id);
    setTaskFormData({
      task_id: task.task_id,
      truck_id: task.truck_id || '',
      date: task.date,
      weight: task.weight || '',
      notes: task.notes || ''
    });
    setTruckSearchTerm(truck ? `${truck.truck_number}${truck.model ? ` (${truck.model})` : ''}` : '');
    setTaskSearchTerm(taskData ? `${taskData.task_name} (${taskData.task_code}) - ${formatCurrency(taskData.task_price)}` : '');
    setFormErrors({});
    setShowTruckDropdown(false);
    setShowTaskDropdown(false);
    setShowTaskModal(true);
  };

  const handleSubmitTask = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    const errors = {};
    if (!taskFormData.task_id) {
      errors.task_id = 'Task is required';
    }
    if (!taskFormData.truck_id) {
      errors.truck_id = 'Truck is required';
    }
    if (!taskFormData.date) {
      errors.date = 'Date is required';
    }
    if (taskFormData.weight !== '' && taskFormData.weight < 0) {
      errors.weight = 'Weight cannot be negative';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const data = {
        weeklymission_id: parseInt(id),
        task_id: taskFormData.task_id,
        driver_id: mission.driver_id,
        truck_id: taskFormData.truck_id,
        date: taskFormData.date,
        weight: taskFormData.weight ? parseFloat(taskFormData.weight) : 0,
        notes: taskFormData.notes
      };

      let result;
      if (editingTask) {
        result = await window.electronAPI.updateTaskTracking(editingTask.id, data);
      } else {
        result = await window.electronAPI.addTaskTracking(data);
      }

      if (result.success) {
        await loadMissionData();
        handleCloseTaskModal();
        setSaveMessage(editingTask ? 'Task tracking edited' : 'Task tracking added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 3000);
      } else {
        setFormErrors({ submit: result.error || 'Failed to save task tracking' });
      }
    } catch (error) {
      console.error('Error saving task tracking:', error);
      setFormErrors({ submit: error.message || 'An error occurred' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTruckSelect = (truck) => {
    setTaskFormData({ ...taskFormData, truck_id: truck.id });
    setTruckSearchTerm(`${truck.truck_number}${truck.model ? ` (${truck.model})` : ''}`);
    setShowTruckDropdown(false);
    if (formErrors.truck_id) {
      setFormErrors({ ...formErrors, truck_id: '' });
    }
  };

  const handleTruckInputChange = (e) => {
    setTruckSearchTerm(e.target.value);
    setFormErrors(prev => ({ ...prev, truck_id: '' }));
  };

  const handleTaskInputChange = (e) => {
    const value = e.target.value;
    setTaskSearchTerm(value);
    setFormErrors(prev => ({ ...prev, task_id: '' }));
    setShowTaskDropdown(!!value);
  };

  const handleTaskSelect = (task) => {
    setTaskFormData(prev => ({ ...prev, task_id: task.id }));
    setTaskSearchTerm(`${task.task_name} (${task.task_code}) - ${formatCurrency(task.task_price)}`);
    setShowTaskDropdown(false);
  };

  const handleTaskInputFocus = () => {
    setShowTaskDropdown(true);
    // Show all tasks when input is focused
    setFilteredTasks(tasks);
  };

  const handleTaskInputBlur = () => {
    setTimeout(() => {
      setShowTaskDropdown(false);
    }, 200);
  };

  const handleTruckInputFocus = () => {
    setShowTruckDropdown(true);
    if (!truckSearchTerm) {
      setFilteredTrucks(trucks);
    }
  };

  const handleTruckInputBlur = () => {
    // Delay hiding dropdown to allow click events
    setTimeout(() => {
      setShowTruckDropdown(false);
    }, 200);
  };

  const handleCloseTaskModal = () => {
    setShowTaskModal(false);
    setEditingTask(null);
    setSelectedTaskId(null);
    setTaskFormData({
      task_id: '',
      truck_id: '',
      date: '',
      weight: '',
      notes: ''
    });
    setFormErrors({});
    setTruckSearchTerm('');
    setTaskSearchTerm('');
    setShowTruckDropdown(false);
    setShowTaskDropdown(false);
  };

  const handleDeleteTask = async (taskId) => {
    const task = taskTrackings.find(t => t.id === taskId);
    if (task) {
      setTaskToDelete(task);
      setDeleteType('task');
      setShowDeleteConfirm(true);
    }
  };

  const handleAddPayment = () => {
    setEditingPayment(null);
    // Find "Mission" type in expense types, fallback to first available type
    const missionType = expenseTypes.find(exp => exp.expense_type === 'Mission');
    const defaultPaymentType = missionType ? missionType.expense_type : 
                              (expenseTypes.length > 0 ? expenseTypes[0].expense_type : '');
    const missionTruck = trucks.find(t => t.id === mission.truck_id);
    setPaymentFormData({
      payment_type: defaultPaymentType,
      date: new Date().toISOString().split('T')[0],
      amount: '',
      description: '',
      task_id: '',
      truck_id: mission.truck_id || ''
    });
    setFormErrors({});
    setPaymentTaskSearchTerm('');
    setPaymentTruckSearchTerm(missionTruck ? `${missionTruck.truck_number}${missionTruck.model ? ` (${missionTruck.model})` : ''}` : '');
    setShowPaymentTaskDropdown(false);
    setShowPaymentTruckDropdown(false);
    setShowPaymentModal(true);
  };

  const handleEditPayment = async (payment) => {
    setEditingPayment(payment);
    
    // If payment has task_tracking_id, load the task tracking data
    let taskTrackingData = null;
    if (payment.task_tracking_id) {
      try {
        // Find the task tracking from the already loaded taskTrackings
        taskTrackingData = taskTrackings.find(tt => tt.id === payment.task_tracking_id);
      } catch (error) {
        console.error('Error loading task tracking:', error);
      }
    }
    
    // Load task and truck data
    const taskData = taskTrackingData ? tasks.find(t => t.id === taskTrackingData.task_id) : null;
    const truck = taskTrackingData ? trucks.find(t => t.id === taskTrackingData.truck_id) : 
                  trucks.find(t => t.id === mission.truck_id);
    
    setPaymentFormData({
      payment_type: payment.payment_type,
      date: payment.date,
      amount: payment.amount,
      description: payment.description || '',
      task_id: taskTrackingData ? taskTrackingData.task_id : '',
      truck_id: taskTrackingData ? taskTrackingData.truck_id : (mission.truck_id || '')
    });
    
    setPaymentTaskSearchTerm(taskData ? `${taskData.task_name} (${taskData.task_code}) - ${formatCurrency(taskData.task_price)}` : '');
    setPaymentTruckSearchTerm(truck ? `${truck.truck_number}${truck.model ? ` (${truck.model})` : ''}` : '');
    setFormErrors({});
    setShowPaymentTaskDropdown(false);
    setShowPaymentTruckDropdown(false);
    setShowPaymentModal(true);
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    const errors = {};
    if (!paymentFormData.payment_type) {
      errors.payment_type = 'Payment type is required';
    }
    if (!paymentFormData.date) {
      errors.date = 'Date is required';
    }
    if (paymentFormData.amount === '' || paymentFormData.amount === null || paymentFormData.amount === undefined) {
      errors.amount = 'Amount is required';
    }
    // If payment type is "Mission", require task and truck (for both new and editing)
    if (paymentFormData.payment_type === 'Mission') {
      if (!paymentFormData.task_id) {
        errors.task_id = 'Task is required for Mission payments';
      }
      if (!paymentFormData.truck_id) {
        errors.truck_id = 'Truck is required for Mission payments';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsSubmitting(false);
      return;
    }

    try {
      const data = {
        weeklymissions_id: parseInt(id),
        driver_id: mission.driver_id,
        payment_type: paymentFormData.payment_type,
        date: paymentFormData.date,
        amount: paymentFormData.amount ? parseFloat(paymentFormData.amount) : 0,
        description: paymentFormData.description
      };

      // Include task_id and truck_id if payment type is "Mission" (for both new and editing)
      if (paymentFormData.payment_type === 'Mission') {
        data.task_id = paymentFormData.task_id ? parseInt(paymentFormData.task_id) : null;
        data.truck_id = paymentFormData.truck_id ? parseInt(paymentFormData.truck_id) : null;
        // Include task_tracking_id when editing to update the associated task tracking
        if (editingPayment && editingPayment.task_tracking_id) {
          data.task_tracking_id = editingPayment.task_tracking_id;
        }
        console.log('Submitting Mission payment with:', { task_id: data.task_id, truck_id: data.truck_id, task_tracking_id: data.task_tracking_id, paymentFormData });
      }

      let result;
      if (editingPayment) {
        result = await window.electronAPI.updateDriverPayment(editingPayment.id, data);
      } else {
        result = await window.electronAPI.addDriverPayment(data);
      }

      if (result.success) {
        await loadMissionData();
        handleClosePaymentModal();
        setSaveMessage(editingPayment ? 'Payment edited' : 'Payment added');
        setShowSaveNotification(true);
        setTimeout(() => {
          setShowSaveNotification(false);
        }, 3000);
      } else {
        setFormErrors({ submit: result.error || 'Failed to save payment' });
      }
    } catch (error) {
      console.error('Error saving payment:', error);
      setFormErrors({ submit: error.message || 'An error occurred' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    const payment = driverPayments.find(p => p.id === paymentId);
    if (payment) {
      setPaymentToDelete(payment);
      setDeleteType('payment');
      setShowDeleteConfirm(true);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      if (deleteType === 'task' && taskToDelete) {
        const result = await window.electronAPI.deleteTaskTracking(taskToDelete.id);
        if (result.success) {
          await loadMissionData();
          setSelectedTaskId(null);
        } else {
          alert('Error deleting task tracking: ' + result.error);
        }
      } else if (deleteType === 'payment' && paymentToDelete) {
        const result = await window.electronAPI.deleteDriverPayment(paymentToDelete.id);
        if (result.success) {
          await loadMissionData();
          setSelectedPaymentId(null);
        } else {
          alert('Error deleting payment: ' + result.error);
        }
      }
    } catch (error) {
      console.error('Error deleting:', error);
      alert('Error deleting: ' + error.message);
    } finally {
      handleCloseDeleteModal();
    }
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteConfirm(false);
    setTaskToDelete(null);
    setPaymentToDelete(null);
    setDeleteType('');
  };

  const handleClosePaymentModal = () => {
    setShowPaymentModal(false);
    setEditingPayment(null);
    setSelectedPaymentId(null);
    setPaymentFormData({
      payment_type: 'Mission', // Set default to Mission
      date: '',
      amount: '',
      description: '',
      task_id: '',
      truck_id: ''
    });
    setFormErrors({});
    setPaymentTaskSearchTerm('');
    setPaymentTruckSearchTerm('');
    setShowPaymentTaskDropdown(false);
    setShowPaymentTruckDropdown(false);
  };

  const handlePaymentTaskInputChange = (e) => {
    const value = e.target.value;
    setPaymentTaskSearchTerm(value);
    setFormErrors(prev => ({ ...prev, task_id: '' }));
    setShowPaymentTaskDropdown(!!value);
  };

  const handlePaymentTaskSelect = (task) => {
    setPaymentFormData(prev => {
      const isMission = prev.payment_type === 'Mission';
      return {
        ...prev, 
        task_id: task.id,
        // Auto-fill description and amount if payment type is "Mission"
        ...(isMission ? {
          description: task.task_name || '',
          amount: task.driver_payment || ''
        } : {})
      };
    });
    setPaymentTaskSearchTerm(`${task.task_name} (${task.task_code}) - ${formatCurrency(task.task_price)}`);
    setShowPaymentTaskDropdown(false);
  };

  const handlePaymentTaskInputFocus = () => {
    setShowPaymentTaskDropdown(true);
    setFilteredPaymentTasks(tasks);
  };

  const handlePaymentTaskInputBlur = () => {
    setTimeout(() => {
      setShowPaymentTaskDropdown(false);
    }, 200);
  };

  const handlePaymentTruckSelect = (truck) => {
    setPaymentFormData(prev => ({ ...prev, truck_id: truck.id }));
    setPaymentTruckSearchTerm(`${truck.truck_number}${truck.model ? ` (${truck.model})` : ''}`);
    setShowPaymentTruckDropdown(false);
    if (formErrors.truck_id) {
      setFormErrors(prev => ({ ...prev, truck_id: '' }));
    }
  };

  const handlePaymentTruckInputChange = (e) => {
    setPaymentTruckSearchTerm(e.target.value);
    setFormErrors(prev => ({ ...prev, truck_id: '' }));
  };

  const handlePaymentTruckInputFocus = () => {
    setShowPaymentTruckDropdown(true);
    if (!paymentTruckSearchTerm) {
      setFilteredPaymentTrucks(trucks);
    }
  };

  const handlePaymentTruckInputBlur = () => {
    setTimeout(() => {
      setShowPaymentTruckDropdown(false);
    }, 200);
  };

  const handlePaymentTypeChange = (e) => {
    const newPaymentType = e.target.value;
    setPaymentFormData(prev => ({
      ...prev,
      payment_type: newPaymentType,
      // Clear task and truck if payment type is not "Mission"
      ...(newPaymentType !== 'Mission' ? {
        task_id: '',
        truck_id: ''
      } : {})
    }));
    // Clear search terms if payment type is not "Mission"
    if (newPaymentType !== 'Mission') {
      setPaymentTaskSearchTerm('');
      setPaymentTruckSearchTerm('');
    }
  };

  const calculateTotals = () => {
    const totalWeight = taskTrackings.reduce((sum, task) => sum + (task.weight || 0), 0);
    const totalRevenue = taskTrackings.reduce((sum, task) => sum + (task.task_price || 0), 0);
    const totalDriverPayment = taskTrackings.reduce((sum, task) => sum + (task.driver_payment || 0), 0);
    // Calculate payments by type dynamically
    const paymentBreakdown = expenseTypes.reduce((acc, expenseType) => {
      const payments = driverPayments.filter(p => p.payment_type === expenseType.expense_type);
      const total = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
      acc[expenseType.expense_type] = total;
      return acc;
    }, {});

    // Calculate balance based on all payments
    const totalPayments = driverPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const balance = totalDriverPayment - totalPayments;

    return {
      totalWeight,
      totalRevenue,
      totalDriverPayment,
      paymentBreakdown,
      balance
    };
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  const formatCurrency = (amount) => {
    return formatAmount(amount);
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Active':
        return 'bg-green-100 text-green-800';
      case 'Completed':
        return 'bg-blue-100 text-blue-800';
      case 'Cancelled':
        return 'bg-red-100 text-red-800';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Columns for Task Tracking DataGrid
  const taskTrackingColumns = [
    {
      field: 'date',
      headerName: 'Date',
      width: 120,
      valueGetter: (value, row) => row.date ? formatDate(row.date) : 'N/A',
    },
    {
      field: 'task_name',
      headerName: 'Task',
      minWidth: 180,
      flex: 1,
      renderCell: (params) => (
        <div>
          <div className="font-medium">{params.row.task_name || 'N/A'}</div>
          <div className="text-gray-500 text-xs">{params.row.task_code || ''}</div>
        </div>
      ),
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
      field: 'weight',
      headerName: 'Weight (t)',
      width: 120,
      align: 'right',
      valueGetter: (value, row) => row.weight || 0,
      renderCell: (params) => (
        <span>{formatWeight(params.value)}</span>
      ),
    },
    {
      field: 'task_price',
      headerName: 'Revenue (DZD)',
      width: 140,
      align: 'right',
      valueGetter: (value, row) => row.task_price || 0,
      renderCell: (params) => (
        <span>{formatCurrency(params.value)}</span>
      ),
    },
    {
      field: 'driver_payment',
      headerName: 'Driver Pay (DZD)',
      width: 140,
      align: 'right',
      valueGetter: (value, row) => row.driver_payment || 0,
      renderCell: (params) => (
        <span className="font-semibold">{formatCurrency(params.value)}</span>
      ),
    },
    {
      field: 'notes',
      headerName: 'Notes',
      minWidth: 200,
      flex: 1,
      valueGetter: (value, row) => row.notes || '-',
    },
  ];

  const taskTrackingRows = taskTrackings.map((task, index) => ({
    ...task,
    id: task.id || `task-${index}`,
  }));

  // Calculate running balance for payments
  const calculateRunningBalance = (payments) => {
    let balance = 0;
    
    // Process payments in chronological order (oldest first)
    const paymentsWithBalance = [];
    
    // Sort payments by date and then by ID to ensure correct order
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

  // Columns for Payments DataGrid
  const paymentColumns = [
    {
      field: 'date',
      headerName: 'Date',
      flex: 0.15, // 15%
      minWidth: 120,
      valueGetter: (value, row) => row.date ? formatDate(row.date) : 'N/A',
    },
    {
      field: 'payment_type',
      headerName: 'Type',
      flex: 0.20, // 20%
      minWidth: 150,
      renderCell: (params) => (
        <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
          {params.value}
        </span>
      ),
    },
    {
      field: 'truck',
      headerName: 'Truck',
      flex: 0.15, // 15%
      minWidth: 120,
      valueGetter: (value, row) => {
        // Try to get truck information from different sources
        if (row.truck_number) {
          return row.truck_number;
        }
        if (row.truck_id && trucks.length > 0) {
          const truck = trucks.find(t => t.id === row.truck_id);
          return truck ? truck.truck_number : 'N/A';
        }
        // For Mission payments, try to get from mission
        if (row.payment_type === 'Mission' && mission) {
          return mission.truckNumber || 'N/A';
        }
        return 'N/A';
      },
      renderCell: (params) => {
        const truckNumber = params.value;
        const truckModel = params.row.truck_model;
        return (
          <div>
            <div className="font-medium text-gray-900">{truckNumber}</div>
            {truckModel && (
              <div className="text-xs text-gray-500">{truckModel}</div>
            )}
          </div>
        );
      },
    },
    {
      field: 'amount',
      headerName: 'Amount (DZD)',
      flex: 0.10, // 10%
      minWidth: 100,
      align: 'right',
      valueGetter: (value, row) => row.amount || 0,
      renderCell: (params) => {
        const amount = params.value || 0;
        const isPositive = amount >= 0;
        return (
          <span className={`font-semibold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {formatCurrency(amount)}
          </span>
        );
      },
    },
    {
      field: 'balance',
      headerName: 'Balance (DZD)',
      flex: 0.10, // 10%
      minWidth: 100,
      align: 'right',
      valueGetter: (value, row) => row.balance || 0,
      renderCell: (params) => {
        const balance = params.value || 0;
        const isPositive = balance >= 0;
        return (
          <span className={`font-semibold ${isPositive ? 'text-blue-600' : 'text-red-600'}`}>
            {formatCurrency(balance)}
          </span>
        );
      },
    },
    {
      field: 'description',
      headerName: 'Description',
      flex: 0.30, // 30%
      minWidth: 200,
      valueGetter: (value, row) => row.description || '-',
    },
  ];

  const paymentRows = calculateRunningBalance(
    driverPayments.map((payment, index) => ({
      ...payment,
      id: payment.id || `payment-${index}`,
    }))
  );

  const handleEditSelectedTask = () => {
    if (!selectedTaskId) return;
    const task = taskTrackings.find((t) => t.id === selectedTaskId);
    if (task) {
      handleEditTask(task);
    }
  };

  const handleDeleteSelectedTask = () => {
    if (!selectedTaskId) return;
    handleDeleteTask(selectedTaskId);
  };

  const handleEditSelectedPayment = () => {
    if (!selectedPaymentId) return;
    const payment = driverPayments.find((p) => p.id === selectedPaymentId);
    if (payment) {
      handleEditPayment(payment);
    }
  };

  const handleDeleteSelectedPayment = () => {
    if (!selectedPaymentId) return;
    handleDeletePayment(selectedPaymentId);
  };

  if (auth?.role !== 'admin' && auth?.role !== 'manager') {
    return (
      <div className="p-8">
        <h1 className="text-gray-800 text-3xl mb-2">Access Denied</h1>
        <p className="text-gray-600">You don't have permission to view this page.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
        <span className="ml-3 text-gray-600">Loading mission details...</span>
      </div>
    );
  }

  if (!mission) {
    return (
      <div className="p-8">
        <h1 className="text-gray-800 text-3xl mb-2">Mission Not Found</h1>
        <p className="text-gray-600">The requested mission could not be found.</p>
        <button
          onClick={() => navigate('/weekly-missions')}
          className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          Back to Missions
        </button>
      </div>
    );
  }

  const totals = calculateTotals();

  const handleEditMission = () => {
    // Navigate back to missions page - the edit will be handled there
    navigate('/weekly-missions');
    // Note: In a real implementation, you might want to pass the mission ID
    // and have the WeeklyMissions page open the edit modal automatically
  };

  const handleDeleteMission = async () => {
    if (window.confirm('Are you sure you want to delete this mission? This action cannot be undone.')) {
      try {
        const result = await window.electronAPI.deleteWeeklyMission(mission.id);
        if (result.success) {
          navigate('/weekly-missions');
        } else {
          alert('Error deleting mission: ' + result.error);
        }
      } catch (error) {
        console.error('Error deleting mission:', error);
        alert('Error deleting mission: ' + error.message);
      }
    }
  };

  return (
    <>
      {/* Header Section */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/weekly-missions')}
              className="text-gray-600 hover:text-gray-800"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-2xl font-semibold text-gray-800">Mission #{mission.id}</h1>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>{mission.driverName || 'N/A'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleAddPayment}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold transition-all hover:bg-indigo-700"
            >
              <FaPlus /> Add Payment
            </button>
            <button
              onClick={handleEditSelectedPayment}
              disabled={!selectedPaymentId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedPaymentId
                  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaEdit /> Edit
            </button>
            <button
              onClick={handleDeleteSelectedPayment}
              disabled={!selectedPaymentId}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold transition-all ${
                selectedPaymentId
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <FaTrashAlt /> Delete
            </button>
          </div>
        </div>
      </div>

      {/* DataGrid Table */}
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg">
        {driverPayments.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No payments recorded yet. Add your first payment!</p>
          </div>
        ) : (
          <div style={{ height: 'calc(100vh - 240px)', width: '100%' }}>
            <DataGrid
              rows={paymentRows}
              columns={paymentColumns}
              loading={loading}
              disableRowSelectionOnClick
              onRowClick={(params) => setSelectedPaymentId(params.row.id)}
              getRowClassName={(params) => 
                selectedPaymentId === params.row.id ? 'bg-indigo-50 border-l-4 border-l-indigo-500' : 'hover:bg-gray-50'
              }
              onRowDoubleClick={(params) => handleEditPayment(params.row)}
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
                  opacity: 1,
                },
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
        )}
      </div>

      {showTaskModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 overflow-y-auto" onClick={handleCloseTaskModal}>
          <div className="bg-white rounded-xl w-full max-w-4xl my-8 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingTask ? 'Edit Task' : 'Add Task'}</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleCloseTaskModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitTask} className="p-6 space-y-4">
              {formErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{formErrors.submit}</p>
                </div>
              )}

              {/* First Row - Task (60%) and Date (40%) */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="md:col-span-3 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Task</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={taskSearchTerm}
                      onChange={handleTaskInputChange}
                      onFocus={handleTaskInputFocus}
                      onBlur={handleTaskInputBlur}
                      placeholder="Search tasks by name or code..."
                      className={`w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                        formErrors.task_id ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>

                    {showTaskDropdown && filteredTasks.length > 0 && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredTasks.map(task => (
                          <div
                            key={task.id}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleTaskSelect(task);
                            }}
                            className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                          >
                            <div className="font-medium text-gray-900">{task.task_name} ({task.task_code})</div>
                            <div className="text-sm text-gray-500">{formatCurrency(task.task_price)}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {showTaskDropdown && filteredTasks.length === 0 && taskSearchTerm && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                        <p className="text-gray-500 text-sm">No tasks found matching "{taskSearchTerm}"</p>
                      </div>
                    )}
                  </div>
                  {formErrors.task_id && (
                    <p className="text-red-500 text-sm">{formErrors.task_id}</p>
                  )}
                </div>

                <div className="md:col-span-2 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Date</label>
                  <input
                    type="date"
                    value={taskFormData.date}
                    onChange={(e) => setTaskFormData({ ...taskFormData, date: e.target.value })}
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.date ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.date && (
                    <p className="text-red-500 text-sm">{formErrors.date}</p>
                  )}
                </div>
              </div>

              {/* Second Row - Truck (60%) and Weight (40%) */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="md:col-span-3 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Truck</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={truckSearchTerm}
                      onChange={handleTruckInputChange}
                      onFocus={handleTruckInputFocus}
                      onBlur={handleTruckInputBlur}
                      placeholder="Search trucks by number or model..."
                      className={`w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                        formErrors.truck_id ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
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
                            {truck.model && (
                              <div className="text-sm text-gray-500">{truck.model}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {showTruckDropdown && filteredTrucks.length === 0 && truckSearchTerm && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                        <p className="text-gray-500 text-sm">No trucks found matching "{truckSearchTerm}"</p>
                      </div>
                    )}
                  </div>
                  {formErrors.truck_id && (
                    <p className="text-red-500 text-sm">{formErrors.truck_id}</p>
                  )}
                </div>

                <div className="md:col-span-2 flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Weight (t)</label>
                  <input
                    type="number"
                    value={taskFormData.weight}
                    onChange={(e) => {
                      const value = e.target.value;
                      setTaskFormData({ 
                        ...taskFormData, 
                        weight: value === '' ? '' : (parseFloat(value) || 0) 
                      });
                    }}
                    placeholder="Enter weight"
                    min="0"
                    step="0.001"
                    className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      formErrors.weight ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.weight && (
                    <p className="text-red-500 text-sm">{formErrors.weight}</p>
                  )}
                </div>
              </div>

              {/* Third Row - Full-width Note field */}
              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Notes</label>
                <textarea
                  value={taskFormData.notes}
                  onChange={(e) => setTaskFormData({ ...taskFormData, notes: e.target.value })}
                  placeholder="Enter any notes"
                  rows="4"
                  className="w-full px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500 min-h-[150px]"
                />
              </div>

              {/* Buttons Row - 50% width each */}
              <div className="flex w-full pt-4 border-t border-gray-200 gap-3">
                <button
                  type="button"
                  onClick={handleCloseTaskModal}
                  disabled={isSubmitting}
                  className="w-1/2 py-2 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold transition-all hover:border-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-1/2 py-2 bg-blue-500 text-white rounded-lg font-semibold transition-all hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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

      {showDeleteConfirm && createPortal(
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50"
          onClick={handleCloseDeleteModal}
        >
          <div
            className="bg-white rounded-xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-6 pb-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800 mb-1">
                {deleteType === 'task' ? 'Delete Task' : 'Delete Payment'}
              </h2>
              <p className="text-sm text-gray-600">
                Are you sure you want to delete {deleteType === 'task' ? 'task' : 'payment'}
                <span className="font-semibold">
                  {deleteType === 'task' && taskToDelete ? ` ${taskToDelete.task_name || taskToDelete.task_code}` : ''}
                  {deleteType === 'payment' && paymentToDelete ? ` ${paymentToDelete.payment_type} - ${formatCurrency(paymentToDelete.amount)}` : ''}
                </span>? This action cannot be undone.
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

      {showPaymentModal && createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={handleClosePaymentModal}>
          <div className="bg-white rounded-xl w-full max-w-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-gray-800 text-2xl font-semibold">{editingPayment ? 'Edit Payment' : 'Add Payment'}</h2>
              <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={handleClosePaymentModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-6 space-y-6">
              {formErrors.submit && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{formErrors.submit}</p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Payment Type</label>
                <select
                  value={paymentFormData.payment_type}
                  onChange={handlePaymentTypeChange}
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.payment_type ? 'border-red-500' : 'border-gray-200'
                  }`}
                >
                  {expenseTypes.filter(et => {
                    const cat = (et.category || '').toLowerCase();
                    return cat === 'direct costs' || cat === 'balance';
                  }).length === 0 ? (
                    <option value="">No expense types available. Please add them in Settings.</option>
                  ) : (
                    expenseTypes
                      .filter(et => {
                        const cat = (et.category || '').toLowerCase();
                        return cat === 'direct costs' || cat === 'balance';
                      })
                      .map(expenseType => (
                        <option key={expenseType.id} value={expenseType.expense_type}>
                          {expenseType.expense_type}
                        </option>
                      ))
                  )}
                </select>
                {formErrors.payment_type && (
                  <p className="text-red-500 text-sm">{formErrors.payment_type}</p>
                )}
              </div>

              {/* Task, Date, and Truck fields - only shown when payment type is "Mission" */}
              {paymentFormData.payment_type === 'Mission' && (
                <>
                  {/* First Row - Task (60%) and Date (40%) */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <div className="md:col-span-3 flex flex-col gap-2">
                      <label className="text-gray-700 font-medium text-sm">Task</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={paymentTaskSearchTerm}
                          onChange={handlePaymentTaskInputChange}
                          onFocus={handlePaymentTaskInputFocus}
                          onBlur={handlePaymentTaskInputBlur}
                          placeholder="Search tasks by name or code..."
                          className={`w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                            formErrors.task_id ? 'border-red-500' : 'border-gray-200'
                          }`}
                        />
                        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                          </svg>
                        </div>

                        {showPaymentTaskDropdown && filteredPaymentTasks.length > 0 && (
                          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {filteredPaymentTasks.map(task => (
                              <div
                                key={task.id}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handlePaymentTaskSelect(task);
                                }}
                                className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                              >
                                <div className="font-medium text-gray-900">{task.task_name} ({task.task_code})</div>
                                <div className="text-sm text-gray-500">{formatCurrency(task.task_price)}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        {showPaymentTaskDropdown && filteredPaymentTasks.length === 0 && paymentTaskSearchTerm && (
                          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                            <p className="text-gray-500 text-sm">No tasks found matching "{paymentTaskSearchTerm}"</p>
                          </div>
                        )}
                      </div>
                      {formErrors.task_id && (
                        <p className="text-red-500 text-sm">{formErrors.task_id}</p>
                      )}
                    </div>

                    <div className="md:col-span-2 flex flex-col gap-2">
                      <label className="text-gray-700 font-medium text-sm">Date</label>
                      <input
                        type="date"
                        value={paymentFormData.date}
                        onChange={(e) => setPaymentFormData({ ...paymentFormData, date: e.target.value })}
                        className={`w-full px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                          formErrors.date ? 'border-red-500' : 'border-gray-200'
                        }`}
                      />
                      {formErrors.date && (
                        <p className="text-red-500 text-sm">{formErrors.date}</p>
                      )}
                    </div>
                  </div>

                  {/* Second Row - Truck */}
                  <div className="flex flex-col gap-2">
                    <label className="text-gray-700 font-medium text-sm">Truck</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={paymentTruckSearchTerm}
                        onChange={handlePaymentTruckInputChange}
                        onFocus={handlePaymentTruckInputFocus}
                        onBlur={handlePaymentTruckInputBlur}
                        placeholder="Search trucks by number or model..."
                        className={`w-full px-3 py-3 pr-10 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                          formErrors.truck_id ? 'border-red-500' : 'border-gray-200'
                        }`}
                      />
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>

                      {showPaymentTruckDropdown && filteredPaymentTrucks.length > 0 && (
                        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {filteredPaymentTrucks.map(truck => (
                            <div
                              key={truck.id}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handlePaymentTruckSelect(truck);
                              }}
                              className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                            >
                              <div className="font-medium text-gray-900">{truck.truck_number}</div>
                              {truck.model && (
                                <div className="text-sm text-gray-500">{truck.model}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {showPaymentTruckDropdown && filteredPaymentTrucks.length === 0 && paymentTruckSearchTerm && (
                        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-3">
                          <p className="text-gray-500 text-sm">No trucks found matching "{paymentTruckSearchTerm}"</p>
                        </div>
                      )}
                    </div>
                    {formErrors.truck_id && (
                      <p className="text-red-500 text-sm">{formErrors.truck_id}</p>
                    )}
                  </div>
                </>
              )}

              {/* Date field - shown for all payment types if Mission fields are not shown */}
              {paymentFormData.payment_type !== 'Mission' && (
                <div className="flex flex-col gap-2">
                  <label className="text-gray-700 font-medium text-sm">Date</label>
                  <input
                    type="date"
                    value={paymentFormData.date}
                    onChange={(e) => setPaymentFormData({ ...paymentFormData, date: e.target.value })}
                    className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                      formErrors.date ? 'border-red-500' : 'border-gray-200'
                    }`}
                  />
                  {formErrors.date && (
                    <p className="text-red-500 text-sm">{formErrors.date}</p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Amount (DZD)</label>
                <input
                  type="number"
                  value={paymentFormData.amount}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || value === '-') {
                      setPaymentFormData({ ...paymentFormData, amount: value });
                    } else {
                      const numValue = parseFloat(value);
                      setPaymentFormData({ ...paymentFormData, amount: isNaN(numValue) ? '' : numValue });
                    }
                  }}
                  placeholder="Enter amount (positive or negative)"
                  step="0.01"
                  style={{
                    MozAppearance: 'textfield',
                    WebkitAppearance: 'none',
                  }}
                  className={`px-3 py-3 border-2 rounded-lg text-base transition-colors focus:border-indigo-500 ${
                    formErrors.amount ? 'border-red-500' : 'border-gray-200'
                  } [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                />
                {formErrors.amount && (
                  <p className="text-red-500 text-sm">{formErrors.amount}</p>
                )}
                {paymentFormData.amount !== '' && paymentFormData.amount !== null && paymentFormData.amount !== undefined && (
                  <p className={`text-xs ${(paymentFormData.amount || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {(paymentFormData.amount || 0) >= 0 ? 'Positive amount (payment)' : 'Negative amount (deduction)'}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-gray-700 font-medium text-sm">Description</label>
                <textarea
                  value={paymentFormData.description}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, description: e.target.value })}
                  placeholder="Enter description"
                  rows="3"
                  className="px-3 py-3 border-2 border-gray-200 rounded-lg text-base transition-colors focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-4 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleClosePaymentModal}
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
                  {isSubmitting ? 'Saving...' : (editingPayment ? 'Update' : 'Create')}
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
              <span>{saveMessage} successfully.</span>
            </div>
          )}
          {showDeleteNotification && (
            <div className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in">
              <span className="inline-block h-2 w-2 rounded-full bg-green-400"></span>
              <span>{deleteType === 'task' ? 'Task tracking' : 'Payment'} deleted successfully.</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default WeeklyMissionDetail;
