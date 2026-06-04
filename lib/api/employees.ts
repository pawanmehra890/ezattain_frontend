import { AxiosError } from 'axios';
import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';

export interface Employee {
    id: string;
    _id?: string; // legacy alias
    fullName: string;
    email: string;
    phone: string;
    countryCode?: string;
    department: string;
    shelterId: {
        id: string;
        _id?: string; // legacy alias
        name: string;
        code: string;
        logo?: string; // Shelter logo URL
        profileLogo?: string; // Shelter profile logo (base64)
        organisationId?: {
            id: string;
            _id?: string; // legacy alias
            logo?: string; // Organisation logo URL
            isActive?: boolean;
        };
    } | string;
    status: string;
    role?: string;
    customRole?: string;
    isActive?: boolean;
    isDeleted?: boolean;
    whatsappNumber?: string;
    whatsappCountryCode?: string;
    isPhoneVerified?: boolean;
    isWhatsappVerified?: boolean;
    isEmailVerified?: boolean;
    sex?: number; // 0 or 1
    createdAt?: string;
    updatedAt?: string;
    __v?: number;
    departmentName: string
}

export interface CreateEmployeeRequest {
    fullName: string;
    email: string;
    phone: string;
    countryCode: string;
    department: string;
    shelterId?: string; // Optional - will be set by backend based on logged-in user
    status: string;
    sex?: number; // 0 or 1
    password: string;
    customRole?: string;
}

export interface EmployeeApiResponse {
    statusCode: number;
    message: string;
    data: {
        data: Employee[];
        total: number;
        page: number;
        limit: number;
    };
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

export interface GetEmployeesParams {
    shelterId?: string;
    departmentId?: string | number;
    search?: string;
    isDeleted?: boolean;
    page?: number;
    limit?: number;
  sortBy?: string;
  sortOrder?: string;
  mobile?: string;
  phone?: string;
}

export interface BulkUploadRequest {
    file: string; // base64 encoded file
}

export interface UpdateEmployeePasswordRequest {
    password: string;
}

export interface UpdateEmployeeRequest {
    fullName: string;
    email: string;
    phone: string;
    countryCode?: string;
    department: string;
    sex?: number; // 0 or 1
    status: string;
    isActive?: boolean;
    password?: string; // Optional - only update if provided
}

export interface AssignEmployeeRoleRequest {
  customRole: string | null;
}

export interface ActiveEmployeeEmail {
    email: string;
    fullName: string;
    phone?: string;
    countryCode?: string;
    whatsappNumber?: string;
    whatsappCountryCode?: string;
    isWhatsappVerified?: boolean;
}

export interface ActiveEmployeeEmailsResponse {
    employees: ActiveEmployeeEmail[];
    count: number;
}

/**
 * Get active employee emails only - for admin announcements dropdown
 * Returns only employees with active status and valid email
 */
export async function getActiveEmployeeEmails(shelterId?: string): Promise<ApiResponse<ActiveEmployeeEmailsResponse>> {
    try {
        const params: Record<string, string> = {};
        if (shelterId) params.shelterId = shelterId;

        const response = await axiosInstance.get<{ data?: ActiveEmployeeEmailsResponse; employees?: ActiveEmployeeEmail[]; count?: number }>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.ACTIVE_EMAILS),
            { params }
        );

        // Handle direct response: { employees: [...], count: N } or wrapped { data: { employees, count } }
        const data = response.data?.data ?? response.data;
        const employees = data?.employees ?? [];
        const count = data?.count ?? employees.length;

        return {
            data: {
                employees: Array.isArray(employees) ? employees : [],
                count,
            },
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch active employee emails',
        };
    }
}

/**
 * Get all employees from API
 */
export async function getEmployees(params?: GetEmployeesParams): Promise<ApiResponse<EmployeeApiResponse>> {
    console.log('queryParams', params)
    try {
        const queryParams: Record<string, string | number> = {};
        
        if (params?.shelterId) {
            queryParams.shelterId = params.shelterId;
        }
        if (params?.departmentId !== undefined && params?.departmentId !== null) {
            queryParams.departmentId = params.departmentId;
        }
        if (params?.search && params.search.trim() !== '') {
            queryParams.search = params.search.trim();
        }
        if (params?.mobile && params.mobile.trim() !== '') {
            queryParams.mobile = params.mobile.trim();
        }
        if (params?.phone && params.phone.trim() !== '') {
            queryParams.phone = params.phone.trim();
        }
        if (params?.isDeleted !== undefined) {
            queryParams.isDeleted = params.isDeleted ? 'true' : 'false';
        }
        if (params?.page !== undefined) {
            queryParams.page = params.page;
        }
        if (params?.limit !== undefined) {
            queryParams.limit = params.limit;
        }
        if (params?.sortBy) queryParams.sortBy = params.sortBy;
        if (params?.sortOrder) queryParams.sortOrder = params.sortOrder;

        const response = await axiosInstance.get<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.BASE),
            {
                params: queryParams,
            }
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch employees',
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
                'Failed to fetch employees',
        };
    }
}

/**
 * Create a new employee
 */
export async function createEmployee(employeeData: CreateEmployeeRequest): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        // Remove shelterId from request if it's empty - backend will set it based on logged-in user
        const { shelterId, ...requestData } = employeeData;
        const payload = shelterId ? employeeData : requestData;

        const response = await axiosInstance.post<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.BASE),
            payload
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to create employee',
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
                'Failed to create employee',
        };
    }
}

/**
 * Bulk upload employees from Excel file
 */
