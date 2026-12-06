import React, { useState } from "react";
import './login.css';
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { GoogleAuthProvider, getAuth, signInWithPopup } from "firebase/auth";
import { app } from "../firebase";
import { signInSuccess } from "../redux/user/userSlice";

export default function Login() {
  const [formData, setFormData] = useState({});
  const [errorMessage, setErrorMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const completeSignIn = (data) => {
    dispatch(signInSuccess(data));
    localStorage.setItem(
      'user',
      JSON.stringify({
        _id: data._id,
        username: data.username,
        email: data.email,
        profilePicture: data.profilePicture || '',
        isAdmin: data.isAdmin || false,
        token: data.token || '',
      })
    );
    navigate('/userDetails');
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value.trim() });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.password) {
      setErrorMessage("Please fill all fields");
      return;
    }

    try {
      setLoading(true);
      setErrorMessage(null);

      const res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        setErrorMessage(data.message || 'Invalid credentials');
        setLoading(false);
        return;
      }

      setLoading(false);
      completeSignIn(data);
    } catch (error) {
      setErrorMessage(error.message);
      setLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    try {
      setGoogleLoading(true);
      setErrorMessage(null);

      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      const resultsFromGoogle = await signInWithPopup(auth, provider);

      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: resultsFromGoogle.user.displayName,
          email: resultsFromGoogle.user.email,
          googlePhotoUrl: resultsFromGoogle.user.photoURL,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.success === false) {
        setErrorMessage(data.message || 'Google sign in failed');
        setGoogleLoading(false);
        return;
      }

      setGoogleLoading(false);
      completeSignIn(data);
    } catch (error) {
      setErrorMessage(error.message || 'Could not sign in with Google');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="auth-wrapper custom-background">
      <div className="auth-inner SBOX auth-card">
        <form onSubmit={handleSubmit}>
          <h3>Sign In</h3>

          {errorMessage && (
            <div className="alert alert-danger">{errorMessage}</div>
          )}

          <div className="mb-3 text-start">
            <label htmlFor="email">Email address</label>
            <input
              type="email"
              id="email"
              className="form-control"
              placeholder="Enter email"
              onChange={handleChange}
            />
          </div>

          <div className="mb-2 text-start">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              className="form-control"
              placeholder="******"
              onChange={handleChange}
            />
          </div>

          <div className="forgot-link-row">
            <Link
              to="/reset-password"
              state={{ email: formData.email || '' }}
              className="forgot-link"
            >
              Forgot Password?
            </Link>
          </div>

          <div className="d-grid">
            <button type="submit" className="btn btn-primary" disabled={loading || googleLoading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </div>

          <div className="auth-divider">
            <span>OR</span>
          </div>

          <div className="d-grid">
            <button
              type="button"
              className="google-auth-btn"
              onClick={handleGoogleClick}
              disabled={loading || googleLoading}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>
          </div>

          <p className="forgot-password text-right mt-3 mb-0">
            Don't have an account?{" "}
            <Link to="/sign-up" className="text-decoration-none">
              Sign Up
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
