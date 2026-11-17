import React from 'react';
import { languageOptions, useLanguage } from '../utils/LanguageContext';

function LanguageSwitcher({ className = '', compact = false }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <label className={`flex items-center gap-2 ${className}`}>
      {!compact && <span className="text-sm font-medium">{t('Language')}</span>}
      <select
        aria-label={t('Language')}
        title={t('Language')}
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
        className={`rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 ${compact ? 'h-10 cursor-pointer' : ''}`}
      >
        {languageOptions.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export default LanguageSwitcher;
