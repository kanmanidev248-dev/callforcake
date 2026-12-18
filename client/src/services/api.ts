import axios from 'axios';

/** API base: VITE_API_URL (e.g. https://api.callforcake.com) or same-origin /api. */
const baseURL = (() => {
  const url = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  if (!url) return '/api';
  return url.endsWith('/api') ? url : `${url}/api`;
})();

export const TOKEN_KEY = 'cfc_token';

const api = axios.create({ baseURL, headers: { 'Content-Type': 'application/json' } });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Human-readable message from an API error. */
export const errorMessage = (err: unknown, fallback = 'Something went wrong. Please try again.'): string => {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string } | undefined)?.message;
    if (msg) return msg;
    if (!err.response) return 'Cannot reach the server. Please check your connection and try again.';
  }
  return fallback;
};

/** Uploaded images are served by the API server. */
export const assetUrl = (path?: string): string => {
  if (!path) return '';
  if (/^https?:\/\//.test(path) || !path.startsWith('/uploads')) return path;
  const apiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/api\/?$/, '').replace(/\/$/, '');
  return `${apiOrigin}${path}`;
};

export default api;
