import React, { useState, useEffect, useMemo, useRef } from 'react';

const SearchableSelect = ({ options, value, onChange, placeholder }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const selectedOption = options.find(o => String(o.value) === String(value));
    if (selectedOption) {
      setSearchTerm(selectedOption.label);
    } else {
      setSearchTerm('');
    }
  }, [value, options]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        const selectedOption = options.find(o => String(o.value) === String(value));
        if (selectedOption) {
          setSearchTerm(selectedOption.label);
        } else {
          setSearchTerm('');
          onChange('');
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef, value, options, onChange]);

  const filteredOptions = options.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="relative" ref={wrapperRef}>
      <input
        type="text"
        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        placeholder={placeholder}
        value={searchTerm}
        onChange={(e) => {
          setSearchTerm(e.target.value);
          setIsOpen(true);
          if (e.target.value === '') {
            onChange('');
          }
        }}
        onClick={() => {
          setSearchTerm('');
          setIsOpen(true);
        }}
      />
      {isOpen && (
        <ul className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <li
                key={option.value}
                className="px-4 py-2 cursor-pointer hover:bg-indigo-50 text-sm"
                onClick={() => {
                  onChange(option.value);
                  setSearchTerm(option.label);
                  setIsOpen(false);
                }}
              >
                {option.label}
              </li>
            ))
          ) : (
            <li className="px-4 py-2 text-sm text-gray-500">No results found</li>
          )}
        </ul>
      )}
    </div>
  );
};

