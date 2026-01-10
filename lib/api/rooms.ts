import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';
import { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export interface Bed {
  bedNumber: string;
  isActive: boolean;
  assignedUserId?: number | null;
  assignedUser?: {
    enrollId: string;
    staffNumber: string;
    name: string;
    departmentId: number;
    email?: string;
    phone?: string;
  } | null;
  status?: string;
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

export interface CompleteRoomBed {
  bedNumber: string;
  isActive: boolean;
  assignedUserId?: number | null;
  assignedUser?: {
    enrollId: string;
    staffNumber: string;
    name: string;
    departmentId: number;
    email?: string;
    phone?: string;
  } | null;
  status: string;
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
  _id?: string;
  roomNumber: string;
  floor: number;
  beds: Bed[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateRoomWithBedsRequest {
  roomNumber: string;
  floor: number;
  beds: Bed[];
}

export interface UpdateBedStatusRequest {
  bedNumber: string;
  isActive: boolean;
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

export interface RoomsApiResponse {
  statusCode: number;
  message: string;
  data: Room[];
}

/**
 * Get all rooms
 */
export async function getRooms(shelterId?: string): Promise<ApiResponse<Room[]>> {
  try {
    const response = await axiosInstance.get<RoomsApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.ROOMS.BASE),
      shelterId ? {
        params: { shelterId },
      } : {}
    );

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
 * Assign a bed to a client
 */
export interface AssignBedRequest {
  enrollId: number;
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
export async function getCompleteRoomsData(): Promise<ApiResponse<CompleteRoomsData>> {
  try {
    const response = await axiosInstance.get<{
      statusCode: number;
      message: string;
      data?: CompleteRoomsData;
      error?: string;
    }>(API_CONFIG.ENDPOINTS.ROOMS.COMPLETE_DATA);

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

