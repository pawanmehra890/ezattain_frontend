import axios, { AxiosInstance, AxiosRequestConfig, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../config';
import { trackFacilitySwitchRequest } from '../facilitySwitch';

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
    if (!config.skipFacilitySwitchTracking) {
      const releaseFacilitySwitch = trackFacilitySwitchRequest();
      if (releaseFacilitySwitch) {
        (config as InternalAxiosRequestConfig & { __facilitySwitchRelease?: () => void }).__facilitySwitchRelease =
          releaseFacilitySwitch;
      }
    }
    if (config.skipAuth) {
      delete config.headers.Authorization;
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
function releaseFacilitySwitchTracker(config?: InternalAxiosRequestConfig) {
  const release = (config as InternalAxiosRequestConfig & { __facilitySwitchRelease?: () => void })
    ?.__facilitySwitchRelease;
  release?.();
}

axiosInstance.interceptors.response.use(
  (response) => {
    releaseFacilitySwitchTracker(response.config);
    return response;
  },
  (error: AxiosError) => {
    releaseFacilitySwitchTracker(error.config);
    // Handle 401 Unauthorized - token might be expired
    if (error.response?.status === 401) {
      const config = error.config as (InternalAxiosRequestConfig & { skipAuth?: boolean }) | undefined;
      const requestUrl = config?.url || '';

      // Password-update endpoints return 401 for wrong current password — do NOT
      // treat these as session expiry. Let the calling code handle them as errors.
      const isPasswordUpdateEndpoint =
        requestUrl.includes('/auth/admin/password') ||
        requestUrl.includes('/shelters/me') ||
        requestUrl.includes('/employees/me');

      // Public auth endpoints (login, signup, OTP) — 401 means bad credentials, not expired session
      const isPublicAuthRequest = config?.skipAuth === true;

      if (!isPasswordUpdateEndpoint && !isPublicAuthRequest && typeof window !== 'undefined') {
        try {
          localStorage.removeItem('access_token');
          localStorage.removeItem('isAuthenticated');
          localStorage.removeItem('user');
          localStorage.removeItem('shelter_logo');
          localStorage.removeItem('shelter_profile_logo');
          localStorage.removeItem('shelter_name');
          localStorage.removeItem('employee_profile_picture');
        } catch (e) {
          console.error('Error clearing localStorage:', e);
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
    /** Background requests (e.g. sync-now) should not block facility-switch UI */
    skipFacilitySwitchTracking?: boolean;
  }
}

export default axiosInstance;
