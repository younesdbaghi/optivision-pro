import React, { useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CssBaseline, ThemeProvider, Box, CircularProgress } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { buildOptiVisionTheme } from './theme/muiTheme';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider, useI18n } from './contexts/I18nContext';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SuperAdminInstancesPage from './pages/SuperAdminInstancesPage';
import AuditLogsPage from './pages/AuditLogsPage';
import ProductsPage from './pages/ProductsPage';
import CatalogPage from './pages/CatalogPage';
import InventoryPage from './pages/InventoryPage';
import SalesPosPage from './pages/SalesPosPage';
import ClientsPage from './pages/ClientsPage';
import PrescriptionsPage from './pages/PrescriptionsPage';
import OrdersPage from './pages/OrdersPage';
import RepairsKanbanPage from './pages/RepairsKanbanPage';
import AppointmentsPage from './pages/AppointmentsPage';
import SuppliersPage from './pages/SuppliersPage';
import PurchasesPage from './pages/PurchasesPage';
import CashRegisterPage from './pages/CashRegisterPage';
import InvoicesPage from './pages/InvoicesPage';
import ExpensesPage from './pages/ExpensesPage';
import ReportsPage from './pages/ReportsPage';
import { BrandsPage, PromotionsPage } from './pages/BrandsPromotionsPages';
import EmployeesPage from './pages/EmployeesPage';
import StoresPage from './pages/StoresPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import HelpCenterPage from './pages/HelpCenterPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      retry: 1,
    },
  },
});

function ProtectedRoute({
  children,
  moduleKey,
  superAdminOnly,
}: {
  children: React.ReactNode;
  moduleKey?: string;
  superAdminOnly?: boolean;
}) {
  const { user, loading, hasPermission } = useAuth();
  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (superAdminOnly && user.role !== 'SUPER_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  if (moduleKey && !hasPermission(moduleKey)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const { dir } = useI18n();
  const theme = useMemo(() => buildOptiVisionTheme(dir), [dir]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={!loading && user ? <Navigate to="/dashboard" replace /> : <LoginPage />}
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="instances" element={<ProtectedRoute superAdminOnly><SuperAdminInstancesPage /></ProtectedRoute>} />
            <Route path="audit-logs" element={<ProtectedRoute superAdminOnly><AuditLogsPage /></ProtectedRoute>} />
            <Route path="dashboard" element={<ProtectedRoute moduleKey="dashboard"><DashboardPage /></ProtectedRoute>} />
            <Route path="products" element={<ProtectedRoute moduleKey="products"><ProductsPage /></ProtectedRoute>} />
            <Route path="catalog" element={<ProtectedRoute moduleKey="catalog"><CatalogPage /></ProtectedRoute>} />
            <Route path="inventory" element={<ProtectedRoute moduleKey="inventory"><InventoryPage /></ProtectedRoute>} />
            <Route path="sales" element={<ProtectedRoute moduleKey="sales"><SalesPosPage /></ProtectedRoute>} />
            <Route path="purchases" element={<ProtectedRoute moduleKey="purchases"><PurchasesPage /></ProtectedRoute>} />
            <Route path="orders" element={<ProtectedRoute moduleKey="orders"><OrdersPage /></ProtectedRoute>} />
            <Route path="clients" element={<ProtectedRoute moduleKey="clients"><ClientsPage /></ProtectedRoute>} />
            <Route path="prescriptions" element={<ProtectedRoute moduleKey="prescriptions"><PrescriptionsPage /></ProtectedRoute>} />
            <Route path="appointments" element={<ProtectedRoute moduleKey="appointments"><AppointmentsPage /></ProtectedRoute>} />
            <Route path="repairs" element={<ProtectedRoute moduleKey="repairs"><RepairsKanbanPage /></ProtectedRoute>} />
            <Route path="suppliers" element={<ProtectedRoute moduleKey="suppliers"><SuppliersPage /></ProtectedRoute>} />
            <Route path="brands" element={<ProtectedRoute moduleKey="brands"><BrandsPage /></ProtectedRoute>} />
            <Route path="promotions" element={<ProtectedRoute moduleKey="promotions"><PromotionsPage /></ProtectedRoute>} />
            <Route path="cash" element={<ProtectedRoute moduleKey="cash"><CashRegisterPage /></ProtectedRoute>} />
            <Route path="invoices" element={<ProtectedRoute moduleKey="invoices"><InvoicesPage /></ProtectedRoute>} />
            <Route path="expenses" element={<ProtectedRoute moduleKey="expenses"><ExpensesPage /></ProtectedRoute>} />
            <Route path="reports" element={<ProtectedRoute moduleKey="reports"><ReportsPage /></ProtectedRoute>} />
            <Route path="employees" element={<ProtectedRoute moduleKey="employees"><EmployeesPage /></ProtectedRoute>} />
            <Route path="stores" element={<ProtectedRoute moduleKey="stores"><StoresPage /></ProtectedRoute>} />
            <Route path="notifications" element={<ProtectedRoute moduleKey="notifications"><NotificationsPage /></ProtectedRoute>} />
            <Route path="settings" element={<ProtectedRoute moduleKey="settings"><SettingsPage /></ProtectedRoute>} />
            <Route path="help" element={<ProtectedRoute moduleKey="help"><HelpCenterPage /></ProtectedRoute>} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
