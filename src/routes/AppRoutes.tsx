import { useRecoveryLink } from '../hooks/useRecoveryLink'
import { Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { AdminUsersPage } from '../pages/AdminUsersPage'
import { ChangePasswordPage } from '../pages/ChangePasswordPage'
import { JwtPage } from '../pages/JwtPage'
import { RateLimitingPage } from '../pages/RateLimitingPage'
import { ResendVerificationPage } from '../pages/ResendVerificationPage'
import { env } from '../config/env'
import { Alert } from '../components/ui'
import { ApiLogsPage } from '../pages/ApiLogsPage'
import { AuthorizationPage } from '../pages/AuthorizationPage'
import { CsrfTestingPage } from '../pages/CsrfTestingPage'
import { DashboardPage } from '../pages/DashboardPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { ProfilePage } from '../pages/ProfilePage'
import { RegisterPage } from '../pages/RegisterPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { SessionPage } from '../pages/SessionPage'
import { SettingsPage } from '../pages/SettingsPage'
import { TestSuitePage } from '../pages/TestSuitePage'
import { UnauthorizedPage } from '../pages/UnauthorizedPage'
import { VerifyEmailPage } from '../pages/VerifyEmailPage'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'

export const AppRoutes = () => (
  <Routes>
    <Route element={<DashboardLayout />}>
      <Route index element={<DashboardPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="verify-email" element={env.recoveryAvailable ? <VerifyEmailPage /> : <RecoveryUnavailable />} />
      <Route path="forgot-password" element={env.recoveryAvailable ? <ForgotPasswordPage /> : <RecoveryUnavailable />} />
      <Route path="reset-password" element={env.recoveryAvailable ? <ResetPasswordPage /> : <RecoveryUnavailable />} />

      <Route path="resend-verification" element={env.recoveryAvailable ? <ResendVerificationPage /> : <RecoveryUnavailable />} />

      <Route element={<ProtectedRoute />}>
        <Route path="change-password" element={<ChangePasswordPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="session" element={<SessionPage />} />
      </Route>

      <Route path="jwt" element={<JwtPage />} />
      <Route path="rate-limiting" element={<RateLimitingPage />} />
      <Route path="authorization" element={<AuthorizationPage />} />
      <Route path="csrf" element={<CsrfTestingPage />} />
      <Route path="test-suite" element={<TestSuitePage />} />
      <Route path="api-logs" element={<ApiLogsPage />} />
      <Route path="settings" element={<SettingsPage />} />

      <Route element={<RoleRoute allowed={['ADMIN']} />}>
        <Route path="admin" element={<AdminUsersPage />} />
      </Route>

      <Route path="unauthorized" element={<UnauthorizedPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
)

const RecoveryUnavailable = () => {
  useRecoveryLink(false)
  return <Alert tone="info">Email verification and password recovery are unavailable in this environment.</Alert>
}
