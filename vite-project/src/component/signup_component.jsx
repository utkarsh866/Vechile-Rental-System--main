// // import React from "react";
// import './login.css';
// import { useState } from "react";
// import {Link} from "react-router-dom";
// import { useNavigate } from 'react-router-dom';
// export default function SignUp() {
//   const [formData, setFormData] = useState({});
//   const [errorMessage, setErrorMessage] = useState(null);
//   // const [loading, setLoading] = useState(false);
//   const navigate = useNavigate();
//   const handleChange = (e) => {
//     setFormData({ ...formData, [e.target.id]: e.target.value.trim() });
//   };
//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     if (!formData.username || !formData.email || !formData.password) {
//       return setErrorMessage('Please fill out all fields.');
//     }
//     try {
//       setLoading(true);
//       setErrorMessage(null);
//       const res = await fetch('/api/auth/signup', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify(formData),
//       });
//       const data = await res.json();
//       if (data.success === false) {
//         return setErrorMessage(data.message);
//       }
//       setLoading(false);
//       if(res.ok) {
//         navigate('/sign-in');
//       }
//     } catch (error) {
//       setErrorMessage(error.message);
//       setLoading(false);
//     }
//   };
//   return (
//     <div className="auth-wrapper custom-background">
//       <div className="auth-inner SBOX">
//         <form onSubmit={handleSubmit}>
//           <h3>Sign Up</h3>
//           <div className="mb-3">
//             <label>Username</label>
//             <input
//               type="text"
//               className="form-control"
//               placeholder="UserName"
//               onChange={handleChange}
//             />
//           </div>

//           <div className="mb-3">
//             <label>Email address</label>
//             <input
//               type="email"
//               className="form-control"
//               placeholder="Enter email"
//               onChange={handleChange}
//             />
//           </div>

//           <div className="mb-3">
//             <label>Password</label>
//             <input
//               type="password"
//               className="form-control"
//               placeholder="Enter password"
//               onChange={handleChange}
//             />
//           </div>
//           <div className="d-grid">
//             <button type="submit" className="btn btn-primary">
//               Sign Up
//             </button>
//           </div>
//           <p className="forgot-password text-right">
//             Already registered <Link to="/sign-in">sign in?</Link>
//           </p>
//         </form>
//       </div>
//     </div>
//   );
// }
import React, { useState } from "react";
import './login.css';
import { Link, useNavigate } from "react-router-dom";
import CustomAlertDialog from "./CustomAlertDialog";
// Bootstrap components are used in the JSX

export default function SignUp() {
  const [formData, setFormData] = useState({});
  const [errorMessage, setErrorMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isAdminSignup, setIsAdminSignup] = useState(false);
  const [adminCode, setAdminCode] = useState('');
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const navigate = useNavigate();

  const handleSuccessAlertClose = () => {
    setShowSuccessAlert(false);
    navigate('/sign-in');
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value.trim() });
  };

  const toggleAdminSignup = () => {
    setIsAdminSignup(!isAdminSignup);
  };

  const handleAdminCodeChange = (e) => {
    setAdminCode(e.target.value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username || !formData.email || !formData.password) {
      return setErrorMessage('Please fill out all fields.');
    }

    const payload = { ...formData };
    // Send adminCode to backend for server-side verification
    if (isAdminSignup) {
      if (!adminCode) {
        return setErrorMessage('Admin code is required for admin registration.');
      }
      payload.isAdmin = true;
      payload.adminCode = adminCode;
    }
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      console.log(data);
      setLoading(false);  // Stop loading after response
      if (!res.ok) {
        return setErrorMessage(data.message || 'An error occurred');
      }
      // Show success message and redirect to sign-in page
      setErrorMessage(null);
      // Native browser alert preserved for future reference:
      // alert('Registration successful! Please sign in.');
      // navigate('/sign-in');
      setShowSuccessAlert(true);
    } catch (error) {
      setErrorMessage(error.message);
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper custom-background">
      <div className="auth-inner SBOX">
        <form onSubmit={handleSubmit}>
          <h3>Sign Up</h3>
          {errorMessage && <div className="alert alert-danger">{errorMessage}</div>}
          <div className="mb-3">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              className="form-control"
              placeholder="Username"
              onChange={handleChange}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="email">Email address</label>
            <input
              type="email"
              id="email"
              className="form-control"
              placeholder="Enter email"
              onChange={handleChange}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              className="form-control"
              placeholder="Enter password"
              onChange={handleChange}
            />
          </div>

          <div className="mb-3 form-check">
            <input
              type="checkbox"
              className="form-check-input"
              id="adminCheck"
              checked={isAdminSignup}
              onChange={toggleAdminSignup}
            />
            <label className="form-check-label" htmlFor="adminCheck">
              Register as Admin
            </label>
          </div>

          {isAdminSignup && (
            <div className="mb-3">
              <label htmlFor="adminCode">Admin Code</label>
              <input
                type="password"
                className="form-control"
                id="adminCode"
                value={adminCode}
                onChange={handleAdminCodeChange}
                placeholder="Enter admin code"
              />
              <small className="form-text text-muted">
                Admin code is required for administrator registration.
              </small>
            </div>
          )}

          <div className="d-grid">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Signing Up...' : isAdminSignup ? 'Sign Up as Admin' : 'Sign Up'}
            </button>
          </div>

          <p className="forgot-password text-right mt-3">
            Already registered <Link to="/sign-in">sign in?</Link>
          </p>
        </form>
      </div>
      <CustomAlertDialog
        show={showSuccessAlert}
        title="Registration Successful"
        message="Registration successful! Please sign in."
        variant="success"
        confirmText="Go to Sign In"
        onConfirm={handleSuccessAlertClose}
        onClose={handleSuccessAlertClose}
      />
    </div>
  );
}
