import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'orient-transport-language';
const LANGUAGES = ['en', 'fr', 'ar'];

const translations = {
  en: {},
  fr: {
    'Main navigation': 'Navigation principale',
    'Toggle sidebar': 'Afficher/masquer le menu',
    Dashboard: 'Tableau de bord',
    Users: 'Utilisateurs',
    Trailers: 'Remorques',
    Trucks: 'Camions',
    Drivers: 'Chauffeurs',
    Missions: 'Missions',
    'Weekly Missions': 'Missions hebdomadaires',
    'Shipment Tracking': 'Suivi des expéditions',
    'Operating Expenses': 'Dépenses de fonctionnement',
    'Fuel Expenses': 'Dépenses de carburant',
    'Tire Status': 'État des pneus',
    Settings: 'Paramètres',
    'Alerts & Warnings': 'Alertes et avertissements',
    'Refresh alerts': 'Actualiser les alertes',
    'Loading alerts...': 'Chargement des alertes...',
    'No alerts at this time': 'Aucune alerte pour le moment',
    Expired: 'Expirées',
    'Soon to Expire': 'Expirent bientôt',
    'Trial and Activation': 'Essai et activation',
    'Search by task name...': 'Rechercher par nom de tâche...',
    'Search by expense type...': 'Rechercher par type de dépense...',
    'Search by payment type or truck...': 'Rechercher par type de paiement ou camion...',
    'Search by tire, truck or note...': 'Rechercher par pneu, camion ou note...',
    'Search by driver or truck...': 'Rechercher par chauffeur ou camion...',
    'Search by task code or name...': 'Rechercher par code ou nom de tâche...',
    'Search by driver name or license...': 'Rechercher par nom ou permis du chauffeur...',
    'Search by truck number, plate, or model...': 'Rechercher par numéro, plaque ou modèle du camion...',
    'Search by trailer plate or model...': 'Rechercher par plaque ou modèle de remorque...',
    'Search ...': 'Rechercher...',
    'Your complete transport management solution': 'Votre solution complète de gestion du transport',
    'Transport Management': 'Gestion du transport',
    'Track your drivers, trailers, and missions with ease': 'Suivez facilement vos chauffeurs, remorques et missions',
    'Financial Tracking': 'Suivi financier',
    'Real-time financial tracking': 'Suivi financier en temps réel',
    'Detailed Reports': 'Rapports détaillés',
    'Detailed reports and analytics': 'Rapports détaillés et analyses',
    'Monitor driver earnings, expenses, and commissions in real-time': 'Suivez les revenus, dépenses et commissions des chauffeurs en temps réel',
    'Generate custom reports to analyze transport operations and performance': 'Créez des rapports personnalisés pour analyser les opérations et les performances',
    'Simplified Transport management': 'Gestion simplifiée du transport',
    'Hide': 'Masquer',
    'Show': 'Afficher',
    'introduction': 'la présentation',
    'Welcome to Orient ': 'Bienvenue chez Orient',
    'Access your management dashboard': 'Accédez à votre tableau de bord de gestion',
    Username: "Nom d'utilisateur",
    Password: 'Mot de passe',
    'Enter your username': "Saisissez votre nom d'utilisateur",
    'Enter your password': 'Saisissez votre mot de passe',
    'Signing in...': 'Connexion...',
    'Sign In': 'Se connecter',
    'Please enter both username and password': "Veuillez saisir votre nom d'utilisateur et votre mot de passe",
    'Invalid username or password': "Nom d'utilisateur ou mot de passe invalide",
    'Language': 'Langue',
    'Choose the language used in the application.': "Choisissez la langue de l'application.",
    'Account Information': 'Informations du compte',
    Role: 'Rôle',
    'Change Password': 'Changer le mot de passe',
    'Current Password': 'Mot de passe actuel',
    'New Password': 'Nouveau mot de passe',
    'Confirm New Password': 'Confirmer le nouveau mot de passe',
    'Update Password': 'Mettre à jour le mot de passe',
    'Enter current password': 'Saisissez le mot de passe actuel',
    'Enter new password': 'Saisissez le nouveau mot de passe',
    'Confirm new password': 'Confirmez le nouveau mot de passe',
    Account: 'Compte',
    'Expense Types': 'Types de dépenses',
    'Tire Management': 'Gestion des pneus',
    Add: 'Ajouter',
    Edit: 'Modifier',
    Delete: 'Supprimer',
  },
  ar: {
    'Main navigation': 'التنقل الرئيسي',
    'Toggle sidebar': 'إظهار أو إخفاء القائمة',
    Dashboard: 'لوحة التحكم',
    Users: 'المستخدمون',
    Trailers: 'المقطورات',
    Trucks: 'الشاحنات',
    Drivers: 'السائقون',
    Missions: 'المهام',
    'Weekly Missions': 'المهام الأسبوعية',
    'Shipment Tracking': 'تتبع الشحنات',
    'Operating Expenses': 'مصاريف التشغيل',
    'Fuel Expenses': 'مصاريف الوقود',
    'Tire Status': 'حالة الإطارات',
    Settings: 'الإعدادات',
    'Alerts & Warnings': 'التنبيهات والتحذيرات',
    'Refresh alerts': 'تحديث التنبيهات',
    'Loading alerts...': 'جارٍ تحميل التنبيهات...',
    'No alerts at this time': 'لا توجد تنبيهات حاليًا',
    Expired: 'منتهية الصلاحية',
    'Soon to Expire': 'تنتهي قريبًا',
    'Trial and Activation': 'التجربة والتفعيل',
    'Search by task name...': 'البحث باسم المهمة...',
    'Search by expense type...': 'البحث بنوع المصروف...',
    'Search by payment type or truck...': 'البحث بنوع الدفع أو الشاحنة...',
    'Search by tire, truck or note...': 'البحث بالإطار أو الشاحنة أو الملاحظة...',
    'Search by driver or truck...': 'البحث بالسائق أو الشاحنة...',
    'Search by task code or name...': 'البحث برمز المهمة أو اسمها...',
    'Search by driver name or license...': 'البحث باسم السائق أو رخصته...',
    'Search by truck number, plate, or model...': 'البحث برقم الشاحنة أو لوحتها أو طرازها...',
    'Search by trailer plate or model...': 'البحث بلوحة المقطورة أو طرازها...',
    'Search ...': 'بحث...',
    'Your complete transport management solution': 'حلّك المتكامل لإدارة النقل',
    'Transport Management': 'إدارة النقل',
    'Track your drivers, trailers, and missions with ease': 'تابع السائقين والمقطورات والمهام بسهولة',
    'Financial Tracking': 'التتبع المالي',
    'Real-time financial tracking': 'متابعة مالية فورية',
    'Detailed Reports': 'تقارير مفصلة',
    'Detailed reports and analytics': 'تقارير مفصلة وتحليلات',
    'Monitor driver earnings, expenses, and commissions in real-time': 'تابع أرباح السائقين ومصاريفهم وعمولاتهم لحظيًا',
    'Generate custom reports to analyze transport operations and performance': 'أنشئ تقارير مخصصة لتحليل عمليات النقل والأداء',
    'Simplified Transport management': 'إدارة مبسطة للنقل',
    Hide: 'إخفاء',
    Show: 'إظهار',
    introduction: 'المقدمة',
    'Welcome to Orient': 'مرحبًا بك في أورينت',
    'Access your management dashboard': 'ادخل إلى لوحة إدارة النظام',
    Username: 'اسم المستخدم',
    Password: 'كلمة المرور',
    'Enter your username': 'أدخل اسم المستخدم',
    'Enter your password': 'أدخل كلمة المرور',
    'Signing in...': 'جارٍ تسجيل الدخول...',
    'Sign In': 'تسجيل الدخول',
    'Please enter both username and password': 'يرجى إدخال اسم المستخدم وكلمة المرور',
    'Invalid username or password': 'اسم المستخدم أو كلمة المرور غير صحيحة',
    Language: 'اللغة',
    'Choose the language used in the application.': 'اختر اللغة المستخدمة في التطبيق.',
    'Account Information': 'معلومات الحساب',
    Role: 'الدور',
    'Change Password': 'تغيير كلمة المرور',
    'Current Password': 'كلمة المرور الحالية',
    'New Password': 'كلمة المرور الجديدة',
    'Confirm New Password': 'تأكيد كلمة المرور الجديدة',
    'Update Password': 'تحديث كلمة المرور',
    'Enter current password': 'أدخل كلمة المرور الحالية',
    'Enter new password': 'أدخل كلمة المرور الجديدة',
    'Confirm new password': 'أكد كلمة المرور الجديدة',
    Account: 'الحساب',
    'Expense Types': 'أنواع المصاريف',
    'Tire Management': 'إدارة الإطارات',
    Add: 'إضافة',
    Edit: 'تعديل',
    Delete: 'حذف',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const savedLanguage = window.localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.includes(savedLanguage) ? savedLanguage : 'en';
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (text) => translations[language][text] || text,
  }), [language]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

export const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
  { value: 'ar', label: 'العربية' },
];
