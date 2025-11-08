import axios from 'axios';

// Helper functions for conditional logging
const devLog = (...args) => {
  if (import.meta.env.DEV) {
    console.log(...args);
  }
};

const devError = (...args) => {
  if (import.meta.env.DEV) {
    console.error(...args);
  }
};

// For local development, use relative URLs so Vite proxy can intercept them
// For production, use the full API URL
const baseURL = import.meta.env.DEV
  ? '' // Use relative URLs in development (Vite proxy will handle)
  : import.meta.env.VITE_baseURL; // Use full URL in production

const instance = axios.create({
  baseURL,
  timeout: 20000, // 20 second timeout to allow for cache updates
  withCredentials: true, // Include cookies for authentication
});

// Add request interceptor for debugging and auth
instance.interceptors.request.use(
  (config) => {
    devLog('🚀 API Request:', config.method?.toUpperCase(), config.url);
    devLog('📝 Request headers:', config.headers);

    // Add authorization header if token exists in localStorage
    const token = localStorage.getItem('auth_token'); // Changed from 'auth-token' to 'auth_token'
    devLog('🔑 Token from localStorage:', token ? 'EXISTS' : 'NOT_FOUND');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      devLog('❌ No token found in localStorage');
    }

    return config;
  },
  (error) => {
    devError('❌ Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
instance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    devError('❌ Response Error:', error.response?.status, error.config?.url, error.message);
    devError('❌ Error response data:', error.response?.data);
    return Promise.reject(error);
  }
);

export default instance;
