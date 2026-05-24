import { API_CONFIG } from '../config';
import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface BedUser {
  bedNumber: string;
  isActive: boolean;
  status: string;
  assignedUserId?: number | null;
  assignedUser?: {
    enrollId: string;
    staffNumber: string;
    name: string;
    departmentId: number;
    email?: string;
    phone?: string;
  } | null;
}

export interface RoomBedsResponse {
  roomId: string;
  roomNumber: string;
  floor: number;
  beds: BedUser[];
}

export interface CheckInRequest {
  roomNumber: string;
  bedNumber: string;
  enrollId: number;
  shelterId?: string;
  attendanceTime?: string;     // ISO 8601 UTC string
  tzOffsetMinutes?: number;    // browser's UTC offset in minutes (e.g. +330 for IST, -300 for EST)
  shelterId?: string;
}

export interface CheckOutRequest {
  roomNumber: string;
  bedNumber: string;
  enrollId: number;
  shelterId?: string;
  attendanceTime?: string;
  tzOffsetMinutes?: number;
  shelterId?: string;
}

export interface CheckInOutHistory {
  id: string;
  roomNumber: string;
  bedNumber: string;
  enrollId: number;
  staffNumber: string;
  userName: string;
  departmentId: number;
  action: 'check-in' | 'check-out';
  attendanceTime: string;
  createdAt: string;
}

export interface CheckInOutHistoryResponse {
  totalRecords: number;
  records: CheckInOutHistory[];
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

/**
 * Get beds for a specific room
 */
export async function getRoomBeds(roomNumber: string, shelterId?: string): Promise<ApiResponse<BedUser[]>> {
  try {
    const url = API_CONFIG.ENDPOINTS.CHECK_IN_OUT.GET_ROOM_BEDS(roomNumber);
    const fullUrl = shelterId ? `${url}?shelterId=${shelterId}` : url;
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: RoomBedsResponse | BedUser[];
      error?: string;
    }>(fullUrl);

    if (response.data.statusCode === 200 && response.data.data) {
      // Handle nested structure: data.beds or direct array
      const bedsData = 'beds' in response.data.data
        ? (response.data.data as RoomBedsResponse).beds
        : (response.data.data as BedUser[]);

      return {
        data: Array.isArray(bedsData) ? bedsData : [bedsData],
        message: response.data.message || 'Beds fetched successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to fetch beds',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch beds'),
    };
  }
}

/**
 * Get user details for a specific bed
 */
export async function getBedUser(roomNumber: string, bedNumber: string, shelterId?: string): Promise<ApiResponse<BedUser>> {
  try {
    const url = API_CONFIG.ENDPOINTS.CHECK_IN_OUT.GET_BED_USER(roomNumber, bedNumber);
    const fullUrl = shelterId ? `${url}?shelterId=${encodeURIComponent(shelterId)}` : url;
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: BedUser;
      error?: string;
    }>(fullUrl);

    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'Bed user details fetched successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to fetch bed user details',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch bed user details'),
    };
  }
}

/**
 * Check in a user to a bed
 */
export async function checkIn(request: CheckInRequest): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      data?: any;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.CHECK_IN_OUT.CHECK_IN, request);

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Check-in successful',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to check in',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to check in'),
    };
  }
}

/**
 * Check out a user from a bed
 */
export async function checkOut(request: CheckOutRequest): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      data?: any;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.CHECK_IN_OUT.CHECK_OUT, request);

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Check-out successful',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to check out',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to check out'),
    };
  }
}

/**
 * Get check-in/check-out history
 */
export async function getCheckInOutHistory(): Promise<ApiResponse<CheckInOutHistoryResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: CheckInOutHistoryResponse;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.CHECK_IN_OUT.HISTORY);

    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'History fetched successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to fetch history',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch history'),
    };
  }
}

