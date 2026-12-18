import axios from 'axios';

// Base URL: deployed backend (VITE_API_URL, normalized to include /api) or same-origin /api (Vite dev proxy).
const rawBase = import.meta.env.VITE_API_URL;
const api = axios.create({
  baseURL: rawBase ? (rawBase.replace(/\/+$/, '').endsWith('/api') ? rawBase.replace(/\/+$/, '') : `${rawBase.replace(/\/+$/, '')}/api`) : '/api',
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('rohab_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      // token invalid; only clear if it was an auth route failure on protected calls
      if (!err.config.url.includes('/auth/login')) {
        sessionStorage.removeItem('rohab_token');
        sessionStorage.removeItem('rohab_user');
      }
    }
    return Promise.reject(err);
  }
);

export default api;