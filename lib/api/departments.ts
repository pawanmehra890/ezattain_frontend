import axios, { AxiosError } from 'axios';
import axiosInstance from './interceptor';
import { DEPARTMENT_API_CONFIG, API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface Department {
    id: number;
    _id?: string;                   // MongoDB record ID (present for company-created records)
    departmentId?: number | null;   // Device numeric ID; null/undefined means not yet synced
    name: string;
    code: string;
    phone: string;
    createDate: string;
    createDateStr: string;
    remark: string;
    parentId: number | string;
    customerId: number;
}

export interface DepartmentResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: Department[];
}

export interface GetDepartmentsParams {
    deptId?: number;
    deptName?: string;
    shelterId?: string;
    customerId?: number;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Load department data from local JSON file
 */
async function loadLocalDepartmentData(): Promise<DepartmentResponse | null> {
    try {
        // Fetch from public folder - Next.js serves files from /public at root
        const response = await fetch('/departments.json');
        if (!response.ok) {
            throw new Error('Failed to fetch department data');
        }
        const data = await response.json();

        return {
            result: (data.result === 200 || data.result === 500) ? data.result : 200,
            errCode: data.errCode || 0,
            msg: data.msg || '',
            data: (data.data || []).map((dept: any) => ({
                id: dept.id,
                name: dept.name || '',
                code: dept.code || '',
                phone: dept.phone || '',
                createDate: dept.createDate || '',
                createDateStr: dept.createDateStr || '',
                remark: dept.remark || '',
                parentId: dept.parentId || '',
                customerId: dept.customerId || 0,
            })) as Department[],
        };
    } catch (error) {
        console.error('Failed to load local department data:', error);
        return null;
    }
}

/**
 * Filter department records based on parameters
 */
function filterDepartments(
    departments: Department[],
    params: GetDepartmentsParams
): Department[] {
    let filtered = [...departments];

    // Filter by deptId
    if (params.deptId !== undefined && params.deptId !== null) {
        filtered = filtered.filter((dept) => dept.id === params.deptId);
    }

    // Filter by deptName
    if (params.deptName && params.deptName.trim() !== '') {
        const deptNameLower = params.deptName.toLowerCase().trim();
        filtered = filtered.filter((dept) =>
            dept.name?.toLowerCase().includes(deptNameLower)
        );
    }

    return filtered;
}

/**
 * Sync departments from live server to database
 */
export async function syncDepartments(shelterId?: string): Promise<ApiResponse<{ success: boolean; message: string; status?: string }>> {
    try {
        const response = await axiosInstance.post(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.SYNC,
            shelterId ? { shelterId } : undefined,
        );

        // Check for rate limiting in response
        if (response.data?.statusCode === 400 && response.data?.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }

        return { data: response.data };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to sync departments'),
        };
    }
}

/**
 * Get departments from API endpoint
 */
export async function getDepartments(
    params: GetDepartmentsParams = {}
): Promise<ApiResponse<DepartmentResponse>> {
    try {
        // Call API endpoint /api/departments
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: any;
        }>(API_CONFIG.ENDPOINTS.DEPARTMENTS.BASE, {
            params: params.customerId
                ? { customerId: params.customerId }
                : params.shelterId
                    ? { shelterId: params.shelterId }
                    : undefined,
        });

        if (response.data.statusCode !== 200 || !response.data.data) {
            return {
                error: response.data.message || 'Failed to fetch departments',
            };
        }

        const apiData = response.data.data as any;
        const departmentItems: any[] = Array.isArray(apiData)
            ? apiData
            : Array.isArray(apiData?.departments)
                ? apiData.departments
                : [];

        if (!Array.isArray(departmentItems)) {
            return { error: 'Unexpected departments response format' };
        }

        // Map API response to Department format
        // Backend stores device numeric ID in `departmentId`; use that as the stable key
        const departments: Department[] = departmentItems.map((dept: any) => ({
            id: dept.departmentId ?? dept.id,   // prefer numeric departmentId as the tree key
            // MongoDB record ID: use _id if present, otherwise fall back to `id` for pending
            // records (where departmentId is null and `id` is the MongoDB string ID)
            _id: dept._id ?? (!dept.departmentId ? String(dept.id) : undefined),
            departmentId: dept.departmentId ?? null,  // raw device ID; null = not yet synced
            name: dept.name || '',
            code: dept.code || '',
            phone: dept.phone || '',
            createDate: dept.createDate || '',
            createDateStr: dept.createDateStr || '',
            remark: dept.remark || '',
            parentId: dept.parentId ?? '',       // numeric parentId from device
            customerId: dept.customerId || 0,
        }));

        // Filter the departments based on parameters
        const filteredDepartments = filterDepartments(departments, params);

        return {
            data: {
                result: 200,
                errCode: 0,
                msg: '',
                data: filteredDepartments,
            },
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch departments',
        };
    }
}

