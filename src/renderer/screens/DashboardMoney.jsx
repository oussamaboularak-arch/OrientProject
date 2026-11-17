import React, { useState, useMemo, useRef, useEffect } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount } from '../utils/formatters';
import { FaCalendar, FaChevronDown, FaChevronLeft, FaChevronRight, FaDownload } from 'react-icons/fa';

function DashboardMoney({ expenses = [] }) {
  // Get current month as default
  const getCurrentMonth = () => {
    try {
      const today = new Date();
      return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    } catch (error) {
      const today = new Date();
      return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    }
  };

  const [selectedMonth, setSelectedMonth] = useState(() => {
    try {
      return getCurrentMonth();
    } catch (error) {
      const today = new Date();
      return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    }
  });

  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());
  const calendarRef = useRef(null);

  // Close calendar when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (calendarRef.current && !calendarRef.current.contains(event.target)) {
        setShowCalendar(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Group expenses by task and ownership, filtered by selected month
  const groupedExpenses = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) {
      return [];
    }

    // Transform and filter expenses by selected month
    const transformedExpenses = expenses.map(expense => ({
      id: expense.id,
      date: expense.date,
      ownershipTruck: expense.ownership || 'Company',
      task: expense.task_name || 'Unknown Task',
      task_id: expense.task_id || null,
      weight: parseFloat(expense.weight) || 0,
      amount: parseFloat(expense.amount) || 0,
      note: expense.description || '',
      created_at: expense.created_at
    }));

    // Filter by selected month
    const filtered = transformedExpenses.filter(expense => {
      if (!expense.date) return false;
      try {
        const expenseDate = new Date(expense.date);
        if (isNaN(expenseDate.getTime())) return false;
        const expenseMonth = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;
        return expenseMonth === selectedMonth;
      } catch (error) {
        return false;
      }
    });

    // Group by task and ownership
    const groupedMap = new Map();
    
    filtered.forEach(expense => {
      const key = `${expense.task_id || expense.task}_${expense.ownershipTruck}`;
      
      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          id: key, // Use key as ID for DataGrid
          task: expense.task,
          ownershipTruck: expense.ownershipTruck,
          totalAmount: 0,
          totalWeight: 0,
          count: 0
        });
      }
      
      const group = groupedMap.get(key);
      group.totalAmount += expense.amount;
      group.totalWeight += expense.weight;
      group.count += 1;
    });

    // Convert map to array and sort by task name, then by ownership (Company first)
    const groupedArray = Array.from(groupedMap.values()).sort((a, b) => {
      const taskCompare = a.task.localeCompare(b.task);
      if (taskCompare !== 0) return taskCompare;
      // Company comes before Rented
      if (a.ownershipTruck === 'Company' && b.ownershipTruck !== 'Company') return -1;
      if (a.ownershipTruck !== 'Company' && b.ownershipTruck === 'Company') return 1;
      return 0;
    });

    return groupedArray;
  }, [expenses, selectedMonth]);

  // Calculate total amount for grouped expenses
  const totalAmount = useMemo(() => {
    return groupedExpenses.reduce((sum, group) => sum + (group.totalAmount || 0), 0);
  }, [groupedExpenses]);

  // Format month for display
  const formatMonthDisplay = (monthString) => {
    if (!monthString) return '';
    try {
      const [year, month] = monthString.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    } catch (error) {
      return monthString;
    }
  };

  // Get months for calendar
  const getMonths = () => {
    const months = [];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                        'July', 'August', 'September', 'October', 'November', 'December'];
    
    for (let i = 0; i < 12; i++) {
      const monthValue = `${calendarYear}-${String(i + 1).padStart(2, '0')}`;
      months.push({
        value: monthValue,
        name: monthNames[i],
        isCurrent: monthValue === selectedMonth
      });
    }
    return months;
  };

  // Handle month selection
  const handleMonthSelect = (monthValue) => {
    setSelectedMonth(monthValue);
    setShowCalendar(false);
  };

  // Navigate calendar year
  const navigateYear = (direction) => {
    setCalendarYear(prev => prev + direction);
  };

  // Export data to CSV
  const exportToCSV = () => {
    const headers = ['Task', 'Ownership Truck', 'Total Weight', 'Total Amount (DZD)', 'Count'];
    const csvContent = [
      headers.join(','),
      ...groupedExpenses.map(row => [
        `"${row.task}"`,
        `"${row.ownershipTruck}"`,
        row.totalWeight.toFixed(3),
        row.totalAmount.toFixed(2),
        row.count
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `expenses_${selectedMonth}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return dateString;
    }
  };

  const columns = [
    {
      field: 'task',
      headerName: 'Task',
      minWidth: 250,
      flex: 2,
    },
    {
      field: 'totalWeight',
      headerName: 'Total Weight',
      minWidth: 150,
      flex: 1,
      type: 'number',
      valueGetter: (value, row) => row.totalWeight || 0,
      renderCell: (params) => (
        <span>{params.value.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</span>
      ),
    },
    {
      field: 'totalAmount',
      headerName: 'Total Amount (DZD)',
      minWidth: 180,
      flex: 1.5,
      type: 'number',
      valueGetter: (value, row) => row.totalAmount || 0,
      renderCell: (params) => {
        const isCompany = params.row.ownershipTruck === 'Company';
        return (
          <span className={`font-semibold ${isCompany ? 'text-green-600' : 'text-red-600'}`}>
            {formatAmount(params.value)}
          </span>
        );
      },
    },
    {
      field: 'ownershipTruck',
      headerName: 'Ownership Truck',
      minWidth: 180,
      flex: 1.2,
      renderCell: (params) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          params.value === 'Company' 
            ? 'bg-blue-100 text-blue-800' 
            : 'bg-purple-100 text-purple-800'
        }`}>
          {params.value}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-gray-800 text-xl font-semibold">Monthly Expenses Overview</h2>
          
          {/* Month Filter and Export */}
          <div className="flex items-center gap-3">
            {/* Month Filter */}
            <div className="relative" ref={calendarRef}>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <FaCalendar className="text-gray-600" />
                  <label className="text-gray-700 font-medium text-sm">
                    Filter by Month:
                  </label>
                </div>
                <button
                  onClick={() => setShowCalendar(!showCalendar)}
                  className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                >
                  <span className="text-gray-700">{formatMonthDisplay(selectedMonth)}</span>
                  <FaChevronDown className={`text-gray-500 transition-transform ${showCalendar ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Calendar Dropdown */}
              {showCalendar && (
                <div className="absolute top-full right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-50 w-80">
                  {/* Calendar Header */}
                  <div className="flex items-center justify-between p-4 border-b border-gray-200">
                    <button
                      onClick={() => navigateYear(-1)}
                      className="p-1 hover:bg-gray-100 rounded transition-colors"
                    >
                      <FaChevronLeft className="text-gray-600" />
                    </button>
                    <h3 className="text-lg font-semibold text-gray-800">{calendarYear}</h3>
                    <button
                      onClick={() => navigateYear(1)}
                      className="p-1 hover:bg-gray-100 rounded transition-colors"
                    >
                      <FaChevronRight className="text-gray-600" />
                    </button>
                  </div>

                  {/* Months Grid */}
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {getMonths().map((month) => (
                        <button
                          key={month.value}
                          onClick={() => handleMonthSelect(month.value)}
                          className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                            month.isCurrent
                              ? 'bg-indigo-600 text-white'
                              : 'text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          {month.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Export Button */}
            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors"
              title={`Export expenses for ${formatMonthDisplay(selectedMonth)}`}
            >
              <FaDownload />
              <span className="text-sm font-medium">Export</span>
            </button>
          </div>
        </div>
        
        <div style={{ width: '100%', height: 'calc(100vh - 320px)' }}>
        <DataGrid
          rows={groupedExpenses}
          columns={columns}
          loading={false}
          disableRowSelectionOnClick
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
            },
             '& .MuiDataGrid-footerContainer': {
                        color: '#D1D5DB',
                        backgroundColor: '#F4F4F4',
                      },
            '& .MuiDataGrid-row': {
              cursor: 'default',
              transition: 'background-color 0.2s ease',
            },
            '& .MuiDataGrid-row:hover': {
              backgroundColor: '#f9fafb',
            },
            '& .MuiDataGrid-cell': {
              fontSize: '14px',
              borderBottom: '1px solid #E5E7EB',
            },
            '& .MuiDataGrid-cell:focus': {
              outline: 'none',
            },
          }}
        />
        </div>
      </div>

      {groupedExpenses.length === 0 && (
        <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
          <p className="text-gray-500 text-lg">No expenses found for {formatMonthDisplay(selectedMonth)}.</p>
        </div>
      )}
    </div>
  );
}

export default DashboardMoney;
