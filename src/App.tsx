import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { LanguageProvider } from './i18n'
import { RequireAuth, RequireManager, Index } from './auth/Guards'
import Layout from './components/Layout'
import Login from './pages/Login'
import RequestsPage from './pages/requests/RequestsPage'
import RoomsPage from './pages/rooms/RoomsPage'
import FacilitiesPage from './pages/facilities/FacilitiesPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import CanteenPage from './pages/canteen/CanteenPage'
import MyOrdersPage from './pages/canteen/MyOrdersPage'
import ManagePage from './pages/canteen/ManagePage'
import CanteenLayout from './pages/canteen/CanteenLayout'
import HomePage from './pages/home/HomePage'
import UsersPage from './pages/users/UsersPage'
import SetPassword from './pages/SetPassword'
import WorkspaceLayout from './pages/workspace/WorkspaceLayout'
import DesksPage from './pages/workspace/DesksPage'
import DeskAdminPage from './pages/workspace/DeskAdminPage'

export default function App() {
  return <LanguageProvider><AuthProvider><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/set-password" element={<SetPassword />} />
    <Route element={<RequireAuth><Layout /></RequireAuth>}>
      <Route path="/" element={<Index manager={<DashboardPage />} employee={<HomePage />} />} />
      <Route path="/dashboard" element={<Navigate to="/" replace />} />
      <Route path="/users" element={<RequireManager><UsersPage /></RequireManager>} />
      <Route path="/rooms" element={<Navigate to="/workspace/rooms" replace />} />
      <Route path="/workspace" element={<WorkspaceLayout />}>
        <Route index element={<Navigate to="rooms" replace />} />
        <Route path="rooms" element={<RoomsPage />} />
        <Route path="desks" element={<DesksPage />} />
        <Route path="plan" element={<RequireManager><DeskAdminPage /></RequireManager>} />
      </Route>
      <Route path="/facilities" element={<RequireManager><FacilitiesPage /></RequireManager>} />
      <Route path="/requests" element={<RequestsPage />} />
      <Route path="/canteen" element={<CanteenLayout />}>
        <Route index element={<CanteenPage />} />
        <Route path="my" element={<MyOrdersPage />} />
        <Route path="manage" element={<RequireManager><ManagePage /></RequireManager>} />
      </Route>
    </Route>
  </Routes></BrowserRouter></AuthProvider></LanguageProvider>
}
