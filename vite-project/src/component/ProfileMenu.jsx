import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { signoutSuccess } from '../redux/user/userSlice';
import './ProfileMenu.css';

function readStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getUserInitials(username, email) {
  const source = (username || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source[0].toUpperCase();
}

export function hasCustomAvatar(profilePicture) {
  return Boolean(
    profilePicture &&
      !profilePicture.includes('blank-profile-picture')
  );
}

export default function ProfileMenu() {
  const [user, setUser] = useState(readStoredUser);
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    const syncUser = () => {
      setUser(readStoredUser());
      setImgError(false);
    };
    window.addEventListener('userUpdated', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('userUpdated', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) return null;

  const initials = getUserInitials(user.username, user.email);
  const showImage = hasCustomAvatar(user.profilePicture) && !imgError;

  const handleEditProfile = () => {
    setOpen(false);
    navigate('/edit-profile');
  };

  const handleSignOut = () => {
    setOpen(false);
    localStorage.removeItem('user');
    dispatch(signoutSuccess());
    window.dispatchEvent(new Event('userUpdated'));
    navigate('/sign-in');
  };

  return (
    <div className="profile-menu-root" ref={menuRef}>
      <button
        type="button"
        className="profile-avatar-btn"
        aria-label="Open profile menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        title={user.username || user.email}
      >
        {showImage ? (
          <img
            src={user.profilePicture}
            alt={user.username || 'Profile'}
            onError={() => setImgError(true)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      {open && (
        <div className="profile-dropdown" role="menu">
          <div className="profile-dropdown-header">
            <div className="profile-dropdown-name">{user.username || 'User'}</div>
            <div className="profile-dropdown-email">{user.email}</div>
          </div>

          <div className="profile-dropdown-list">
            <button
              type="button"
              role="menuitem"
              className="profile-dropdown-item"
              onClick={() => {
                setOpen(false);
                navigate(user.isAdmin ? '/admin?tab=inspections' : '/ai-inspection');
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 12l2 2 4-4" />
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>{user.isAdmin ? 'Damage Inspection (Admin)' : 'Driving License KYC'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-dropdown-item"
              onClick={handleEditProfile}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>Edit Profile</span>
            </button>

            <button
              type="button"
              role="menuitem"
              className="profile-dropdown-item signout"
              onClick={handleSignOut}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
