import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { LanguageProvider } from './i18n'
import { RequireAuth, RequireManager } from './auth/Guards'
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

export default function App() {
  return <LanguageProvider><AuthProvider><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/set-password" element={<SetPassword />} />
    <Route element={<RequireAuth><Layout /></RequireAuth>}>
      <Route path="/" element={<HomePage />} />
      <Route path="/dashboard" element={<RequireManager><DashboardPage /></RequireManager>} />
      <Route path="/users" element={<RequireManager><UsersPage /></RequireManager>} />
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
