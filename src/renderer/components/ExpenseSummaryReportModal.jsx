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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

const DEFAULT_BALANCE_TYPES = new Set([
  'advance',
  'supplementary advance',
  'unused balance',
]);

function isBalanceType(paymentType, categoryByTypeName) {
  const key = (paymentType || '').trim().toLowerCase();
  if (!key) return false;
  const category = categoryByTypeName.get(key);
  if (category) {
    return category.toLowerCase() === 'balance';
  }
  return DEFAULT_BALANCE_TYPES.has(key);
}

function normalizeDriverPayments(payments, categoryByTypeName, missionById, truckById) {
  return (payments || [])
    .filter((payment) => !isBalanceType(payment.payment_type, categoryByTypeName))
    .map((payment) => ({
      id: `dp-${payment.id}`,
      date: payment.date || '',
      type: payment.payment_type || '-',
      truck: payment.truck_number || missionById.get(String(payment.weeklymissions_id))?.truck_number || truckById.get(String(payment.truck_id || missionById.get(String(payment.weeklymissions_id))?.truck_id || '')) || '-',
      description: payment.description || '-',
      amount: parseFloat(payment.amount) || 0,
      truckId: payment.truck_id || missionById.get(String(payment.weeklymissions_id))?.truck_id || null,
    }));
}

function normalizeOperatingExpenses(expenses) {
  return (expenses || []).map((expense) => ({
    id: `oe-${expense.id}`,
    date: expense.date || '',
    type: expense.expense_type || '-',
    truck: expense.truck_number || '-',
    description: expense.description || '-',
    amount: parseFloat(expense.amount) || 0,
    truckId: expense.truck_id,
  }));
}

