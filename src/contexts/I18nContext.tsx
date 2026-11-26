import React, { createContext, useContext, useEffect, useState } from 'react';
import { Snackbar, Alert } from '@mui/material';

export type Language = 'fr' | 'ar' | 'en';

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  fr: {
    dashboard: 'Tableau de bord',
    products: 'Produits',
    catalog: 'Catalogue optique',
    inventory: 'Inventaire & stock',
    sales: 'Ventes & POS',
    purchases: 'Achats',
    orders: 'Commandes clients',
    clients: 'Clients',
    prescriptions: 'Prescriptions optiques',
    appointments: 'Rendez-vous',
    repairs: 'Atelier & réparations',
    suppliers: 'Fournisseurs',
    brands: 'Marques',
    promotions: 'Promotions',
    cash: 'Caisse',
    invoices: 'Factures et devis',
    expenses: 'Dépenses',
    reports: 'Rapports & statistiques',
    employees: 'Employés & utilisateurs',
    stores: 'Magasins & succursales',
    notifications: 'Notifications',
    settings: 'Paramètres',
    help: "Centre d'aide",
    instances: 'Instances & accès clients',
    audit: 'Traçabilité & logs',
    quickAdd: 'Ajout rapide',
    allStores: 'Tous les magasins',
    logout: 'Déconnexion',
  },
  ar: {
    dashboard: 'لوحة القيادة',
    products: 'المنتجات',
    catalog: 'الكتالوج البصري',
    inventory: 'المخزون والجرد',
    sales: 'المبيعات ونقطة البيع',
    purchases: 'المشتريات',
    orders: 'طلبات الزبناء',
    clients: 'الزبناء',
    prescriptions: 'الوصفات الطبية البصرية',
    appointments: 'المواعيد',
    repairs: 'الورشة والإصلاحات',
    suppliers: 'الموردون',
    brands: 'العلامات التجارية',
    promotions: 'العروض الترويجية',
    cash: 'الصندوق',
    invoices: 'الفواتير وعروض الأسعار',
    expenses: 'المصاريف',
    reports: 'التقارير والإحصائيات',
    employees: 'الموظفون والصلاحيات',
    stores: 'المتاجر والفروع',
    notifications: 'الإشعارات',
    settings: 'الإعدادات',
    help: 'مركز المساعدة',
    instances: 'إدارة المساحات والحسابات',
    audit: 'سجلات التتبع والأمان',
    quickAdd: 'إضافة سريعة',
    allStores: 'جميع المتاجر',
    logout: 'تسجيل الخروج',
  },
  en: {
    dashboard: 'Dashboard',
    products: 'Products',
    catalog: 'Optical Catalog',
    inventory: 'Inventory & Stock',
    sales: 'POS & Sales',
    purchases: 'Purchases',
    orders: 'Customer Orders',
    clients: 'Clients',
    prescriptions: 'Optical Prescriptions',
    appointments: 'Appointments',
    repairs: 'Workshop & Repairs',
    suppliers: 'Suppliers',
    brands: 'Brands',
    promotions: 'Promotions',
    cash: 'Cash Register',
    invoices: 'Invoices & Quotes',
    expenses: 'Expenses',
    reports: 'Reports & Analytics',
    employees: 'Staff & Permissions',
    stores: 'Stores & Branches',
    notifications: 'Notifications',
    settings: 'Settings',
    help: 'Help Center',
    instances: 'Client Instances',
    audit: 'Access & Audit Logs',
    quickAdd: 'Quick Add',
    allStores: 'All Stores',
    logout: 'Sign Out',
  },
};

interface ToastState {
  open: boolean;
  message: string;
  severity: 'success' | 'error' | 'warning' | 'info';
}

interface I18nContextValue {
  lang: Language;
  dir: 'ltr' | 'rtl';
  setLang: (l: Language) => void;
  t: (key: string) => string;
  notify: (message: string, severity?: ToastState['severity']) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('fr');
  const [toast, setToast] = useState<ToastState>({
    open: false,
    message: '',
    severity: 'success',
  });

  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, [dir, lang]);

  const t = (key: string) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.fr[key] || key;

  const notify = (message: string, severity: ToastState['severity'] = 'success') => {
    setToast({ open: true, message, severity });
  };

  return (
    <I18nContext.Provider value={{ lang, dir, setLang: setLangState, t, notify }}>
      {children}
      <Snackbar
        open={toast.open}
        autoHideDuration={3800}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ borderRadius: 2, fontWeight: 500 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
