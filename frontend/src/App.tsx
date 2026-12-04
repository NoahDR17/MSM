import { Navigate, Route, Routes } from "react-router";

import AppShell from "./components/AppShell";
import ClientDetailPage from "./pages/clients/ClientDetailPage";
import ClientsPage from "./pages/clients/ClientsPage";
import EditClientPage from "./pages/clients/EditClientPage";
import NewClientPage from "./pages/clients/NewClientPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import SetupWizardPage from "./pages/SetupWizardPage";
import SignupPage from "./pages/SignupPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import { RequireAuth, RequireGuest } from "./routes/guards";

export default function App() {
  return (
    <Routes>
      {/* Logged-out pages */}
      <Route element={<RequireGuest />}>
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:key" element={<ResetPasswordPage />} />
      </Route>

      {/* Opened from an email, so it works whether or not someone is logged in */}
      <Route path="/verify-email/:key" element={<VerifyEmailPage />} />

      {/* Logged in, setup not finished */}
      <Route element={<RequireAuth mode="setup" />}>
        <Route path="/setup" element={<SetupWizardPage />} />
      </Route>

      {/* Logged in and set up */}
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/clients/new" element={<NewClientPage />} />
          <Route path="/clients/:id" element={<ClientDetailPage />} />
          <Route path="/clients/:id/edit" element={<EditClientPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
