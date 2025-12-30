// API Configuration
export const API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'https://shelterly.net',
  ENDPOINTS: {
    AUTH: {
      LOGIN: '/auth/login',
    },
    CLIENTS: {
      BASE: '/users',
      ADD: '/users/add',
      REMOVE: '/users/remove',
      UPLOAD_EXCEL: '/clients/upload-excel',
      BY_ID: (id: string) => `/clients/${id}`,
      SYNC: '/users/sync-now',
    },
    DEVICES: {
      ADD: '/devices/add',
    },
    ATTENDANCE: {
      BASE: '/attendance',
      SYNC: '/attendance/sync-now',
    },
    DEPARTMENTS: {
      BASE: '/departments',
      SYNC: '/departments/sync-now',
    },
    LEAVE_RECORDS: {
      BASE: '/leave-records',
      SYNC: '/leave-records/sync-now',
    },
    DAY_REPORTS: {
      BASE: '/day-reports',
      SYNC: '/day-reports/sync-now',
    },
    MONTH_REPORTS: {
      BASE: '/month-reports',
      SYNC: '/month-reports/sync-now',
    },
  },
} as const;

// Ensure BASE_URL always ends with /api
const getBaseUrl = (): string => {
  const baseUrl = API_CONFIG.BASE_URL.trim();
  // Remove trailing slash if present, then add /api
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  // If it doesn't end with /api, add it
  if (!cleanUrl.endsWith('/api')) {
    return `${cleanUrl}/api`;
  }
  return cleanUrl;
};

export const API_BASE_URL = getBaseUrl();

// Attendance API Configuration (Yunatt)
export const ATTENDANCE_API_CONFIG = {
  BASE_URL: 'https://global.yunatt.com/api/v2',
  API_TOKEN: 'b90fe4ac-3ad3-4141-96b3-3c064b6fd021',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_CARD_RECORD: '/getCardRecord',
  },
} as const;

// Department API Configuration (Yunatt)
export const DEPARTMENT_API_CONFIG = {
  BASE_URL: 'https://global.yunatt.com/api/v2',
  API_TOKEN: '8d6bea78-a7ad-4eee-bcf7-03724af319fc',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_DEPARTMENT: '/getDepartment',
  },
} as const;

// Employee API Configuration (Yunatt)
export const EMPLOYEE_API_CONFIG = {
  BASE_URL: 'https://global.yunatt.com/api/v2',
  API_TOKEN: '8d6bea78-a7ad-4eee-bcf7-03724af319fc',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_USER: '/getUser',
    ADD_USER: '/addUser',
    UPDATE_USER: '/updateUser',
    REMOVE_USER: '/removeUser',
  },
} as const;

// Machine API Configuration (Yunatt)
export const MACHINE_API_CONFIG = {
  BASE_URL: 'https://global.yunatt.com/api/v2',
  API_TOKEN: '8d6bea78-a7ad-4eee-bcf7-03724af319fc',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    ADD_DEVICE: '/addDevice',
  },
} as const;

// Helper function to get full API URL
export const getApiUrl = (endpoint: string): string => {
  const baseUrl = API_BASE_URL;
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${cleanEndpoint}`;
};

