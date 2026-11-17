import React, { useState, useMemo, useRef, useEffect } from 'react';
import { DataGrid } from '@mui/x-data-grid';
import { formatAmount } from '../utils/formatters';
import { FaCalendar, FaChevronDown, FaChevronLeft, FaChevronRight, FaDownload } from 'react-icons/fa';
import * as XLSX from 'xlsx';

function DashboardTrucks({ trucksData, taskTrackings = [], transportExpenses = [], operatingExpenses = [], expenseTypes = [], missions = [], driverPayments = [] }) {
  // Get current month as default
  const getCurrentMonth = () => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  };

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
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

  // Aggregate truck performance from Shipment Tracking (TransportExpenses) by selected month
  const monthlyTruckPerformance = useMemo(() => {
    if (!transportExpenses || !Array.isArray(transportExpenses)) {
      return [];
    }

    // Filter shipments by selected month
    const filteredShipments = transportExpenses.filter(shipment => {
      if (!shipment.date) return false;
      try {
        // TransportExpenses date is stored as YYYY-MM-DD string
        const shipmentMonth = shipment.date.substring(0, 7); // Extract YYYY-MM
        return shipmentMonth === selectedMonth;
      } catch (error) {
        return false;
      }
    });

    // Group by truck
    const truckMap = new Map();
    
    filteredShipments.forEach(shipment => {
      const truckId = shipment.truck_id;
      if (!truckId) return;

      if (!truckMap.has(truckId)) {
        truckMap.set(truckId, {
          id: truckId,
          truck_number: shipment.truck_number || 'Unknown',
          totalWeight: 0,
          totalAmount: 0,
          shipmentCount: 0
        });
      }

      const stats = truckMap.get(truckId);
      stats.totalWeight += parseFloat(shipment.weight) || 0;
      // TransportExpenses stores the pre-calculated amount (weight × price)
      stats.totalAmount += parseFloat(shipment.amount) || 0;
      stats.shipmentCount += 1;
    });

    return Array.from(truckMap.values()).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [transportExpenses, selectedMonth]);

  // Build a set of expense type names that belong to the "Direct costs" category
  const directCostTypes = useMemo(() => {
    const types = new Set();
    if (Array.isArray(expenseTypes)) {
      expenseTypes.forEach(et => {
        if ((et.category || '').toLowerCase() === 'direct costs') {
          types.add(et.expense_type);
        }
      });
    }
    return types;
  }, [expenseTypes]);

  // Compute costs per truck for the selected month
  const truckCostsMap = useMemo(() => {
    const costsMap = new Map();

    // 1. Sum operating expenses by truck for the selected month
    if (Array.isArray(operatingExpenses)) {
      operatingExpenses.forEach(oe => {
        if (!oe.truck_id || !oe.date) return;
        const oeMonth = oe.date.substring(0, 7);
        if (oeMonth !== selectedMonth) return;

        const current = costsMap.get(oe.truck_id) || 0;
        costsMap.set(oe.truck_id, current + (parseFloat(oe.amount) || 0));
      });
    }

    // 2. Sum driver payments (Direct costs category) from weekly missions of each truck in the selected month
    if (Array.isArray(missions) && Array.isArray(driverPayments)) {
      // Build a map of weekly mission id -> truck_id for missions that overlap the selected month
      const missionTruckMap = new Map();
      missions.forEach(m => {
        if (!m.truck_id || !m.start_date) return;
        const missionMonth = m.start_date.substring(0, 7);
        if (missionMonth === selectedMonth) {
          missionTruckMap.set(m.id, m.truck_id);
        }
      });

      // Sum payments whose payment_type is in Direct costs and whose mission belongs to the selected month
      driverPayments.forEach(dp => {
        const truckId = missionTruckMap.get(dp.weeklymissions_id);
        if (!truckId) return;
        if (!directCostTypes.has(dp.payment_type)) return;

        const current = costsMap.get(truckId) || 0;
        costsMap.set(truckId, current + (parseFloat(dp.amount) || 0));
      });
    }

    return costsMap;
  }, [operatingExpenses, missions, driverPayments, directCostTypes, selectedMonth]);

  // Compute fuel per truck for the selected month
  const truckFuelMap = useMemo(() => {
    const fuelMap = new Map();

    if (Array.isArray(missions) && Array.isArray(driverPayments)) {
      // Build a map of weekly mission id -> truck_id for missions in the selected month
      const missionTruckMap = new Map();
      missions.forEach(m => {
        if (!m.truck_id || !m.start_date) return;
        const missionMonth = m.start_date.substring(0, 7);
        if (missionMonth === selectedMonth) {
          missionTruckMap.set(m.id, m.truck_id);
        }
      });

      // Sum payments with payment_type 'Fuel'
      driverPayments.forEach(dp => {
        const truckId = missionTruckMap.get(dp.weeklymissions_id);
        if (!truckId) return;
        if ((dp.payment_type || '').toLowerCase() !== 'fuel') return;

        const current = fuelMap.get(truckId) || 0;
        fuelMap.set(truckId, current + (parseFloat(dp.amount) || 0));
      });
    }

    return fuelMap;
  }, [missions, driverPayments, selectedMonth]);

  // Merge costs and fuel into performance rows
  const monthlyTruckPerformanceWithCosts = useMemo(() => {
    return monthlyTruckPerformance.map(row => ({
      ...row,
      costs: truckCostsMap.get(row.id) || 0,
      fuel: truckFuelMap.get(row.id) || 0
    }));
  }, [monthlyTruckPerformance, truckCostsMap, truckFuelMap]);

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

  const navigateYear = (direction) => {
    setCalendarYear(prev => prev + direction);
  };

  const handleMonthSelect = (monthValue) => {
    setSelectedMonth(monthValue);
    setShowCalendar(false);
  };

  const exportToExcel = () => {
    const data = monthlyTruckPerformanceWithCosts.map(row => ({
      'Truck Number': row.truck_number,
      'Total Weight (Tons)': Number(row.totalWeight.toFixed(3)),
      'Total Amount (DZD)': Number(row.totalAmount.toFixed(2)),
      'Costs (DZD)': Number(row.costs.toFixed(2)),
      'Fuel (DZD)': Number(row.fuel.toFixed(2)),
      'Shipment Count': row.shipmentCount
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Truck Performance');
    
    // Auto-size columns
    const colWidths = [
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 15 }
    ];
    ws['!cols'] = colWidths;

    XLSX.writeFile(wb, `Truck_Performance_${selectedMonth}.xlsx`);
  };

  const columns = [
    { field: 'truck_number', headerName: 'Truck Number', width: 200 },
    { 
      field: 'totalWeight', 
      headerName: 'Total Weight', 
      width: 150,
      renderCell: (params) => (
        <span className="font-medium">
          {params.value.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} T
        </span>
      )
    },
    { 
      field: 'totalAmount', 
      headerName: 'Total Amount', 
      width: 180,
      renderCell: (params) => (
        <span className="font-semibold text-green-600">
          {formatAmount(params.value)}
        </span>
      )
    },
    { 
      field: 'costs', 
      headerName: 'Costs', 
      width: 180,
      renderCell: (params) => (
        <span className="font-semibold text-red-600">
          {formatAmount(params.value)}
        </span>
      )
    },
    { 
      field: 'fuel', 
      headerName: 'Fuel', 
      width: 160,
      renderCell: (params) => (
        <span className="font-semibold text-blue-600">
          {formatAmount(params.value)}
        </span>
      )
    },
    { field: 'shipmentCount', headerName: 'Shipment Count', width: 150 }
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-gray-800 text-xl font-semibold">Monthly Truck Performance</h2>
          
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
                  className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  <span className="text-gray-700">{formatMonthDisplay(selectedMonth)}</span>
                  <FaChevronDown className={`text-gray-500 transition-transform ${showCalendar ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {showCalendar && (
                <div className="absolute top-full right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-50 w-80">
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
              disabled={monthlyTruckPerformanceWithCosts.length === 0}
              className={`flex items-center gap-2 px-3 py-2 rounded-md transition-colors ${
                monthlyTruckPerformanceWithCosts.length === 0
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              <FaDownload />
              <span className="text-sm font-medium">Export</span>
            </button>
          </div>
        </div>

        <div style={{ width: '100%', height: 'calc(100vh - 320px)' }}>
          <DataGrid
            rows={monthlyTruckPerformanceWithCosts}
            columns={columns}
            pageSize={100}
            rowsPerPageOptions={[100]}
            disableSelectionOnClick
            sx={{
              '& .MuiDataGrid-root': {
                backgroundColor: '#FDFDFD',
                border: 'none',
              },
              '& .MuiDataGrid-columnHeaders': {
                backgroundColor: '#F4F4F4',
                borderBottom: '2px solid #9CA3AF',
                fontSize: '14px',
                fontWeight: '600',
                color: '#374151',
              },
              '& .MuiDataGrid-cell:focus': {
                outline: 'none',
              },
              '& .MuiDataGrid-row:hover': {
                backgroundColor: '#f9fafb',
              },
            }}
          />
        </div>
      </div>

      {monthlyTruckPerformanceWithCosts.length === 0 && (
        <div className="text-center py-12 bg-white border border-gray-200 rounded-lg">
          <p className="text-gray-500 text-lg">No truck activity found for {formatMonthDisplay(selectedMonth)}.</p>
        </div>
      )}
    </div>
  );
}

export default DashboardTrucks;


