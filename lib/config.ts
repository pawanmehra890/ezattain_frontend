// API Configuration
export const API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || 'http://api.ezattain.com',
  ENDPOINTS: {
    AUTH: {
      LOGIN: '/auth/login',
      LOGIN_REQUEST_OTP: '/auth/login',
      LOGIN_VERIFY_OTP: '/auth/login/verify-otp',
      FORGOT_PASSWORD_REQUEST_OTP: '/auth/forgot-password/request-otp',
      FORGOT_PASSWORD_VERIFY_OTP: '/auth/forgot-password/verify-otp',
      FORGOT_PASSWORD_RESET: '/auth/forgot-password/reset-password',
    },
    CLIENTS: {
      BASE: '/clients',
      ADD: '/clients/add',
      VALIDATE_ADD: '/clients/validate-add',
      INACTIVATE: '/clients/inactivate',
      UPDATE: '/clients/update',
      REMOVE: '/clients/remove',
      UPLOAD_EXCEL: '/clients/bulk-upload',
      BY_ID: (id: string) => `/clients/${id}`,
      SYNC: '/clients/sync-now',
      SEND_PHONE_OTP: '/clients/client-phone-otp/send',
      VERIFY_SMS_OTP: '/clients/client-phone-otp/verify',
      SEND_WHATSAPP_OTP: '/clients/whatsapp-otp/send',
      VERIFY_WHATSAPP_OTP: '/clients/whatsapp-otp/verify',
      SEND_EMAIL_OTP: '/clients/email-otp/send',
      VERIFY_EMAIL_OTP: '/clients/email-otp/verify',
      VERIFY_EMAIL: '/clients/verify-email',
    },
    DEVICES: {
      BASE: '/devices',
      ADD: '/devices/add',
      MODEL_NAMES: '/devices/model-names',
      CHECK: (series: string) => `/devices/check?series=${encodeURIComponent(series)}`,
      UPDATE: (series: string) => `/devices/update/${series}`,
      STATUS: (series: string) => `/devices/status?series=${series}`,
      DELETE: (series: string) => `/devices/${series}`,
      DELETE_REQUEST: (series: string) => `/devices/${series}/delete-request`,
      DELETE_REQUESTS: '/devices/delete-requests',
      DELETED: '/devices/deleted',
      DELETE_REQUEST_APPROVE: (id: string) => `/devices/delete-requests/${id}/approve`,
      DELETE_REQUEST_REJECT: (id: string) => `/devices/delete-requests/${id}/reject`,
    },
    ATTENDANCE: {
      BASE: '/attendance',
      SYNC: '/attendance/sync-now',
      REPORT: '/attendance/report',
      MANUAL: '/attendance/manual',
    },
    DEPARTMENTS: {
      BASE: '/departments',
      SYNC: '/departments/sync-now',
      NAMES: '/departments/names',
      COMPANY_CREATE: '/departments/company',
      COMPANY_UPDATE: (id: string) => `/departments/company/${id}`,
      PENDING_FACILITIES: '/departments/pending-facilities',
      PENDING_BY_FACILITY: (shelterId: string) => `/departments/pending-by-facility/${shelterId}`,
    },
    DEPARTMENT_MASTER: {
      BASE: '/department-master',
      BY_ID: (id: string) => `/department-master/${id}`,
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
    SHELTERS: {
      BASE: '/shelters',
      BY_COMPANY: '/shelters/by-company',
      MY_FACILITIES: '/shelters/my-facilities',
      CREDENTIALS: (id: string) => `/shelters/${id}/credentials`,
      ME: '/shelters/me',
      CHECK_CODE: (code: string) => `/shelters/check-code/${encodeURIComponent(code)}`,
    },
    EMPLOYEES: {
      BASE: '/employees',
      ACTIVE_EMAILS: '/employees/active-emails',
      BULK_UPLOAD: '/employees/bulk-upload',
      UPDATE: (employeeId: string) => `/employees/${employeeId}`,
      ME: '/employees/me',
      SEND_PHONE_OTP: '/employees/phone-otp/send',
      VERIFY_SMS_OTP: '/employees/phone-otp/verify',
      SEND_WHATSAPP_OTP: '/employees/whatsapp-otp/send',
      VERIFY_WHATSAPP_OTP: '/employees/whatsapp-otp/verify',
      SEND_EMAIL_VERIFICATION: '/employees/email-verification/send',
      VERIFY_EMAIL: '/employees/verify-email',
    },
    USERS: {
      BASE: '/clients',
      BED_HISTORY: (enrollId: string) => `/clients/bed-history/enroll/${enrollId}`,
    },
    ROOMS: {
      BASE: '/rooms',
      CREATE_WITH_BEDS: '/rooms/with-bed',
      BED_STATUS: (id: string) => `/rooms/${id}/beds/status`,
      UPLOAD_EXCEL: '/rooms/upload-excel',
      DELETE_ROOM: (id: string) => `/rooms/${id}/room`,
      ADD_BED: (id: string) => `/rooms/${id}/beds`,
      DELETE_BED: (id: string, bedNumber: string) => `/rooms/${id}/beds/${bedNumber}`,
      RESTORE_BED: (id: string, bedNumber: string) => `/rooms/${id}/beds/${bedNumber}/restore`,
      ASSIGN_BED: (id: string, bedNumber: string) => `/rooms/${id}/beds/${bedNumber}/assign`,
      UNASSIGN_BED: (id: string, bedNumber: string) => `/rooms/${id}/beds/${bedNumber}/assign`,
      ROOMS_WITH_ASSIGNMENTS: '/rooms/rooms-with-assignments',
      GET_ASSIGNMENTS: '/rooms/assignments',
      COMPLETE_DATA: '/rooms/complete-data',
      GET_BEDS: '/rooms/beds',
      GET_BEDS_BY_SHELTER: (shelterId: string) => `/rooms/shelter/${shelterId}/beds`,
      UNASSIGNED_CLIENTS: '/rooms/unassigned-clients',
    },
    CHECK_IN_OUT: {
      GET_ROOM_BEDS: (roomNumber: string) => `/check-in-check-out/rooms/${roomNumber}/beds`,
      GET_BED_USER: (roomNumber: string, bedNumber: string) => `/check-in-check-out/rooms/${roomNumber}/beds/${bedNumber}/user`,
      CHECK_IN: '/check-in-check-out/check-in',
      CHECK_OUT: '/check-in-check-out/check-out',
      HISTORY: '/check-in-check-out/history',
    },
    DASHBOARD: {
      BASE: '/dashboard',
      OCCUPANCY: '/dashboard/occupancy',
    },
    LOGOS: {
      ADMIN: '/logo/admin',
      SHELTER: (shelterId?: string) => shelterId ? `/logo/shelter/${shelterId}` : '/logo/shelter',
      ALL: '/logo/all',
      PROXY: '/logo/proxy',
    },
    WORK_ORDERS: {
      BASE: '/work-orders',
      BY_ID: (id: string) => `/work-orders/${id}`,
      SEND_EMAIL: '/work-orders/send-email',
      EMAILS: {
        BASE: '/work-orders/emails',
        BY_ID: (id: string) => `/work-orders/emails/${id}`,
      },
      HISTORIES: {
        BASE: '/work-orders/histories',
        BY_WORK_ORDER: (id: string) => `/work-orders/${id}/history`,
      },
    },
    ANNOUNCEMENTS: {
      BASE: '/announcements',
      BY_ID: (id: string) => `/announcements/${id}`,
    },
    PASSES: {
      BASE: '/passes',
      BY_CLIENT: (clientId: string) => `/passes/client/${clientId}`,
    },
    COMPANIES: {
      BASE: '/auth/companies',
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

// Attendance API Configuration
export const ATTENDANCE_API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_GLOBAL_API_BASE_URL + '/api/v2',
  API_TOKEN: 'b90fe4ac-3ad3-4141-96b3-3c064b6fd021',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_CARD_RECORD: '/getCardRecord',
  },
} as const;

// Department API Configuration
export const DEPARTMENT_API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_GLOBAL_API_BASE_URL + '/api/v2',
  API_TOKEN: '8d6bea78-a7ad-4eee-bcf7-03724af319fc',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_DEPARTMENT: '/getDepartment',
  },
} as const;

// Employee API Configuration
export const EMPLOYEE_API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_GLOBAL_API_BASE_URL + '/api/v2',
  API_TOKEN: '8d6bea78-a7ad-4eee-bcf7-03724af319fc',
  CUSTOMER_ID: 9085,
  ENDPOINTS: {
    GET_USER: '/getUser',
    ADD_USER: '/addUser',
    UPDATE_USER: '/updateUser',
    REMOVE_USER: '/removeUser',
  },
} as const;

// Machine API Configuration
export const MACHINE_API_CONFIG = {
  BASE_URL: process.env.NEXT_PUBLIC_GLOBAL_API_BASE_URL + '/api/v2',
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

