import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

function DashboardLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const handleSidebarToggle = (collapsed) => {
    setIsSidebarCollapsed(collapsed);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100">
      <Header />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar onToggle={handleSidebarToggle} />
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden p-4 bg-gradient-to-br from-gray-50 via-gray-50 to-gray-100">
            <div className="h-full bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl border border-gray-200/60 p-4 overflow-hidden">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardLayout;
