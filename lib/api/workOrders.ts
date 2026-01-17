import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '@/lib/config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export interface WorkOrder {
  _id: string;
  email: string;
  requesterName: string;
  title: string;
  floor?: number;
  roomNo?: string;
  bedNo?: string;
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent';
  requestDate: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  workCompletedBy?: string;
  completedDate?: string;
  completedWorkInspected?: boolean;
  completedWorkInspectedDate?: string;
  shelterId?: string | { _id: string; name: string; code?: string };
  shelterName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateWorkOrderRequest {
  email: string;
  requesterName: string;
  title: string;
  floor?: number;
  roomNo?: string;
  bedNo?: string;
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent';
  requestDate: string;
  description?: string;
}

export interface UpdateWorkOrderRequest {
  title?: string;
  priorityLevel?: 'low' | 'medium' | 'high' | 'urgent';
  status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  workCompletedBy?: string;
  completedDate?: string;
  completedWorkInspected?: boolean;
  completedWorkInspectedDate?: string;
  description?: string;
}

export interface GetWorkOrdersParams {
  page?: number;
  limit?: number;
  shelterId?: string;
}

export interface WorkOrdersResponse {
  total: number;
  page: number;
  limit: number;
  data: WorkOrder[];
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

interface WorkOrdersApiResponse {
  statusCode: number;
  message: string;
  data: WorkOrdersResponse | WorkOrder;
}

export async function getWorkOrders(params?: GetWorkOrdersParams): Promise<ApiResponse<WorkOrdersResponse>> {
  try {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.shelterId) queryParams.append('shelterId', params.shelterId);

    const url = `${getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await axiosInstance.get<WorkOrdersApiResponse>(url);

    if (response.data.statusCode === 200 && response.data.data) {
      // If data is an array, wrap it in WorkOrdersResponse format
      if (Array.isArray(response.data.data)) {
        return {
          data: {
            total: response.data.data.length,
            page: params?.page || 1,
            limit: params?.limit || 10,
            data: response.data.data,
          },
        };
      }
      // If it's already in WorkOrdersResponse format
      return { data: response.data.data as WorkOrdersResponse };
    }

    return {
      error: response.data.message || 'Failed to fetch work orders',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work orders'),
    };
  }
}

export async function getWorkOrderById(id: string): Promise<ApiResponse<WorkOrder>> {
  try {
    const response = await axiosInstance.get<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BY_ID(id))
    );

    if (response.data.statusCode === 200 && response.data.data) {
      return { data: response.data.data as WorkOrder };
    }

    return {
      error: response.data.message || 'Failed to fetch work order',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order'),
    };
  }
}

export async function createWorkOrder(data: CreateWorkOrderRequest): Promise<ApiResponse<WorkOrder>> {
  try {
    const response = await axiosInstance.post<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return { data: response.data.data as WorkOrder };
    }

    return {
      error: response.data.message || 'Failed to create work order',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create work order'),
    };
  }
}

export async function updateWorkOrder(id: string, data: UpdateWorkOrderRequest): Promise<ApiResponse<WorkOrder>> {
  try {
    const response = await axiosInstance.put<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BY_ID(id)),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return { data: response.data.data as WorkOrder };
    }

    return {
      error: response.data.message || 'Failed to update work order',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update work order'),
    };
  }
}

export async function deleteWorkOrder(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BY_ID(id))
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 204) {
      return {
        data: {
          success: true,
          message: response.data.message || 'Work order deleted successfully',
        },
      };
    }

    return {
      error: response.data.message || 'Failed to delete work order',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete work order'),
    };
  }
}

export interface SendWorkOrderEmailRequest {
  workOrderId: string;
  email: string;
}

export async function sendWorkOrderEmail(data: SendWorkOrderEmailRequest): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.post<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.SEND_EMAIL),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: {
          success: true,
          message: response.data.message || 'Email sent successfully',
        },
      };
    }

    return {
      error: response.data.message || 'Failed to send email',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to send email'),
    };
  }
}

// Work Order Email Settings Interfaces and Functions
export interface WorkOrderEmail {
  _id: string;
  email: string;
  isActive: boolean;
  name?: string;
  shelterId?: string | null | { _id: string; name: string; code?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateWorkOrderEmailRequest {
  email: string;
  isActive?: boolean;
  name?: string;
}

export interface UpdateWorkOrderEmailRequest {
  email?: string;
  isActive?: boolean;
  name?: string;
}

interface WorkOrderEmailApiResponse {
  statusCode: number;
  message: string;
  data: WorkOrderEmail | WorkOrderEmail[];
}

export async function getWorkOrderEmails(): Promise<ApiResponse<WorkOrderEmail[]>> {
  try {
    const response = await axiosInstance.get<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BASE)
    );

    if (response.data.statusCode === 200 && response.data.data) {
      const emails = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
      return { data: emails };
    }

    return {
      error: response.data.message || 'Failed to fetch work order emails',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order emails'),
    };
  }
}

export async function getWorkOrderEmailById(id: string): Promise<ApiResponse<WorkOrderEmail>> {
  try {
    const response = await axiosInstance.get<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BY_ID(id))
    );

    if (response.data.statusCode === 200 && response.data.data) {
      const email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data;
      return { data: email };
    }

    return {
      error: response.data.message || 'Failed to fetch work order email',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order email'),
    };
  }
}

export async function createWorkOrderEmail(data: CreateWorkOrderEmailRequest): Promise<ApiResponse<WorkOrderEmail>> {
  try {
    const response = await axiosInstance.post<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BASE),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data;
      return { data: email };
    }

    return {
      error: response.data.message || 'Failed to create work order email',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create work order email'),
    };
  }
}

export async function updateWorkOrderEmail(id: string, data: UpdateWorkOrderEmailRequest): Promise<ApiResponse<WorkOrderEmail>> {
  try {
    const response = await axiosInstance.put<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BY_ID(id)),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data;
      return { data: email };
    }

    return {
      error: response.data.message || 'Failed to update work order email',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update work order email'),
    };
  }
}

export async function deleteWorkOrderEmail(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BY_ID(id))
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 204) {
      return {
        data: {
          success: true,
          message: response.data.message || 'Work order email deleted successfully',
        },
      };
    }

    return {
      error: response.data.message || 'Failed to delete work order email',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete work order email'),
    };
  }
}
