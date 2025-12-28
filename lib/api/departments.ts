import axios, { AxiosError } from 'axios';
import { DEPARTMENT_API_CONFIG } from '../config';

export interface Department {
    id: number;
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
 * Get departments from local JSON file (temporary solution)
 * TODO: Replace with API call after implementing 5-minute sync to DB
 * Future: Call global API every 5 min -> Save to DB -> Fetch from our API
 */
export async function getDepartments(
    params: GetDepartmentsParams = {}
): Promise<ApiResponse<DepartmentResponse>> {
    try {
        // Load data from local JSON file
        const localData = await loadLocalDepartmentData();

        if (!localData) {
            return {
                error: 'Failed to load department data from local file',
            };
        }

        // Filter the departments based on parameters
        const filteredDepartments = filterDepartments(localData.data, params);

        return {
            data: {
                result: 200,
                errCode: 0,
                msg: '',
                data: filteredDepartments,
            },
        };
    } catch (error) {
        return {
            error: error instanceof Error ? error.message : 'Failed to fetch departments',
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

