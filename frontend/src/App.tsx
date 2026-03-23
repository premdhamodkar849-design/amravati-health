import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

// Patient pages
import Discover from './pages/patient/Discover'
import HospitalDetail from './pages/patient/HospitalDetail'
import DepartmentSelect from './pages/patient/DepartmentSelect'
import Register from './pages/patient/Register'
import TokenScreen from './pages/patient/TokenScreen'
import LiveTracking from './pages/patient/LiveTracking'
import Emergency from './pages/patient/Emergency'

// Doctor pages
import DoctorLogin from './pages/doctor/DoctorLogin'
import DoctorDashboard from './pages/doctor/DoctorDashboard'

// Staff pages
import StaffLogin from './pages/staff/StaffLogin'
import StaffDashboard from './pages/staff/StaffDashboard'

// Admin pages
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Default */}
        <Route path="/" element={<Navigate to="/discover" replace />} />

        {/* Patient routes */}
        <Route path="/discover" element={<Discover />} />
        <Route path="/hospital/:id" element={<HospitalDetail />} />
        <Route path="/hospital/:id/department" element={<DepartmentSelect />} />
        <Route path="/register" element={<Register />} />
        <Route path="/token/:id" element={<TokenScreen />} />
        <Route path="/tracking/:id" element={<LiveTracking />} />
        <Route path="/emergency" element={<Emergency />} />

        {/* Doctor routes */}
        <Route path="/doctor/login" element={<DoctorLogin />} />
        <Route path="/doctor/dashboard" element={<DoctorDashboard />} />

        {/* Staff routes */}
        <Route path="/staff/login" element={<StaffLogin />} />
        <Route path="/staff/dashboard" element={<StaffDashboard />} />

        {/* Admin routes */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App