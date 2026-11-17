import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return String(ts);
  }
}

function TrialInfoModal({ open, onClose, forced = false }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [activating, setActivating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const loadStatus = async () => {
    try {
      setLoading(true);
      setError('');
      const s = await window.electronAPI.getLicenseStatus();
      setStatus(s);
    } catch (e) {
      setError('Failed to load license status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadStatus();
    }
  }, [open]);

  const handleActivate = async () => {
    setError('');
    setSuccessMsg('');
    if (!code.trim()) {
      setError('Please paste the activation code');
      return;
    }
    try {
      setActivating(true);
      const res = await window.electronAPI.activateLicense(code.trim());
      if (res && res.success) {
        setSuccessMsg('Activated successfully');
        setCode('');
        await loadStatus();
      } else {
        setError('Activation failed: ' + (res?.error || 'unknown_error'));
      }
    } catch (e) {
      setError('Activation error: ' + e.message);
    } finally {
      setActivating(false);
    }
  };

  const copyDeviceCode = async () => {
    if (!status?.deviceId) return;
    try {
      await navigator.clipboard.writeText(status.deviceId);
      setSuccessMsg('Device code copied');
      setTimeout(() => setSuccessMsg(''), 2000);
    } catch {
      setError('Failed to copy device code');
      setTimeout(() => setError(''), 2000);
    }
  };

  const exportDeviceCode = async () => {
    if (!status?.deviceId) return;
    try {
      const deviceInfo = {
        deviceCode: status.deviceId,
        exportedAt: new Date().toISOString(),
        application: 'Orient Desktop Management System'
      };
      
      const dataStr = JSON.stringify(deviceInfo, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `device-code-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      setSuccessMsg('Device code exported successfully');
      setTimeout(() => setSuccessMsg(''), 2000);
    } catch {
      setError('Failed to export device code');
      setTimeout(() => setError(''), 2000);
    }
  };

  const importActivationCode = async () => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,.txt';
      
      input.onchange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        
        try {
          const text = await file.text();
          let activationCode;
          
          // Try to parse as JSON first
          try {
            const parsed = JSON.parse(text);
            activationCode = parsed.activationCode || parsed.code || parsed.deviceCode || text;
          } catch {
            // If not JSON, use the text directly
            activationCode = text.trim();
          }
          
          setCode(activationCode);
          setSuccessMsg('Activation code imported successfully');
          setTimeout(() => setSuccessMsg(''), 2000);
        } catch {
          setError('Failed to read activation code from file');
          setTimeout(() => setError(''), 2000);
        }
      };
      
      input.click();
    } catch {
      setError('Failed to open file selector');
      setTimeout(() => setError(''), 2000);
    }
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={forced ? undefined : onClose} />
      <div className="relative z-[10000] bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 border border-gray-200/50 mx-4 my-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Trial and Activation</h2>
          {!forced && (
            <button onClick={onClose} className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 transition-all duration-200 flex items-center justify-center">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <div className="inline-flex items-center gap-2">
              <div className="w-5 h-5 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-gray-500">Loading...</span>
            </div>
          </div>
        ) : (
          <>
            {status && (
              <div className="space-y-4 mb-6">
                <div className="p-5 rounded-2xl border border-gray-200/60 bg-gradient-to-br from-gray-50 to-white">
                  <div className="text-sm font-medium text-gray-600 mb-2">Device Code</div>
                  <div className="flex items-center gap-2">
                    <div className="font-mono text-sm bg-gray-100 px-3 py-2 rounded-lg flex-1 break-all">{status.deviceId}</div>
                    <button
                      onClick={copyDeviceCode}
                      className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-all duration-200 flex items-center justify-center"
                      title="Copy device code"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                    <button
                      onClick={exportDeviceCode}
                      className="p-2 rounded-xl bg-green-600 text-white hover:bg-green-700 transition-all duration-200 flex items-center justify-center"
                      title="Export device code"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl border border-gray-200/60 bg-gradient-to-br from-gray-50 to-white">
                    <div className="text-sm font-medium text-gray-600 mb-1">Trial Ends</div>
                    <div className="text-gray-800 font-semibold">{formatDate(status.trialEndsAt)}</div>
                  </div>
                  <div className="p-5 rounded-2xl border border-gray-200/60 bg-gradient-to-br from-gray-50 to-white">
                    <div className="text-sm font-medium text-gray-600 mb-1">Activation Status</div>
                    <div className={`font-semibold ${status.activated ? 'text-green-600' : 'text-red-600'}`}>
                      {status.activated ? 'Activated' : 'Not Activated'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">{error}</div>
            )}
            {successMsg && (
              <div className="mb-6 p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm font-medium">{successMsg}</div>
            )}

            <div className="mb-6 text-sm text-gray-600 font-medium">Paste activation code received from administrator.</div>
            <div className="flex gap-2 mb-4">
              <textarea
                className="flex-1 border-2 border-gray-300 rounded-2xl p-4 text-sm font-mono min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                placeholder="Activation code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button
                onClick={importActivationCode}
                className="px-4 py-2 rounded-xl bg-purple-600 text-white hover:bg-purple-700 transition-all duration-200 flex items-center justify-center"
                title="Import activation code from file"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </button>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              {forced ? (
                <button onClick={() => window.electronAPI.onCloseConfirmed()} className="px-6 py-3 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-medium transition-all duration-200">
                  Exit / Close the application
                </button>
              ) : (
                <button onClick={onClose} className="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-all duration-200">
                  Later
                </button>
              )}
              <button onClick={handleActivate} disabled={activating} className="px-6 py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200">
                {activating ? 'Activating...' : 'Activate'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

export default TrialInfoModal;
