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
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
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

/**
 * Get admin profile (firstName, lastName, mobileNumber, timezone)
 */
export async function getAdminProfile(): Promise<{ firstName?: string; lastName?: string; mobileNumber?: string; countryCode?: string; email?: string; timezone?: string; profilePicture?: string; companyName?: string; companyAddress?: string }> {
  try {
    const response = await axiosInstance.get(`${API_BASE_URL}/auth/admin`);
    return response.data?.data || response.data || {};
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(axiosError.response?.data?.message || 'Failed to get admin profile');
  }
}

/**
 * Update admin personal profile (firstName, lastName, mobileNumber)
 */
export async function updateAdminProfile(data: { firstName?: string; lastName?: string; mobileNumber?: string; countryCode?: string; timezone?: string; profilePicture?: string; companyName?: string; companyAddress?: string }): Promise<AdminProfileResponse> {
  try {
    const response = await axiosInstance.patch<AdminProfileResponse>(
      `${API_BASE_URL}/auth/admin/profile`,
      data
    );
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(axiosError.response?.data?.message || 'Failed to update admin profile');
  }
}

// Shelter Profile APIs
export interface ShelterProfile {
  _id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state?: string;
  phone: string;
  countryCode?: string;
  email?: string;
  zipCode?: string;
  billingEmail?: string;
  token?: string;
  customerId?: number;
  dhsid?: string;
  role?: string;
  isActive?: boolean;
  logo?: string; // Shelter logo (URL or base64)
  profileLogo?: string; // Base64 encoded profile image
  fromEmail?: string; // Email for email settings
  fromName?: string; // Name for email settings
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  mobileCountryCode?: string;
  timezone?: string; // IANA timezone
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateShelterProfileRequest {
  name?: string;
  address?: string;
  city?: string;
  phone?: string;
  countryCode?: string;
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
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  mobileCountryCode?: string;
  timezone?: string; // IANA timezone
}

export interface ShelterProfileResponse {
  statusCode: number;
  message: string;
  data: ShelterProfile;
}

/**
 * Get current shelter profile
 */
export async function getShelterProfile(): Promise<ShelterProfile> {
  try {
    const response = await axiosInstance.get<ShelterProfileResponse>(
      `${API_BASE_URL}/shelters/me`
    );
    return response.data.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to fetch shelter profile'
    );
  }
}

/**
 * Update shelter profile
 */
export async function updateShelterProfile(
  data: UpdateShelterProfileRequest
): Promise<ShelterProfileResponse> {
  try {
    const response = await axiosInstance.patch<ShelterProfileResponse>(
      `${API_BASE_URL}/shelters/me`,
      data
    );
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string }>;
    throw new Error(
      axiosError.response?.data?.message || 'Failed to update shelter profile'
    );
  }
}

// Employee Profile APIs
export interface EmployeeProfile {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  countryCode?: string;
  department: string;
  departmentId?: number;
  departmentName?: string;
  sex?: number; // 0 or 1
  status?: string;
  profilePicture?: string; // Base64 encoded profile image or URL
  shelterId?: string | {
    _id: string;
    name: string;
    code: string;
  };
  role?: string;
  createdAt?: string;
  updatedAt?: string;
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  mobileCountryCode?: string;
  timezone?: string; // Inherited from shelter — read-only for employees
}

export interface UpdateEmployeeProfileRequest {
  fullName?: string;
  email?: string;
  phone?: string;
  countryCode?: string;
  department?: string;
  sex?: number; // 0 or 1
  status?: string;
  currentPassword?: string;
  password?: string;
  profilePicture?: string; // Base64 encoded profile image
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  mobileCountryCode?: string;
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
