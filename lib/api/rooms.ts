import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';
import { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';
import type { ExtendedClient } from './clients';

export interface Bed {
  bedNumber: string;
  isActive: boolean; // Keep for backward compatibility
  status?: 'vacant' | 'out of order' | 'occupied' | 'deleted'; // New status field
  assignedUserId?: number | null;
  assignedClientName?: string | null;
  assignedUser?: {
    enrollId: string;
    staffNumber: string;
    name: string;
    departmentId: number;
    email?: string;
    phone?: string;
      } | null;
      caresId?: string;
}

export interface RoomWithAssignments {
  roomId: string;
  roomNumber: string;
  floor: number;
  totalBeds: number;
  activeBeds: number;
  assignedBeds: number;
  beds: Bed[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentHistoryEntry {
  enrollId: number;
  clientName?: string | null;
  assignedAt: string;
  assignedBy?: string | null;
  notes?: string | null;
}

export interface CompleteRoomBed {
  bedNumber: string;
  isActive: boolean;
  assignedUserId?: number | null;
  assignedClientName?: string | null;
  assignedUser?: {
    enrollId: string;
    staffNumber: string;
    name: string;
    departmentId: number;
    email?: string;
    phone?: string;
  } | null;
  status: string;
  assignmentHistory?: AssignmentHistoryEntry[];
}

export interface CompleteRoom {
  roomId: string;
  roomNumber: string;
  floor: number;
  totalBeds: number;
  activeBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  beds: CompleteRoomBed[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CompleteRoomsData {
  summary: {
    totalRooms: number;
    totalBeds: number;
    totalActiveBeds: number;
    totalOccupiedBeds: number;
    totalAvailableBeds: number;
  };
  rooms: CompleteRoom[];
}

export interface Bedroom {
  bedId: string;
  roomId: string;
  roomNumber: string;
  floor: number;
  bedNumber: string;
  isActive: boolean;
  assignedUserId?: number | null;
  status: string;
}

export interface BedsResponse {
  total: number;
  occupied: number;
  available: number;
  inactive: number;
  bedrooms: Bedroom[];
}

export interface RoomsWithAssignmentsResponse {
  totalRooms: number;
  rooms: RoomWithAssignments[];
}

export interface Room {
  id?: string;
  roomNumber: string;
  floor: number;
  beds: Bed[];
  shelterId?: string | null;
  shelterName?: string | null;
  shelterCode?: string | null;
  shelter?: {
    _id: string;
    name: string;
    code?: string | null;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}


export interface CreateBedRequest {
  bedNumber: string;
  status: 'vacant' | 'out of order';
}

export interface CreateRoomWithBedsRequest {
  roomNumber: string;
  floor: number;
  beds?: CreateBedRequest[];
  shelterId?: string; // optional: include shelter id when creating a room
}

export interface UpdateBedStatusRequest {
  bedNumber: string;
  status: 'vacant' | 'out of order' | 'occupied';
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

export interface RoomsApiResponse {
  statusCode: number;
  message: string;
  data: {
    data: Room[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

/**

/**
 * Filters for getting rooms
 */
export interface GetRoomsFilters {
  shelterId?: string;
  room?: string;
  status?: 'vacant' | 'out of order' | 'occupied';
  page?: number;
  limit?: number;
  noPagination?: boolean;
  sortBy?: string;
  sortOrder?: string;
}

export interface RoomsPaginatedResponse {
  data: Room[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Get all rooms
 */
export async function getRooms(filters?: GetRoomsFilters): Promise<ApiResponse<RoomsPaginatedResponse>> {
  try {
    // Build query parameters using URLSearchParams
    const queryParams = new URLSearchParams();

    if (filters?.shelterId) {
      queryParams.append('shelterId', filters.shelterId);
    }
    if (filters?.room) {
      queryParams.append('room', filters.room);
    }
    if (filters?.status) {
      queryParams.append('status', filters.status);
    }
    if (filters?.page) {
      queryParams.append('page', String(filters.page));
    }
    if (filters?.limit) {
      queryParams.append('limit', String(filters.limit));
    }
    if (filters?.noPagination) {
      queryParams.append('noPagination', 'true');
    }
    if (filters?.sortBy) queryParams.append('sortBy', filters.sortBy);
    if (filters?.sortOrder) queryParams.append('sortOrder', filters.sortOrder);

    const url = getApiUrl(API_CONFIG.ENDPOINTS.ROOMS.BASE);
    const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

    const response = await axiosInstance.get<RoomsApiResponse>(fullUrl);

    if (response.data.statusCode !== 200 || !response.data.data) {
      return {
        error: response.data.message || 'Failed to fetch rooms',
      };
    }

    return { data: response.data.data };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch rooms'),
    };
  }
}

/**
 * Create a room with beds
 */
export async function createRoomWithBeds(
  roomData: CreateRoomWithBedsRequest
): Promise<ApiResponse<Room>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      error?: string;
      data?: Room;
    }>(API_CONFIG.ENDPOINTS.ROOMS.CREATE_WITH_BEDS, roomData);

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Room created successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to create room',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create room'),
    };
  }
}

/**
 * Update bed status
 */
export async function updateRoomStatus(roomId: string, status: 'out of order' | 'vacant'): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.patch<{ statusCode?: number; message?: string; error?: string; data?: any }>(
      getApiUrl(`${API_CONFIG.ENDPOINTS.ROOMS.BASE}/${roomId}/room-status`),
      { status },
    );
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return { data: response.data.data, message: response.data.message };
    }
    return { error: response.data.error || response.data.message || 'Failed to update room status' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to update room status') };
  }
}

export async function updateBedStatus(
  roomId: string,
  bedData: UpdateBedStatusRequest
): Promise<ApiResponse<Room>> {
  try {
    const response = await axiosInstance.patch<{
      statusCode: number;
      message: string;
      error?: string;
      data?: Room;
    }>(API_CONFIG.ENDPOINTS.ROOMS.BED_STATUS(roomId), bedData);

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Bed status updated successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to update bed status',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update bed status'),
    };
  }
}

/**
 * Upload Excel file for bulk room and bed import
 */
export async function uploadRoomsExcel(file: string): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      error?: string;
      data?: any;
    }>(API_CONFIG.ENDPOINTS.ROOMS.UPLOAD_EXCEL, {
      file,
    });

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Rooms uploaded successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to upload Excel file',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload Excel file'),
    };
  }
}

