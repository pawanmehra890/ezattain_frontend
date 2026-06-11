import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '@/lib/config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export interface Announcement {
    _id: string;
    subject: string;
    message: string;
    emails: string[];
    phones?: string[];
    whatsappNumbers?: string[];
    shelterId?: string | { _id: string; name: string; code?: string };
    shelterName?: string;
    shelterCode?: string;
    createdBy?: string | { _id: string; name: string; email: string };
    createdByName?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface CreateAnnouncementRequest {
    subject: string;
    message: string;
    emails: string[];
    shelterId?: string;
    sendEmail?: boolean;
    sendSms?: boolean;
    sendWhatsapp?: boolean;
    smsRecipients?: Array<{ phone: string; recipientName: string }>;
    phones?: string[];
    whatsappRecipients?: Array<{ phone: string; recipientName: string }>;
    facilityName?: string;
    companyName?: string;
    historyRecipients?: Array<{
        recipientsType: 'client' | 'employee';
        recipientName?: string;
        email?: string;
        phoneNumber?: string;
        whatsappNumber?: string;
    }>;
}

export interface AnnouncementHistoryEntry {
    id: string;
    announcementId: string;
    subject: string;
    message: string;
    recipientsType: 'client' | 'employee' | string;
    recipientName?: string | null;
    email?: string | null;
    phoneNumber?: string | null;
    whatsappNumber?: string | null;
    sentOn: string;
    sentBy?: string | null;
    sentByName?: string | null;
}

export interface GetAnnouncementHistoryParams {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    shelterId?: string;
    sortOrder?: string;
    announcementId?: string;
}

