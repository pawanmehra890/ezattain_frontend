import { AxiosError } from 'axios';
import axiosInstance from './interceptor';

export interface NightlyRosterUploadRequest {
  file: string; // Base64 data URI format
  fileName: string;
  shelterId: string;
}

export interface NightlyRosterResponse {
  id?: string;
  _id?: string;
  url?: string;
  fileUrl?: string;
  fileName: string;
  shelterId: string;
  createdAt: string;
  updatedAt?: string;
  employeeName?: string;
  fileSize?: string;
  uploadedBy?: string | {
    id?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  user?: {
    id?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
  };
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

/**
 * Upload a nightly roster PDF (Base64 encoded) to the backend
 */
export async function uploadNightlyRoster(
  data: NightlyRosterUploadRequest,
): Promise<ApiResponse<NightlyRosterResponse>> {
  try {
    const response = await axiosInstance.post<any>('/night-rosters/upload', data);
    const resData = response.data;
    const finalData = resData && resData.data ? resData.data : resData;
    return { data: finalData };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return {
      error:
        axiosError.response?.data?.message ||
        axiosError.response?.data?.error ||
        axiosError.message ||
        'Failed to upload nightly roster',
    };
  }
}

/**
 * Get all nightly rosters (with optional shelterId filtering)
 */
export async function getNightlyRosters(
  shelterId?: string,
): Promise<ApiResponse<NightlyRosterResponse[]>> {
  try {
    const response = await axiosInstance.get<any>('/night-rosters', {
      params: shelterId ? { shelterId } : undefined,
    });
    const resData = response.data;
    let finalData: NightlyRosterResponse[] = [];
    if (resData) {
      if (Array.isArray(resData)) {
        finalData = resData;
      } else if (resData.data) {
        if (Array.isArray(resData.data)) {
          finalData = resData.data;
        } else if (resData.data.data && Array.isArray(resData.data.data)) {
          finalData = resData.data.data;
        }
      }
    }
    return { data: finalData };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return {
      error:
        axiosError.response?.data?.message ||
        axiosError.response?.data?.error ||
        axiosError.message ||
        'Failed to fetch nightly rosters',
    };
  }
}