/**
 * Get departments from the global API (original implementation - kept for future use)
 * TODO: Use this for 5-minute sync job that saves to DB
 */
export async function getDepartmentsFromAPI(
    params: GetDepartmentsParams = {}
): Promise<ApiResponse<DepartmentResponse>> {
    try {
        const queryParams = new URLSearchParams({
            apiToken: DEPARTMENT_API_CONFIG.API_TOKEN,
            cusId: DEPARTMENT_API_CONFIG.CUSTOMER_ID.toString(),
            ...(params.deptId && { deptId: params.deptId.toString() }),
            ...(params.deptName && { deptName: params.deptName }),
        });

        const response = await axios.get<DepartmentResponse>(
            `${DEPARTMENT_API_CONFIG.BASE_URL}${DEPARTMENT_API_CONFIG.ENDPOINTS.GET_DEPARTMENT}?${queryParams.toString()}`
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch departments',
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ msg?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.msg ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch departments',
        };
    }
}

/**
 * Get department by ID
 */
export async function getDepartmentById(id: number): Promise<ApiResponse<Department>> {
    try {
        const response = await getDepartments({ deptId: id });
        if (response.error) {
            return { error: response.error };
        }
        const department = response.data?.data.find((dept) => dept.id === id);
        if (!department) {
            return { error: 'Department not found' };
        }
        return { data: department };
    } catch (error) {
        return {
            error: error instanceof Error ? error.message : 'Failed to fetch department',
        };
    }
}


// ── Department name options (master list) ─────────────────────────────────────

export interface DepartmentNameOption {
    id: string;
    name: string;
    isActive?: boolean;
    sortOrder?: number;
}

export interface DepartmentNamesResponse {
    statusCode: number;
    message: string;
    data: DepartmentNameOption[];
}

/**
 * GET /api/departments/names
 * Returns active department name options for the Add Department dropdown.
 */
export async function getDepartmentNames(): Promise<ApiResponse<DepartmentNamesResponse>> {
    try {
        const response = await axiosInstance.get<any>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEPARTMENT_MASTER.BASE),
            { params: { isActive: true } }
        );
        const inner = response.data?.data ?? response.data;
        const rawList = Array.isArray(inner?.data)
            ? inner.data
            : Array.isArray(inner)
                ? inner
                : [];
        const list: DepartmentNameOption[] = rawList.map((item: any) => ({
            id: item.id,
            name: item.title || item.name || '',
            isActive: item.isActive ?? true,
        }));
        return {
            data: {
                statusCode: 200,
                message: inner?.message ?? 'OK',
                data: list,
            },
        };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to fetch department names') };
    }
}

// ── Company create departments ────────────────────────────────────────────────

export interface DepartmentRowPayload {
    name: string;
    code?: string;
    phone?: string;
    remark?: string;
}

export interface CompanyCreateDepartmentPayload {
    facilityId: string;
    departments: DepartmentRowPayload[];
}

export interface CreatedDepartment {
    id: string;
    name: string;
    code?: string;
    phone?: string;
    remark?: string;
    shelterId?: string;
    companyId?: string;
    createdAt: string;
    updatedAt: string;
}

export interface CompanyCreateDepartmentResponse {
    statusCode: number;
    message: string;
    data: CreatedDepartment[];
}

/**
 * POST /api/departments/company
 * Creates one or more departments for the logged-in company user.
 * facilityId is mapped to shelterId on the backend.
 * companyId is derived from the JWT token on the backend.
 * Status defaults to "pending".
 */
