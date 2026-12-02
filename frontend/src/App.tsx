import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { ProtectedRoute, RoleRoute } from './auth/ProtectedRoute'
import { LoginPage } from './pages/LoginPage'
import { Loader } from './components/Loader'
import { useAuth } from './auth/AuthContext'
import {
  AlertsPage, InventoryPage, OverviewPage, SettingsPage,
  TransactionsPage, UsersPage,
} from './pages/DashboardPages'

export default function App() {
  const { loading } = useAuth()
  if (loading) return <Loader label="Preparing your workspace..." />

  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route element={<RoleRoute allowed={['admin', 'supervisor']} />}>
          <Route path="users" element={<UsersPage />} />
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
