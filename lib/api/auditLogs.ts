import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface AuditLog {
  id: string;
  userId?: string | null;
  username?: string | null;
  action: string;
  module: string;
  resourceId?: string | null;
  method: string;
  url: string;
  oldData?: Record<string, any> | null;
  newData?: Record<string, any> | null;
  payload?: Record<string, any> | null;
  response?: Record<string, any> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface AuditLogsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuditLogsResponse {
  data: AuditLog[];
  pagination: AuditLogsPagination;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

export async function getAuditLogs(params: {
  page?: number;
  limit?: number;
  userId?: string;
  module?: string;
  action?: string;
  startDate?: string;
  endDate?: string;
}): Promise<ApiResponse<AuditLogsResponse>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/audit-logs'), { params });
    const raw = response.data;
    
    // Backend wraps response as { statusCode, message, data: { items: [...], total, page, limit, totalPages } }
    const payload: AuditLogsResponse = raw?.data?.items !== undefined
      ? { 
          data: Array.isArray(raw.data.items) ? raw.data.items : [], 
          pagination: { 
            page: raw.data.page || 1, 
            limit: raw.data.limit || 20, 
            total: raw.data.total || 0, 
            totalPages: raw.data.totalPages || 0 
          } 
        }
      : { 
          data: [], 
          pagination: { page: 1, limit: params.limit ?? 20, total: 0, totalPages: 0 } 
        };
        
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch audit logs') };
  }
}
