import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { LanguageProvider } from './i18n'
import { RequireAuth, RequireManager } from './auth/Guards'
import { useAuth } from './auth/AuthContext'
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

function Home() { const { role } = useAuth(); return <Navigate to={role === 'office_manager' ? '/dashboard' : '/requests'} replace /> }

export default function App() {
  return <LanguageProvider><AuthProvider><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<RequireAuth><Layout /></RequireAuth>}>
      <Route path="/" element={<Home />} />
      <Route path="/dashboard" element={<RequireManager><DashboardPage /></RequireManager>} />
      <Route path="/rooms" element={<RoomsPage />} />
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
