import axios, { AxiosInstance, AxiosRequestConfig, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../config';

/**
 * Get access token from localStorage
 */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return localStorage.getItem('access_token');
  } catch (error) {
    // Handle cases where localStorage is unavailable (e.g., private browsing)
    console.error('Error accessing localStorage:', error);
    return null;
  }
}

/**
 * Create axios instance with base configuration
 */
const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor - automatically adds bearer token
 */
axiosInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Skip auth if explicitly set
    if (config.skipAuth) {
      return config;
    }

    // If token is already provided in headers, use it (for server-side)
    if (config.headers.Authorization) {
      return config;
    }

    // Add Authorization header with bearer token from localStorage (client-side)
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

/**
 * Response interceptor - handles errors and token expiration
 */
axiosInstance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError) => {
    // Handle 401 Unauthorized - token might be expired
    if (error.response?.status === 401) {
      // Clear token and auth data
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('access_token');
          localStorage.removeItem('isAuthenticated');
          localStorage.removeItem('user');
          localStorage.removeItem('shelter_logo');
          localStorage.removeItem('shelter_profile_logo');
          localStorage.removeItem('shelter_name');
          localStorage.removeItem('employee_profile_picture');
        } catch (error) {
          console.error('Error clearing localStorage:', error);
        }
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// Extend AxiosRequestConfig to include skipAuth
declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuth?: boolean;
  }
}

export default axiosInstance;
