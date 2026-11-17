import React, { useContext, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { FaUserCircle } from 'react-icons/fa';
import { AuthContext } from '../utils/AuthContext';
import { useLanguage } from '../utils/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import TrialInfoModal from './TrialInfoModal';
import logo from '../assets/styles/Orient-logo.png';

function Header() {
  const { auth, logout } = useContext(AuthContext);
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex justify-between items-center px-6 py-2 bg-[#545863] shadow-lg border-b border-gray-200/50 backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm">
          <img
            src={logo}
            alt="Orient Logo"
            className="w-12 h-12 object-contain"
          />
        </div>
        <h3 className="text-white text-2xl font-bold">Orient</h3>
      </div>

      <div className="flex gap-3 items-center">
        <div className="flex items-center gap-2 px-3 py-2 bg-white/80 rounded-xl">
          <FaUserCircle className="text-gray-600 text-xl" />
          <span className="text-gray-700 font-medium text-sm">
            {auth?.username || 'User'}
          </span>
        </div>

        <button
          onClick={() => setOpen(true)}
          className="px-3 py-2 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
          title={t('Trial and Activation')}
        >
          ⏳/🔐
        </button>
        <LanguageSwitcher compact className="text-gray-700" />
        <NavLink
          to="/settings"
          className="w-10 h-10 flex items-center justify-center bg-white/80 text-gray-700 rounded-xl text-xl transition-all hover:bg-white hover:shadow-md hover:-translate-y-0.5"
          title={t('Settings')}
        >
          ⚙️
        </NavLink>
        <button
          onClick={logout}
          className="bg-red-500 text-white px-6 py-2 rounded-xl font-medium transition-all hover:bg-red-600 hover:shadow-md hover:-translate-y-0.5"
        >
          Logout
        </button>
      </div>
      <TrialInfoModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export default Header;
