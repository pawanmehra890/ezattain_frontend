import { AxiosError } from 'axios';
import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface LeaveRecord {
    _id: string;
    id: number;
    staffId: number;
    staffName: string;
    staffNumber: string;
    departmentName: string;
    leaveType: string;
    startDate: string;
    startDateStr: string;
    endDate: string;
    endDateStr: string;
    leaveDays: number;
    leaveHours: number;
    leaveReason: string;
    status: string;
    approveBy: string;
    approveDate: string;
    approveDateStr: string;
    rejectReason: string;
    customerId: number;
    remark: string;
    createdAt: string;
    updatedAt: string;
    __v: number;
    approveId?: number;
    approveName?: string;
    approveTime?: number;
    approveTimeStr?: string;
    day?: number;
    endTime?: number;
    endTimeStr?: string;
    genre?: number;
    gmtCreate?: number;
    gmtModified?: number;
    hour?: number;
    inAddress?: string;
    inLatitude?: string;
    inLongitude?: string;
    minute?: number;
    oddNumbers?: string;
    outAddress?: string;
    outLatitude?: string;
    outLongitude?: string;
    passed?: number;
    processDtos?: any[];
    reason?: string;
    rightGenre?: boolean;
    rightTime?: boolean;
    staffIds?: string;
    startTime?: number;
    startTimeStr?: string;
    typeId?: string;
    typeName?: string;
}

export interface LeaveRecordsResponse {
    statusCode: number;
    message: string;
    data: {
        total: number;
        page: number;
        limit: number;
        rows: LeaveRecord[];
    };
}

export interface GetLeaveRecordsParams {
    page?: number;
    limit?: number;
    staffId?: number;
    staffNumber?: string;
    staffName?: string;
    departmentName?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Sync leave records from live server to database
 */
export async function syncLeaveRecords(): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.post(getApiUrl(API_CONFIG.ENDPOINTS.LEAVE_RECORDS.SYNC));
        
        // Check for rate limiting in response
        if (response.data?.statusCode === 400 && response.data?.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }
        
        return { data: response.data };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to sync leave records'),
        };
    }
}

/**
 * Get leave records from API endpoint
 * Fetches data from {{base_url}}/api/leave-records?page=1&limit=10
 */
export async function getLeaveRecords(
    params: GetLeaveRecordsParams = {}
): Promise<ApiResponse<LeaveRecordsResponse>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams();

        if (params.page) {
            queryParams.append('page', params.page.toString());
        }
        if (params.limit) {
            queryParams.append('limit', params.limit.toString());
        }
        if (params.staffId) {
            queryParams.append('staffId', params.staffId.toString());
        }
        if (params.staffNumber) {
            queryParams.append('staffNumber', params.staffNumber);
        }
        if (params.staffName) {
            queryParams.append('staffName', params.staffName);
        }
        if (params.departmentName) {
            queryParams.append('departmentName', params.departmentName);
        }
        if (params.status) {
            queryParams.append('status', params.status);
        }
        if (params.startDate) {
            queryParams.append('startDate', params.startDate);
        }
        if (params.endDate) {
            queryParams.append('endDate', params.endDate);
        }

        const url = getApiUrl(API_CONFIG.ENDPOINTS.LEAVE_RECORDS.BASE);
        const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

        const response = await axiosInstance.get<LeaveRecordsResponse>(fullUrl);

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        console.error('[Leave Records API] Error fetching leave records:', axiosError);
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch leave records',
        };
    }
}

