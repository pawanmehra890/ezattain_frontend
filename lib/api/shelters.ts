import { AxiosError } from 'axios';
import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';

export interface Facility {
    _id: string;
    name: string;
    code: string;
    address: string;
    city: string;
    state?: string;
    phone: string;
    email?: string;
    dhsid?: string; // Unique field (sparse index allows multiple null values)
    zipCode?: string;
    billingEmail?: string; // Regular field with email validation
    role?: string;
    isActive?: boolean;
    token?: string;
    customerId?: number;
    createdAt?: string;
    updatedAt?: string;
    __v?: number;
    logo?: string; // Logo URL from Cloudinary or other source
    isDeleted?: boolean;
    status?: string;
}

export interface CreateFacilityRequest {
    name: string;
    code: string;
    address: string;
    city: string;
    state?: string;
    phone: string;
    email?: string;
    dhsid?: string; // Unique field (sparse index allows multiple null values)
    zipCode?: string;
    billingEmail?: string; // Regular field with email validation
    isActive?: boolean;
    token?: string;
    customerId?: string | number;
    id?: string; // For update operations
    organisationId?: string; // Organisation ID for linking facility to organisation
}

export interface UpdateFacilityCredentialsRequest {
    email: string;
    password: string;
}

export interface UpdateFacilityTokenRequest {
    token: string;
    customerId: string | number;
}

export interface FacilityApiResponse {
    statusCode: number;
    message: string;
    data: Facility | Facility[];
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Get all facilities from API
 */
export async function getFacilities(): Promise<ApiResponse<FacilityApiResponse>> {
    try {
        const response = await axiosInstance.get<FacilityApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.BASE)
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch facilities',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch facilities',
        };
    }
}

/**
 * Create a new facility
 */
export async function createFacility(facilityData: CreateFacilityRequest): Promise<ApiResponse<FacilityApiResponse>> {
    try {
        const response = await axiosInstance.post<FacilityApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.BASE),
            facilityData
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to create facility',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to create facility',
        };
    }
}

/**
 * Update facility credentials (email and password)
 */
export async function updateFacilityCredentials(
    facilityId: string,
    credentials: UpdateFacilityCredentialsRequest
): Promise<ApiResponse<FacilityApiResponse>> {
    try {
        const response = await axiosInstance.put<FacilityApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.CREDENTIALS(facilityId)),
            credentials
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to update credentials',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to update credentials',
        };
    }
}

/**
 * Update facility token and customer ID
 */
export async function updateFacilityToken(
    facilityId: string,
    tokenData: UpdateFacilityTokenRequest
): Promise<ApiResponse<FacilityApiResponse>> {
    try {
        // TODO: Update this endpoint when the API endpoint is available
        // For now, using a PUT request to the same credentials endpoint pattern
        const response = await axiosInstance.put<FacilityApiResponse>(
            getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${facilityId}/token`),
            tokenData
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to update token and customer ID',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to update token and customer ID',
        };
    }
}

/**
 * Delete a facility
 */
export async function deleteFacility(facilityId: string): Promise<ApiResponse<FacilityApiResponse>> {
    try {
        const response = await axiosInstance.delete<FacilityApiResponse>(
            getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${facilityId}`)
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to delete facility',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to delete facility',
        };
    }
}

/**
 * Get facility by ID (for admin when facility is selected)
 */
export async function getFacilityById(facilityId: string): Promise<ApiResponse<Facility>> {
    try {
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: Facility;
        }>(getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${facilityId}`));

        if (response.data.statusCode === 200 && response.data.data) {
            return { data: response.data.data };
        }

        return {
            error: response.data.message || 'Failed to fetch facility details',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch facility details',
        };
    }
}

/**
 * Get current facility details (for logged-in facility user)
 */
export async function getCurrentFacility(): Promise<ApiResponse<Facility>> {
    try {
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: Facility;
        }>(getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.ME));

        if (response.data.statusCode === 200 && response.data.data) {
            return { data: response.data.data };
        }

        return {
            error: response.data.message || 'Failed to fetch facility details',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch facility details',
        };
    }
}
