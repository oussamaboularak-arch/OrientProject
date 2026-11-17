import React, { useState, useEffect, useMemo } from 'react';

function WeeklyTaskTrackingReportModal({ isOpen, onClose, reportType = 'global' }) {
  const [weeklyMissions, setWeeklyMissions] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [driverQuery, setDriverQuery] = useState('');
  const [selectedDriver, setSelectedDriver] = useState('');
  const [truckQuery, setTruckQuery] = useState('');
  const [selectedTruck, setSelectedTruck] = useState('');
  const [showDriverDropdown, setShowDriverDropdown] = useState(false);
  const [showTruckDropdown, setShowTruckDropdown] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setLoadingData(true);
      setError(null);

      try {
        const [missionsResult, paymentsResult] = await Promise.all([
          window.electronAPI.getWeeklyMissions(),
          window.electronAPI.getAllDriverPayments(),
        ]);

        if (!missionsResult?.success) {
          throw new Error(missionsResult?.error || 'Failed to load weekly missions');
        }

        const missions = missionsResult.data || [];
        const allPayments = paymentsResult?.success ? paymentsResult.data : [];

        const processedMissions = (missions || []).map((mission) => {
          const missionPayments = allPayments.filter(
            (payment) => payment.weeklymissions_id === mission.id
          );

          const rewardPayments = missionPayments.filter((payment) => {
            const paymentType = (payment.payment_type || '').toLowerCase().trim();
            return (
              paymentType === 'mission' ||
              paymentType === 'bonus' ||
              paymentType === 'overtime day'
            );
          });

          const totalReward = rewardPayments.reduce(
            (sum, payment) => sum + (parseFloat(payment.amount) || 0),
            0
          );

          const fuelPayments = missionPayments.filter((payment) => {
            const paymentType = (payment.payment_type || '').toLowerCase().trim();
            return paymentType === 'fuel';
          });

          const totalFuel = fuelPayments.reduce(
            (sum, payment) => sum + (parseFloat(payment.amount) || 0),
            0
          );

          const mileage = mission.meillage || 0;
          let fuelAverage = 0;
          if (totalFuel > 0 && mileage > 0) {
            fuelAverage = (1 - (mileage / totalFuel) * 10) * 100;
            fuelAverage = fuelAverage > 0 ? parseFloat(fuelAverage.toFixed(2)) : 0;
          }

          return {
            ...mission,
            fuelAverage,
            reward: totalReward,
            totalDistance: mileage,
            fuel: totalFuel,
          };
        });

        setWeeklyMissions(processedMissions);
      } catch (loadError) {
        console.error('Failed to load weekly missions:', loadError);
        setError('Unable to load weekly missions. Please try again.');
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setStartDate('');
      setEndDate('');
      setDriverQuery('');
      setSelectedDriver('');
      setTruckQuery('');
      setSelectedTruck('');
      setError(null);
      setShowDriverDropdown(false);
      setShowTruckDropdown(false);
      setWeeklyMissions([]);
    }
  }, [isOpen]);

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString();
  };

  const uniqueDrivers = useMemo(() => {
    const drivers = new Set();
    weeklyMissions.forEach((mission) => {
      const driverName = mission.driver_name || mission.driver || '';
      if (driverName.trim()) drivers.add(driverName.trim());
    });
    return Array.from(drivers).sort();
  }, [weeklyMissions]);

  const uniqueTrucks = useMemo(() => {
    const trucks = new Set();
    weeklyMissions.forEach((mission) => {
      const truckName = mission.truck_number || mission.truck || '';
      if (truckName.trim()) trucks.add(truckName.trim());
    });
    return Array.from(trucks).sort();
  }, [weeklyMissions]);

  const filteredDrivers = useMemo(() => {
    const query = driverQuery.trim().toLowerCase();
    if (!query) return uniqueDrivers;
    return uniqueDrivers.filter((driver) => driver.toLowerCase().includes(query));
  }, [uniqueDrivers, driverQuery]);

  const filteredTrucks = useMemo(() => {
    const query = truckQuery.trim().toLowerCase();
    if (!query) return uniqueTrucks;
    return uniqueTrucks.filter((truck) => truck.toLowerCase().includes(query));
  }, [uniqueTrucks, truckQuery]);

  const handleDriverSelect = (driver) => {
    setSelectedDriver(driver);
    setDriverQuery(driver);
    setShowDriverDropdown(false);
  };

  const handleTruckSelect = (truck) => {
    setSelectedTruck(truck);
    setTruckQuery(truck);
    setShowTruckDropdown(false);
  };

  const handleDriverQueryChange = (value) => {
    setDriverQuery(value);
    if (selectedDriver && value !== selectedDriver) setSelectedDriver('');
    setShowDriverDropdown(Boolean(value));
  };

  const handleTruckQueryChange = (value) => {
    setTruckQuery(value);
    if (selectedTruck && value !== selectedTruck) setSelectedTruck('');
    setShowTruckDropdown(Boolean(value));
  };

  const handleDriverInputFocus = () => {
    setShowDriverDropdown(true);
  };

  const handleTruckInputFocus = () => {
    setShowTruckDropdown(true);
  };

  const handleDriverInputBlur = () => {
    setTimeout(() => setShowDriverDropdown(false), 200);
  };

  const handleTruckInputBlur = () => {
    setTimeout(() => setShowTruckDropdown(false), 200);
  };

  const filterDriverLabel = selectedDriver || driverQuery || 'All';
  const filterTruckLabel = selectedTruck || truckQuery || 'All';

  const filteredMissions = useMemo(() => {
    const queryDriver = driverQuery.trim().toLowerCase();
    const queryTruck = truckQuery.trim().toLowerCase();

    return weeklyMissions.filter((mission) => {
      const missionStart = mission.start_date || mission.dateStart || '';
      if (startDate && missionStart < startDate) return false;
      if (endDate && missionStart > endDate) return false;

      const driverName = String(mission.driver_name || mission.driver || '').trim();
      if (selectedDriver) {
        if (driverName !== selectedDriver) return false;
      } else if (queryDriver) {
        if (!driverName.toLowerCase().includes(queryDriver)) return false;
      }

      const truckName = String(mission.truck_number || mission.truck || '').trim();
      if (selectedTruck) {
        if (truckName !== selectedTruck) return false;
      } else if (queryTruck) {
        if (!truckName.toLowerCase().includes(queryTruck)) return false;
      }

      return true;
    });
  }, [weeklyMissions, startDate, endDate, selectedDriver, selectedTruck, driverQuery, truckQuery]);

  const exportDisabled = filteredMissions.length === 0;

  const downloadXLS = () => {
    if (filteredMissions.length === 0) {
      alert('No missions found to export. Adjust your filters and try again.');
      return;
    }

    const headers = [
      'Mission',
      'Driver',
      'Truck',
      'Start',
      'End',
      'Reward',
      'Mileage',
      'Fuel',
    ];

    const rows = filteredMissions.map((mission) => [
      mission.id || '',
      mission.driver_name || mission.driver || '',
      mission.truck_number || mission.truck || '',
      mission.start_date || '',
      mission.end_date || '',
      mission.reward != null ? mission.reward : '',
      mission.totalDistance != null ? mission.totalDistance : '',
      mission.fuel != null ? mission.fuel : '',
    ]);

    const content = [headers, ...rows].map((row) => row.join('\t')).join('\r\n');
    const blob = new Blob([content], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `weekly-missions-${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };
  const formatNumber = (num) => {
    if (num == null || num === '') return '';
    const parsed = parseFloat(num);
    if (isNaN(parsed)) return num;
    const parts = parsed.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',');
  };

  const downloadPDF = async () => {
    if (filteredMissions.length === 0) {
      alert('No missions found to export. Adjust your filters and try again.');
      return;
    }

    try {
      const jsPDFModule = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');
      const { jsPDF } = jsPDFModule;
      const autoTable = autoTableModule.default || autoTableModule;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const margin = 40;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      const title = reportType === 'reward' ? 'Weekly Mission - Reward Report' : 'Weekly Mission OverView';
      doc.text(title, margin, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`Filtered by: ${driverQuery || 'All drivers'} | ${truckQuery || 'All trucks'}`, margin, 70);
      doc.text(`Date range: ${startDate || 'All'} – ${endDate || 'All'}`, margin, 84);
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleString()} | Total rows: ${filteredMissions.length}`, margin, 98);

      let columns;
      if (reportType === 'reward') {
        // Reward report with only 5 columns
        columns = [
          { header: 'Driver', dataKey: 'driver' },
          { header: 'Truck', dataKey: 'truck' },
          { header: 'Start', dataKey: 'dateStart' },
          { header: 'End', dataKey: 'dateEnd' },
          { header: 'Reward', dataKey: 'reward' },
        ];
      } else {
        // Global report with all columns
        columns = [
          { header: 'Mission #', dataKey: 'missionNumber' },
          { header: 'Driver', dataKey: 'driver' },
          { header: 'Truck', dataKey: 'truck' },
          { header: 'Start', dataKey: 'dateStart' },
          { header: 'End', dataKey: 'dateEnd' },
          { header: 'Reward', dataKey: 'reward' },
          { header: 'Mileage', dataKey: 'totalDistance' },
          { header: 'Fuel', dataKey: 'fuel' },
        ];
      }

      const rows = filteredMissions.map((mission) => ({
        missionNumber: mission.id || '',
        dateStart: mission.start_date ? formatDate(mission.start_date) : '',
        dateEnd: mission.end_date ? formatDate(mission.end_date) : '',
        driver: mission.driver_name || mission.driver || '',
        truck: mission.truck_number || mission.truck || '',
        reward: formatNumber(mission.reward),
        totalDistance: formatNumber(mission.totalDistance),
        fuel: formatNumber(mission.fuel),
      }));

      let columnStyles = {};
      if (reportType === 'reward') {
        // Reward report column styles
        columnStyles = {
          0: { cellWidth: 250, fontStyle: 'bold' },
          1: { cellWidth: 200 },
          2: { cellWidth: 100 },
          3: { cellWidth: 100 },
          4: { cellWidth: 100, halign: 'right', fontStyle: 'bold', textColor: [22, 163, 74] },
        };
      } else {
        // Global report column styles
        columnStyles = {
          0: { cellWidth: 60 },
          1: { cellWidth: 140, fontStyle: 'bold' },
          2: { cellWidth: 140 },
          3: { cellWidth: 80 },
          4: { cellWidth: 80 },
          5: { cellWidth: 90, halign: 'right', fontStyle: 'bold', textColor: [22, 163, 74] },
          6: { cellWidth: 80, halign: 'right' },
          7: { cellWidth: 80, halign: 'right' },
        };
      }

      autoTable(doc, {
        startY: 120,
        head: [columns.map((col) => col.header)],
        body: rows.map((item) => columns.map((col) => item[col.dataKey])),
        theme: 'plain',
        tableWidth: reportType === 'reward' ? 'wrap' : 'auto',
        styles: {
          fontSize: 9,
          cellPadding: 8,
          valign: 'middle',
          overflow: 'linebreak',
          font: 'helvetica',
          cellWidth: 'wrap',
        },
        headStyles: {
          fillColor: false,
          textColor: [40, 40, 40],
          halign: 'left',
          fontStyle: 'bold',
        },
        bodyStyles: {
          textColor: [60, 60, 60],
        },
        columnStyles: columnStyles,
        margin: { left: margin, right: margin, bottom: margin },
        didDrawCell: (data) => {
          if (reportType === 'reward') {
            // For reward report: only horizontal lines
            if (data.row.section === 'head') {
              // Draw horizontal line under header
              doc.setDrawColor(200, 200, 200);
              doc.setLineWidth(1.5);
              doc.line(
                data.cell.x,
                data.cell.y + data.cell.height,
                data.cell.x + data.cell.width,
                data.cell.y + data.cell.height
              );
            } else {
              // Draw only horizontal lines for body rows
              doc.setDrawColor(230, 230, 230);
              doc.setLineWidth(0.5);
              doc.line(
                data.cell.x,
                data.cell.y + data.cell.height,
                data.cell.x + data.cell.width,
                data.cell.y + data.cell.height
              );
            }
          } else {
            // For global report: keep original behavior
            doc.setDrawColor(230, 230, 230);
            if (data.row.section === 'head') {
              doc.setLineWidth(1.5);
              doc.setDrawColor(200, 200, 200);
            } else {
              doc.setLineWidth(0.5);
            }
            doc.line(
              data.cell.x,
              data.cell.y + data.cell.height,
              data.cell.x + data.cell.width,
              data.cell.y + data.cell.height
            );
          }
        },
        didDrawPage: (data) => {
          const page = doc.internal.getNumberOfPages();
          doc.setFontSize(9);
          doc.setTextColor(110);
          doc.text('Orient', margin, pageHeight - 24);
          doc.text(`Page ${page}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
        },
      });

      const fileName = reportType === 'reward' 
        ? `weekly-mission-reward-${new Date().toISOString().slice(0, 10)}.pdf`
        : `weekly-missions-${new Date().toISOString().slice(0, 10)}.pdf`;
      doc.save(fileName);
    } catch (pdfError) {
      console.error('Failed to generate PDF:', pdfError);
      alert('Unable to generate PDF. Please try again.');
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div
        className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-200"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 bg-gray-50">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {reportType === 'reward' ? 'Weekly Mission - Reward Report' : 'Weekly Missions Overview Export'}
            </h2>
            <p className="text-sm text-gray-600">
              {reportType === 'reward' 
                ? 'Filter weekly missions by driver, truck, and date range, then export reward data.'
                : 'Filter weekly missions by driver, truck, and date range, then export the matching rows.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors"
            aria-label="Close report modal"
          >
            ×
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium text-gray-700">Start Date</span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium text-gray-700">End Date</span>
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 relative">
              <label className="text-sm font-medium text-gray-700">Driver</label>
              <input
                type="text"
                value={driverQuery}
                placeholder="Search driver..."
                onChange={(event) => handleDriverQueryChange(event.target.value)}
                onFocus={handleDriverInputFocus}
                onBlur={handleDriverInputBlur}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              {showDriverDropdown && (
                <div className="absolute z-20 mt-1 w-full overflow-y-auto max-h-56 rounded-2xl border border-gray-200 bg-white shadow-sm">
                  {filteredDrivers.length > 0 ? (
                    filteredDrivers.map((driver) => (
                      <button
                        key={driver}
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          handleDriverSelect(driver);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-indigo-50 focus:bg-indigo-50"
                      >
                        {driver}
                      </button>
                    ))
                  ) : (
                    <div className="px-4 py-3 text-sm text-gray-500">No drivers found.</div>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-2 relative">
              <label className="text-sm font-medium text-gray-700">Truck</label>
              <input
                type="text"
                value={truckQuery}
                placeholder="Search truck..."
                onChange={(event) => handleTruckQueryChange(event.target.value)}
                onFocus={handleTruckInputFocus}
                onBlur={handleTruckInputBlur}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              {showTruckDropdown && (
                <div className="absolute z-20 mt-1 w-full overflow-y-auto max-h-56 rounded-2xl border border-gray-200 bg-white shadow-sm">
                  {filteredTrucks.length > 0 ? (
                    filteredTrucks.map((truck) => (
                      <button
                        key={truck}
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          handleTruckSelect(truck);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-indigo-50 focus:bg-indigo-50"
                      >
                        {truck}
                      </button>
                    ))
                  ) : (
                    <div className="px-4 py-3 text-sm text-gray-500">No trucks found.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl bg-gray-50 p-5 border border-gray-200">
            <p className="text-sm text-gray-600">Selected Report Filters</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">Start Date</p>
                <p className="mt-1 text-sm text-gray-900">{startDate || 'All'}</p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">End Date</p>
                <p className="mt-1 text-sm text-gray-900">{endDate || 'All'}</p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">Driver / Truck</p>
                <p className="mt-1 text-sm text-gray-900">{filterDriverLabel} / {filterTruckLabel}</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-200 p-4">
            <div className="flex flex-col-reverse items-start justify-between gap-3 md:flex-row md:items-center">
              <div>
                <p className="text-sm font-semibold text-gray-800">Report export</p>
                <p className="text-sm text-gray-500">
                  {filteredMissions.length > 0
                    ? `${filteredMissions.length} rows will be exported when you click a button.`
                    : 'No matching weekly missions found for the current filters.'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={downloadXLS}
                  disabled={exportDisabled}
                  className="rounded-xl border border-indigo-600 bg-white px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Export XLS
                </button>
                <button
                  type="button"
                  onClick={downloadPDF}
                  disabled={exportDisabled}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Export PDF
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-gray-50 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default WeeklyTaskTrackingReportModal;