function ExpenseSummaryReportModal({ isOpen, onClose }) {
  const [driverPayments, setDriverPayments] = useState([]);
  const [operatingExpenses, setOperatingExpenses] = useState([]);
  const [expenseTypes, setExpenseTypes] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [weeklyMissions, setWeeklyMissions] = useState([]);

  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [truckId, setTruckId] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setLoadingData(true);
      setError(null);

      try {
        const [paymentsRes, operatingRes, expenseTypesRes, trucksRes, missionsRes] = await Promise.all([
          window.electronAPI.getAllDriverPayments(),
          window.electronAPI.getOperatingExpenses(),
          window.electronAPI.getExpenseTypes(),
          window.electronAPI.getTrucks(),
          window.electronAPI.getWeeklyMissions(),
        ]);

        if (!paymentsRes?.success) throw new Error(paymentsRes?.error || 'Failed to load driver payments');
        if (!operatingRes?.success) throw new Error(operatingRes?.error || 'Failed to load operating expenses');
        if (!expenseTypesRes?.success) throw new Error(expenseTypesRes?.error || 'Failed to load expense types');
        if (!trucksRes?.success) throw new Error(trucksRes?.error || 'Failed to load trucks');
        if (!missionsRes?.success) throw new Error(missionsRes?.error || 'Failed to load weekly missions');

        setDriverPayments(paymentsRes.data || []);
        setOperatingExpenses(operatingRes.data || []);
        setExpenseTypes(expenseTypesRes.data || []);
        setTrucks(trucksRes.data || []);
        setWeeklyMissions(missionsRes.data || []);
      } catch (loadError) {
        console.error('Failed to load expense summary data:', loadError);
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
      setTruckId('');
      setError(null);
      setDriverPayments([]);
      setOperatingExpenses([]);
      setExpenseTypes([]);
      setWeeklyMissions([]);
    }
  }, [isOpen]);

  const categoryByTypeName = useMemo(() => {
    const map = new Map();
    expenseTypes.forEach((et) => {
      map.set((et.expense_type || '').trim().toLowerCase(), et.category || '');
    });
    return map;
  }, [expenseTypes]);

  const truckById = useMemo(() => {
    const map = new Map();
    trucks.forEach((truck) => {
      map.set(String(truck.id), truck.truck_number || '-');
    });
    return map;
  }, [trucks]);

  const missionById = useMemo(() => {
    const map = new Map();
    weeklyMissions.forEach((mission) => {
      if (!mission?.id || !mission?.truck_id) return;
      map.set(String(mission.id), {
        truck_id: mission.truck_id,
        truck_number: mission.truck_number || '-',
      });
    });
    return map;
  }, [weeklyMissions]);

  const allRows = useMemo(() => {
    const combined = [
      ...normalizeDriverPayments(driverPayments, categoryByTypeName, missionById, truckById),
      ...normalizeOperatingExpenses(operatingExpenses),
    ];
    return combined.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [driverPayments, operatingExpenses, categoryByTypeName, missionById, truckById]);

  const truckOptions = useMemo(() => {
    return trucks.map((t) => ({
      value: t.id,
      label: t.truck_number,
    }));
  }, [trucks]);

  const filteredRows = useMemo(() => {
    return allRows.filter((row) => {
      if (startDate && row.date < startDate) return false;
      if (endDate && row.date > endDate) return false;
      if (truckId && String(row.truckId) !== String(truckId)) return false;
      return true;
    });
  }, [allRows, startDate, endDate, truckId]);

  const summary = useMemo(() => {
    const totalsByType = {};
    filteredRows.forEach((row) => {
      const typeKey = row.type || 'Unknown';
      totalsByType[typeKey] = (totalsByType[typeKey] || 0) + row.amount;
    });

    const byType = Object.entries(totalsByType)
      .map(([type, amount]) => ({ type, amount }))
      .sort((a, b) => b.amount - a.amount);

    const grandTotal = byType.reduce((sum, item) => sum + item.amount, 0);

    return { byType, grandTotal };
  }, [filteredRows]);

  const exportDisabled = summary.byType.length === 0;

  const formatNumber = (num) => {
    if (num == null || num === '') return '';
    const parsed = parseFloat(num);
    if (isNaN(parsed)) return num;
    const parts = parsed.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',');
  };

  const downloadPDF = async () => {
    if (summary.byType.length === 0) {
      alert('No expenses found to export. Adjust your filters and try again.');
      return;
    }

    try {
      const jsPDFModule = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');
      const { jsPDF } = jsPDFModule;
      const autoTable = autoTableModule.default || autoTableModule;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const margin = 40;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text('Expense Summary Report', margin, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`Date range: ${startDate || 'All'} – ${endDate || 'All'}`, margin, 70);
      doc.text(`Truck: ${truckId ? truckOptions.find((o) => String(o.value) === String(truckId))?.label : 'All'}`, margin, 85);
      doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 100);

      const typeSummaryRows = summary.byType.map(({ type, amount }) => ({
        type,
        amount: formatNumber(amount),
      }));
      typeSummaryRows.push({
        type: 'Grand Total',
        amount: formatNumber(summary.grandTotal),
      });

      autoTable(doc, {
        startY: 120,
        head: [['Expense Type', 'Total Amount (DZD)']],
        body: typeSummaryRows.map((row) => [row.type, row.amount]),
        theme: 'plain',
        styles: {
          fontSize: 10,
          cellPadding: 8,
          font: 'helvetica',
        },
        headStyles: {
          fillColor: false,
          textColor: [40, 40, 40],
          fontStyle: 'bold',
        },
        columnStyles: {
          0: { cellWidth: 280 },
          1: { halign: 'right', fontStyle: 'bold', textColor: [22, 163, 74] },
        },
        margin: { left: margin, right: margin, bottom: margin },
        didParseCell: (data) => {
          if (data.row.section === 'body' && data.row.index === typeSummaryRows.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [250, 250, 250];
          }
        },
        didDrawPage: () => {
          const page = doc.internal.getNumberOfPages();
          doc.setFontSize(9);
          doc.setTextColor(110);
          doc.text('Orient', margin, pageHeight - 24);
          doc.text(`Page ${page}`, pageWidth - margin, pageHeight - 24, { align: 'right' });
        },
      });

      const fileName = `expense-summary-${new Date().toISOString().slice(0, 10)}.pdf`;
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
              Expense Summary Export
            </h2>
            <p className="text-sm text-gray-600">
              Total amount per expense type (balance advances excluded).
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

          <div className="grid gap-4 md:grid-cols-3">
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


          <div className="rounded-3xl bg-white border border-gray-200 p-4">
            <div className="flex flex-col-reverse items-start justify-between gap-3 md:flex-row md:items-center">
              <div>
                <p className="text-sm font-semibold text-gray-800">Report export</p>
                <p className="text-sm text-gray-500">
                  {loadingData
                    ? 'Loading data...'
                    : summary.byType.length > 0
                      ? `${summary.byType.length} expense types · Grand total ${formatNumber(summary.grandTotal)} DZD`
                      : 'No matching expenses found.'}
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

export default ExpenseSummaryReportModal;