export async function bulkUploadEmployees(file: string): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const response = await axiosInstance.post<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.BULK_UPLOAD),
            { file } as BulkUploadRequest
        );

        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to upload employees',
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
                'Failed to upload employees',
        };
    }
}

/**
 * Update employee password
 */
export async function updateEmployeePassword(
    employeeId: string,
    passwordData: UpdateEmployeePasswordRequest
): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const response = await axiosInstance.put<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.UPDATE(employeeId)),
            passwordData
        );

        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to update employee password',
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
                'Failed to update employee password',
        };
    }
}

/**
 * Update employee full details
 */
export async function updateEmployee(
    employeeId: string,
    employeeData: UpdateEmployeeRequest
): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const response = await axiosInstance.put<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.UPDATE(employeeId)),
            employeeData
        );

        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to update employee',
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
                'Failed to update employee',
        };
    }
}

/**
 * Delete employee
 */
export async function deleteEmployee(employeeId: string): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const response = await axiosInstance.delete<EmployeeApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.UPDATE(employeeId))
        );

        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to delete employee',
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
                'Failed to delete employee',
        };
    }
}



/**
 * Get current employee details
 */
export async function getMe(): Promise<ApiResponse<Employee>> {
    try {
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data: Employee;
        }>(getApiUrl(API_CONFIG.ENDPOINTS.EMPLOYEES.ME));

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch employee details',
            };
        }

        return { data: response.data.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch employee details',
        };
    }
}

/**
 * Assign (or remove) a role for an employee
 */
export async function sendEmployeePhoneOtp(phone: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
  try {
    const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.EMPLOYEES.SEND_PHONE_OTP, {
      phone,
      countryCode: countryCode || '+1',
    });
    const msg = response.data?.data?.message || response.data?.message;
    if (response.data?.statusCode >= 400) {
      return { error: response.data?.error || msg || 'Failed to send OTP' };
    }
    return { message: msg || 'OTP sent to phone number' };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return { error: axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to send OTP' };
  }
}

export async function verifyEmployeeSmsOtp(
  employeeId: string,
  phone: string,
  otp: string,
  countryCode?: string,
): Promise<{ message?: string; error?: string }> {
  try {
    const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.EMPLOYEES.VERIFY_SMS_OTP, {
      employeeId,
      phone,
      countryCode: countryCode || '+1',
      otp,
    });
    const msg = response.data?.data?.message || response.data?.message;
    if (response.data?.statusCode >= 400) {
      return { error: response.data?.error || msg || 'Failed to verify OTP' };
    }
    return { message: msg || 'SMS OTP verified successfully' };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return { error: axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to verify OTP' };
  }
}

export async function sendEmployeeWhatsappOtp(phone: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
  try {
    const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.EMPLOYEES.SEND_WHATSAPP_OTP, {
      phone,
      countryCode: countryCode || '+1',
    });
    const msg = response.data?.data?.message || response.data?.message;
    if (response.data?.statusCode >= 400) {
      return { error: response.data?.error || msg || 'Failed to send WhatsApp OTP' };
    }
    return { message: msg || 'WhatsApp OTP sent successfully' };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return { error: axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to send WhatsApp OTP' };
  }
}

export async function verifyEmployeeWhatsappOtp(
  employeeId: string,
  phone: string,
  otp: string,
  countryCode?: string,
): Promise<{ message?: string; error?: string }> {
  try {
    const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.EMPLOYEES.VERIFY_WHATSAPP_OTP, {
      employeeId,
      phone,
      countryCode: countryCode || '+1',
      otp,
    });
    const msg = response.data?.data?.message || response.data?.message;
    if (response.data?.statusCode >= 400) {
      return { error: response.data?.error || msg || 'Failed to verify WhatsApp OTP' };
    }
    return { message: msg || 'WhatsApp OTP verified successfully' };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return { error: axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to verify WhatsApp OTP' };
  }
}

export async function sendEmployeeEmailVerification(
  employeeId: string,
  email: string,
): Promise<{ message?: string; error?: string }> {
  try {
    const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.EMPLOYEES.SEND_EMAIL_VERIFICATION, {
      employeeId,
      email,
    });
    const msg = response.data?.data?.message || response.data?.message;
    if (response.data?.statusCode >= 400) {
      return { error: response.data?.error || msg || 'Failed to send verification email' };
    }
    return { message: msg || 'Verification email sent' };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return { error: axiosError.response?.data?.message || axiosError.response?.data?.error || 'Failed to send verification email' };
  }
}

export async function verifyEmployeeEmail(token: string): Promise<{ message: string; email?: string; name?: string }> {
  const response = await axiosInstance.get<{
    statusCode?: number;
    message?: string;
    data?: { message?: string; email?: string; name?: string };
    error?: string;
  }>(API_CONFIG.ENDPOINTS.EMPLOYEES.VERIFY_EMAIL, {
    params: { token },
    skipAuth: true,
  });
  const body = response.data?.data || response.data;
  const message = (body as { message?: string }).message || response.data?.message;
  if (response.data?.statusCode && response.data.statusCode >= 400) {
    throw new Error(response.data.error || message || 'Verification failed');
  }
  return {
    message: message || 'Email verified successfully',
    email: (body as { email?: string }).email,
    name: (body as { name?: string }).name,
  };
}

export async function assignEmployeeRole(
  employeeId: string,
  customRole: string | null,
): Promise<ApiResponse<{ message: string; employee: Employee }>> {
  try {
    const response = await axiosInstance.patch(
      `/employees/${employeeId}/assign-role`,
      { customRole },
    );
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return {
      error:
        axiosError.response?.data?.message ||
        axiosError.response?.data?.error ||
        axiosError.message ||
        'Failed to assign role',
    };
  }
}