/**
 * Upload Excel file for bulk room and bed import (Admin endpoint with shelterId)
 */
export async function uploadRoomsExcelAdmin(file: string, shelterId: string): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      error?: string;
      data?: any;
    }>('/rooms/admin/upload-excel', {
      file,
      shelterId,
    });

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Rooms uploaded successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to upload Excel file',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload Excel file'),
    };
  }
}

/**
 * Delete a room
 */
export async function deleteRoom(roomId: string): Promise<ApiResponse<void>> {
  try {
    const response = await axiosInstance.delete<{
      statusCode: number;
      message: string;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.DELETE_ROOM(roomId));

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        message: response.data.message || 'Room deleted successfully',
      };
    }

    // Handle error response - prioritize message field as it contains detailed error info
    return {
      error: response.data.message || response.data.error || 'Failed to delete room',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete room'),
    };
  }
}

/**
 * Delete a bed from a room
 */
export async function deleteBed(roomId: string, bedNumber: string): Promise<ApiResponse<void>> {
  try {
    const response = await axiosInstance.delete<{
      statusCode: number;
      message: string;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.DELETE_BED(roomId, bedNumber));

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        message: response.data.message || 'Bed deleted successfully',
      };
    }

    // Handle error response - prioritize message field as it contains detailed error info
    return {
      error: response.data.message || response.data.error || 'Failed to delete bed',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete bed'),
    };
  }
}

/**
 * Restore a previously soft-deleted bed back to vacant
 */
export async function restoreBed(roomId: string, bedNumber: string): Promise<ApiResponse<void>> {
  try {
    const response = await axiosInstance.patch<{
      statusCode: number;
      message: string;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.RESTORE_BED(roomId, bedNumber));

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        message: response.data.message || 'Bed restored successfully',
      };
    }

    // Handle error response - prioritize message field as it contains detailed error info
    return {
      error: response.data.message || response.data.error || 'Failed to restore bed',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to restore bed'),
    };
  }
}

/**
 * Assign a bed to a client
 */
