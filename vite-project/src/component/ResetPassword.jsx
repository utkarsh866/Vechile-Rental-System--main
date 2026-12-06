import React, { useState } from "react";
import "./login.css";
import { Link, useLocation, useNavigate } from "react-router-dom";

export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(location.state?.email || "");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMessage("Please enter your registered email address.");
      return;
    }

    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        setErrorMessage(data.message || "Could not verify email.");
        setLoading(false);
        return;
      }

      setResetToken(data.resetToken);
      setStep(2);
      setLoading(false);
    } catch (error) {
      setErrorMessage(error.message);
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      setErrorMessage(null);

      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetToken, newPassword }),
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        setErrorMessage(data.message || "Unable to reset password.");
        setLoading(false);
        return;
      }

      setLoading(false);
      setSuccessMessage("Password reset successful! Redirecting to Sign In...");
      setTimeout(() => {
        navigate("/sign-in");
      }, 1500);
    } catch (error) {
      setErrorMessage(error.message);
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper custom-background">
      <div className="auth-inner SBOX auth-card">
        <h3>Reset Password</h3>

        {errorMessage && <div className="alert alert-danger">{errorMessage}</div>}
        {successMessage && <div className="alert alert-success">{successMessage}</div>}

        {step === 1 ? (
          <form onSubmit={handleVerifyEmail}>
            <p className="reset-subtitle">
              Enter your registered email to verify your account and set a new password.
            </p>
            <div className="mb-3 text-start">
              <label htmlFor="reset-email">Email address</label>
              <input
                type="email"
                id="reset-email"
                className="form-control"
                placeholder="Enter registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="d-grid">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? "Verifying..." : "Continue"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetPassword}>
            <p className="reset-subtitle">
              Setting a new password for <strong>{email}</strong>
            </p>
            <div className="mb-3 text-start">
              <label htmlFor="new-password">New Password</label>
              <input
                type="password"
                id="new-password"
                className="form-control"
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="mb-3 text-start">
              <label htmlFor="confirm-password">Confirm Password</label>
              <input
                type="password"
                id="confirm-password"
                className="form-control"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <div className="d-grid">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || Boolean(successMessage)}
              >
                {loading ? "Resetting..." : "Reset Password"}
              </button>
            </div>
          </form>
        )}

        <p className="forgot-password text-right mt-3 mb-0">
          Remember your password?{" "}
          <Link to="/sign-in" className="text-decoration-none">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
