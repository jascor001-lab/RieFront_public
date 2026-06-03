import axios from 'axios';

/** Base del API Nest (ej. http://localhost:3006/api). */
const baseURL = (() => {
  const raw = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3006').trim().replace(/\/+$/g, '');
  if (raw.endsWith('/api')) return raw;
  return `${raw}/api`;
})();

const axiosClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export default axiosClient;
