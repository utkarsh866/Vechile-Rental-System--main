import { useEffect, useState } from 'react';
import axios from 'axios';
import { Container, Nav, Navbar } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu, { getUserInitials, hasCustomAvatar } from './ProfileMenu';
import { updateFailure, updateStart, updateSuccess } from '../redux/user/userSlice';
import { getAuthHeaders } from '../utils/authHeaders';
import { uploadImageToFirebase } from '../utils/firebaseStorage';
import './EditProfile.css';

export default function EditProfile() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [user, setUser] = useState(null);
  const [username, setUsername] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user');
      if (!raw) {
        navigate('/sign-in');
        return;
      }
      const parsed = JSON.parse(raw);
      setUser(parsed);
      setUsername(parsed.username || '');

      const uid = parsed._id || parsed.id;
      if (uid) {
        axios
          .get(`/api/user/${uid}`, {
            headers: getAuthHeaders(),
            withCredentials: true,
          })
          .then((res) => {
            if (res.data) {
              const synced = { ...parsed, ...res.data, token: parsed.token || '' };
              localStorage.setItem('user', JSON.stringify(synced));
              setUser(synced);
            }
          })
          .catch(() => {});
      }
    } catch {
      navigate('/sign-in');
    }
  }, [navigate]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setRemovePhoto(false);
  };

  const handleRemovePhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setRemovePhoto(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    const trimmedName = username.trim();
    if (!trimmedName) {
      setStatus({ type: 'error', text: 'Username cannot be empty.' });
      return;
    }

    try {
      setSaving(true);
      setStatus(null);
      dispatch(updateStart());

      const userId = user._id || user.id;
      const payload = { username: trimmedName };

      if (selectedFile) {
        setUploadProgress(0);
        payload.profilePicture = await uploadImageToFirebase(
          selectedFile,
          `profiles/${userId}`,
          setUploadProgress
        );
      } else if (removePhoto) {
        payload.removePhoto = true;
      }

      const res = await fetch(`/api/user/update/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        const errMsg = data.message || 'Could not update profile.';
        dispatch(updateFailure(errMsg));
        setStatus({ type: 'error', text: errMsg });
        setSaving(false);
        return;
      }

      const updatedUser = {
        _id: data._id,
        username: data.username,
        email: data.email,
        profilePicture: data.profilePicture || '',
        isAdmin: data.isAdmin || false,
        dlVerification: data.dlVerification || user.dlVerification || null,
        token: user.token || '',
      };

      localStorage.setItem('user', JSON.stringify(updatedUser));
      dispatch(updateSuccess(updatedUser));
      window.dispatchEvent(new Event('userUpdated'));

      setUser(updatedUser);
      setSelectedFile(null);
      setPreviewUrl('');
      setRemovePhoto(false);
      setStatus({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      dispatch(updateFailure(error.message));
      setStatus({ type: 'error', text: error.message || 'Update failed.' });
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  if (!user) return null;

  const displayImage =
    previewUrl || (!removePhoto && hasCustomAvatar(user.profilePicture) ? user.profilePicture : '');
  const initials = getUserInitials(username || user.username, user.email);
  const isAdmin = user?.isAdmin === true;

  return (
    <div className="edit-profile-page">
      <Navbar className="edit-profile-navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img src={logo} alt="Logo" width="80" height="80" className="d-inline-block align-top" />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="edit-profile-nav" />
          <Navbar.Collapse id="edit-profile-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="edit-profile-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/userDetails" className="edit-profile-nav-link">
                {isAdmin ? 'User Dashboard' : 'Dashboard'}
              </Nav.Link>
              {isAdmin && (
                <Nav.Link as={Link} to="/admin" className="edit-profile-nav-link">Admin Dashboard</Nav.Link>
              )}
              <Nav.Link as={Link} to="/vehicles" className="edit-profile-nav-link">Vehicles</Nav.Link>
              <Nav.Link as={Link} to="/my-bookings" className="edit-profile-nav-link">My Bookings</Nav.Link>
              <Nav.Link as={Link} to="/About" className="edit-profile-nav-link">About Us</Nav.Link>
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <main className="edit-profile-main">
        <div className="edit-profile-card">
          <div className="edit-profile-header">
            <h1>Edit Profile</h1>
            <p>Update your username or upload your own profile photo</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="edit-profile-avatar-section">
              <div className="edit-profile-avatar-preview">
                {displayImage ? (
                  <img src={displayImage} alt={username || 'Avatar preview'} />
                ) : (
                  <span>{initials}</span>
                )}
              </div>

              <div className="edit-profile-photo-actions">
                <label htmlFor="profile-image-input" className="ep-upload-label">
                  Choose Your Image
                </label>
                <input
                  id="profile-image-input"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  hidden
                />
                {displayImage && (
                  <button type="button" className="ep-remove-btn" onClick={handleRemovePhoto}>
                    Use Letter Logo
                  </button>
                )}
              </div>
            </div>

            {status && (
              <div className={`ep-status ${status.type}`} role="alert">
                {status.text}
              </div>
            )}

            <div className="ep-field">
              <label htmlFor="ep-username">Username</label>
              <input
                id="ep-username"
                type="text"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
              />
            </div>

            <div className="ep-field">
              <label htmlFor="ep-email">Email</label>
              <input
                id="ep-email"
                type="email"
                className="form-control"
                value={user.email || ''}
                disabled
              />
            </div>

            <div className="ep-actions">
              <button type="button" className="ep-cancel-btn" onClick={() => navigate(-1)}>
                Back
              </button>
              <button type="submit" className="ep-save-btn" disabled={saving}>
                {saving
                  ? uploadProgress !== null && uploadProgress < 100
                    ? `Uploading (${uploadProgress}%)...`
                    : 'Saving...'
                  : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
}
