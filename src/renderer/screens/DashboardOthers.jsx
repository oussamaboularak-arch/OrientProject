import React, { useState } from 'react';
import { FaExclamationTriangle, FaBell } from 'react-icons/fa';

function DashboardOthers({ otherData }) {
  const [showAlerts, setShowAlerts] = useState(false);

  return (
    <div className="space-y-4">
      {/* Alerts Toggle Button */}
      {otherData.alerts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-gray-800 text-xl font-semibold flex items-center gap-2">
              <FaExclamationTriangle className="text-orange-500" />
              Alerts & Warnings
              <span className="ml-2 px-2 py-1 bg-orange-100 text-orange-700 text-sm rounded-full font-semibold">
                {otherData.alerts.length}
              </span>
            </h2>
            <button
              onClick={() => setShowAlerts(!showAlerts)}
              className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
              title="Toggle Alerts"
            >
              <FaBell />
              <span>{showAlerts ? 'Hide Alerts' : 'Show Alerts'}</span>
            </button>
          </div>

          {showAlerts && (
            <div className="p-6 bg-orange-50 max-h-96 overflow-y-auto">
              <div className="space-y-3">
                {otherData.alerts.map((alert, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-orange-200">
                    <FaExclamationTriangle className="text-orange-500 mt-1 flex-shrink-0" />
                    <span className="text-gray-700">{alert.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DashboardOthers;


