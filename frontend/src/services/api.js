import axios from 'axios';

// Base URL: deployed backend (VITE_API_URL, normalized to include /api) or same-origin /api (Vite dev proxy).
const rawBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API_BASE_URL = rawBase
  ? (rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`)
  : '/api';

export function apiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const endpoint = path.startsWith('/') ? path : `/${path}`;
  const apiEndpoint = endpoint.startsWith('/api/') ? endpoint.slice(4) : endpoint;
  return `${API_BASE_URL.replace(/\/+$/, '')}${apiEndpoint}`;
}

export function handleGalleryImageError(event, item) {
  const samplePhoto = /^\/uploads\/gallery\/sample-([a-z0-9-]+)\.jpg$/i.exec(item?.file_path || '');
  if (!samplePhoto) return false;

  const fallbackUrl = `https://images.unsplash.com/photo-${samplePhoto[1]}?auto=format&fit=crop&w=1200&q=80`;
  if (event.currentTarget.src !== fallbackUrl) event.currentTarget.src = fallbackUrl;
  return true;
}

const api = axios.create({
  baseURL: API_BASE_URL,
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