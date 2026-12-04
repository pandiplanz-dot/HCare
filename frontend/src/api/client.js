import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Token expired / invalid -> log the user out everywhere.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

/** Turns any API error into one readable sentence for the UI. */
export function getErrorMessage(err) {
  const error = err?.response?.data?.error;
  if (error?.details?.length) return error.details.map((d) => `${d.field}: ${d.message}`).join(', ');
  return error?.message || err?.message || 'Something went wrong';
}

export default api;
