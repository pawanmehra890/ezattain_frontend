import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '@/lib/config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export interface WorkOrder {
  id: string;   // UUID from backend (primary)
  _id: string;  // alias — populated from id during mapping
  workOrderNumber?: string;
  email: string;
  requesterName?: string;
  firstName?: string;
  lastName?: string;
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
  shelterCode?: string;
  createdAt?: string;
  updatedAt?: string;
  history?: WorkOrderHistory[];
  categoryId?: string | { _id: string; name: string };
  sortBy?: string;
  sortOrder?: string;
}

export interface CreateWorkOrderRequest {
  firstName: string;
  lastName: string;
  title: string;
  floor?: number;
  roomNo?: string;
  bedNo?: string;
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent';
  requestDate: string;
  description?: string;
  categoryId?: string;
  emails?: string[]; // Array of email addresses to notify
  shelterId?: string;
}

export interface UpdateWorkOrderRequest {
  firstName?: string;
  lastName?: string;
  title?: string;
  priorityLevel?: 'low' | 'medium' | 'high' | 'urgent';
  roomNo?: string;
  bedNo?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  workCompletedBy?: string;
  completedDate?: string;
  completedWorkInspected?: boolean;
  completedWorkInspectedDate?: string;
  description?: string;
  categoryId?: string;
}

export interface GetWorkOrdersParams {
  page?: number;
  limit?: number;
  shelterId?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  priority?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface WorkOrdersResponse {
  total: number;
  page: number;
  limit: number;
  data: WorkOrder[];
}

// Work Order History
export interface WorkOrderHistory {
  _id: string;
  id?: string;
  workOrderId: string;
  workOrderNumber?: string;
  shelterId?: string | { _id: string; name: string; code?: string };
  fromStatus?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  toStatus?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  changedAt: string;
  note?: string;
  // Work order details (added when extracting from work orders)
  workOrderTitle?: string;
  workOrderRoomNo?: string;
  workOrderBedNo?: string;
  workOrderPriority?: string;
}

export interface CreateWorkOrderHistoryRequest {
  workOrderId: string;
  fromStatus?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  toStatus?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  note?: string;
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

interface WorkOrderHistoryApiResponse {
  statusCode: number;
  message: string;
  data: WorkOrderHistory | WorkOrderHistory[];
}

export async function getWorkOrders(params?: GetWorkOrdersParams): Promise<ApiResponse<WorkOrdersResponse>> {
  try {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.shelterId) queryParams.append('shelterId', params.shelterId);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.priority) queryParams.append('priority', params.priority);
    if (params?.search) queryParams.append('search', params.search);
    if (params?.sortBy) queryParams.append('sortBy', params.sortBy);
    if (params?.sortOrder) queryParams.append('sortOrder', params.sortOrder);

