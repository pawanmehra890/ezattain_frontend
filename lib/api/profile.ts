import { AxiosError } from 'axios';
import { API_BASE_URL } from '../config';
import axiosInstance from './interceptor';

// Admin Profile APIs
export interface UpdateAdminPasswordRequest {
  currentPassword: string;
  password: string;
}

export interface AdminProfileResponse {
  statusCode: number;
  message: string;
  data?: any;
}

/**
 * Update admin password
 */
export async function updateAdminPassword(
  currentPassword: string,
  password: string
): Promise<AdminProfileResponse> {
  try {
    const response = await axiosInstance.patch<AdminProfileResponse>(
      `${API_BASE_URL}/auth/admin/password`,
      { currentPassword, password }
    );
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to update admin password'
    );
  }
}

// Facility Profile APIs
export interface FacilityProfile {
  _id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state?: string;
  phone: string;
  email?: string;
  zipCode?: string;
  billingEmail?: string;
  token?: string;
  customerId?: number;
  dhsid?: string;
  role?: string;
  isActive?: boolean;
  logo?: string; // Facility logo (URL or base64)
  profileLogo?: string; // Base64 encoded profile image
  fromEmail?: string; // Email for email settings
  fromName?: string; // Name for email settings
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateFacilityProfileRequest {
  name?: string;
  address?: string;
  city?: string;
  phone?: string;
  state?: string;
  zipCode?: string;
  email?: string;
  billingEmail?: string;
  token?: string;
  customerId?: string | number;
  dhsid?: string;
  currentPassword?: string;
  password?: string;
  profileLogo?: string; // Base64 encoded profile image
  fromEmail?: string; // Email for email settings
  fromName?: string; // Name for email settings
}

export interface FacilityProfileResponse {
  statusCode: number;
  message: string;
  data: FacilityProfile;
}

/**
 * Get current facility profile
 */
export async function getFacilityProfile(): Promise<FacilityProfile> {
  try {
    const response = await axiosInstance.get<FacilityProfileResponse>(
      `${API_BASE_URL}/facilities/me`
    );
    return response.data.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to fetch facility profile'
    );
  }
}

/**
 * Update facility profile
 */
export async function updateFacilityProfile(
  data: UpdateFacilityProfileRequest
): Promise<FacilityProfileResponse> {
  try {
    const response = await axiosInstance.patch<FacilityProfileResponse>(
      `${API_BASE_URL}/facilities/me`,
      data
    );
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to update facility profile'
    );
  }
}

// Employee Profile APIs
export interface EmployeeProfile {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  departmentId?: number;
  departmentName?: string;
  sex?: number; // 0 or 1
  status?: string;
  profilePicture?: string; // Base64 encoded profile image or URL
  facilityId?: string | {
    _id: string;
    name: string;
    code: string;
  };
  role?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateEmployeeProfileRequest {
  fullName?: string;
  email?: string;
  phone?: string;
  department?: string;
  sex?: number; // 0 or 1
  status?: string;
  currentPassword?: string;
  password?: string;
  profilePicture?: string; // Base64 encoded profile image
}

export interface EmployeeProfileResponse {
  statusCode: number;
  message: string;
  data: EmployeeProfile;
}

/**
 * Get current employee profile
 */
export async function getEmployeeProfile(): Promise<EmployeeProfile> {
  try {
    const response = await axiosInstance.get<EmployeeProfileResponse>(
      `${API_BASE_URL}/employees/me`
    );
    return response.data.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to fetch employee profile'
    );
  }
}

/**
 * Update employee profile
 */
export async function updateEmployeeProfile(
  data: UpdateEmployeeProfileRequest
): Promise<EmployeeProfileResponse> {
  try {
    const response = await axiosInstance.patch<EmployeeProfileResponse>(
      `${API_BASE_URL}/employees/me`,
      data
    );
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to update employee profile'
    );
  }
}
