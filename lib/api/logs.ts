import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

// ─── Login OTP Logs ──────────────────────────────────────────────────────────

export interface LoginOtpLog {
  id: string;
  otp?: string;
  email: string;
  role: string;
  userId?: string;
  shelterId?: string;
  employeeId?: string;
  shelterCode?: string;
  shelterName?: string;
  logo?: string;
  profileLogo?: string;
  profilePicture?: string;
  verifiedAt: string;
  createdAt: string;
  updatedAt: string;
}

// ─── API Sync Logs ────────────────────────────────────────────────────────────

export interface ApiSyncLog {
  id: string;
  shelterId?: string;
  module: string;
  url: string;
  startTime: string;
  endTime: string;
  durationMs: number;
  status: string;
  statusCode?: number;
  recordsCount?: number;
  errorMessage?: string;
  requestPayload?: Record<string, unknown>;
  responseBody?: Record<string, unknown>;
  userId?: string;
  shelterName?: string | null;
  shelterCode?: string | null;
  userName?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface OtpLogsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OtpLogsResponse {
  data: LoginOtpLog[];
  pagination: OtpLogsPagination;
}

export interface ApiSyncLogsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSyncLogsResponse {
  data: ApiSyncLog[];
  pagination: ApiSyncLogsPagination;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

/**
 * Get login OTP logs with pagination (admin only)
 */
export async function getLoginOtpLogs(page = 1, limit = 10): Promise<ApiResponse<OtpLogsResponse>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/auth/login-otp-logs'), { params: { page, limit } });
    const raw = response.data;
    // TransformInterceptor wraps as { statusCode, message, data: { data: [...], pagination: {...} } }
    const payload: OtpLogsResponse = raw?.data?.data !== undefined
      ? { data: Array.isArray(raw.data.data) ? raw.data.data : [], pagination: raw.data.pagination }
      : raw?.data !== undefined && Array.isArray(raw.data)
        ? { data: raw.data, pagination: { page, limit, total: raw.data.length, totalPages: 1 } }
        : { data: [], pagination: { page, limit, total: 0, totalPages: 0 } };
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch login OTP logs') };
  }
}

/**
 * Get API sync logs with pagination & filters (admin only)
 */
export async function getApiSyncLogs(params: {
  page?: number;
  limit?: number;
  module?: string;
  shelterId?: string;
  status?: string;
}): Promise<ApiResponse<ApiSyncLogsResponse>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/api-sync/logs'), { params });
    const raw = response.data;
    // TransformInterceptor wraps as { statusCode, message, data: { data: [...], pagination: {...} } }
    // Unwrap one level if needed
    const payload: ApiSyncLogsResponse = raw?.data?.data !== undefined
      ? { data: Array.isArray(raw.data.data) ? raw.data.data : [], pagination: raw.data.pagination }
      : raw?.data !== undefined
        ? { data: Array.isArray(raw.data) ? raw.data : [], pagination: raw.pagination }
        : { data: [], pagination: { page: 1, limit: params.limit ?? 20, total: 0, totalPages: 0 } };
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch API sync logs') };
  }
}
