import React, { useContext } from 'react';
import { AuthContext } from '../utils/AuthContext';
import { useLanguage } from '../utils/LanguageContext';

function Settings() {
  const { auth } = useContext(AuthContext);
  const { t } = useLanguage();

  return (
    <div className="container mx-auto px-3 py-3 h-full flex flex-col">
      <div className="bg-[#F4F4F4] border border-gray-300 rounded-lg mb-4 p-4">
        <h1 className="text-xl font-semibold text-gray-800">{t('Settings')}</h1>
      </div>

      <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">
          {t('Account Information')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">{t('Username')}</h3>
            <p className="text-gray-900 font-medium">{auth?.username}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">{t('Role')}</h3>
            <p className="text-gray-900 font-medium">{auth?.role}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Settings;
