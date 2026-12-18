import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { useAuth } from "@/auth/auth-context";
import type { Role } from "@/lib/api";
import { HomePage } from "@/pages/home-page";
import { SearchPage } from "@/pages/search-page";
import { PropertyDetailPage } from "@/pages/property-detail-page";
import { SignInPage } from "@/pages/sign-in-page";
import { RegisterPage } from "@/pages/register-page";
import { ForgotPasswordPage } from "@/pages/forgot-password-page";
import { AccountStatusPage } from "@/pages/account-status-page";
import { WorkspacePage } from "@/pages/workspace-page";
import { TenantBookingsPage } from "@/pages/tenant-bookings-page";
import { ManagerBookingsPage } from "@/pages/manager-bookings-page";
import { ManagerPropertiesPage } from "@/pages/manager-properties-page";
import { AdminModerationPage } from "@/pages/admin-moderation-page";
import { TenantInvoicesPage } from "@/pages/tenant-invoices-page";
import { EarningsPage } from "@/pages/earnings-page";
import { MaintenancePage } from "@/pages/maintenance-page";

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex-1">
        <Outlet />
      </div>
      <SiteFooter />
    </div>
  );
}

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) {
    return <main className="p-8 text-sm text-ink/60">Checking session...</main>;
  }
  if (!user) return <Navigate to="/sign-in" replace />;
  return <Outlet />;
}

function RequireApproved() {
  const { user, loading } = useAuth();
  if (loading) {
    return <main className="p-8 text-sm text-ink/60">Checking session...</main>;
  }
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.status === "PENDING") return <Navigate to="/account/pending" replace />;
  if (user.status === "REJECTED") return <Navigate to="/account/rejected" replace />;
  if (user.status === "SUSPENDED") return <Navigate to="/account/suspended" replace />;
  return <Outlet />;
}

function RequireRole({ roles }: { roles: Role[] }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <main className="p-8 text-sm text-ink/60">Checking session...</main>;
  }
  if (!user) return <Navigate to="/sign-in" replace />;
  const allowed = roles.some((role) => user.roles.includes(role));
  if (!allowed) {
    if (user.roles.includes("ADMIN")) return <Navigate to="/app/admin" replace />;
    if (user.roles.includes("MANAGER")) return <Navigate to="/app/manager" replace />;
    if (user.roles.includes("TENANT")) return <Navigate to="/app/tenant" replace />;
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) {
    return <main className="p-8 text-sm text-ink/60">Checking session...</main>;
  }
  if (user) {
    if (user.status === "PENDING") return <Navigate to="/account/pending" replace />;
    if (user.status === "REJECTED") return <Navigate to="/account/rejected" replace />;
    if (user.status === "SUSPENDED") return <Navigate to="/account/suspended" replace />;
    if (user.roles.includes("ADMIN")) return <Navigate to="/app/admin" replace />;
    if (user.roles.includes("MANAGER")) return <Navigate to="/app/manager" replace />;
    return <Navigate to="/app/tenant" replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/properties/:id" element={<PropertyDetailPage />} />

        <Route element={<GuestOnly />}>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route
            path="/account/pending"
            element={
              <AccountStatusPage
                title="Account pending approval"
                body="Your registration is waiting for an administrator. Protected workspace data stays locked."
              />
            }
          />
          <Route
            path="/account/rejected"
            element={
              <AccountStatusPage
                title="Registration not approved"
                body="This account was rejected and cannot open Letwell workspaces."
              />
            }
          />
          <Route
            path="/account/suspended"
            element={
              <AccountStatusPage
                title="Account suspended"
                body="This account is suspended. Protected data remains locked even with a local token."
              />
            }
          />
        </Route>
      </Route>

      <Route element={<RequireApproved />}>
        <Route element={<RequireRole roles={["TENANT"]} />}>
          <Route path="/app/tenant" element={<WorkspacePage role="TENANT" />} />
          <Route path="/app/tenant/bookings" element={<TenantBookingsPage />} />
          <Route path="/app/tenant/invoices" element={<TenantInvoicesPage />} />
          <Route path="/app/tenant/invoices/:invoiceId" element={<TenantInvoicesPage />} />
          <Route path="/app/tenant/maintenance" element={<MaintenancePage />} />
        </Route>
        <Route element={<RequireRole roles={["MANAGER"]} />}>
          <Route path="/app/manager" element={<WorkspacePage role="MANAGER" />} />
          <Route path="/app/manager/properties" element={<ManagerPropertiesPage />} />
          <Route path="/app/manager/bookings" element={<ManagerBookingsPage />} />
          <Route path="/app/manager/earnings" element={<EarningsPage role="MANAGER" />} />
          <Route path="/app/manager/maintenance" element={<MaintenancePage />} />
        </Route>
        <Route element={<RequireRole roles={["ADMIN"]} />}>
          <Route path="/app/admin" element={<WorkspacePage role="ADMIN" />} />
          <Route path="/app/admin/moderation" element={<AdminModerationPage />} />
          <Route path="/app/admin/earnings" element={<EarningsPage role="ADMIN" />} />
          <Route path="/app/admin/maintenance" element={<MaintenancePage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
