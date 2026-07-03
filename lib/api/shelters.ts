import { AxiosError } from 'axios';
import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';

export interface Shelter {
    _id: string;
    id?: string; // Backend (TypeORM/PostgreSQL) returns 'id'; normalised to '_id' at API layer
    name: string;
    code?: string | null;
    address: string;
    city: string;
    state?: string;
    country?: string;
    phone: string;
    countryCode?: string;
    email?: string;
    dhsid?: string; // Unique field (sparse index allows multiple null values)
    zipCode?: string;
    billingEmail?: string; // Regular field with email validation
    role?: string;
    isActive?: boolean;
    token?: string;
    customerId?: number;
    attendance_timezone?: string;
    createdAt?: string;
    updatedAt?: string;
    __v?: number;
    logo?: string; // Logo URL from Cloudinary or other source
    isDeleted?: boolean;
    status?: string;
    organisationId?: string; // Linked organisation ID
    companyId?: string; // Linked company ID
}

export interface CreateShelterRequest {
    name: string;
    address: string;
    city: string;
    state?: string;
    country?: string;
    phone: string;
    countryCode?: string;
    email?: string;
    dhsid?: string; // Unique field (sparse index allows multiple null values)
    zipCode?: string;
    billingEmail?: string; // Regular field with email validation
    isActive?: boolean;
    token?: string;
    customerId?: string | number;
    attendance_timezone?: string;
    id?: string; // For update operations
    organisationId?: string; // Organisation ID for linking shelter to organisation
    companyId?: string; // Company ID for linking shelter to company
}

export interface UpdateShelterCredentialsRequest {
    email: string;
    password: string;
}

export interface UpdateShelterTokenRequest {
    token: string;
    customerId: string | number;
}

export interface ShelterApiResponse {
    statusCode: number;
    message: string;
    data: Shelter | Shelter[] | { data: Shelter[]; total: number; page: number; limit: number };
}

export interface GetSheltersParams {
    search?: string;
    organisationId?: string;
    companyId?: string;
    page?: number;
    limit?: number;
    noPagination?: boolean;
    sortBy?: string;
    sortOrder?: string;
    /** Only return shelters with token + customerId configured (for dropdowns/pickers) */
    requireCredentials?: boolean;
    /** Include inactive facilities (default: company role hides inactive except on /company/shelters) */
    includeInactive?: boolean;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Normalise a raw shelter object from the backend.
 * The DB uses `id` (TypeORM/PostgreSQL); the frontend expects `_id` everywhere.
 * We set `_id = id` so no consumer code needs to change.
 */
function normaliseShelter(raw: any): Shelter {
    return {
        ...raw,
        _id: raw._id || raw.id,
        token: raw.token ?? raw.apiToken,
        customerId: raw.customerId ?? raw.customer_id,
    };
}

/** Resolve shelter UUID whether API returned `id` or `_id`. */
export function resolveShelterId(
    shelter: { _id?: string; id?: string } | string | null | undefined,
): string | null {
    if (!shelter) return null;
    if (typeof shelter === 'string') return shelter;
    return shelter._id || shelter.id || null;
}

/** True when both integration token and customer ID are configured. */
export function hasShelterIntegrationCredentials(
    shelter: Pick<Shelter, 'token' | 'customerId'>,
): boolean {
    const token = shelter.token?.trim();
    const customerId = shelter.customerId?.toString().trim();
    return !!(token && customerId);
}

/** Pending until admin configures both integration token and customer ID. */
export function isShelterPending(
    shelter: Pick<Shelter, 'token' | 'customerId'>,
): boolean {
    return !hasShelterIntegrationCredentials(shelter);
}

function normalisePayload(payload: any): any {
    if (!payload) return payload;
    if (Array.isArray(payload)) return payload.map(normaliseShelter);
    // Paginated: { data: Shelter[], total, page, limit }
    if (typeof payload === 'object' && Array.isArray(payload.data)) {
        return { ...payload, data: payload.data.map(normaliseShelter) };
    }
    // Single shelter object
    if (typeof payload === 'object' && (payload.id || payload._id)) {
        return normaliseShelter(payload);
    }
    return payload;
}

function checkIfAdminUser(): boolean {
    try {
        if (typeof window !== 'undefined') {
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                const parsedUser = JSON.parse(storedUser);
                return parsedUser.role === 'admin';
            }
        }
    } catch { /* ignore */ }
    return false;
}

/**
 * Get all shelters from API (with optional server-side pagination, search and org filter)
 */
export async function getShelters(params?: GetSheltersParams): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        const queryParams: Record<string, string | number> = {};
        if (params?.search && params.search.trim()) queryParams.search = params.search.trim();
        if (params?.organisationId) queryParams.organisationId = params.organisationId;
        if (params?.companyId) queryParams.companyId = params.companyId;
        if (params?.page !== undefined) queryParams.page = params.page;
        if (params?.limit !== undefined) queryParams.limit = params.limit;
        if (params?.noPagination) queryParams.noPagination = 'true';
        if (params?.sortBy) queryParams.sortBy = params.sortBy;
        if (params?.sortOrder) queryParams.sortOrder = params.sortOrder;
        if (params?.requireCredentials && !checkIfAdminUser()) queryParams.requireCredentials = 'true';

        const response = await axiosInstance.get<ShelterApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.BASE),
            { params: queryParams }
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch shelters',
            };
        }

        let payloadData = normalisePayload(response.data.data);

        // Company role: hide inactive facilities in dropdowns/pickers unless includeInactive is set
        if (!params?.includeInactive) {
            try {
                if (typeof window !== 'undefined') {
                    const storedUser = localStorage.getItem('user');
                    if (storedUser) {
                        const parsedUser = JSON.parse(storedUser);
                        if (parsedUser.role === 'company') {
                            const isActiveShelter = (s: Shelter & { status?: string }) =>
                                s.status
                                    ? s.status.toLowerCase() === 'active'
                                    : s.isActive !== false;
                            if (Array.isArray(payloadData)) {
                                payloadData = payloadData.filter(isActiveShelter);
                            } else if (payloadData && Array.isArray(payloadData.data)) {
                                payloadData.data = payloadData.data.filter(isActiveShelter);
                            }
                        }
                    }
                }
            } catch {
                // ignore
            }
        }

        return { data: { ...response.data, data: payloadData } };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch shelters',
        };
    }
}