    const url = `${getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE)}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await axiosInstance.get<WorkOrdersApiResponse>(url);

    if (response.data.statusCode === 200 && response.data.data) {
      // Helper: ensure _id is always set from id
      const normalizeWorkOrder = (wo: any): WorkOrder => ({ ...wo, _id: wo._id || wo.id, id: wo.id || wo._id });

      // If data is an array, wrap it in WorkOrdersResponse format
      if (Array.isArray(response.data.data)) {
        return {
          data: {
            total: response.data.data.length,
            page: params?.page || 1,
            limit: params?.limit || 10,
            data: response.data.data.map(normalizeWorkOrder),
          },
        };
      }
      // If it's already in WorkOrdersResponse format
      if (response.data.data && Array.isArray((response.data.data as WorkOrdersResponse).data)) {
        return {
          data: {
            ...(response.data.data as WorkOrdersResponse),
            data: (response.data.data as WorkOrdersResponse).data.map(normalizeWorkOrder),
          },
        };
      }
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
      const wo = response.data.data as any;
      return { data: { ...wo, _id: wo._id || wo.id, id: wo.id || wo._id } as WorkOrder };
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

// Work Order History APIs
export async function getWorkOrderHistory(
  workOrderId: string
): Promise<ApiResponse<WorkOrderHistory[]>> {
  try {
    const response = await axiosInstance.get<WorkOrderHistoryApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.HISTORIES.BY_WORK_ORDER(workOrderId))
    );

    if (response.data.statusCode === 200 && response.data.data) {
      const histories = Array.isArray(response.data.data)
        ? response.data.data
        : [response.data.data];
      return { data: histories };
    }

    return {
      error: response.data.message || 'Failed to fetch work order history',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order history'),
    };
  }
}

export async function createWorkOrderHistory(
  data: CreateWorkOrderHistoryRequest
): Promise<ApiResponse<WorkOrderHistory>> {
  try {
    const response = await axiosInstance.post<WorkOrderHistoryApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.HISTORIES.BASE),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const history = Array.isArray(response.data.data)
        ? response.data.data[0]
        : response.data.data;
      return { data: history };
    }

    return {
      error: response.data.message || 'Failed to create work order history',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create work order history'),
    };
  }
}

// Get all work order history (across all work orders)
export async function getAllWorkOrderHistory(): Promise<ApiResponse<WorkOrderHistory[]>> {
  try {
    const response = await axiosInstance.get<WorkOrderHistoryApiResponse>(
      getApiUrl('/work-orders/history/all?limit=9999')
    );

    if (response.data.statusCode === 200 && response.data.data) {
      // Handle triple-nested response structure: data.data.data
      // The API returns work orders, and each work order has a history array
      let histories: WorkOrderHistory[] = [];

      // Check if it's triple-nested: response.data.data.data (array of work orders)
      if (response.data.data && typeof response.data.data === 'object' && 'data' in response.data.data) {
        const workOrders = (response.data.data as any).data;
        if (Array.isArray(workOrders)) {
          // Extract history from each work order and include work order details
          workOrders.forEach((workOrder: any) => {
            if (workOrder.history && Array.isArray(workOrder.history) && workOrder.history.length > 0) {
              workOrder.history.forEach((historyEntry: any) => {
                histories.push({
                  ...historyEntry,
                  workOrderNumber: workOrder.workOrderNumber || workOrder._id,
                  workOrderTitle: workOrder.title,
                  workOrderRoomNo: workOrder.roomNo,
                  workOrderBedNo: workOrder.bedNo,
                  workOrderPriority: workOrder.priorityLevel,
                });
              });
            }
          });
        }
      }
      // Check if it's double-nested: response.data.data (array of work orders)
      else if (Array.isArray(response.data.data)) {
        // Extract history from each work order and include work order details
        response.data.data.forEach((workOrder: any) => {
          if (workOrder.history && Array.isArray(workOrder.history) && workOrder.history.length > 0) {
            workOrder.history.forEach((historyEntry: any) => {
              histories.push({
                ...historyEntry,
                workOrderNumber: workOrder.workOrderNumber || workOrder._id,
                workOrderTitle: workOrder.title,
                workOrderRoomNo: workOrder.roomNo,
                workOrderBedNo: workOrder.bedNo,
                workOrderPriority: workOrder.priorityLevel,
              });
            });
          }
        });
      }
      // Single work order object
      else if (response.data.data && typeof response.data.data === 'object') {
        const workOrder = response.data.data as any;
        if (workOrder.history && Array.isArray(workOrder.history) && workOrder.history.length > 0) {
          workOrder.history.forEach((historyEntry: any) => {
            histories.push({
              ...historyEntry,
              workOrderNumber: workOrder.workOrderNumber || workOrder._id,
              workOrderTitle: workOrder.title,
              workOrderRoomNo: workOrder.roomNo,
              workOrderBedNo: workOrder.bedNo,
              workOrderPriority: workOrder.priorityLevel,
            });
          });
        }
      }

      return { data: histories };
    }

    return {
      error: response.data.message || 'Failed to fetch all work order history',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch all work order history'),
    };
  }
}


export interface SendWorkOrderEmailRequest {
  workOrderId: string;
  emails: string[];
}

export async function sendWorkOrderEmail(data: SendWorkOrderEmailRequest): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.post<WorkOrdersApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.SEND_EMAIL),
      { workOrderId: data.workOrderId, emails: data.emails }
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
  id?: string;   // PostgreSQL/TypeORM primary key
  _id: string;   // normalised alias — always populated from id or _id
  email: string;
  isActive: boolean;
  name?: string;
  categoryId?: string | { _id: string; name: string };
  category?: string;
  shelterId?: string | null | { _id: string; name: string; code?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateWorkOrderEmailRequest {
  email: string;
  isActive?: boolean;
  name?: string;
  categoryId?: string;
  shelterId?: string;
}

export interface UpdateWorkOrderEmailRequest {
  email?: string;
  isActive?: boolean;
  name?: string;
  categoryId?: string;
  shelterId?: string;
}

interface WorkOrderEmailApiResponse {
  statusCode: number;
  message: string;
  data: WorkOrderEmail | WorkOrderEmail[] | {
    data: WorkOrderEmail[];
    total: number;
    active: number;
    inactive: number;
  };
}

export async function getWorkOrderEmails(shelterId?: string): Promise<ApiResponse<WorkOrderEmail[]>> {
  try {
    const params: Record<string, string> = {};
    if (shelterId) params.shelterId = shelterId;

    const response = await axiosInstance.get<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BASE),
      { params }
    );

    if (response.data.statusCode === 200 && response.data.data) {
      // Handle nested structure: { data: [...], total, active, inactive }
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderEmail[]; total: number; active: number; inactive: number };
        const emails = (Array.isArray(nestedData.data) ? nestedData.data : [nestedData.data])
          .map((e: any) => ({ ...e, _id: e._id || e.id }));
        return { data: emails };
      }
      // Handle direct array or single object
      const emails = (Array.isArray(response.data.data) ? response.data.data : [response.data.data])
        .map((e: any) => ({ ...e, _id: e._id || e.id }));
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
      let email: WorkOrderEmail;
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderEmail[]; total: number; active: number; inactive: number };
        email = Array.isArray(nestedData.data) ? nestedData.data[0] : nestedData.data;
      } else {
        email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data as WorkOrderEmail;
      }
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
    const { shelterId, ...body } = data;
    const params: Record<string, string> = {};
    if (shelterId) params.shelterId = shelterId;

    const response = await axiosInstance.post<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BASE),
      body,
      { params }
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      let email: WorkOrderEmail;
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderEmail[]; total: number; active: number; inactive: number };
        email = Array.isArray(nestedData.data) ? nestedData.data[0] : nestedData.data;
      } else {
        email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data as WorkOrderEmail;
      }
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
    const { shelterId, ...body } = data;
    const params: Record<string, string> = {};
    if (shelterId) params.shelterId = shelterId;

    const response = await axiosInstance.put<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BY_ID(id)),
      body,
      { params }
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      let email: WorkOrderEmail;
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderEmail[]; total: number; active: number; inactive: number };
        email = Array.isArray(nestedData.data) ? nestedData.data[0] : nestedData.data;
      } else {
        email = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data as WorkOrderEmail;
      }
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

export async function deleteWorkOrderEmail(id: string, shelterId?: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const params: Record<string, string> = {};
    if (shelterId) params.shelterId = shelterId;

    const response = await axiosInstance.delete<WorkOrderEmailApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BY_ID(id)),
      { params }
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

export async function getWorkOrderEmailsByCategory(categoryId: string): Promise<ApiResponse<WorkOrderEmail[]>> {
  try {
    const response = await axiosInstance.get<WorkOrderEmailApiResponse>(
      getApiUrl(`${API_CONFIG.ENDPOINTS.WORK_ORDERS.EMAILS.BASE}/category/${categoryId}`)
    );

    if (response.data.statusCode === 200 && response.data.data) {
      // Handle nested structure: { data: [...], total, active, inactive }
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderEmail[]; total: number; active: number; inactive: number };
        const emails = (Array.isArray(nestedData.data) ? nestedData.data : [nestedData.data])
          .map((e: any) => ({ ...e, _id: e._id || e.id }));
        return { data: emails };
      }
      // Handle direct array or single object
      const emails = (Array.isArray(response.data.data) ? response.data.data : [response.data.data])
        .map((e: any) => ({ ...e, _id: e._id || e.id }));
      return { data: emails };
    }

    return {
      error: response.data.message || 'Failed to fetch work order emails by category',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order emails by category'),
    };
  }
}

// Work Order Category Interfaces and Functions
export interface WorkOrderCategory {
  id?: string;   // PostgreSQL/TypeORM primary key
  _id: string;   // normalised alias
  name: string;
  description?: string;
  isActive?: boolean;
  shelterId?: string | null | { _id: string; name: string; code?: string };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateWorkOrderCategoryRequest {
  name: string;
  description?: string;
  isActive?: boolean;
  shelterId?: string;
}

export interface UpdateWorkOrderCategoryRequest {
  name?: string;
  description?: string;
  isActive?: boolean;
  shelterId?: string;
}

interface WorkOrderCategoryApiResponse {
  statusCode: number;
  message: string;
  data: WorkOrderCategory | WorkOrderCategory[] | {
    data: WorkOrderCategory[];
    total: number;
    active: number;
    inactive: number;
  };
}

export async function getWorkOrderCategories(shelterId?: string): Promise<ApiResponse<WorkOrderCategory[]>> {
  try {
    const url = getApiUrl(`${API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE}/categories`);
    const response = await axiosInstance.get<WorkOrderCategoryApiResponse>(
      url,
      shelterId ? { params: { shelterId } } : undefined
    );

    if (response.data.statusCode === 200 && response.data.data) {
      // Handle nested structure: { data: [...], total, active, inactive }
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderCategory[]; total: number; active: number; inactive: number };
        const categories = (Array.isArray(nestedData.data) ? nestedData.data : [nestedData.data])
          .map((c: any) => ({ ...c, _id: c._id || c.id }));
        return { data: categories };
      }
      // Handle direct array or single object
      const categories = (Array.isArray(response.data.data) ? response.data.data : [response.data.data])
        .map((c: any) => ({ ...c, _id: c._id || c.id }));
      return { data: categories };
    }

    return {
      error: response.data.message || 'Failed to fetch work order categories',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch work order categories'),
    };
  }
}

export async function createWorkOrderCategory(data: CreateWorkOrderCategoryRequest): Promise<ApiResponse<WorkOrderCategory>> {
  try {
    const response = await axiosInstance.post<WorkOrderCategoryApiResponse>(
      getApiUrl(`${API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE}/categories`),
      data
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      let category: WorkOrderCategory;
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderCategory[]; total: number; active: number; inactive: number };
        category = Array.isArray(nestedData.data) ? nestedData.data[0] : nestedData.data;
      } else {
        category = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data as WorkOrderCategory;
      }
      return { data: category };
    }

    return {
      error: response.data.message || 'Failed to create work order category',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create work order category'),
    };
  }
}

export async function updateWorkOrderCategory(id: string, data: UpdateWorkOrderCategoryRequest): Promise<ApiResponse<WorkOrderCategory>> {
  try {
    const { shelterId, ...body } = data;
    const params: Record<string, string> = {};
    if (shelterId) params.shelterId = shelterId;

    const response = await axiosInstance.put<WorkOrderCategoryApiResponse>(
      getApiUrl(`${API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE}/categories/${id}`),
      body,
      { params }
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      let category: WorkOrderCategory;
      if (typeof response.data.data === 'object' && !Array.isArray(response.data.data) && 'data' in response.data.data) {
        const nestedData = response.data.data as { data: WorkOrderCategory[]; total: number; active: number; inactive: number };
        category = Array.isArray(nestedData.data) ? nestedData.data[0] : nestedData.data;
      } else {
        category = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data as WorkOrderCategory;
      }
      return { data: category };
    }

    return {
      error: response.data.message || 'Failed to update work order category',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update work order category'),
    };
  }
}

export async function deleteWorkOrderCategory(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<WorkOrderCategoryApiResponse>(
      getApiUrl(`${API_CONFIG.ENDPOINTS.WORK_ORDERS.BASE}/categories/${id}`)
    );

    if (response.data.statusCode === 200 || response.data.statusCode === 204) {
      return {
        data: {
          success: true,
          message: response.data.message || 'Work order category deleted successfully',
        },
      };
    }

    return {
      error: response.data.message || 'Failed to delete work order category',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete work order category'),
    };
  }
}