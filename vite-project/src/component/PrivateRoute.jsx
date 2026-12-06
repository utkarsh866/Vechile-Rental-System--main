import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Preloader } from './Preloader';

export default function PrivateRoute() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = () => {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          JSON.parse(userData); // Just to validate it's proper JSON
          setIsAuthenticated(true);
        } catch (error) {
          console.error('Invalid user data in localStorage');
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  if (loading) {
    return <Preloader />;
  }

  return isAuthenticated ? <Outlet /> : <Navigate to="/sign-in" />;
}
