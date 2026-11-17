import React, { useState, useMemo } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount } from '../utils/formatters';
import { FaCalendar, FaChevronDown, FaChevronLeft, FaChevronRight, FaDownload } from 'react-icons/fa';
import * as XLSX from 'xlsx';

function DashboardDrivers({ driversData = [], taskTrackings = [], driverPayments = [], missions = [] }) {
  // Get current month as default
  const getCurrentMonth = () => {
    try {
      const today = new Date();
      return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    } catch (error) {
      // Fallback to current date string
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

  // Calculate days worked and revenue for each driver based on filtered task trackings
  const driversWithDaysWorked = useMemo(() => {
    // Safety check: return empty array if driversData is not available
    if (!driversData || !Array.isArray(driversData)) {
      return [];
    }

    // Filter task trackings by selected month
    const filteredTrackings = (taskTrackings || []).filter(tracking => {
      if (!tracking || !tracking.date) return false;
      try {
        const trackingDate = new Date(tracking.date);
        if (isNaN(trackingDate.getTime())) return false;
        const trackingMonth = `${trackingDate.getFullYear()}-${String(trackingDate.getMonth() + 1).padStart(2, '0')}`;
        return trackingMonth === selectedMonth;
      } catch (error) {
        return false;
      }
    });

    // Calculate days worked per driver from weekly missions in selected month
    const driverDaysWorked = {};
    
    // Filter weekly missions that are in the selected month
    const filteredMissions = (missions || []).filter(mission => {
      if (!mission || !mission.start_date || !mission.driver_id) return false;
      
      try {
        const startDate = new Date(mission.start_date);
        const endDate = new Date(mission.end_date);
        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return false;
        
        // Check if mission overlaps with selected month
        const startMonth = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}`;
        const endMonth = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`;
        
        return startMonth === selectedMonth || endMonth === selectedMonth || 
               (startDate < new Date(selectedMonth + '-01') && endDate >= new Date(selectedMonth + '-01'));
      } catch (error) {
        return false;
      }
    });
    
    // Calculate days worked for each driver based on weekly missions
    filteredMissions.forEach(mission => {
      if (mission.driver_id && mission.start_date && mission.end_date) {
        const driverId = mission.driver_id;
        
        try {
          const startDate = new Date(mission.start_date);
          const endDate = new Date(mission.end_date);
          
          // Get the first and last day of the selected month
          const selectedYear = parseInt(selectedMonth.split('-')[0]);
          const selectedMonthNum = parseInt(selectedMonth.split('-')[1]) - 1; // JavaScript months are 0-indexed
          const monthStart = new Date(selectedYear, selectedMonthNum, 1);
          const monthEnd = new Date(selectedYear, selectedMonthNum + 1, 0); // Last day of month
          
          // Calculate the actual overlap between mission period and selected month
          const actualStart = startDate > monthStart ? startDate : monthStart;
          const actualEnd = endDate < monthEnd ? endDate : monthEnd;
          
          // Only count days if there's an overlap within the selected month
          if (actualStart <= actualEnd) {
            const daysWorked = Math.floor((actualEnd - actualStart) / (1000 * 60 * 60 * 24)) + 1;
            
            if (!driverDaysWorked[driverId]) {
              driverDaysWorked[driverId] = 0;
            }
            driverDaysWorked[driverId] += daysWorked;
          }
        } catch (error) {
          // Skip invalid missions
        }
      }
    });

    // Calculate reward from driver payments (only mission and overtime payment types)
    // Filter payments by selected month
    const filteredPayments = (driverPayments || []).filter(payment => {
      if (!payment || !payment.date) return false;
      try {
        const paymentDate = new Date(payment.date);
        if (isNaN(paymentDate.getTime())) return false;
        const paymentMonth = `${paymentDate.getFullYear()}-${String(paymentDate.getMonth() + 1).padStart(2, '0')}`;
        
        // Check if payment is in selected month and is mission or overtime day type
        // Case-insensitive exact match for payment_type
        const paymentType = (payment.payment_type || '').toLowerCase().trim();
        const isMissionOrOvertime = paymentType === 'mission' || paymentType === 'overtime day';
        return paymentMonth === selectedMonth && isMissionOrOvertime;
      } catch (error) {
        return false;
      }
    });

    // Calculate reward per driver
    const driverReward = {};
    filteredPayments.forEach(payment => {
      if (payment.driver_id) {
        const driverId = payment.driver_id;
        if (!driverReward[driverId]) {
          driverReward[driverId] = 0;
        }
        driverReward[driverId] += (parseFloat(payment.amount) || 0);
      }
    });

    // Calculate missions completed in the selected month
    // Count missions that were completed (ended) in the selected month
    const driverMissionsCompleted = {};
    (missions || []).forEach(mission => {
      if (!mission || mission.status !== 'Completed' || !mission.driver_id) return;
      
      try {
        // Check if mission end_date is in the selected month (mission is completed when it ends)
        if (mission.end_date) {
          const endDate = new Date(mission.end_date);
          if (!isNaN(endDate.getTime())) {
            const endMonth = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`;
            if (endMonth === selectedMonth) {
              const driverId = mission.driver_id;
              if (!driverMissionsCompleted[driverId]) {
                driverMissionsCompleted[driverId] = 0;
              }
              driverMissionsCompleted[driverId] += 1;
            }
          }
        }
      } catch (error) {
        // Skip invalid missions
      }
    });

    // Add days worked, filtered reward, and missions completed to drivers data
    return driversData.map(driver => ({
      ...driver,
      daysWorked: driverDaysWorked[driver.id] || 0,
      revenue: driverReward[driver.id] || 0, // Use reward from mission and overtime payments only
      missionsCompleted: driverMissionsCompleted[driver.id] || 0 // Missions completed in selected month
    }));
  }, [driversData, taskTrackings, driverPayments, missions, selectedMonth]);

  // Format month for display (e.g., "2024-01" -> "January 2024")
  const formatMonthDisplay = (monthKey) => {
    if (!monthKey) return '';
    try {
      const [year, month] = monthKey.split('-');
      if (!year || !month) return monthKey;
      const date = new Date(year, parseInt(month) - 1);
      if (isNaN(date.getTime())) return monthKey;
      return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    } catch (error) {
      return monthKey;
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

  // Export data to Excel
  const exportToExcel = () => {
    if (safeDriversData.length === 0) {
      alert('No data to export for the selected month.');
      return;
    }

    try {
      // Prepare export data - only include drivers with data for the selected month
      const exportData = safeDriversData
        .filter(driver => (driver.daysWorked || 0) > 0 || (driver.revenue || 0) > 0 || (driver.missionsCompleted || 0) > 0)
        .map(driver => ({
          'Driver Name': driver.name || 'Unknown',
          'License': driver.license || '',
          'Days Worked': driver.daysWorked || 0,
          'Reward (DZD)': Number((driver.revenue || 0).toFixed(2)),
          'Missions Completed': driver.missionsCompleted || 0
        }));

      if (exportData.length === 0) {
        alert('No driver data available for the selected month.');
        return;
      }

      // Add total row
      const totalRow = {
        'Driver Name': 'Total',
        'License': '',
        'Days Worked': exportData.reduce((sum, row) => sum + (row['Days Worked'] || 0), 0),
        'Reward (DZD)': Number(exportData.reduce((sum, row) => sum + (row['Reward (DZD)'] || 0), 0).toFixed(2)),
        'Missions Completed': exportData.reduce((sum, row) => sum + (row['Missions Completed'] || 0), 0)
      };
      exportData.push(totalRow);

      // Create worksheet
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Create workbook
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Drivers');

      // Generate filename with month
      const monthDisplay = formatMonthDisplay(selectedMonth).replace(/\s+/g, '_');
      const fileName = `Drivers_Performance_${monthDisplay}.xlsx`;

      // Save file
      XLSX.writeFile(wb, fileName);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const driverColumns = [
    { field: 'name', headerName: 'Driver Name', minWidth: 200, flex: 1.5 },
    { field: 'license', headerName: 'License', minWidth: 150, flex: 1 },
    { 
      field: 'daysWorked', 
      headerName: 'Days Worked', 
      minWidth: 150,
      flex: 1,
      align: 'right',
      renderCell: (params) => (
        <span className="font-semibold text-blue-600">
          {params.value || 0} {params.value === 1 ? 'day' : 'days'}
        </span>
      )
    },
    { 
      field: 'revenue', 
      headerName: 'Reward', 
      minWidth: 180,
      flex: 1.2,
      align: 'right',
      renderCell: (params) => formatAmount(params.value)
    }
  ];

  // Ensure we have valid data
  const safeDriversData = Array.isArray(driversWithDaysWorked) ? driversWithDaysWorked : [];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-gray-800 text-xl font-semibold">Driver Performance & Statistics</h2>
          
          {/* Month Filter and Export */}
          <div className="flex items-center gap-3">
            {/* Month Filter */}
            <div className="relative">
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
              onClick={exportToExcel}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors"
              title={`Export driver performance for ${formatMonthDisplay(selectedMonth)}`}
            >
              <FaDownload />
              <span className="text-sm font-medium">Export</span>
            </button>
          </div>
        </div>
        
        <div style={{ width: '100%', height: 'calc(100vh - 320px)' }}>
          <DataGrid
            rows={safeDriversData}
            columns={driverColumns}
            pageSize={100}
            disableSelectionOnClick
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
              '& .MuiDataGrid-row': {
                cursor: 'default',
                transition: 'background-color 0.2s ease',
              },
              '& .MuiDataGrid-footerContainer': {
                color: '#D1D5DB',
                backgroundColor: '#F4F4F4',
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

      {safeDriversData.length === 0 && (
        <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
          <p className="text-gray-500 text-lg">No driver data found for {formatMonthDisplay(selectedMonth)}.</p>
        </div>
      )}
    </div>
  );
}

export default DashboardDrivers;


