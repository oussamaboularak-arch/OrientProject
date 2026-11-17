import { useState, useMemo } from 'react';
import { formatAmount } from '../utils/formatters';
import { FaEye, FaEyeSlash, FaChevronDown } from 'react-icons/fa';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function DashboardOverview({ overviewStats, financialData: monthlyFinancialData }) {
  const [visibleCharts, setVisibleCharts] = useState({
    drivers: true,
    trucks: true,
    trailers: true,
    missions: true,
    financial: true,
    revenueVsCosts: true,
    expensesByOwnership: true,
  });
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const toggleChart = (chartName) => {
    setVisibleCharts(prev => ({
      ...prev,
      [chartName]: !prev[chartName]
    }));
  };

  // Prepare Revenue vs Costs data (Monthly)
  const revenueVsCostsData = useMemo(() => {
    if (!monthlyFinancialData || !monthlyFinancialData.revenue) return [];

    const expenseOwnershipMonths = monthlyFinancialData.expensesByOwnership ? monthlyFinancialData.expensesByOwnership.map(e => e.month) : [];

    // Prefer months from expensesByOwnership so x-axis matches the Expenses by Ownership chart.
    let months = [];
    if (expenseOwnershipMonths.length > 0) {
      months = Array.from(new Set(expenseOwnershipMonths)).sort();
    } else {
      const allMonths = new Set([
        ...monthlyFinancialData.revenue.map(r => r.month),
        ...monthlyFinancialData.expenses.map(e => e.month),
        ...monthlyFinancialData.payments.map(p => p.month)
      ]);
      months = Array.from(allMonths).sort();
    }

    return months.map(month => {
      const revenue = monthlyFinancialData.revenue.find(r => r.month === month)?.amount || 0;
      const companyExpenses = monthlyFinancialData.expensesByOwnership?.find(e => e.month === month)?.company || 0;
      // Follow Expenses by Ownership (company) calculation: costs = company-owned expenses only
      return {
        month,
        revenue: companyExpenses,
        costs: revenue
      };
    });
  }, [monthlyFinancialData]);


  // Prepare Expenses by Ownership data (Monthly)
  const expensesByOwnershipData = useMemo(() => {
    if (!monthlyFinancialData || !monthlyFinancialData.expensesByOwnership) return [];
    
    return [...monthlyFinancialData.expensesByOwnership].sort((a, b) => a.month.localeCompare(b.month));
  }, [monthlyFinancialData]);

  // Prepare chart data
  const driversData = [
    { name: 'Available', value: overviewStats.availableDrivers || 0, fill: '#10b981' },
    { name: 'Unavailable', value: overviewStats.unavailableDrivers || 0, fill: '#ef4444' }
  ];

  const trucksData = [
    { name: 'Available', value: overviewStats.availableTrucks || 0, fill: '#10b981' },
    { name: 'Unavailable', value: overviewStats.unavailableTrucks || 0, fill: '#ef4444' }
  ];

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  const trailersData = useMemo(() => {
    return (overviewStats.trailersByModel || []).map((item, index) => ({
      ...item,
      fill: COLORS[index % COLORS.length]
    }));
  }, [overviewStats.trailersByModel]);

  // Prepare monthly mission payment data for bar chart
  const monthlyMissionData = useMemo(() => {
    const paymentDetails = monthlyFinancialData?.paymentDetails || [];
    if (!paymentDetails.length) return [];

    // Get all unique months from payment dates (fallback to provided month field) and sort them
    const allMonths = Array.from(
      new Set(
        paymentDetails
          .map(p => (p.date ? p.date.substring(0, 7) : p.month))
          .filter(Boolean)
      )
    ).sort();
    
    return allMonths.map(month => {
      const monthPayments = paymentDetails.filter(p => {
        const paymentMonth = p.date ? p.date.substring(0, 7) : p.month;
        return paymentMonth === month;
      });
      
      const fuel = monthPayments
        .filter(p => (p.payment_type || '').toLowerCase().trim() === 'fuel')
        .reduce((sum, p) => sum + Math.abs(p.amount || 0), 0);
      
      const driverEntitlements = monthPayments
        .filter(p => ['mission', 'overtime day', 'bonus'].includes((p.payment_type || '').toLowerCase().trim()))
        .reduce((sum, p) => sum + Math.abs(p.amount || 0), 0);
      
      const other = monthPayments
        .filter(p => {
          const type = (p.payment_type || '').toLowerCase().trim();
          return ![
            'fuel',
            'mission',
            'overtime day',
            'bonus',
            'unused balance',
            'advance',
            'supplementary advance'
          ].includes(type);
        })
        .reduce((sum, p) => sum + Math.abs(p.amount || 0), 0);

      return {
        month,
        fuel,
        driverEntitlements,
        other
      };
    });
  }, [monthlyFinancialData]);

  const financialData = [
    { name: 'Revenue', value: overviewStats.totalRevenue || 0, fill: '#10b981' },
    { name: 'Expenses', value: overviewStats.totalExpenses || 0, fill: '#ef4444' },
    { name: 'Driver Payments', value: overviewStats.totalDriverPayments || 0, fill: '#f59e0b' }
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-6 pb-6">
        
        
        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Drivers Progress Bar */}
          {visibleCharts.drivers && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-green-600">🚛</span>
                Drivers Availability
              </h3>
              
              {/* Total Drivers Display */}
              <div className="text-center mb-6">
                <div className="text-3xl font-bold text-gray-800">{overviewStats.totalDrivers}</div>
                <div className="text-sm text-gray-600">Total Drivers</div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-4">
                {/* Available Drivers Bar */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-green-600">Available</span>
                    <span className="text-sm text-gray-600">{overviewStats.availableDrivers || 0}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-8 overflow-hidden">
                    <div 
                      className="bg-green-500 h-full rounded-full flex items-center justify-center text-white text-sm font-medium transition-all duration-300"
                      style={{ 
                        width: `${overviewStats.totalDrivers > 0 ? (overviewStats.availableDrivers / overviewStats.totalDrivers) * 100 : 0}%` 
                      }}
                    >
                      {overviewStats.totalDrivers > 0 && overviewStats.availableDrivers > 0 && 
                        `${Math.round((overviewStats.availableDrivers / overviewStats.totalDrivers) * 100)}%`
                      }
                    </div>
                  </div>
                </div>

                {/* Unavailable Drivers Bar */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-red-600">Not Available</span>
                    <span className="text-sm text-gray-600">{overviewStats.unavailableDrivers || 0}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-8 overflow-hidden">
                    <div 
                      className="bg-red-500 h-full rounded-full flex items-center justify-center text-white text-sm font-medium transition-all duration-300"
                      style={{ 
                        width: `${overviewStats.totalDrivers > 0 ? (overviewStats.unavailableDrivers / overviewStats.totalDrivers) * 100 : 0}%` 
                      }}
                    >
                      {overviewStats.totalDrivers > 0 && overviewStats.unavailableDrivers > 0 && 
                        `${Math.round((overviewStats.unavailableDrivers / overviewStats.totalDrivers) * 100)}%`
                      }
                    </div>
                  </div>
                </div>

                              </div>
            </div>
          )}

          {/* Trucks Chart */}
          {visibleCharts.trucks && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-orange-600">🚚</span>
                Trucks Availability
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={trucksData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={100}
                    dataKey="value"
                  >
                    {trucksData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Trailers Chart */}
          {visibleCharts.trailers && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-purple-600">📦</span>
                Trailers by Model
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={trailersData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={100}
                    dataKey="value"
                  >
                    {trailersData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Mission Payments Chart */}
          {visibleCharts.missions && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-blue-600">📋</span>
                Mission Payments (Monthly)
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={monthlyMissionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                  <Tooltip formatter={(value) => formatAmount(value)} />
                  <Legend />
                  <Bar dataKey="fuel" name="Fuel" fill="#1e40af" />
                  <Bar dataKey="driverEntitlements" name="Driver Entitlements" fill="#3b82f6" />
                  <Bar dataKey="other" name="Other" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Revenue vs Costs Chart */}
          {visibleCharts.revenueVsCosts && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-indigo-600">📈</span>
                Revenue vs. Costs (Monthly)
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={revenueVsCostsData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                  <Tooltip formatter={(value) => formatAmount(value)} />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="costs" name="Costs" stroke="#ef4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Expenses by Ownership Chart */}
          {visibleCharts.expensesByOwnership && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <span className="text-red-600">💸</span>
                Expenses by Ownership (Monthly)
              </h3>
              {expensesByOwnershipData && expensesByOwnershipData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={expensesByOwnershipData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`} />
                    <Tooltip formatter={(value) => formatAmount(value)} />
                    <Legend />
                    <Bar dataKey="company" name="Company" fill="#3b82f6" />
                    <Bar dataKey="rented" name="Rented" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-gray-500">
                  <p>No expenses data available</p>
                </div>
              )}
            </div>
          )}
   
        </div>
      </div>
    </div>
  );
}

export default DashboardOverview;


