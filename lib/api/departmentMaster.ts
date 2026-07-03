import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface DepartmentMaster {
  id: string; // UUID
  title: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Get all department master records
 */
export async function getDepartmentMasters(params?: { isActive?: boolean }): Promise<ApiResponse<DepartmentMaster[]>> {
  try {
    const response = await axiosInstance.get<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BASE),
      { params }
    );
    const payload = response.data?.data ?? response.data;
    const list = Array.isArray(payload) ? payload : [];
    return { data: list };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch department master list'),
    };
  }
}

/**
 * Get single department master by ID
 */
export async function getDepartmentMasterById(id: string): Promise<ApiResponse<DepartmentMaster>> {
  try {
    const response = await axiosInstance.get<any>(getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BY_ID(id)));
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch department master detail'),
    };
  }
}

/**
 * Create a new department master
 */
export async function createDepartmentMaster(
  title: string,
  isActive: boolean = true
): Promise<ApiResponse<DepartmentMaster>> {
  try {
    const response = await axiosInstance.post<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BASE),
      { title, isActive }
    );
    const payload = response.data?.data ?? response.data;
    return { data: payload, message: 'Department master created successfully' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create department master'),
    };
  }
}

/**
 * Update a department master
 */
export async function updateDepartmentMaster(
  id: string,
  title: string,
  isActive?: boolean
): Promise<ApiResponse<DepartmentMaster>> {
  try {
    const response = await axiosInstance.patch<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BY_ID(id)),
      { title, isActive }
    );
    const payload = response.data?.data ?? response.data;
    return { data: payload, message: 'Department master updated successfully' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update department master'),
    };
  }
}

/**
 * Delete a department master by ID
 */
export async function deleteDepartmentMaster(
  id: string
): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BY_ID(id))
    );
    const message = response.data?.message || 'Department master deleted successfully';
    return { data: { success: true, message } };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete department master'),
    };
  }
}
