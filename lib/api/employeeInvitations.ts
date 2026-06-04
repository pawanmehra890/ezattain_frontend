import { AxiosError } from 'axios';
import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';

export interface EmployeeInvitation {
  id: string;
  firstName: string;
  lastName: string;
  invitedEmail: string;
  mobile?: string;
  countryCode?: string;
  mobileVerified: boolean;
  isPhoneVerified?: boolean;
  isWhatsappVerified?: boolean;
  isEmailVerified?: boolean;
  whatsappNumber?: string;
  whatsappCountryCode?: string;
  country?: string;
  state?: string;
  city?: string;
  address?: string;
  zipcode?: string;
  status: string;
  shelterId: string;
  companyId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmployeeInvitationRequest {
  firstName: string;
  lastName: string;
  invitedEmail: string;
  shelterId?: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

/**
 * Send a new employee invitation (creates verification record & sends email via REST API)
 */
export async function createEmployeeInvitation(
  data: CreateEmployeeInvitationRequest,
): Promise<ApiResponse<EmployeeInvitation>> {
  try {
    const response = await axiosInstance.post<any>(
      '/employee-invitations',
      data,
    );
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
        'Failed to send invitation',
    };
  }
}

/**
 * List all invitations scoped to company/shelter (REST API)
 */
export async function getEmployeeInvitations(
  shelterId?: string,
): Promise<ApiResponse<EmployeeInvitation[]>> {
  try {
    const response = await axiosInstance.get<any>(
      '/employee-invitations',
      {
        params: shelterId ? { shelterId } : undefined,
      },
    );
    const resData = response.data;
    let finalData: any[] = [];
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
        'Failed to fetch invitations',
    };
  }
}

/**
 * Cancel/Delete employee invitation by ID (REST API)
 */
export async function cancelEmployeeInvitation(
  id: string,
): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<any>(
      `/employee-invitations/${id}`,
    );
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
        'Failed to cancel invitation',
    };
  }
}
