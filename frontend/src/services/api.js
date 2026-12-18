import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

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