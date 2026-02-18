import { API_CONFIG, getApiUrl } from '@/lib/config';
import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface CreatePassRequest {
  enrollId: number;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm e.g. 09:00
  endDate: string;   // YYYY-MM-DD
  endTime: string;   // HH:mm e.g. 10:00
}

export interface CreatePassResponse {
  _id?: string;
  clientId?: string;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  message?: string;
}

/** Pass as returned by GET /passes/client/:enrollId */
export interface PassRecord {
  _id: string;
  clientId: { fullName?: string; email?: string; phone?: string } | string;
  facilityId: { name?: string; code?: string } | string;
  startDate: string; // ISO
  startTime: string;
  endDate: string;
  endTime: string;
  createdAt?: string;
  isExpired: boolean;
}

interface ApiResponseWrapper<T> {
  statusCode?: number;
  message?: string;
  data?: T;
}

export async function createPass(
  data: CreatePassRequest
): Promise<{ data?: CreatePassResponse; error?: string }> {
  try {
    const response = await axiosInstance.post<ApiResponseWrapper<CreatePassResponse>>(
      getApiUrl(API_CONFIG.ENDPOINTS.PASSES.BASE),
      data
    );
    if (response.data?.statusCode === 200 && response.data?.data) {
      return { data: response.data.data };
    }
    return { error: response.data?.message || 'Failed to create pass' };
  } catch (error) {
    const message = extractApiErrorMessage(error, 'Failed to create pass');
    return { error: message };
  }
}

export async function getPassesByClient(
  enrollId: string | number
): Promise<{ data?: PassRecord[]; error?: string }> {
  try {
    const response = await axiosInstance.get<ApiResponseWrapper<PassRecord[]>>(
      getApiUrl(API_CONFIG.ENDPOINTS.PASSES.BY_CLIENT(String(enrollId)))
    );
    const data = response.data?.data;
    if (response.data?.statusCode === 200) {
      const list = Array.isArray(data) ? data : data ? [data] : [];
      return { data: list };
    }
    return { error: response.data?.message || 'Failed to fetch passes' };
  } catch (error) {
    const message = extractApiErrorMessage(error, 'Failed to fetch passes');
    return { error: message };
  }
}
