import { AxiosError } from 'axios';
import axiosInstance from './interceptor';

export interface NightlyRosterUploadRequest {
  file: File;
  dailyRosterId: string;
  staffName: string;
  supervisorName: string;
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
    const formData = new FormData();
    formData.append('file', data.file);
    formData.append('dailyRosterId', data.dailyRosterId);
    formData.append('staffName', data.staffName);
    formData.append('supervisorName', data.supervisorName);

    const response = await axiosInstance.post<any>('/night-rosters/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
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

export interface NightlyRosterSyncResponse {
  message?: string;
  data?: any;
}

export async function syncNightlyRoster(
  shelterId: string,
): Promise<ApiResponse<NightlyRosterSyncResponse>> {
  try {
    const response = await axiosInstance.post<any>('/night-rosters/sync', {
      shelterId,
    });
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
        'Failed to sync nightly roster',
    };
  }
}

export interface EmployeeSelectionRequest {
  employeeId: string;
  keyName: string;
}

export interface EmployeeSelectionResponse {
  message?: string;
  data?: any;
}

export async function selectNightlyRosterEmployee(
  data: EmployeeSelectionRequest,
): Promise<ApiResponse<EmployeeSelectionResponse>> {
  try {
    const response = await axiosInstance.post<any>('/night-rosters/employee-selections', data);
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
        'Failed to select nightly roster employee',
    };
  }
}

export interface NightlyRosterEmployeeSelection {
  id: string;
  _id?: string;
  employeeId: string;
  employeeName: string;
  facilityName?: string;
  keyName: string;
  selectedAt?: string;
  confirmed?: boolean;
  createdAt?: string;
  snapshotId?: string;
  isUploaded?: boolean;
  fileUrl?: string;
  fileName?: string;
}

export async function getNightlyRosterEmployeeSelections(
  shelterId: string,
  page = 1,
  limit = 15,
): Promise<ApiResponse<{
  data: NightlyRosterEmployeeSelection[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const response = await axiosInstance.get<any>('/night-rosters/employee-selections', {
      params: { shelterId, page, limit },
    });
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
        'Failed to fetch nightly roster employee selections',
    };
  }
}

export async function getNightlyRosterDailyRosters(
  shelterId: string,
  startDate: string,
  endDate: string,
): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.get<any>('/night-rosters/daily-rosters', {
      params: { shelterId, startDate, endDate },
    });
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
        'Failed to fetch nightly roster daily rosters',
    };
  }
}

export const getNightlyRosterSnapshots = getNightlyRosterDailyRosters;

export interface ClientCheckItem {
  enrollId: number;
  clientName: string;
  checked: boolean;
}

export interface ClientChecksResponse {
  shelterId?: string;
  date?: string;
  dailyRosterId?: string;
  checks: ClientCheckItem[];
}

export async function getClientChecks(
  shelterId: string,
  date: string,
): Promise<ApiResponse<ClientChecksResponse>> {
  try {
    const response = await axiosInstance.get<any>('/night-rosters/client-checks', {
      params: { shelterId, date },
    });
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
        'Failed to fetch client checks',
    };
  }
}

export async function saveClientChecks(
  shelterId: string,
  date: string,
  checks: ClientCheckItem[],
): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<any>('/night-rosters/client-checks', {
      shelterId,
      date,
      checks,
    });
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
        'Failed to save client checks',
    };
  }
}
