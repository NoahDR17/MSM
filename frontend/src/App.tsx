import { Navigate, Route, Routes } from "react-router";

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
        <Route path="/" element={<HomePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
