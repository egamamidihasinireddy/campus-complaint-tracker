import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cct_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('cct_access_token');
    localStorage.removeItem('cct_refresh_token');
    localStorage.removeItem('cct_user');
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('cct_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me/');
      localStorage.setItem('cct_user', JSON.stringify(res.data));
      setUser(res.data);
      return res.data;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
    const onExpired = () => clearSession();
    window.addEventListener('cct-auth-expired', onExpired);
    return () => window.removeEventListener('cct-auth-expired', onExpired);
  }, [refreshProfile, clearSession]);

  const login = async (email, password, role) => {
    const payload = { email, password };
    if (role) payload.role = role;
    const res = await api.post('/auth/login/', payload);
    localStorage.setItem('cct_access_token', res.data.access);
    localStorage.setItem('cct_refresh_token', res.data.refresh);
    localStorage.setItem('cct_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (formData) => {
    const res = await api.post('/auth/register/', formData);
    localStorage.setItem('cct_access_token', res.data.access);
    localStorage.setItem('cct_refresh_token', res.data.refresh);
    localStorage.setItem('cct_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    const refresh = localStorage.getItem('cct_refresh_token');
    try {
      if (refresh) {
        await api.post('/auth/logout/', { refresh });
      }
    } catch {
      // Ignore logout API error
    } finally {
      clearSession();
    }
  };

  const getHomePathForRole = (roleName) => {
    if (roleName === 'admin') return '/admin';
    if (roleName === 'staff') return '/staff';
    return '/student';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshProfile,
        getHomePathForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
