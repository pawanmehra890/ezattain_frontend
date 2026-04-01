import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

// ─── Login OTP Logs ──────────────────────────────────────────────────────────

export interface LoginOtpLog {
  id: string;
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
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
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
 * Get login OTP logs (admin only)
 */
export async function getLoginOtpLogs(): Promise<ApiResponse<LoginOtpLog[]>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/auth/login-otp-logs'));
    const raw = response.data;
    // Backend returns array directly or wrapped
    const list: LoginOtpLog[] = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
    return { data: list };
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
    return { data: raw };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch API sync logs') };
  }
}