function MissionExpensesReportModal({ isOpen, onClose }) {
  const [payments, setPayments] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState(null);
  
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [driverId, setDriverId] = useState('');
  const [truckId, setTruckId] = useState('');
  const [taskId, setTaskId] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setLoadingData(true);
      setError(null);

      try {
        const [paymentsRes, driversRes, trucksRes] = await Promise.all([
          window.electronAPI.getAllDriverPayments(),
          window.electronAPI.getDrivers(),
          window.electronAPI.getTrucks()
        ]);

        if (!paymentsRes?.success) throw new Error(paymentsRes?.error || 'Failed to load payments');
        if (!driversRes?.success) throw new Error(driversRes?.error || 'Failed to load drivers');
        if (!trucksRes?.success) throw new Error(trucksRes?.error || 'Failed to load trucks');

        // Filter immediately for expenseType = 'mission'
        const missionPayments = (paymentsRes.data || []).filter(
          (p) => p.payment_type && p.payment_type.toLowerCase() === 'mission'
        );

        setPayments(missionPayments);
        setDrivers(driversRes.data || []);
        setTrucks(trucksRes.data || []);
      } catch (loadError) {
        console.error('Failed to load data:', loadError);
        setError('Unable to load data. Please try again.');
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
      setDriverId('');
      setTruckId('');
      setTaskId('');
      setError(null);
      setPayments([]);
    }
  }, [isOpen]);

  const driverOptions = useMemo(() => {
    return drivers.map(d => ({
      value: d.id,
      label: d.driver_name
    }));
  }, [drivers]);

  const truckOptions = useMemo(() => {
    return trucks.map(t => ({
      value: t.id,
      label: t.truck_number
    }));
  }, [trucks]);

  const taskOptions = useMemo(() => {
    const taskMap = new Map();
    payments.forEach(p => {
      if (p.task_id && !taskMap.has(p.task_id)) {
        taskMap.set(p.task_id, {
          id: p.task_id,
          code: p.task_code || 'Unknown',
          name: p.task_name || 'Unknown Task'
        });
      }
    });
    return Array.from(taskMap.values()).map(t => ({
      value: t.id,
      label: `${t.code} - ${t.name}`
    }));
  }, [payments]);

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const paymentDate = payment.date || '';
      if (startDate && paymentDate < startDate) return false;
      if (endDate && paymentDate > endDate) return false;
      if (driverId && String(payment.driver_id) !== String(driverId)) return false;
      if (truckId && String(payment.truck_id) !== String(truckId)) return false;
      if (taskId && String(payment.task_id) !== String(taskId)) return false;
      return true;
    });
  }, [payments, startDate, endDate, driverId, truckId, taskId]);

  const exportDisabled = filteredPayments.length === 0;

  const formatNumber = (num) => {
    if (num == null || num === '') return '';
    const parsed = parseFloat(num);
    if (isNaN(parsed)) return num;
    const parts = parsed.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',');
  };

  const downloadPDF = async () => {
    if (filteredPayments.length === 0) {
      alert('No payments found to export. Adjust your filters and try again.');
      return;
    }

    try {
      const jsPDFModule = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');
      const { jsPDF } = jsPDFModule;
      const autoTable = autoTableModule.default || autoTableModule;
      // Landscape orientation for detailed table
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const margin = 40;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      const title = 'Mission Expenses Report';
      doc.text(title, margin, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`Date range: ${startDate || 'All'} – ${endDate || 'All'}`, margin, 70);
      
      const driverLabel = driverId ? driverOptions.find(o => String(o.value) === String(driverId))?.label : 'All';
      const truckLabel = truckId ? truckOptions.find(o => String(o.value) === String(truckId))?.label : 'All';
      const taskLabel = taskId ? taskOptions.find(o => String(o.value) === String(taskId))?.label : 'All';
      doc.text(`Driver: ${driverLabel} | Truck: ${truckLabel} | Task: ${taskLabel}`, margin, 85);
      
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleString()} | Total rows: ${filteredPayments.length}`, margin, 100);

      const columns = [
        { header: 'Date', dataKey: 'date' },
        { header: 'Task', dataKey: 'task' },
        { header: 'Driver', dataKey: 'driver' },
        { header: 'Truck', dataKey: 'truck' },
        { header: 'Amount', dataKey: 'amount' },
      ];

      const rows = filteredPayments.map((payment) => ({
        date: payment.date || '-',
        task: (payment.task_code && payment.task_name) ? `${payment.task_code} - ${payment.task_name}` : '-',
        driver: payment.driver_name || '-',
        truck: payment.truck_number || '-',
        amount: formatNumber(payment.amount),
      }));

      // Calculate and append the grand total row
      const totalAmount = filteredPayments.reduce((sum, payment) => sum + (parseFloat(payment.amount) || 0), 0);
      rows.push({
        date: 'Total',
        task: '',
        driver: '',
        truck: '',
        amount: formatNumber(totalAmount),
      });

      autoTable(doc, {
        startY: 115,
        head: [columns.map((col) => col.header)],
        body: rows.map((item) => columns.map((col) => item[col.dataKey])),
        theme: 'plain',
        tableWidth: 'auto',
        styles: {
          fontSize: 8,
          cellPadding: 6,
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
        columnStyles: {
          0: { cellWidth: 80 }, // Date
          1: { cellWidth: 250 }, // Task
          2: { cellWidth: 150 }, // Driver
          3: { cellWidth: 120 }, // Truck
          4: { cellWidth: 120, halign: 'right', fontStyle: 'bold', textColor: [22, 163, 74] }, // Amount
        },
        margin: { left: margin, right: margin, bottom: margin },
        didParseCell: (data) => {
          // Style the last row (Grand Total)
          if (data.row.section === 'body' && data.row.index === rows.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [250, 250, 250];
            if (data.column.index === 4) {
              data.cell.styles.textColor = [22, 163, 74];
            } else {
              data.cell.styles.textColor = [40, 40, 40];
            }
          }
        },
        didDrawCell: (data) => {
          if (data.row.section === 'head') {
            doc.setDrawColor(200, 200, 200);
            doc.setLineWidth(1.5);
            doc.line(
              data.cell.x,
              data.cell.y + data.cell.height,
              data.cell.x + data.cell.width,
              data.cell.y + data.cell.height
            );
          } else {
            doc.setDrawColor(230, 230, 230);
            doc.setLineWidth(0.5);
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

      const fileName = `mission-expenses-${new Date().toISOString().slice(0, 10)}.pdf`;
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
        className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-200"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 bg-gray-50">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Mission Expenses Export
            </h2>
            <p className="text-sm text-gray-600">
              Filter mission expenses and export the detailed report to PDF.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors text-2xl leading-none"
            aria-label="Close report modal"
          >
            &times;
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

          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-2">
              <span className="text-sm font-medium text-gray-700">Task</span>
              <SearchableSelect 
                options={taskOptions}
                value={taskId}
                onChange={setTaskId}
                placeholder="Search task..."
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium text-gray-700">Driver</span>
              <SearchableSelect 
                options={driverOptions}
                value={driverId}
                onChange={setDriverId}
                placeholder="Search driver..."
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium text-gray-700">Truck</span>
              <SearchableSelect 
                options={truckOptions}
                value={truckId}
                onChange={setTruckId}
                placeholder="Search truck..."
              />
            </label>
          </div>

          <div className="rounded-3xl bg-gray-50 p-5 border border-gray-200">
            <p className="text-sm text-gray-600">Selected Filters Overview</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              <div className="rounded-2xl bg-white border border-gray-200 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">Start</p>
                <p className="mt-1 text-sm text-gray-900 truncate">{startDate || 'All'}</p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">End</p>
                <p className="mt-1 text-sm text-gray-900 truncate">{endDate || 'All'}</p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">Task</p>
                <p className="mt-1 text-sm text-gray-900 truncate" title={taskOptions.find(o => String(o.value) === String(taskId))?.label || 'All'}>
                  {taskId ? taskOptions.find(o => String(o.value) === String(taskId))?.label : 'All'}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">Driver</p>
                <p className="mt-1 text-sm text-gray-900 truncate" title={driverOptions.find(o => String(o.value) === String(driverId))?.label || 'All'}>
                  {driverId ? driverOptions.find(o => String(o.value) === String(driverId))?.label : 'All'}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-3">
                <p className="text-xs uppercase tracking-wide text-gray-500">Truck</p>
                <p className="mt-1 text-sm text-gray-900 truncate" title={truckOptions.find(o => String(o.value) === String(truckId))?.label || 'All'}>
                  {truckId ? truckOptions.find(o => String(o.value) === String(truckId))?.label : 'All'}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-200 p-4">
            <div className="flex flex-col-reverse items-start justify-between gap-3 md:flex-row md:items-center">
              <div>
                <p className="text-sm font-semibold text-gray-800">Report export</p>
                <p className="text-sm text-gray-500">
                  {loadingData 
                    ? 'Loading data...' 
                    : filteredPayments.length > 0
                      ? `${filteredPayments.length} rows will be exported.`
                      : 'No matching payments found.'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={downloadPDF}
                  disabled={exportDisabled || loadingData}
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

export default MissionExpensesReportModal;