export interface AnnouncementHistoryResponse {
    success: boolean;
    data: AnnouncementHistoryEntry[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface UpdateAnnouncementRequest {
    subject?: string;
    message?: string;
    emails?: string[];
}

export interface GetAnnouncementsParams {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    shelterId?: string;
    sortBy?: string;
    sortOrder?: string;
}

export interface AnnouncementsResponse {
    success: boolean;
    data: Announcement[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
    message?: string;
}

interface AnnouncementApiResponse {
    success: boolean;
    statusCode?: number;
    message: string;
    data: Announcement | AnnouncementsResponse;
    pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

/**
 * Get all announcements with pagination and optional date filters
 */
export async function getAnnouncements(params?: GetAnnouncementsParams): Promise<ApiResponse<AnnouncementsResponse>> {
    try {
        const queryParams = new URLSearchParams();
        if (params?.page) queryParams.append('page', params.page.toString());
        if (params?.limit) queryParams.append('limit', params.limit.toString());
        if (params?.startDate) queryParams.append('startDate', params.startDate);
        if (params?.endDate) queryParams.append('endDate', params.endDate);
        if (params?.shelterId) queryParams.append('shelterId', params.shelterId);
        if (params?.sortBy) queryParams.append('sortBy', params.sortBy);
        if (params?.sortOrder) queryParams.append('sortOrder', params.sortOrder);

        const url = `${getApiUrl('/announcements')}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
        const response = await axiosInstance.get<any>(url);

        // Handle nested structure: response.data.data.data contains the array
        if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
            return {
                data: {
                    success: true,
                    data: response.data.data.data,
                    pagination: response.data.data.pagination || {
                        total: response.data.data.data.length,
                        page: params?.page || 1,
                        limit: params?.limit || 10,
                        totalPages: 1
                    },
                },
            };
        }

        // Handle standard structure: response.data.data is the array
        if (response.data?.data && Array.isArray(response.data.data)) {
            return {
                data: {
                    success: true,
                    data: response.data.data,
                    pagination: response.data.pagination || {
                        total: response.data.data.length,
                        page: params?.page || 1,
                        limit: params?.limit || 10,
                        totalPages: Math.ceil(response.data.data.length / (params?.limit || 10)),
                    },
                },
            };
        }

        // Pass through if data is already in expected format (unlikely based on user feedback but keeping as fallback)
        if (response.data?.success && response.data?.data && 'pagination' in response.data) {
            return {
                data: response.data as AnnouncementsResponse
            };
        }

        return {
            error: response.data?.message || 'Failed to fetch announcements',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to fetch announcements'),
        };
    }
}

/**
 * Get a single announcement by ID
 */
export async function getAnnouncementById(id: string): Promise<ApiResponse<Announcement>> {
    try {
        const response = await axiosInstance.get<AnnouncementApiResponse>(
            getApiUrl(`/announcements/${id}`)
        );

        if (response.data.success && response.data.data) {
            return { data: response.data.data as Announcement };
        }

        return {
            error: response.data.message || 'Failed to fetch announcement',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to fetch announcement'),
        };
    }
}

/**
 * Create a new announcement and send emails to recipients
 */
export async function createAnnouncement(data: CreateAnnouncementRequest): Promise<ApiResponse<Announcement>> {
    try {
        const response = await axiosInstance.post<AnnouncementApiResponse>(
            getApiUrl('/announcements'),
            data
        );

        if (response.data.success || response.data.statusCode === 200 || response.data.statusCode === 201) {
            return {
                data: response.data.data as Announcement,
                message: response.data.message || 'Announcement created and emails sent successfully',
            };
        }

        return {
            error: response.data.message || 'Failed to create announcement',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to create announcement'),
        };
    }
}

/**
 * Update an announcement and send emails to recipients
 */
export async function updateAnnouncement(id: string, data: UpdateAnnouncementRequest): Promise<ApiResponse<Announcement>> {
    try {
        const response = await axiosInstance.put<AnnouncementApiResponse>(
            getApiUrl(`/announcements/${id}`),
            data
        );

        if (response.data.success || response.data.statusCode === 200 || response.data.statusCode === 201) {
            return {
                data: response.data.data as Announcement,
                message: response.data.message || 'Announcement updated and emails sent successfully',
            };
        }

        return {
            error: response.data.message || 'Failed to update announcement',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to update announcement'),
        };
    }
}

/**
 * Delete an announcement permanently
 */
export async function deleteAnnouncement(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.delete<AnnouncementApiResponse>(
            getApiUrl(`/announcements/${id}`)
        );

        if (response.data.success || response.data.statusCode === 200 || response.data.statusCode === 204) {
            return {
                data: {
                    success: true,
                    message: response.data.message || 'Announcement deleted successfully',
                },
            };
        }

        return {
            error: response.data.message || 'Failed to delete announcement',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to delete announcement'),
        };
    }
}

/**
 * Get announcement send history (one row per recipient)
 */
export async function getAnnouncementHistory(
    params?: GetAnnouncementHistoryParams,
): Promise<ApiResponse<AnnouncementHistoryResponse>> {
    try {
        const queryParams = new URLSearchParams();
        if (params?.page) queryParams.append('page', params.page.toString());
        if (params?.limit) queryParams.append('limit', params.limit.toString());
        if (params?.startDate) queryParams.append('startDate', params.startDate);
        if (params?.endDate) queryParams.append('endDate', params.endDate);
        if (params?.shelterId) queryParams.append('shelterId', params.shelterId);
        if (params?.sortOrder) queryParams.append('sortOrder', params.sortOrder);
        if (params?.announcementId) queryParams.append('announcementId', params.announcementId);

        const url = `${getApiUrl('/announcements/history')}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
        const response = await axiosInstance.get<any>(url);

        // Nested: response.data.data.data (transform interceptor + service payload)
        if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
            return {
                data: {
                    success: true,
                    data: response.data.data.data,
                    pagination: response.data.data.pagination || {
                        total: response.data.data.data.length,
                        page: params?.page || 1,
                        limit: params?.limit || 15,
                        totalPages: 1,
                    },
                },
            };
        }

        if (response.data?.data && Array.isArray(response.data.data)) {
            return {
                data: {
                    success: true,
                    data: response.data.data,
                    pagination: response.data.pagination || {
                        total: response.data.data.length,
                        page: params?.page || 1,
                        limit: params?.limit || 15,
                        totalPages: Math.ceil(response.data.data.length / (params?.limit || 15)),
                    },
                },
            };
        }

        if (response.data?.success && response.data?.data && 'pagination' in response.data) {
            return {
                data: response.data as AnnouncementHistoryResponse,
            };
        }

        return {
            error: response.data?.message || 'Failed to fetch announcement history',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to fetch announcement history'),
        };
    }
}