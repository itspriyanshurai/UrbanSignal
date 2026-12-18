import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api'), timeout: 12000 });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('urbansignal_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export const mediaUrl = (path?: string) => !path ? '' : (path.startsWith('http://') || path.startsWith('https://')) ? path : `${(import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? 'http://localhost:5000' : ''))}${path}`;
