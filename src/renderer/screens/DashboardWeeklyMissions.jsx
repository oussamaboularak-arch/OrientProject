import React, { useState, useEffect, useMemo } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { FaRoute, FaCalendar, FaFilter, FaDownload, FaTimes } from 'react-icons/fa';
import { getWeeklyMissions } from '../models/WeeklyMission';
import { formatAmount } from '../utils/formatters';
import * as XLSX from 'xlsx';
import { createPortal } from 'react-dom';

function DashboardWeeklyMissions() {
  const [weeklyMissions, setWeeklyMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    selectedDriver: '',
    startDate: '',
    endDate: ''
  });
  const [driverSearchTerm, setDriverSearchTerm] = useState('');
  const [showDriverDropdown, setShowDriverDropdown] = useState(false);
  const [filteredDrivers, setFilteredDrivers] = useState([]);
  const [showFilterModal, setShowFilterModal] = useState(false);

  useEffect(() => {
    loadWeeklyMissions();
  }, []);

  const loadWeeklyMissions = async () => {
    setLoading(true);
    try {
      const [missions, paymentsResult] = await Promise.all([
        getWeeklyMissions(),
        window.electronAPI.getAllDriverPayments()
      ]);
      
      const allPayments = paymentsResult.success ? paymentsResult.data : [];
      
      // Process missions data with calculations
      const processedMissions = missions.map(mission => {
        // Calculate reward from payments (mission + bonus + overtime day payment types)
        // Filter payments for this weekly mission
        const missionPayments = allPayments.filter(payment => 
          payment.weeklymissions_id === mission.id
        );
        
        // Filter payments by type: "mission", "bonus", or "overtime day" (case-insensitive)
        const rewardPayments = missionPayments.filter(payment => {
          const paymentType = (payment.payment_type || '').toLowerCase().trim();
          return paymentType === 'mission' || paymentType === 'bonus' || paymentType === 'overtime day';
        });
        
        // Sum the amounts for reward
        const totalReward = rewardPayments.reduce((sum, payment) => {
          return sum + (parseFloat(payment.amount) || 0);
        }, 0);
        
        // Calculate fuel from payments with type "fuel" (case-insensitive)
        const fuelPayments = missionPayments.filter(payment => {
          const paymentType = (payment.payment_type || '').toLowerCase().trim();
          return paymentType === 'fuel';
        });
        
        // Sum the fuel payment amounts
        const totalFuel = fuelPayments.reduce((sum, payment) => {
          return sum + (parseFloat(payment.amount) || 0);
        }, 0);
        
        // Use meillage from mission (same as Mileage in weekly mission screen)
        const mileage = mission.meillage || 0;
        
        // Calculate fuel average (same formula as driver page)
        let fuelAverage = 0;
        if (totalFuel > 0 && mileage > 0) {
          fuelAverage = (1 - (mileage / totalFuel) * 10) * 100;
          fuelAverage = fuelAverage > 0 ? parseFloat(fuelAverage.toFixed(2)) : 0;
        }

        return {
          id: mission.id,
          dateStart: mission.start_date,
          dateEnd: mission.end_date,
          driver: mission.driver_name || 'N/A',
          truck: mission.truck_number || 'N/A',
          fuelAverage: fuelAverage,
          reward: totalReward,
          totalDistance: mileage,
          fuel: totalFuel
        };
      });

      // Sort by date start DESC, then date end DESC, then ID (newest first)
      const sortedMissions = processedMissions.sort((a, b) => {
        const aStartDate = a.dateStart ? new Date(a.dateStart) : new Date(0);
        const bStartDate = b.dateStart ? new Date(b.dateStart) : new Date(0);
        
        if (aStartDate.getTime() !== bStartDate.getTime()) {
          return bStartDate.getTime() - aStartDate.getTime();
        }
        
        const aEndDate = a.dateEnd ? new Date(a.dateEnd) : new Date(0);
        const bEndDate = b.dateEnd ? new Date(b.dateEnd) : new Date(0);
        
        if (aEndDate.getTime() !== bEndDate.getTime()) {
          return bEndDate.getTime() - aEndDate.getTime();
        }
        
        return b.id - a.id;
      });

      setWeeklyMissions(sortedMissions);
    } catch (error) {
      console.error('Error loading weekly missions:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString();
  };

  // Get unique list of drivers from weekly missions
  const uniqueDrivers = useMemo(() => {
    const drivers = new Set();
    weeklyMissions.forEach(mission => {
      if (mission.driver && mission.driver !== 'N/A') {
        drivers.add(mission.driver);
      }
    });
    return Array.from(drivers).sort();
  }, [weeklyMissions]);

  // Filter missions based on current filters
  // Filter by missions that STARTED within the date range
  const filteredMissions = useMemo(() => {
    let filtered = [...weeklyMissions];

    // Filter by driver
    if (filters.selectedDriver) {
      filtered = filtered.filter(mission => mission.driver === filters.selectedDriver);
    }

    // Filter by start date range - missions that STARTED within the range
    if (filters.startDate || filters.endDate) {
      filtered = filtered.filter(mission => {
        if (!mission.dateStart) return false;
        
        const missionStartDate = new Date(mission.dateStart);
        // Set time to start of day for comparison
        missionStartDate.setHours(0, 0, 0, 0);
        
        let passesStartFilter = true;
        let passesEndFilter = true;
        
        // Check if mission start date is >= filter start date
        if (filters.startDate) {
          const filterStartDate = new Date(filters.startDate);
          filterStartDate.setHours(0, 0, 0, 0);
          passesStartFilter = missionStartDate >= filterStartDate;
        }
        
        // Check if mission start date is <= filter end date
        if (filters.endDate) {
          const filterEndDate = new Date(filters.endDate);
          filterEndDate.setHours(23, 59, 59, 999);
          passesEndFilter = missionStartDate <= filterEndDate;
        }
        
        return passesStartFilter && passesEndFilter;
      });
    }

    return filtered;
  }, [weeklyMissions, filters]);

  // Handle driver search input
  const handleDriverInputChange = (e) => {
    const value = e.target.value;
    setDriverSearchTerm(value);
    setFilters(prev => ({ ...prev, selectedDriver: '' }));
    
    if (value) {
      const filtered = uniqueDrivers.filter(driver =>
        driver.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredDrivers(filtered);
      setShowDriverDropdown(true);
    } else {
      setFilteredDrivers([]);
      setShowDriverDropdown(false);
    }
  };

  const handleDriverInputFocus = () => {
    setShowDriverDropdown(true);
    if (!driverSearchTerm) {
      setFilteredDrivers(uniqueDrivers);
    }
  };

  const handleDriverInputBlur = () => {
    setTimeout(() => {
      setShowDriverDropdown(false);
    }, 200);
  };

  const handleDriverSelect = (driver) => {
    setFilters(prev => ({ ...prev, selectedDriver: driver }));
    setDriverSearchTerm(driver);
    setShowDriverDropdown(false);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      selectedDriver: '',
      startDate: '',
      endDate: ''
    });
    setDriverSearchTerm('');
    setShowDriverDropdown(false);
  };

  // Export data to Excel - exports currently visible (filtered) table
  const exportToExcel = () => {
    if (filteredMissions.length === 0) {
      alert('No data to export. Please adjust your filters.');
      return;
    }

    try {
      // Prepare export data
      const exportData = filteredMissions.map(mission => ({
        'Start Date': mission.dateStart ? formatDate(mission.dateStart) : '',
        'End Date': mission.dateEnd ? formatDate(mission.dateEnd) : '',
        'Driver': mission.driver || 'N/A',
        'Truck': mission.truck || 'N/A',
        'Fuel Average': Number((mission.fuelAverage || 0).toFixed(2)),
        'Reward (DZD)': Number((mission.reward || 0).toFixed(2)),
        'Total Distance (km)': mission.totalDistance || 0,
        'Fuel (DZD)': Number((mission.fuel || 0).toFixed(2))
      }));

      // Add total row
      const totalRow = {
        'Start Date': '',
        'End Date': '',
        'Driver': '',
        'Truck': '',
        'Fuel Average': '',
        'Reward (DZD)': Number(exportData.reduce((sum, row) => sum + (row['Reward (DZD)'] || 0), 0).toFixed(2)),
        'Total Distance (km)': exportData.reduce((sum, row) => sum + (row['Total Distance (km)'] || 0), 0),
        'Fuel (DZD)': Number(exportData.reduce((sum, row) => sum + (row['Fuel (DZD)'] || 0), 0).toFixed(2))
      };
      exportData.push(totalRow);

      // Create worksheet
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Create workbook
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Weekly Missions');

      // Generate filename based on active filters
      let fileName = 'Weekly_Missions';
      if (filters.selectedDriver) {
        const driverName = filters.selectedDriver.replace(/\s+/g, '_');
        fileName += `_${driverName}`;
      }
      if (filters.startDate) {
        const startDate = new Date(filters.startDate).toISOString().split('T')[0];
        fileName += `_from_${startDate}`;
      }
      if (filters.endDate) {
        const endDate = new Date(filters.endDate).toISOString().split('T')[0];
        fileName += `_to_${endDate}`;
      }
      fileName += '.xlsx';

      // Save file
      XLSX.writeFile(wb, fileName);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error exporting to Excel. Please try again.');
    }
  };

  const columns = [
    {
      field: 'dateStart',
      headerName: 'Date Start',
      width: 120,
      valueGetter: (value, row) => formatDate(row.dateStart),
    },
    {
      field: 'dateEnd',
      headerName: 'Date End',
      width: 120,
      valueGetter: (value, row) => formatDate(row.dateEnd),
    },
    {
      field: 'driver',
      headerName: 'Driver',
      minWidth: 160,
      flex: 1,
      valueGetter: (value, row) => row.driver,
    },
    {
      field: 'truck',
      headerName: 'Truck',
      minWidth: 120,
      flex: 0.8,
      valueGetter: (value, row) => row.truck,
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
        const color = fuelAvg > 44.99 ? 'text-red-600' : fuelAvg > 39.99 ? 'text-yellow-600' : 'text-green-600';
        return (
          <span className={`inline-block px-3 py-1 rounded-xl text-sm font-semibold ${color}`}>
            {fuelAvg.toFixed(2)}
          </span>
        );
      },
    },
    {
      field: 'reward',
      headerName: 'Reward',
      width: 120,
      align: 'right',
      renderCell: (params) => (
        <span className="font-semibold text-green-600">
          {formatAmount(params.value)}
        </span>
      ),
    },
    {
      field: 'totalDistance',
      headerName: 'Total Distance',
      width: 140,
      align: 'right',
      renderCell: (params) => (
        <span>{params.value.toLocaleString()} km</span>
      ),
    },
    {
      field: 'fuel',
      headerName: 'Fuel',
      width: 100,
      align: 'right',
      renderCell: (params) => (
        <span className="text-blue-600">{formatAmount(params.value)}</span>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
        <span className="ml-3 text-gray-600">Loading weekly missions...</span>
      </div>
    );
  }

  if (weeklyMissions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 text-lg">No weekly missions found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-gray-800 text-xl font-semibold">Weekly Missions Overview</h2>
                {/* Filter Summary */}
                {(filters.selectedDriver || filters.startDate || filters.endDate) && (
                  <div className="text-sm text-gray-600 mt-1">
                    Showing {filteredMissions.length} of {weeklyMissions.length} missions
                    {filters.selectedDriver && ` • Driver: ${filters.selectedDriver}`}
                    {filters.startDate && ` • From: ${formatDate(filters.startDate)}`}
                    {filters.endDate && ` • To: ${formatDate(filters.endDate)}`}
                  </div>
                )}
              </div>
              
              {/* Filter and Export */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowFilterModal(true)}
                  className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                >
                  <FaFilter />
                  <span className="text-sm font-medium">Filter</span>
                </button>
                <button
                  onClick={exportToExcel}
                  disabled={filteredMissions.length === 0}
                  className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                  title="Export currently visible missions"
                >
                  <FaDownload />
                  <span className="text-sm font-medium">Export</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        
        <div style={{ width: '100%', height: 'calc(100vh - 320px)' }}>
          <DataGrid
            rows={filteredMissions}
            columns={columns}
            loading={loading}
            disableRowSelectionOnClick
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
               '& .MuiDataGrid-footerContainer': {
                        color: '#D1D5DB',
                        backgroundColor: '#F4F4F4',
                      },
              '& .MuiDataGrid-columnHeader': {
                backgroundColor: '#F4F4F4',
                '&:focus': {
                  outline: 'none',
                },
              },
              '& .MuiDataGrid-row': {
                cursor: 'pointer',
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

      {filteredMissions.length === 0 && weeklyMissions.length > 0 && (
        <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
          <p className="text-gray-500 text-lg">No missions found matching your filters.</p>
        </div>
      )}

      {/* Filter Modal */}
      {showFilterModal && createPortal(
        <>
          {/* Backdrop overlay */}
          <div 
            className="fixed inset-0 bg-black/50 z-[9998] backdrop-blur-sm"
            onClick={() => setShowFilterModal(false)}
          />
          {/* Modal */}
          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] bg-white rounded-lg shadow-xl border border-gray-200 z-[9999] max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-800">Filter Weekly Missions</h2>
                <button
                  onClick={() => setShowFilterModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <FaTimes className="text-xl" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[60vh]">
              <div className="space-y-6">
                {/* Driver Filter - Searchable */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Driver
                  </label>
                  <input
                    type="text"
                    value={driverSearchTerm}
                    onChange={handleDriverInputChange}
                    onFocus={handleDriverInputFocus}
                    onBlur={handleDriverInputBlur}
                    placeholder="Search driver..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  {showDriverDropdown && (
                    <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-lg border border-gray-200 overflow-auto">
                      {filteredDrivers.length > 0 ? (
                        filteredDrivers.map((driver) => (
                          <div
                            key={driver}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleDriverSelect(driver);
                            }}
                            className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer"
                          >
                            {driver}
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-2 text-sm text-gray-500">No drivers found</div>
                      )}
                    </div>
                  )}
                  {filters.selectedDriver && (
                    <button
                      onClick={() => {
                        setFilters(prev => ({ ...prev, selectedDriver: '' }));
                        setDriverSearchTerm('');
                      }}
                      className="absolute right-2 top-8 text-gray-400 hover:text-gray-600"
                      title="Clear driver filter"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Start Date Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => handleFilterChange('startDate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* End Date Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => handleFilterChange('endDate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-between">
              <button
                onClick={clearFilters}
                className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Clear Filters
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowFilterModal(false)}
                  className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => setShowFilterModal(false)}
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

export default DashboardWeeklyMissions;
