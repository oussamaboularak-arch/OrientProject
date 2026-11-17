import React, { useContext, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { FaTachometerAlt, FaUsers } from 'react-icons/fa';
import { AuthContext } from '../utils/AuthContext';
import { useLanguage } from '../utils/LanguageContext';

function Sidebar({ onToggle }) {
  const { auth } = useContext(AuthContext);
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const toggleSidebar = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    onToggle?.(newState);
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all duration-200 hover:bg-gray-100 hover:shadow-sm active:scale-95 ${
      isActive
        ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 shadow-sm border border-blue-200'
        : 'text-gray-700 hover:text-gray-900'
    }`;

  return (
    <div
      className={`bg-[#F4F4F4] shadow-xl flex flex-col border-r border-gray-200/60 transition-all duration-300 overflow-hidden ${isCollapsed ? 'w-18' : 'w-56'} rounded-r-2xl mr-2`}
      role="navigation"
      aria-label={t('Main navigation')}
    >
      <div className={`px-4 py-5 flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
        <button
          onClick={toggleSidebar}
          className="w-11 h-11 flex items-center justify-center rounded-2xl transition-all hover:bg-gray-100 hover:shadow-md active:scale-95"
          aria-pressed={isCollapsed}
          aria-label={t('Toggle sidebar')}
        >
          <div className="w-5 h-4 flex flex-col justify-between">
            <span className={`block h-0.5 w-full bg-gray-700 rounded-full transition-all ${isCollapsed ? 'rotate-45 translate-y-1.5' : ''}`} />
            <span className={`block h-0.5 w-full bg-gray-700 rounded-full transition-all ${isCollapsed ? 'opacity-0' : ''}`} />
            <span className={`block h-0.5 w-full bg-gray-700 rounded-full transition-all ${isCollapsed ? '-rotate-45 -translate-y-1.5' : ''}`} />
          </div>
        </button>
        {!isCollapsed && (
          <p className="bg-gradient-to-r from-blue-50 to-indigo-50 px-3 py-2 rounded-2xl text-xs font-bold text-blue-700 shadow-sm border border-blue-100">
            {auth?.role?.toUpperCase()}
          </p>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2">
        <NavLink to="/" end className={linkClass} title={t('Dashboard')} aria-label={t('Dashboard')}>
          <span className="flex items-center justify-center w-5" aria-hidden>
            <FaTachometerAlt size={18} />
          </span>
          <span className={`text-sm font-medium ${isCollapsed ? 'hidden' : ''}`}>{t('Dashboard')}</span>
        </NavLink>

        {auth?.role === 'admin' && (
          <NavLink to="/users" className={linkClass} title={t('Users')} aria-label={t('Users')}>
            <span className="flex items-center justify-center w-5" aria-hidden>
              <FaUsers size={18} />
            </span>
            <span className={`text-sm font-medium ${isCollapsed ? 'hidden' : ''}`}>{t('Users')}</span>
          </NavLink>
        )}
      </nav>
    </div>
  );
}

export default Sidebar;