/**
 * Staff only — fetch the facilities assigned to the logged-in staff user
 * (mapped via the employee_facilities table). GET /shelters/my-facilities
 */
export async function getMyFacilities(
    params?: { requireCredentials?: boolean },
): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        const queryParams: Record<string, string> = {};
        if (params?.requireCredentials && !checkIfAdminUser()) queryParams.requireCredentials = 'true';

        const response = await axiosInstance.get<ShelterApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.MY_FACILITIES),
            { params: queryParams },
        );

        if (response.data.statusCode !== 200) {
            return { error: response.data.message || 'Failed to fetch assigned facilities' };
        }

        const payloadData = normalisePayload(response.data.data);
        return { data: { ...response.data, data: payloadData } };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch assigned facilities',
        };
    }
}

export interface GetSheltersByCompanyParams {
    companyId: string;
    search?: string;
    page?: number;
    limit?: number;
    noPagination?: boolean;
    sortBy?: string;
    sortOrder?: string;
    requireCredentials?: boolean;
}

/**
 * Admin only — fetch facilities for a specific company.
 * GET /shelters/by-company?companyId=...
 */
export async function getSheltersByCompanyId(
    params: GetSheltersByCompanyParams,
): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        if (!params.companyId?.trim()) {
            return { error: 'companyId is required' };
        }

        const queryParams: Record<string, string | number> = {
            companyId: params.companyId.trim(),
        };
        if (params.search?.trim()) queryParams.search = params.search.trim();
        if (params.page !== undefined) queryParams.page = params.page;
        if (params.limit !== undefined) queryParams.limit = params.limit;
        if (params.noPagination) queryParams.noPagination = 'true';
        if (params.sortBy) queryParams.sortBy = params.sortBy;
        if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
        if (params.requireCredentials && !checkIfAdminUser()) queryParams.requireCredentials = 'true';

        const response = await axiosInstance.get<ShelterApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.BY_COMPANY),
            { params: queryParams },
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch facilities for company',
            };
        }

        const payloadData = normalisePayload(response.data.data);
        return { data: { ...response.data, data: payloadData } };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch facilities for company',
        };
    }
}

/**
 * Create a new shelter
 */
export async function createShelter(shelterData: CreateShelterRequest): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        const response = await axiosInstance.post<ShelterApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.BASE),
            shelterData
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to create shelter',
            };
        }

        return { data: { ...response.data, data: normalisePayload(response.data.data) } };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to create shelter',
        };
    }
}

/**
 * Update shelter credentials (email and password)
 */
export async function updateShelterCredentials(
    shelterId: string,
    credentials: UpdateShelterCredentialsRequest
): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        const response = await axiosInstance.put<ShelterApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.CREDENTIALS(shelterId)),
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
 * Update shelter token and customer ID
 */
export async function updateShelterToken(
    shelterId: string,
    tokenData: UpdateShelterTokenRequest
): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        // TODO: Update this endpoint when the API endpoint is available
        // For now, using a PUT request to the same credentials endpoint pattern
        const response = await axiosInstance.put<ShelterApiResponse>(
            getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${shelterId}/token`),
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
 * Delete a shelter
 */
export async function deleteShelter(shelterId: string): Promise<ApiResponse<ShelterApiResponse>> {
    try {
        const response = await axiosInstance.delete<ShelterApiResponse>(
            getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${shelterId}`)
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to delete shelter',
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
                'Failed to delete shelter',
        };
    }
}

/**
 * Get shelter by ID (for admin when shelter is selected)
 */
export async function getShelterById(shelterId: string): Promise<ApiResponse<Shelter>> {
    try {
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: Shelter;
        }>(getApiUrl(`${API_CONFIG.ENDPOINTS.SHELTERS.BASE}/${shelterId}`));

        if (response.data.statusCode === 200 && response.data.data) {
            return { data: normaliseShelter(response.data.data) };
        }

        return {
            error: response.data.message || 'Failed to fetch shelter details',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch shelter details',
        };
    }
}

/**
 * Check if a facility code (Facility ID) is already taken.
 * Pass excludeId when editing an existing shelter so it doesn't flag itself.
 */
export async function checkShelterCode(
    code: string,
    excludeId?: string,
): Promise<ApiResponse<{ available: boolean; conflictName?: string }>> {
    try {
        const url = getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.CHECK_CODE(code));
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: { available: boolean; conflictName?: string };
        }>(url, { params: excludeId ? { excludeId } : undefined });

        return { data: response.data.data ?? (response.data as any) };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to check facility code',
        };
    }
}

/**
 * Get current shelter details (for logged-in shelter user)
 */
export async function getCurrentShelter(): Promise<ApiResponse<Shelter>> {
    try {
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: Shelter;
        }>(getApiUrl(API_CONFIG.ENDPOINTS.SHELTERS.ME));

        if (response.data.statusCode === 200 && response.data.data) {
            return { data: normaliseShelter(response.data.data) };
        }

        return {
            error: response.data.message || 'Failed to fetch shelter details',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch shelter details',
        };
    }
}