import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Preloader } from './Preloader';

export default function AdminRoute() {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    try {
      const userData = localStorage.getItem('user');
      if (!userData) {
        setStatus('unauthenticated');
        return;
      }
      const parsed = JSON.parse(userData);
      setStatus(parsed?.isAdmin === true ? 'admin' : 'forbidden');
    } catch {
      setStatus('unauthenticated');
    }
  }, []);

  if (status === 'loading') {
    return <Preloader />;
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/sign-in" replace />;
  }

  return status === 'admin' ? <Outlet /> : <Navigate to="/userDetails" replace />;
}
