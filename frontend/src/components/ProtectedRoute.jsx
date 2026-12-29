import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui/Loader';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated, getHomePathForRole } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking authentication..." />;

  if (!isAuthenticated) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}
