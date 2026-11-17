import React from 'react';
import { createPortal } from 'react-dom';
import { formatAmount } from '../utils/formatters';

function DriverDetails({ driver, onClose, isDragging, handleMouseDown, modalPosition }) {
  if (!driver) return null;

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-DZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return formatAmount(amount);
  };

  const getStatusColor = (balance) => {
    if (balance === 0) return 'bg-green-50 text-green-700';
    if (balance < 0) return 'bg-red-50 text-red-700';
    return 'bg-blue-50 text-blue-700';
  };

  return createPortal(
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
      <div 
        className="bg-white rounded-xl w-full max-w-3xl shadow-2xl relative max-h-[90vh] overflow-hidden"
        style={{ 
          transform: `translate(${modalPosition?.x || 0}px, ${modalPosition?.y || 0}px)`,
          cursor: isDragging ? 'grabbing' : 'default'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div 
          className="flex justify-between items-center p-6 border-b border-gray-200 cursor-move select-none"
          onMouseDown={handleMouseDown}
        >
          <div>
            <h2 className="text-gray-800 text-2xl font-semibold">Driver Details</h2>
            <p className="text-gray-500 text-sm mt-1">Complete information and history</p>
          </div>
          <button className="text-gray-500 text-3xl leading-none hover:text-gray-800" onClick={onClose}>
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {/* Account Summary */}
          <div className="mb-8">
            <h3 className="text-gray-800 text-xl font-semibold mb-4 flex items-center gap-2">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Account Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-blue-600 text-sm font-medium">Current Balance</span>
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className={`text-2xl font-bold ${getStatusColor(driver.balance)}`}>
                  {formatCurrency(driver.balance)}
                </p>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 border border-green-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-green-600 text-sm font-medium">Status</span>
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className={`text-2xl font-bold ${getStatusColor(driver.balance)}`}>
                  {driver.balance === 0 ? 'Available' : 'Not Available'}
                </p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-6 border border-purple-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-purple-600 text-sm font-medium">Driver ID</span>
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                </div>
                <p className="text-2xl font-bold text-purple-700">#{driver.id}</p>
              </div>
            </div>
          </div>

          {/* History Section */}
          <div>
            <h3 className="text-gray-800 text-xl font-semibold mb-4 flex items-center gap-2">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Activity History
            </h3>
            <div className="bg-gray-50 rounded-lg p-6">
              <div className="text-center py-8">
                <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <p className="text-gray-500 text-lg font-medium">No activity history yet</p>
                <p className="text-gray-400 text-sm mt-2">Payment and mission records will appear here</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-6 flex justify-end gap-4">
          <button 
            onClick={onClose}
            className="px-6 py-3 border-2 border-gray-200 bg-white text-gray-600 rounded-lg font-semibold transition-all hover:border-gray-400 hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>, document.body
  );
}

export default DriverDetails;

