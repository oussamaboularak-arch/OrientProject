import React, { useState, useEffect, useMemo } from 'react';

function ShipmentOverviewReportModal({ isOpen, onClose }) {
  const [shipments, setShipments] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setLoadingData(true);
      setError(null);

      try {
        const result = await window.electronAPI.getTransportExpenses();
        if (!result?.success) {
          throw new Error(result?.error || 'Failed to load shipments');
        }
        setShipments(result.data || []);
      } catch (loadError) {
        console.error('Failed to load shipments:', loadError);
        setError('Unable to load shipments. Please try again.');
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
      setError(null);
      setShipments([]);
    }
  }, [isOpen]);

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      const shipmentDate = shipment.date || '';
      if (startDate && shipmentDate < startDate) return false;
      if (endDate && shipmentDate > endDate) return false;
      return true;
    });
  }, [shipments, startDate, endDate]);

  const aggregatedShipments = useMemo(() => {
    const groups = {};
    filteredShipments.forEach((shipment) => {
      const taskCode = shipment.task_code || '-';
      const taskName = shipment.task_name || shipment.description || '-';
      const ownership = shipment.ownership || 'Company';
      const key = `${taskCode}_${taskName}_${ownership}`;

      if (!groups[key]) {
        groups[key] = {
          taskCode,
          taskName,
          ownership,
          weight: 0,
          amount: 0,
        };
      }

      groups[key].weight += parseFloat(shipment.weight) || 0;
      groups[key].amount += parseFloat(shipment.amount) || 0;
    });

    return Object.values(groups);
  }, [filteredShipments]);

  const exportDisabled = aggregatedShipments.length === 0;

  const formatNumber = (num) => {
    if (num == null || num === '') return '';
    const parsed = parseFloat(num);
    if (isNaN(parsed)) return num;
    const parts = parsed.toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join(',');
  };

  const downloadPDF = async () => {
    if (aggregatedShipments.length === 0) {
      alert('No shipments found to export. Adjust your filters and try again.');
      return;
    }

    try {
      const jsPDFModule = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');
      const { jsPDF } = jsPDFModule;
      const autoTable = autoTableModule.default || autoTableModule;
      // Portrait orientation
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const margin = 40;
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      const title = 'Shipment Overview';
      doc.text(title, margin, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`Date range: ${startDate || 'All'} – ${endDate || 'All'}`, margin, 70);
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleString()} | Total rows: ${aggregatedShipments.length}`, margin, 84);

      const columns = [
        { header: 'Task Code', dataKey: 'taskCode' },
        { header: 'Task', dataKey: 'taskName' },
        { header: 'Ownership', dataKey: 'ownership' },
        { header: 'Total Weight', dataKey: 'weight' },
        { header: 'Total Amount', dataKey: 'amount' },
      ];

      const rows = aggregatedShipments.map((group) => ({
        taskCode: group.taskCode,
        taskName: group.taskName,
        ownership: group.ownership,
        weight: formatNumber(group.weight),
        amount: formatNumber(group.amount),
      }));

      // Calculate and append the grand total row
      const totalWeight = aggregatedShipments.reduce((sum, group) => sum + group.weight, 0);
      const totalAmount = aggregatedShipments.reduce((sum, group) => sum + group.amount, 0);
      rows.push({
        taskCode: 'Total',
        taskName: '',
        ownership: '',
        weight: formatNumber(totalWeight),
        amount: formatNumber(totalAmount),
      });

      autoTable(doc, {
        startY: 100,
        head: [columns.map((col) => col.header)],
        body: rows.map((item) => columns.map((col) => item[col.dataKey])),
        theme: 'plain',
        tableWidth: 'auto',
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
        columnStyles: {
          0: { cellWidth: 80, fontStyle: 'bold' },
          1: { cellWidth: 160 },
          2: { cellWidth: 90 },
          3: { cellWidth: 90, halign: 'right' },
          4: { cellWidth: 90, halign: 'right', fontStyle: 'bold', textColor: [22, 163, 74] }, // Total Amount in green and bold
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
          // Only horizontal row lines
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

      const fileName = `shipment-overview-${new Date().toISOString().slice(0, 10)}.pdf`;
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
        className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-200"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200 bg-gray-50">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Shipment Overview Export
            </h2>
            <p className="text-sm text-gray-600">
              Filter shipments by date range and export the matching rows to PDF.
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

          <div className="rounded-3xl bg-gray-50 p-5 border border-gray-200">
            <p className="text-sm text-gray-600">Selected Report Filters</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">Start Date</p>
                <p className="mt-1 text-sm text-gray-900">{startDate || 'All'}</p>
              </div>
              <div className="rounded-2xl bg-white border border-gray-200 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">End Date</p>
                <p className="mt-1 text-sm text-gray-900">{endDate || 'All'}</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-200 p-4">
            <div className="flex flex-col-reverse items-start justify-between gap-3 md:flex-row md:items-center">
              <div>
                <p className="text-sm font-semibold text-gray-800">Report export</p>
                <p className="text-sm text-gray-500">
                  {aggregatedShipments.length > 0
                    ? `${aggregatedShipments.length} rows will be exported when you click the button.`
                    : 'No matching shipments found for the current filters.'}
                </p>
              </div>
              <div className="flex gap-2">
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

export default ShipmentOverviewReportModal;
