import { useEffect, useRef, useState } from "react";
import { apiRequest } from "./api.js";

export default function AuthDialog({ open, mode, onModeChange, onSuccess, onClose }) {
  const dialogRef = useRef(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError("");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    setError("");
  }, [mode]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = data.get("password");
    if (mode === "register" && password !== data.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const result = await apiRequest(`/auth/${mode}`, {
        method: "POST",
        body: {
          name: data.get("name"),
          email: data.get("email"),
          password
        }
      });
      onSuccess(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return <dialog
    ref={dialogRef}
    className="account-dialog"
    aria-labelledby="account-dialog-title"
    onClose={onClose}
    onClick={event => {
      if (event.target === dialogRef.current) dialogRef.current.close();
    }}
  >
    <button className="account-dialog-close" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>×</button>
    <img className="account-dialog-logo" src="/elevate-realty-logo.png" alt="Elevate Realty" />
    <p className="eyebrow">{mode === "register" ? "JOIN ELEVATE REALTY" : "WELCOME BACK"}</p>
    <h2 id="account-dialog-title">{mode === "register" ? "Create your account" : "Sign in to your account"}</h2>
    <p className="account-dialog-copy">{mode === "register" ? "Save your details and stay connected with your property journey." : "Access your Elevate Realty account."}</p>
    <form className="account-form" onSubmit={submit}>
      {mode === "register" && <label>FULL NAME<input name="name" type="text" autoComplete="name" minLength="2" maxLength="120" required /></label>}
      <label>EMAIL ADDRESS<input name="email" type="email" autoComplete="email" maxLength="254" required /></label>
      <label>PASSWORD<input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 8 : undefined} maxLength="128" required /></label>
      {mode === "register" && <label>CONFIRM PASSWORD<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="128" required /></label>}
      {error && <p className="account-form-error" role="alert">{error}</p>}
      <button className="btn btn-dark account-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? "Please wait..." : mode === "register" ? "Create account" : "Log in"} <span>→</span></button>
    </form>
    <p className="account-switch">{mode === "register" ? "Already have an account?" : "New to Elevate Realty?"}{" "}
      <button type="button" onClick={() => onModeChange(mode === "register" ? "login" : "register")}>{mode === "register" ? "Log in" : "Register"}</button>
    </p>
  </dialog>;
}
