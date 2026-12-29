import axios from 'axios';

// In local dev Vite proxies `/api` to http://127.0.0.1:8000 so phone LAN scanning works seamlessly.
// In production, set VITE_API_BASE_URL to the deployed backend API URL (e.g. https://your-api.onrender.com/api).
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

// Attach JWT access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cct_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 by attempting a single token refresh
let isRefreshing = false;
let pendingQueue = [];

function processQueue(error, newToken = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(newToken);
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login/') ||
      originalRequest?.url?.includes('/auth/register/') ||
      originalRequest?.url?.includes('/auth/refresh/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem('cct_refresh_token');
      if (!refreshToken) {
        return Promise.reject(error);
      }
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }
      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: refreshToken,
        });
        const newAccess = res.data.access;
        localStorage.setItem('cct_access_token', newAccess);
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('cct_access_token');
        localStorage.removeItem('cct_refresh_token');
        localStorage.removeItem('cct_user');
        window.dispatchEvent(new Event('cct-auth-expired'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err?.response?.data) {
    return err?.message || fallback;
  }
  const data = err.response.data;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  const messages = [];
  Object.entries(data).forEach(([key, val]) => {
    const label = key.replace(/_/g, ' ');
    if (Array.isArray(val)) messages.push(`${label}: ${val.join(' ')}`);
    else if (typeof val === 'string') messages.push(`${label}: ${val}`);
  });
  return messages.length ? messages.join(' | ') : fallback;
}

export default api;
