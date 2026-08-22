import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import DoctorPage from "@/pages/DoctorPage";
import AdminPage from "@/pages/AdminPage";
import PatientPage from "../apps/patient-dashboard/src/pages/PatientPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/doctor" replace />} />
        <Route path="/doctor" element={<DoctorPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/patient" element={<PatientPage />} />
        <Route path="*" element={<Navigate to="/doctor" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
