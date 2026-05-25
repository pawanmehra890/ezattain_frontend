import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';

export interface Company {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    mobileNumber: string;
    isActive: boolean;
    hasPlan: boolean;
    companyName: string;
    companyAddress: string;
    country: string;
    state: string;
    city: string;
    activatedAt: string;
    createdAt: string;
    updatedAt: string;
    facilityCount: number;
}

export interface GetCompaniesResponse {
    data: Company[];
    total: number;
    pagination: {
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

export async function getCompanies(
    params?: {
        page?: number;
        limit?: number;
    }
): Promise<ApiResponse<GetCompaniesResponse>> {
    try {
        const queryParams: Record<string, string | number> = {};
        if (params?.page !== undefined) queryParams.page = params.page;
        if (params?.limit !== undefined) queryParams.limit = params.limit;

        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: GetCompaniesResponse;
        }>(getApiUrl(API_CONFIG.ENDPOINTS.COMPANIES.BASE), { params: queryParams });

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch companies',
            };
        }

        return {
            data: response.data.data,
        };
    } catch (error) {
        return {
            error:
                error instanceof Error
                    ? error.message
                    : 'Failed to fetch companies',
        };
    }
}
