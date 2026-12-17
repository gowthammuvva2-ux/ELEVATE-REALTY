import { useState } from "react";
import "./dashboard-auth.css";

export default function DashboardLogin({ onSignIn, storageError, accessDenied = false, onSignOut }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await onSignIn(email, password);
    } catch (signInError) {
      setError(signInError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return <main className="dashboard-login-page">
    <section className="dashboard-login-card" aria-labelledby="dashboard-login-title">
      <a href="/index.html" className="dashboard-login-brand" aria-label="Elevate Realty home">
        <img src="/elevate-realty-logo.png" alt="Elevate Realty" />
      </a>
      <p className="dashboard-login-eyebrow">ELEVATE REALTY WORKSPACE</p>
      <h1 id="dashboard-login-title">{accessDenied ? "Staff access required" : "Sign in to your dashboard"}</h1>
      <p className="dashboard-login-copy">{accessDenied ? "This account does not have permission to open this dashboard. Contact your workspace owner for access." : "Use an authorized staff account to access this workspace."}</p>
      {storageError && <p className="dashboard-login-error" role="alert">{storageError}</p>}
      {error && <p className="dashboard-login-error" role="alert">{error}</p>}
      {accessDenied ? <button className="dashboard-login-submit" type="button" onClick={onSignOut}>Sign out <span>→</span></button> : <form className="dashboard-login-form" onSubmit={submit}>
        <label>Email address
          <input autoComplete="username" type="email" required value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <span className="dashboard-password-field">
            <input autoComplete="current-password" required type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} />
            <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button>
          </span>
        </label>
        <button className="dashboard-login-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? "Signing in..." : "Sign in"} <span>→</span></button>
      </form>}
    </section>
  </main>;
}
