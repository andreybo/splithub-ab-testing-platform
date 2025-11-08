import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from 'axios';

// Declare environment variables
declare global {
  interface ImportMeta {
    env: {
      VITE_baseURL?: string;
      VITE_TEST_API_URL?: string;
      MODE?: string;
    };
  }
}

// Get API URL from environment variables with fallbacks
const API_URL = import.meta.env.VITE_baseURL || 'http://localhost:8787';

// API base URLs for different environments
const API_URLS = {
  development: API_URL,
  production: import.meta.env.VITE_baseURL || 'https://api.splithub.io',
  test: import.meta.env.VITE_TEST_API_URL || 'https://test-api.splithub.io',
};

// Create a configured Axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_URLS[import.meta.env.MODE as keyof typeof API_URLS] || API_URLS.production,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
});

// Add a request interceptor to include auth token
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      // Get token from localStorage
      const token = localStorage.getItem('auth_token');

      // If we have a token, add it to requests
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    } catch (error) {
      console.error('Error in request interceptor:', error);
      return config;
    }
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor for global error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    // Handle different error types
    if (error.response) {
      // Server responded with a status code outside the 2xx range
      const status = error.response.status;

      if (status === 401) {
        // Handle unauthorized - clear token and redirect to login
        console.error('Unauthorized access. Please log in again.');
        localStorage.removeItem('auth_token');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      } else if (status === 403) {
        console.error('Access forbidden. You do not have permission to access this resource.');
      } else if (status === 404) {
        console.error('Resource not found.');
      } else if (status >= 500) {
        console.error('Server error. Please try again later.');
      }

    } else if (error.request) {
      // The request was made but no response was received
      console.error('No response received from server. Please check your network connection.');
    } else {
      // Something happened in setting up the request
      console.error('Error setting up the request:', error.message);
    }

    return Promise.reject(error);
  }
);

// Define the API interface for type safety
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

// Export the API client
export default apiClient;