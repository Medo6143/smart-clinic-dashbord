import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/providers/AuthProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import LoginPage from "@/pages/auth/LoginPage";
import SuperAdminDashboard from "@/pages/super-admin/DashboardPage";
import SetupAdminPage from "@/pages/super-admin/SetupAdminPage";
import ClinicsPage from "@/pages/super-admin/ClinicsPage";
import AddClinicPage from "@/pages/super-admin/AddClinicPage";
import EditClinicPage from "@/pages/super-admin/EditClinicPage";
import SuperAdminAppointmentsPage from "@/pages/super-admin/AppointmentsPage";
import ClinicAdminDashboard from "@/pages/clinic-admin/DashboardPage";
import AppointmentsPage from "@/pages/clinic-admin/AppointmentsPage";
import PatientsPage from "@/pages/clinic-admin/PatientsPage";
import PrescriptionsPage from "@/pages/clinic-admin/PrescriptionsPage";
import ReportsPage from "@/pages/clinic-admin/ReportsPage";
import MessagesPage from "@/pages/clinic-admin/MessagesPage";
import SettingsPage from "@/pages/clinic-admin/SettingsPage";
import FinancePage from "@/pages/clinic-admin/FinancePage";
import StaffPage from "@/pages/clinic-admin/StaffPage";
import UsersManagementPage from "@/pages/super-admin/UsersManagementPage";
import SystemReportsPage from "@/pages/super-admin/SystemReportsPage";
import UnauthorizedPage from "@/pages/error/UnauthorizedPage";
import DoctorDashboard from "@/pages/doctor/DashboardPage";
import DoctorAppointments from "@/pages/doctor/AppointmentsPage";
import DoctorCalendar from "@/pages/doctor/CalendarPage";
import DoctorPrescriptions from "@/pages/doctor/PrescriptionsPage";
import DoctorPatients from "@/pages/doctor/PatientsPage";
import DoctorMessages from "@/pages/doctor/MessagesPage";
import DoctorFollowUps from "@/pages/doctor/FollowUpReviewPage";
import SuperAdminMessages from "@/pages/super-admin/MessagesPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Super Admin Routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["superadmin"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
            <Route path="/super-admin/setup" element={<SetupAdminPage />} />
            <Route path="/super-admin/clinics" element={<ClinicsPage />} />
            <Route path="/super-admin/clinics/new" element={<AddClinicPage />} />
            <Route path="/super-admin/clinics/:id/edit" element={<EditClinicPage />} />
            <Route path="/super-admin/appointments" element={<SuperAdminAppointmentsPage />} />
            <Route path="/super-admin/users" element={<UsersManagementPage />} />
            <Route path="/super-admin/reports" element={<SystemReportsPage />} />
            <Route path="/super-admin/messages" element={<SuperAdminMessages />} />
          </Route>

          {/* Clinic Admin Routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["admin", "superadmin"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/clinic-admin/dashboard" element={<ClinicAdminDashboard />} />
            <Route path="/clinic-admin/appointments" element={<AppointmentsPage />} />
            <Route path="/clinic-admin/patients" element={<PatientsPage />} />
            <Route path="/clinic-admin/prescriptions" element={<PrescriptionsPage />} />
            <Route path="/clinic-admin/reports" element={<ReportsPage />} />
            <Route path="/clinic-admin/finance" element={<FinancePage />} />
            <Route path="/clinic-admin/staff" element={<StaffPage />} />
            <Route path="/clinic-admin/messages" element={<MessagesPage />} />
            <Route path="/clinic-admin/settings" element={<SettingsPage />} />
          </Route>

          {/* Doctor Routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={["doctor", "admin", "superadmin"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
            <Route path="/doctor/appointments" element={<DoctorAppointments />} />
            <Route path="/doctor/calendar" element={<DoctorCalendar />} />
            <Route path="/doctor/patients" element={<DoctorPatients />} />
            <Route path="/doctor/prescriptions" element={<DoctorPrescriptions />} />
            <Route path="/doctor/messages" element={<DoctorMessages />} />
            <Route path="/doctor/followups" element={<DoctorFollowUps />} />
          </Route>

          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Fallback */}
          <Route path="*" element={<LoginPage />} />
        </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
