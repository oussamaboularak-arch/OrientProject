import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './screens/Login';
import DashboardLayout from './components/DashboardLayout';
import Dashboard from './screens/Dashboard';
import Users from './screens/Users';
import Settings from './screens/Settings';
import { AuthContext } from './utils/AuthContext';
import { getStoredAuth, setStoredAuth, clearStoredAuth } from './utils/storage';
import CloseConfirmationModal from './components/CloseConfirmationModal';
import Contracts from './screens/Contracts';
import { ContractsProvider } from './utils/ContractsContext';

function App() {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCloseModal, setShowCloseModal] = useState(false);

  useEffect(() => {
    // Check for stored authentication
    const storedAuth = getStoredAuth();
    if (storedAuth) {
      setAuth(storedAuth);
    }
    setLoading(false);
  }, []);

  const login = (username, role) => {
    const authData = { username, role };
    setAuth(authData);
    setStoredAuth(authData);
  };

  const logout = () => {
    setAuth(null);
    clearStoredAuth();
  };

  // Handle close confirmation
  const handleCloseConfirm = async () => {
    // Log out the user first
    logout();
    
    // Then close the application
    try {
      await window.electronAPI.onCloseConfirmed();
    } catch (error) {
      console.error('Error closing application:', error);
    }
  };

  const handleCloseCancel = () => {
    setShowCloseModal(false);
  };

  // Listen for close request from main process
  useEffect(() => {
    const handleCloseRequest = () => {
      setShowCloseModal(true);
    };

    window.electronAPI.onCloseRequest(handleCloseRequest);

    return () => {
      window.electronAPI.removeCloseListener(handleCloseRequest);
    };
  }, []);

  // Don't show loading screen - render immediately
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="text-2xl text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ auth, login, logout }}>
      <ContractsProvider>
      <Router>
        <Routes>
          <Route
            path="/login"
            element={auth ? <Navigate to="/" replace /> : <Login />}
          />
          <Route
            path="/"
            element={auth ? <DashboardLayout /> : <Navigate to="/login" replace />}
          >
            <Route index element={<Dashboard />} />
            <Route path="contracts" element={<Contracts />} />
            <Route path="users" element={<Users />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </ContractsProvider>
      
      {/* Close Confirmation Modal */}
      <CloseConfirmationModal
        isOpen={showCloseModal}
        onConfirm={handleCloseConfirm}
        onCancel={handleCloseCancel}
      />
    </AuthContext.Provider>
  );
}

export default App;