export async function companyCreateDepartments(
    payload: CompanyCreateDepartmentPayload
): Promise<ApiResponse<CompanyCreateDepartmentResponse>> {
    try {
        const response = await axiosInstance.post<CompanyCreateDepartmentResponse>(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.COMPANY_CREATE,
            payload
        );

        if (response.data.statusCode === 201 || response.data.statusCode === 200) {
            return { data: response.data };
        }

        return { error: (response.data as any).message || 'Failed to create departments' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to create departments') };
    }
}

// ── Company update department (pending only) ──────────────────────────────────

export interface UpdateDepartmentPayload {
    name?: string;
    code?: string;
    phone?: string;
    remark?: string;
}

export interface UpdateDepartmentResponse {
    statusCode: number;
    message: string;
    data: CreatedDepartment;
}

/**
 * PATCH /api/departments/company/:id
 * Updates a pending (not-yet-synced) department created by the company user.
 */
export async function updateDepartment(
    id: string,
    payload: UpdateDepartmentPayload
): Promise<ApiResponse<UpdateDepartmentResponse>> {
    try {
        const response = await axiosInstance.patch<UpdateDepartmentResponse>(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.COMPANY_UPDATE(id),
            payload
        );

        if (response.data.statusCode === 200 || response.data.statusCode === 201) {
            return { data: response.data };
        }

        return { error: (response.data as any).message || 'Failed to update department' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to update department') };
    }
}

/**
 * DELETE /api/departments/company/:id
 * Deletes a pending (not-yet-synced) department created by the company user.
 */
export async function deleteDepartment(
    id: string
): Promise<ApiResponse<{ statusCode: number; message: string }>> {
    try {
        const response = await axiosInstance.delete<{ statusCode: number; message: string }>(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.COMPANY_UPDATE(id)
        );

        if (response.data.statusCode === 200 || response.data.statusCode === 201) {
            return { data: response.data };
        }

        return { error: (response.data as any).message || 'Failed to delete department' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to delete department') };
    }
}

// ── Admin: Department Requests ────────────────────────────────────────────────

export interface PendingFacility {
    shelterId: string;
    facilityName: string;
    facilityCode: string;
    companyName: string;
    pendingCount: number;
}

export interface PendingFacilitiesResponse {
    statusCode: number;
    message: string;
    data: PendingFacility[];
}

export interface PendingDepartment {
    id: string;
    name: string;
    code?: string;
    phone?: string;
    remark?: string;
    shelterId?: string;
    companyId?: string;
    companyName?: string;
    departmentId?: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface PendingDepartmentsResponse {
    statusCode: number;
    message: string;
    data: PendingDepartment[];
}

/**
 * GET /api/departments/pending-facilities
 * Admin only — returns facilities that have at least one pending department request.
 */
export async function getPendingFacilities(): Promise<ApiResponse<PendingFacilitiesResponse>> {
    try {
        const response = await axiosInstance.get<any>(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.PENDING_FACILITIES
        );
        // Response is double-wrapped: { statusCode, message, data: { statusCode, message, data: [...] } }
        const inner = response.data?.data ?? response.data;
        const list: PendingFacility[] = Array.isArray(inner?.data) ? inner.data : [];
        return {
            data: {
                statusCode: 200,
                message: inner?.message ?? 'OK',
                data: list,
            },
        };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to fetch pending facilities') };
    }
}

/**
 * GET /api/departments/pending-by-facility/:shelterId
 * Admin only — returns all pending departments for a given facility.
 */
export async function getPendingDepartmentsByFacility(
    shelterId: string | null
): Promise<ApiResponse<PendingDepartmentsResponse>> {
    try {
        console.log('shelterId', shelterId)
        const response = await axiosInstance.get<any>(
            API_CONFIG.ENDPOINTS.DEPARTMENTS.PENDING_BY_FACILITY(shelterId ? shelterId : '')
        );
        // Response is double-wrapped: { statusCode, message, data: { statusCode, message, data: [...] } }
        const inner = response.data?.data ?? response.data;
        const list: PendingDepartment[] = Array.isArray(inner?.data) ? inner.data : [];
        return {
            data: {
                statusCode: 200,
                message: inner?.message ?? 'OK',
                data: list,
            },
        };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to fetch pending departments') };
    }
}
