import { lazy, Suspense, useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import DashboardLogin from "./DashboardLogin.jsx";

const AdminDashboard = lazy(() => import("./AdminDashboard.jsx"));
const OrganizationDashboard = lazy(() => import("./OrganizationDashboard.jsx"));
const SalesDashboard = lazy(() => import("./SalesDashboard.jsx"));

export default function DashboardPortal({ page }) {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/auth/me")
      .then(result => {
        if (active) setUser(result.user);
      })
      .catch(error => {
        if (active) setSessionError(`Unable to check staff access: ${error.message}`);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => { active = false; };
  }, []);

  async function signIn(email, password) {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: { email, password }
    });
    setUser(result.user);
    setSessionError("");
  }

  async function signOut() {
    try {
      await apiRequest("/auth/logout", { method: "POST", body: {} });
      setSessionError("");
    } catch (error) {
      setSessionError(`Unable to sign out from the server: ${error.message}`);
    } finally {
      setUser(null);
    }
  }

  if (checkingSession) return <div className="dashboard-auth-loading">Checking dashboard access…</div>;
  if (!user) return <DashboardLogin onSignIn={signIn} storageError={sessionError} />;
  if (!user.dashboardAccess?.includes(page)) {
    return <DashboardLogin accessDenied onSignOut={signOut} storageError={sessionError} />;
  }

  const Dashboard = page === "admin" ? AdminDashboard : page === "organization" ? OrganizationDashboard : SalesDashboard;
  return <Suspense fallback={<div className="dashboard-auth-loading">Loading dashboard…</div>}>
    <Dashboard onLogout={signOut} />
  </Suspense>;
}