export interface AssignBedRequest {
  enrollId: number;
  clientName?: string; // Optional client name
}

export async function assignBed(
  roomId: string,
  bedNumber: string,
  assignData: AssignBedRequest
): Promise<ApiResponse<Room>> {
  try {
    const response = await axiosInstance.post<{
      statusCode: number;
      message: string;
      error?: string;
      data?: Room;
    }>(API_CONFIG.ENDPOINTS.ROOMS.ASSIGN_BED(roomId, bedNumber), assignData);

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Bed assigned successfully',
      };
    }

    // Handle error response - prioritize message field as it contains detailed error info
    return {
      error: response.data.message || response.data.error || 'Failed to assign bed',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to assign bed'),
    };
  }
}

/**
 * Unassign a bed from a client
 */
export async function unassignBed(
  roomId: string,
  bedNumber: string
): Promise<ApiResponse<Room>> {
  try {
    const response = await axiosInstance.delete<{
      statusCode: number;
      message: string;
      error?: string;
      data?: Room;
    }>(API_CONFIG.ENDPOINTS.ROOMS.UNASSIGN_BED(roomId, bedNumber));

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Bed unassigned successfully',
      };
    }

    // Handle error response - prioritize message field as it contains detailed error info
    return {
      error: response.data.message || response.data.error || 'Failed to unassign bed',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to unassign bed'),
    };
  }
}

/**
 * Get all bed assignments
 */
export async function getAllBedAssignments(): Promise<ApiResponse<RoomsWithAssignmentsResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: RoomsWithAssignmentsResponse;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.GET_ASSIGNMENTS);

    // Handle success response
    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'Bed assignments fetched successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to fetch bed assignments',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch bed assignments'),
    };
  }
}

/**
 * Get all rooms with bed assignments
 */
export async function getRoomsWithAssignments(): Promise<ApiResponse<RoomsWithAssignmentsResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: RoomsWithAssignmentsResponse;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.ROOMS_WITH_ASSIGNMENTS);

    // Handle success response
    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'Rooms with assignments fetched successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to fetch rooms with assignments',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch rooms with assignments'),
    };
  }
}

/**
 * Get complete rooms data with summary
 */
export async function getCompleteRoomsData(shelterId?: string): Promise<ApiResponse<CompleteRoomsData>> {
  try {
    const url = getApiUrl(API_CONFIG.ENDPOINTS.ROOMS.COMPLETE_DATA);
    const config = shelterId ? { params: { shelterId } } : {};

    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: CompleteRoomsData;
      error?: string;
    }>(url, config);

    // Handle success response
    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'Complete rooms data fetched successfully',
      };
    }

    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to fetch complete rooms data',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch complete rooms data'),
    };
  }
}

/**
 * Get all beds
 */
export async function getAllBeds(shelterId?: string): Promise<ApiResponse<BedsResponse>> {
  try {
    // Use shelter-specific endpoint if shelterId is provided
    const endpoint = shelterId
      ? getApiUrl(API_CONFIG.ENDPOINTS.ROOMS.GET_BEDS_BY_SHELTER(shelterId))
      : getApiUrl(API_CONFIG.ENDPOINTS.ROOMS.GET_BEDS);

    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: BedsResponse;
      error?: string;
    }>(endpoint);

    // Handle success response
    if (response.data.statusCode === 200 && response.data.data) {
      return {
        data: response.data.data,
        message: response.data.message || 'Beds fetched successfully',
      };
    }

    // Handle error response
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
 * Get unassigned clients (clients without bed assignments)
 * Optionally filter by shelterId
 */
export async function getUnassignedClients(shelterId?: string): Promise<ApiResponse<ExtendedClient[]>> {
  try {
    let endpoint = API_CONFIG.ENDPOINTS.ROOMS.UNASSIGNED_CLIENTS;
    if (shelterId) {
      endpoint += `?shelterId=${encodeURIComponent(shelterId)}`;
    }

    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      error?: string;
      data?: ExtendedClient[];
    }>(endpoint);

    // Handle success response
    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data || [],
        message: response.data.message || 'Unassigned clients fetched successfully',
      };
    }    // Handle error response
    return {
      error: response.data.error || response.data.message || 'Failed to fetch unassigned clients',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to fetch unassigned clients'),
    };
  }
}