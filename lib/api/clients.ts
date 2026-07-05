import { API_CONFIG, EMPLOYEE_API_CONFIG } from '../config';
import axiosInstance from './interceptor';
import axios from 'axios';
import { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export interface Client {
    _id?: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    isEmailVerified?: boolean;
    caresId?: string;
    language?: string;
    country?: string;
    bedNumber?: string;
    assignMachine?: string;
    status: 'Checked In' | 'Checked Out' | 'AWOL' | 'checked in' | 'checked out' | 'awol';
    checkInDate?: string;
    machineId?: string;
    isActive?: boolean;
}

export interface CreateClientRequest {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    caresId?: string;
    language?: string;
    country?: string;
    bedNumber?: string;
    assignMachine?: string;
    status: string;
}

// Employee API Request interfaces
export interface AddEmployeeRequest {
    enrollId?: number;
    staffNumber?: string;
    name: string;
    departmentId: number;
    punchPwd?: string;
    sex?: number; // 0 for male, 1 for female (kept for backward compatibility)
    gender?: 'male' | 'female'; // Gender as string: "male" or "female"
    shelterId?: string; // Shelter ID for the client
    email?: string; // Email address (optional)
    phone?: string; // Phone number (optional, local digits only)
    countryCode?: string; // Phone country code (e.g. +1)
    caresId?: string; // CARES ID
    phoneOtp?: string; // OTP verified on phone before save
}

export interface UpdateEmployeeRequest {
    caresId?: string;
    enrollId: number;
    staffNumber: string;
    name: string;
    departmentId: number;
    idNumber?: string;
    icCard?: number;
    punchPwd?: string;
    password?: string;
    staffDateStr?: string;
    staffStatus?: 0 | 1 | 2;
    sex?: 0 | 1;
    address?: string;
    mobile?: string;
    email?: string;
    punch?: 0 | 1;
    senior?: 0 | 1;
    phone?: string;
    remark?: string;
    photoBase64?: string;
}

export interface UpdateUserRequest {
    enrollId: number;
    name: string;
    staffNumber: string;
    departmentId: number;
    punchPwd?: string;
    email: string;
    phone?: string;       // optional — only sent when phone input is present in the form
    countryCode?: string; // optional — only sent alongside phone
    gender?: 'male' | 'female';
    shelterId?: string;
    caresId?: string;
    phoneOtp?: string;
}

export interface RemoveEmployeeRequest {
    enrollId: number[];
}

export interface EmployeeApiResponse {
    statusCode?: number;
    message?: string;
    result?: 200 | 500;
    errCode?: number;
    msg?: string;
    data?: string;
    localUser?: {
        enrollId?: string | number;
        staffUserId?: number;
        staffNumber?: string;
    };
}

export interface UploadExcelRequest {
    file: string; // base64 encoded file
}

export interface ApiResponse<T> {
    data?: T;
    message?: string;
    error?: string;
}

export interface GetEmployeesParams {
    enrollId?: number;
    staffNumber?: string;
    name?: string;
    mobile?: string;
    departmentIds?: number[];
    pageNum?: number;
    limit?: number;
    queryPic?: 0 | 1;
    customerId?: number;
    search?: string;
  sortBy?: string;
  sortOrder?: string;
}

// Employee interface (from employee JSON)
export interface Employee {
    id: number;
    enrollId: string;
    staffNumber: string;
    name: string;
    idNumber?: string;
    icCard?: string;
    mobile?: string;
    punchPwd?: string;
    departmentId?: number;
    staffTypeId?: string;
    staffType?: string;
    staffDate?: string;
    staffDateStr?: string;
    staffStatus?: number;
    sex?: string | number;
    caresId?: string;
    stationId?: string;
    station?: string;
    address?: string;
    degreeId?: string;
    degree?: string;
    email?: string;
    phone?: string;
    appLogin?: boolean;
    punch?: boolean;
    senior?: boolean;
    admin?: boolean;
    superAdmin?: boolean;
    adminRemark?: string;
    leave?: boolean;
    leaveType?: string;
    leaveDate?: string;
    leaveDateStr?: string;
    leaveReason?: string;
    photo?: string;
    customerId?: number;
    remark?: string;
}

export interface EmployeeResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: {
        total: number;
        rows: Employee[];
    };
}

/**
 * Load employee data from local JSON file
 */
async function loadLocalEmployeeData(): Promise<EmployeeResponse | null> {
    try {
        // Fetch from public folder - Next.js serves files from /public at root
        const response = await fetch('/employe.json');
        if (!response.ok) {
            throw new Error('Failed to fetch employee data');
        }
        const data = await response.json();

        return {
            result: (data.result === 200 || data.result === 500) ? data.result : 200,
            errCode: data.errCode || 0,
            msg: data.msg || '',
            data: {
                total: data.data?.total || 0,
                rows: (data.data?.rows || []).map((emp: any) => ({
                    id: emp.id,
                    enrollId: emp.enrollId || '',
                    staffNumber: emp.staffNumber || '',
                    name: emp.name || '',
                    idNumber: emp.idNumber || '',
                    icCard: emp.icCard || '',
                    mobile: emp.mobile || '',
                    punchPwd: emp.punchPwd || '',
                    departmentId: emp.departmentId,
                    staffTypeId: emp.staffTypeId || '',
                    staffType: emp.staffType || '',
                    staffDate: emp.staffDate || '',
                    staffDateStr: emp.staffDateStr || '',
                    staffStatus: emp.staffStatus || 0,
                    sex: emp.sex || '',
                    caresId: emp.caresId || '',
                    stationId: emp.stationId || '',
                    station: emp.station || '',
                    address: emp.address || '',
                    degreeId: emp.degreeId || '',
                    degree: emp.degree || '',
                    email: emp.email || '',
                    phone: emp.phone || '',
                    appLogin: emp.appLogin || false,
                    punch: emp.punch || false,
                    senior: emp.senior || false,
                    admin: emp.admin || false,
                    superAdmin: emp.superAdmin || false,
                    adminRemark: emp.adminRemark || '',
                    leave: emp.leave || false,
                    leaveType: emp.leaveType || '',
                    leaveDate: emp.leaveDate || '',
                    leaveDateStr: emp.leaveDateStr || '',
                    leaveReason: emp.leaveReason || '',
                    photo: emp.photo || '',
                    customerId: emp.customerId || 0,
                    remark: emp.remark || '',
                })) as Employee[],
            },
        };
    } catch (error) {
        console.error('Failed to load local employee data:', error);
        return null;
    }
}

/**
 * Extended Client interface with all employee fields
 */
export interface BedInfo {
    roomId?: string;
    roomNumber?: string;
    bedNumber?: string;
    floor?: number;
}

export interface ExtendedClient extends Client {
    bed?: BedInfo;
    id?: number | string; // ID from API (can be number or string, used for bed history)
    // Employee fields
    enrollId?: string;
    staffNumber?: string;
    idNumber?: string;
    icCard?: string;
    punchPwd?: string;
    departmentId?: number;
    staffTypeId?: string;
    staffType?: string;
    staffStatus?: number;
    sex?: string | number;
    stationId?: string;
    station?: string;
    address?: string;
    degreeId?: string;
    degree?: string;
    appLogin?: boolean;
    punch?: boolean;
    senior?: boolean;
    admin?: boolean;
    superAdmin?: boolean;
    adminRemark?: string;
    leave?: boolean;
    leaveType?: string;
    leaveDate?: string;
    leaveDateStr?: string;
    leaveReason?: string;
    photo?: string;
    customerId?: number;
    remark?: string;
    shelterId?: string;
    shelterName?: string;
    shelterCode?: string;
    countryCode?: string;
    whatsappNumber?: string;
    whatsappCountryCode?: string;
    isPhoneVerified?: boolean;
    isWhatsappVerified?: boolean;
    isEmailVerified?: boolean;
    isActive?: boolean;
}

/**
 * Convert Employee to Client format (with all employee fields)
 */
function mapEmployeeToClient(employee: Employee): ExtendedClient {
    // Split name into firstName and lastName
    const nameParts = (employee.name || '').trim().split(' ');
    const firstName = nameParts[0] || employee.name || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    // Determine status based on employee data
    // Page expects lowercase: 'checked in' | 'checked out' | 'awol'
    let status: 'Checked In' | 'Checked Out' | 'AWOL' | 'checked in' | 'checked out' | 'awol' = 'checked in' as 'checked in';
    if (employee.leave) {
        status = 'checked out' as 'checked out';
    } else if (employee.staffStatus === 2) {
        status = 'awol' as 'awol';
    }

    return {
        _id: employee.id.toString(),
        firstName,
        lastName,
        phone: employee.mobile || employee.phone || '',
        email: employee.email,
        caresId: employee.caresId || '',
        language: '',
        country: '',
        bedNumber: '',
        assignMachine: '',
        status,
        checkInDate: employee.staffDateStr || employee.staffDate || '',
        machineId: '',
        // Extended employee fields
        enrollId: employee.enrollId,
        staffNumber: employee.staffNumber,
        idNumber: employee.idNumber,
        icCard: employee.icCard,
        punchPwd: employee.punchPwd?.toString(),
        departmentId: employee.departmentId,
        staffTypeId: employee.staffTypeId,
        staffType: employee.staffType,
        staffStatus: employee.staffStatus,
        sex: employee.sex,
        stationId: employee.stationId,
        station: employee.station,
        address: employee.address,
        degreeId: employee.degreeId,
        degree: employee.degree,
        appLogin: employee.appLogin,
        punch: employee.punch,
        senior: employee.senior,
        admin: employee.admin,
        superAdmin: employee.superAdmin,
        adminRemark: employee.adminRemark,
        leave: employee.leave,
        leaveType: employee.leaveType,
        leaveDate: employee.leaveDate,
        leaveDateStr: employee.leaveDateStr,
        leaveReason: employee.leaveReason,
        photo: employee.photo,
        customerId: employee.customerId,
        remark: employee.remark,
    };
}

/**
 * Upload Excel file for bulk client import
 */
export async function uploadClientExcel(file: string): Promise<ApiResponse<any>> {
    try {
        const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.CLIENTS.UPLOAD_EXCEL, {
            file,
        });

        // Handle success response
        if (response.data.statusCode === 200 || response.data.statusCode === 201) {
            return {
                data: response.data.data,
                message: response.data.message || 'File uploaded successfully',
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
 * Send OTP to client phone before add/update
 */
export async function sendClientPhoneOtp(phone: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.SEND_PHONE_OTP, {
            phone,
            countryCode: countryCode || '+1',
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to send OTP' };
        }
        return { message: msg || 'OTP sent to phone number' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to send OTP') };
    }
}

/**
 * Validate new client data before phone OTP (active-record uniqueness for email, phone, CARES ID)
 */
export async function validateAddClient(employeeData: AddEmployeeRequest): Promise<{ message?: string; error?: string }> {
    try {
        const requestBody: Record<string, unknown> = {
            name: employeeData.name,
            departmentId: employeeData.departmentId,
            ...(employeeData.enrollId != null && { enrollId: employeeData.enrollId }),
            ...(employeeData.staffNumber && { staffNumber: employeeData.staffNumber }),
            ...(employeeData.punchPwd && { punchPwd: employeeData.punchPwd }),
            ...(employeeData.shelterId && { shelterId: employeeData.shelterId }),
            email: employeeData.email,
            phone: employeeData.phone,
            countryCode: employeeData.countryCode || '+1',
            caresId: employeeData.caresId || '',
        };
        if (employeeData.gender) {
            requestBody.gender = employeeData.gender;
        }

        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.VALIDATE_ADD, requestBody);

        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || response.data.message || 'Validation failed' };
        }
        return { message: response.data.data?.message || response.data.message || 'Validation passed' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Validation failed') };
    }
}

/**
 * Inactivate a client permanently (cannot be reactivated)
 */
export async function inactivateClient(enrollId: number | string): Promise<{ message?: string; error?: string }> {
    try {
        if (!enrollId) {
            return { error: 'Enroll ID is required' };
        }
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.INACTIVATE, { enrollId });

        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || response.data.message || 'Failed to inactivate client' };
        }
        return { message: response.data.data?.message || response.data.message || 'Client inactivated successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to inactivate client') };
    }
}

/**
 * Verify client email via link token (public)
 */
export async function verifyClientEmail(token: string): Promise<{ message: string; email?: string; name?: string }> {
    const response = await axiosInstance.get<{
        statusCode?: number;
        message?: string;
        data?: { message?: string; email?: string; name?: string };
        error?: string;
    }>(API_CONFIG.ENDPOINTS.CLIENTS.VERIFY_EMAIL, {
        params: { token },
        skipAuth: true,
    });
    const body = response.data.data || response.data;
    const message = (body as { message?: string }).message || response.data.message;
    if (response.data.statusCode && response.data.statusCode >= 400) {
        throw new Error(response.data.error || message || 'Verification failed');
    }
    return {
        message: message || 'Email verified successfully',
        email: (body as { email?: string }).email,
        name: (body as { name?: string }).name,
    };
}

/**
 * Add employee using local API
 */
export async function addEmployee(employeeData: AddEmployeeRequest): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const requestBody: any = {
            name: employeeData.name,
            departmentId: employeeData.departmentId,
            ...(employeeData.enrollId != null && { enrollId: employeeData.enrollId }),
            ...(employeeData.staffNumber && { staffNumber: employeeData.staffNumber }),
            ...(employeeData.punchPwd && { punchPwd: employeeData.punchPwd }),
            ...(employeeData.shelterId && { shelterId: employeeData.shelterId }),
            ...(employeeData.email?.trim() && { email: employeeData.email.trim() }),
            ...(employeeData.phone?.trim() && { phone: employeeData.phone.trim(), countryCode: employeeData.countryCode || '+1' }),
        };

        // Always include gender if provided (as "male" or "female" string)
        if (employeeData.gender) {
            requestBody.gender = employeeData.gender;
        }

        // Always include caresId (even if empty string)
        requestBody.caresId = employeeData.caresId || '';

        if (employeeData.phoneOtp) {
            requestBody.phoneOtp = employeeData.phoneOtp;
        }

        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            error?: string;
            data?: {
                message?: string;
                externalApiResponse?: {
                    result?: number;
                    errCode?: number;
                    msg?: string;
                    data?: string;
                };
                localUser?: any;
            };
            result?: 200 | 500;
            errCode?: number;
            msg?: string;
        }>(
            API_CONFIG.ENDPOINTS.CLIENTS.ADD,
            requestBody
        );

        // Handle success response (statusCode 201)
        if (response.data.statusCode === 201) {
            const payload = response.data.data;
            const ext = payload?.externalApiResponse;
            const localUser = payload?.localUser;
            const failedOnDevice =
                ext?.result != null && ext.result !== 200 ||
                payload?.message === 'User not added' ||
                (localUser && typeof localUser === 'object' && Object.keys(localUser).length === 0);
            if (failedOnDevice) {
                return {
                    error: ext?.msg || payload?.message || 'Failed to add client on attendance device',
                };
            }
            return {
                data: {
                    statusCode: 201,
                    message: response.data.message || payload?.message || 'Success',
                    result: ext?.result || 200,
                    errCode: ext?.errCode || 0,
                    msg: ext?.msg || 'success',
                    data: ext?.data || '',
                    localUser: localUser,
                } as EmployeeApiResponse
            };
        }

        // Handle rate limiting error
        if (response.data.statusCode === 400 && response.data.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }

        // Handle API error (statusCode 400 with "API error" message)
        if (response.data.statusCode === 400 && response.data.message === 'API error') {
            return {
                error: response.data.error || 'API error occurred',
            };
        }

        // Handle other error status codes
        if (response.data.statusCode && response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.error || response.data.message || 'Failed to add employee',
            };
        }

        // Handle old format (result)
        if (response.data.result === 500) {
            return {
                error: response.data.msg || response.data.message || 'Failed to add employee',
            };
        }

        return { data: response.data as EmployeeApiResponse };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to add employee'),
        };
    }
}

/**
 * Update user using local API (/api/users/update)
 */
export async function updateUser(userData: UpdateUserRequest): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const requestBody: any = {
            enrollId: userData.enrollId,
            name: userData.name,
            staffNumber: userData.staffNumber,
            departmentId: userData.departmentId,
            ...(userData.punchPwd && { punchPwd: userData.punchPwd }),
            ...(userData.shelterId && { shelterId: userData.shelterId }),
            email: userData.email,
            // phone & countryCode only included when explicitly provided (edit modal has no phone field)
            ...(userData.phone !== undefined && userData.phone !== '' && { phone: userData.phone }),
            ...(userData.phone !== undefined && userData.phone !== '' && { countryCode: userData.countryCode || '+1' }),
        };

        // Always include gender if provided (as "male" or "female" string)
        if (userData.gender) {
            requestBody.gender = userData.gender;
        }

        // Always include caresId (even if empty string)
        requestBody.caresId = userData.caresId || '';

        if (userData.phoneOtp) {
            requestBody.phoneOtp = userData.phoneOtp;
        }

        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            error?: string;
            result?: 200 | 500;
            errCode?: number;
            msg?: string;
            data?: any;
        }>(
            API_CONFIG.ENDPOINTS.CLIENTS.UPDATE,
            requestBody
        );

        // Handle success response
        if (response.data.statusCode === 200 || response.data.statusCode === 201) {
            return {
                data: {
                    statusCode: response.data.statusCode,
                    message: response.data.message || 'Success',
                    result: 200,
                    errCode: 0,
                    msg: response.data.message || 'success',
                    data: response.data.data || '',
                } as EmployeeApiResponse
            };
        }

        // Handle error response
        // Prioritize error field over message field for more specific error messages
        if (response.data.statusCode && response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            const errorMessage = response.data.error || response.data.message || 'Failed to update user';
            return {
                error: errorMessage,
            };
        }

        // Handle old format (result)
        if (response.data.result === 500) {
            const errorMessage = response.data.msg || response.data.message || 'Failed to update user';
            return {
                error: errorMessage,
            };
        }

        return { data: response.data as EmployeeApiResponse };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to update user'),
        };
    }
}

/**
 * Update employee
 */
export async function updateEmployee(employeeData: UpdateEmployeeRequest): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        const requestBody = {
            apiToken: EMPLOYEE_API_CONFIG.API_TOKEN,
            cusId: EMPLOYEE_API_CONFIG.CUSTOMER_ID,
            enrollId: employeeData.enrollId,
            staffNumber: employeeData.staffNumber,
            name: employeeData.name,
            departmentId: employeeData.departmentId,
            ...(employeeData.caresId && { caresId: employeeData.caresId }),
            ...(employeeData.idNumber && { idNumber: employeeData.idNumber }),
            ...(employeeData.icCard && { icCard: employeeData.icCard }),
            ...(employeeData.punchPwd && { punchPwd: employeeData.punchPwd }),
            ...(employeeData.password && { password: employeeData.password }),
            ...(employeeData.staffDateStr && { staffDate: employeeData.staffDateStr }),
            ...(employeeData.staffStatus !== undefined && { staffStatus: employeeData.staffStatus }),
            ...(employeeData.sex !== undefined && { sex: employeeData.sex }),
            ...(employeeData.address && { address: employeeData.address }),
            ...(employeeData.mobile && { mobile: employeeData.mobile }),
            ...(employeeData.email && { email: employeeData.email }),
            ...(employeeData.punch !== undefined && { punch: employeeData.punch }),
            ...(employeeData.senior !== undefined && { senior: employeeData.senior }),
            ...(employeeData.phone && { phone: employeeData.phone }),
            ...(employeeData.remark && { remark: employeeData.remark }),
            ...(employeeData.photoBase64 && { photoBase64: employeeData.photoBase64 }),
        };

        const response = await axios.post<EmployeeApiResponse>(
            `${EMPLOYEE_API_CONFIG.BASE_URL}${EMPLOYEE_API_CONFIG.ENDPOINTS.UPDATE_USER}`,
            requestBody
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to update employee',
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
                'Failed to update employee',
        };
    }
}

/**
 * Remove employee(s) using local API
 * Supports both enrollId array and optional clientIds array
 */
export async function removeEmployee(
    enrollIds: number[],
    clientIds?: string[]
): Promise<ApiResponse<EmployeeApiResponse>> {
    try {
        // Ensure enrollIds is always an array
        const enrollIdArray = Array.isArray(enrollIds) ? enrollIds : [enrollIds];

        const requestBody: {
            enrollId: number[];
            clientIds?: string[];
        } = {
            enrollId: enrollIdArray,
        };

        // Add clientIds if provided
        // if (clientIds && clientIds.length > 0) {
        //     requestBody.clientIds = clientIds;
        // }

        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            error?: string;
            result?: 200 | 500;
            errCode?: number;
            msg?: string;
            data?: string;
        }>(
            API_CONFIG.ENDPOINTS.CLIENTS.REMOVE,
            requestBody
        );

        // Handle rate limiting error
        if (response.data.statusCode === 400 && response.data.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }

        // Handle API error (statusCode 400 with "API error" message)
        if (response.data.statusCode === 400 && response.data.message === 'API error') {
            return {
                error: response.data.error || 'API error occurred',
            };
        }

        // Handle other error status codes
        if (response.data.statusCode && response.data.statusCode !== 200) {
            return {
                error: response.data.error || response.data.message || 'Failed to remove employee',
            };
        }

        // Handle old format (result)
        if (response.data.result === 500) {
            return {
                error: response.data.msg || response.data.message || 'Failed to remove employee',
            };
        }

        return { data: response.data as EmployeeApiResponse };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to remove employee'),
        };
    }
}

/**
 * Create a new client manually (legacy - kept for backward compatibility)
 * TODO: Remove after migration to employee API
 */
export async function createClient(clientData: CreateClientRequest): Promise<ApiResponse<Client>> {
    try {
        const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.CLIENTS.BASE, clientData);
        return response.data;
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to create client',
        };
    }
}

/**
 * Filter employees based on parameters
 */
function filterEmployees(
    employees: Employee[],
    params: GetEmployeesParams
): Employee[] {
    let filtered = [...employees];

    // Filter by enrollId
    if (params.enrollId !== undefined && params.enrollId !== null) {
        filtered = filtered.filter((emp) =>
            emp.enrollId === params.enrollId?.toString() || parseInt(emp.enrollId) === params.enrollId
        );
    }

    // Filter by staffNumber
    if (params.staffNumber && params.staffNumber.trim() !== '') {
        const staffNumberLower = params.staffNumber.toLowerCase().trim();
        filtered = filtered.filter((emp) =>
            emp.staffNumber?.toLowerCase().includes(staffNumberLower)
        );
    }

    // Filter by name
    if (params.name && params.name.trim() !== '') {
        const nameLower = params.name.toLowerCase().trim();
        filtered = filtered.filter((emp) =>
            emp.name?.toLowerCase().includes(nameLower)
        );
    }

    // Filter by mobile
    if (params.mobile && params.mobile.trim() !== '') {
        const mobileLower = params.mobile.toLowerCase().trim();
        filtered = filtered.filter((emp) =>
            emp.mobile?.toLowerCase().includes(mobileLower) ||
            emp.phone?.toLowerCase().includes(mobileLower)
        );
    }

    // Filter by departmentIds
    if (params.departmentIds && params.departmentIds.length > 0) {
        filtered = filtered.filter((emp) =>
            emp.departmentId && params.departmentIds?.includes(emp.departmentId)
        );
    }

    // Filter by customerId
    if (params.customerId !== undefined && params.customerId !== null) {
        filtered = filtered.filter((emp) => emp.customerId === params.customerId);
    }

    return filtered;
}

/**
 * Get all clients from local employee JSON file (temporary solution)
 * TODO: Replace with API call after implementing employee sync to DB
 * Future: Call global API every 5 min -> Save to DB -> Fetch from our API
 */
/**
 * Sync users from live server to database
 */
export async function syncUsers(): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.CLIENTS.SYNC);

        // Check for rate limiting in response
        if (response.data?.statusCode === 400 && response.data?.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }

        return { data: response.data };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to sync users'),
        };
    }
}

/**
 * Get a client by Enroll ID using GET /users/enroll/:enrollId
 */
export async function getClientByEnrollId(enrollId: string | number): Promise<ApiResponse<ExtendedClient>> {
    try {
        const response = await axiosInstance.get(`/users/enroll/${enrollId}`);
        // Backend returns { statusCode: 200, data: [...] } when found, { statusCode: 404, data: [] } when not found
        if (response.data?.statusCode === 200) {
            const data = response.data?.data;
            // data is an array — only treat as found if it has at least one entry
            if (Array.isArray(data) && data.length > 0) {
                return { data: data[0] };
            }
            // Non-array truthy data shape (plain object)
            if (data && !Array.isArray(data)) {
                return { data };
            }
        }
        return { error: response.data?.message || 'User not found' };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'User not found'),
        };
    }
}

export async function getAllClients(params: GetEmployeesParams & { clientId?: string; bedNumber?: string; roomNumber?: string; shelterId?: string; isActive?: boolean } = {}): Promise<ApiResponse<ExtendedClient[]> & { pagination?: { total: number; page: number; limit: number; totalPages: number } }> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams();

        if (params.enrollId !== undefined && params.enrollId !== null) {
            queryParams.append('enrollId', params.enrollId.toString());
        }
        if (params.staffNumber && params.staffNumber.trim() !== '') {
            queryParams.append('staffNumber', params.staffNumber.trim());
        }
        if (params.name && params.name.trim() !== '') {
            queryParams.append('name', params.name.trim());
        }
        if (params.mobile && params.mobile.trim() !== '') {
            queryParams.append('mobile', params.mobile.trim());
        }
        if (params.departmentIds && params.departmentIds.length > 0) {
            params.departmentIds.forEach(id => queryParams.append('departmentIds', id.toString()));
        }
        if (params.customerId !== undefined && params.customerId !== null) {
            queryParams.append('customerId', params.customerId.toString());
        }
        if (params.clientId && params.clientId.trim() !== '') {
            queryParams.append('clientId', params.clientId.trim());
        }
        if (params.bedNumber && params.bedNumber.trim() !== '') {
            queryParams.append('bedNumber', params.bedNumber.trim());
        }
        if (params.roomNumber && params.roomNumber.trim() !== '') {
            queryParams.append('roomNumber', params.roomNumber.trim());
        }
        if (params.shelterId && params.shelterId.trim() !== '') {
            queryParams.append('shelterId', params.shelterId.trim());
        }
        if (params.pageNum) {
            queryParams.append('pageNum', params.pageNum.toString());
        }
        if (params.limit) {
            queryParams.append('limit', params.limit.toString());
        }
        if (params.search && params.search.trim() !== '') {
            queryParams.append('search', params.search.trim());
        }
        if (params.sortBy) queryParams.append('sortBy', params.sortBy);
        if (params.sortOrder) queryParams.append('sortOrder', params.sortOrder);
        if (params.isActive === false) queryParams.append('isActive', 'false');

        // Call API endpoint /api/users with query parameters
        const endpoint = queryParams.toString()
            ? `${API_CONFIG.ENDPOINTS.CLIENTS.BASE}?${queryParams.toString()}`
            : API_CONFIG.ENDPOINTS.CLIENTS.BASE;

        const response = await axiosInstance.get<
            { statusCode: number; message: string; data: any[]; pagination?: { total: number; page: number; limit: number; totalPages: number } }
            | any[]
        >(endpoint);

        // Handle both response shapes:
        // New shape: { statusCode: 200, message: '...', data: [...], pagination: {...} }
        // Old shape (array directly): [...]
        let usersArray: any[];
        let paginationData: { total: number; page: number; limit: number; totalPages: number } | undefined;

        if (Array.isArray(response.data)) {
            // Old backend: returned array directly
            usersArray = response.data;
        } else if (response.data.statusCode === 200 && Array.isArray(response.data.data)) {
            // New backend: wrapped response { statusCode, data: [...], pagination }
            usersArray = response.data.data;
            paginationData = response.data.pagination;
        } else if (response.data.statusCode === 200 && response.data.data && typeof response.data.data === 'object' && Array.isArray((response.data.data as any).data)) {
            // Double-nested response: { statusCode, data: { statusCode, data: [...], pagination } }
            usersArray = (response.data.data as any).data;
            paginationData = (response.data.data as any).pagination;
        } else {
            return {
                error: (response.data as any).message || 'Failed to fetch users',
            };
        }

        // Map API response to ExtendedClient format
        const users = usersArray;
        const clients: ExtendedClient[] = users.map((user: any) => {
            // Split name into firstName and lastName
            const nameParts = (user.name || '').trim().split(' ');
            const firstName = nameParts[0] || user.name || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            // Determine status based on user data
            let status: 'Checked In' | 'Checked Out' | 'AWOL' | 'checked in' | 'checked out' | 'awol' = 'checked in' as 'checked in';
            if (user.leave) {
                status = 'checked out' as 'checked out';
            } else if (user.staffStatus === 2) {
                status = 'awol' as 'awol';
            }

            return {
                _id: user._id || user.id?.toString() || '',
                firstName,
                lastName,
                phone: user.mobile || user.phone || '',
                countryCode: user.countryCode,
                whatsappNumber: user.whatsappNumber,
                whatsappCountryCode: user.whatsappCountryCode,
                isPhoneVerified: user.isPhoneVerified === true,
                isWhatsappVerified: user.isWhatsappVerified === true,
                email: user.email,
                isEmailVerified: user.isEmailVerified === true,
                isActive: user.isActive !== false,
                caresId: user.caresId || '',
                language: '',
                country: '',
                bedNumber: user.bed?.bedNumber || user.bedNumber || '',
                bed: user.bed || (user.bedNumber ? { bedNumber: user.bedNumber } : undefined),
                assignMachine: '',
                status,
                checkInDate: user.staffDateStr || user.staffDate || '',
                machineId: '',
                // Extended employee fields
                enrollId: user.enrollId,
                staffNumber: user.staffNumber,
                // Include id field for bed history navigation
                id: user.id || user.enrollId || user._id,
                idNumber: user.idNumber,
                icCard: user.icCard,
                punchPwd: user.punchPwd?.toString(),
                departmentId: user.departmentId,
                staffTypeId: user.staffTypeId,
                staffType: user.staffType,
                staffStatus: user.staffStatus,
                // Handle both gender (string: "male"/"female") and sex (number: 0/1) formats
                sex: user.gender === 'male' ? 0 : user.gender === 'female' ? 1 : (user.sex !== undefined ? user.sex : undefined),
                stationId: user.stationId,
                station: user.station,
                address: user.address,
                degreeId: user.degreeId,
                degree: user.degree,
                appLogin: user.appLogin,
                punch: user.punch,
                senior: user.senior,
                admin: user.admin,
                superAdmin: user.superAdmin,
                adminRemark: user.adminRemark,
                leave: user.leave,
                leaveType: user.leaveType,
                leaveDate: user.leaveDate,
                leaveDateStr: user.leaveDateStr,
                leaveReason: user.leaveReason,
                photo: user.photo,
                customerId: user.customerId,
                remark: user.remark,
                shelterId: user.shelterId,
                shelterName: user.shelterName,
                shelterCode: user.shelterCode,
            };
        });

        return {
            data: clients,
            pagination: paginationData,
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch clients',
        };
    }
}

/**
 * Get all clients from API (original implementation - kept for future use)
 * TODO: Use this after implementing employee sync to DB
 */
export async function getAllClientsFromAPI(): Promise<ApiResponse<Client[]>> {
    try {
        const response = await axiosInstance.get(API_CONFIG.ENDPOINTS.CLIENTS.BASE);
        // API returns: { statusCode: 200, message: "Success", data: [...] }
        return { data: response.data.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch clients',
        };
    }
}

/**
 * Get a single client by ID
 */
export async function getClientById(id: string): Promise<ApiResponse<Client>> {
    try {
        const response = await axiosInstance.get(API_CONFIG.ENDPOINTS.CLIENTS.BY_ID(id));
        return response.data;
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch client',
        };
    }
}

/**
 * Update a client by ID
 */
export async function updateClient(
    id: string,
    clientData: Partial<CreateClientRequest>
): Promise<ApiResponse<Client>> {
    try {
        const response = await axiosInstance.put(API_CONFIG.ENDPOINTS.CLIENTS.BY_ID(id), clientData);
        return response.data;
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to update client',
        };
    }
}

/**
 * Delete a client by ID (removeEmployee)
 */
export async function deleteClient(enrollId: number | string): Promise<ApiResponse<void>> {
    try {
        if (!enrollId) {
            throw new Error('Enroll ID is required');
        }

        const enrollIdNum = typeof enrollId === 'string' ? parseInt(enrollId) : enrollId;
        if (isNaN(enrollIdNum)) {
            throw new Error('Invalid Enroll ID');
        }

        const response = await removeEmployee([enrollIdNum]);
        if (response.error) {
            return { error: response.error };
        }

        return { data: undefined };
    } catch (error) {
        return {
            error: error instanceof Error ? error.message : 'Failed to delete client',
        };
    }
}

export interface BedHistoryEntry {
    _id?: string;
    roomId?: string;
    roomNumber?: string;
    bedNumber?: string;
    floor?: number;
    action?: string; // 'assigned' | 'unassigned'
    attendanceTime?: string;
    userName?: string;
    enrollId?: number | string;
    source?: string;
    isCurrent?: boolean;
    // Legacy fields for backward compatibility
    clientId?: string;
    bed?: {
        roomId?: string;
        roomNumber?: string;
        bedNumber?: string;
        floor?: number;
    };
    assignedAt?: string;
    unassignedAt?: string;
    status?: string;
}

export interface BedHistoryResponse {
    user?: {
        id?: number;
        enrollId?: string;
        name?: string;
        email?: string;
        phone?: string;
    };
    client?: any;
    currentBed?: {
        roomId?: string;
        roomNumber?: string;
        bedNumber?: string;
        floor?: number;
        isActive?: boolean;
    };
    bedHistory?: BedHistoryEntry[];
    data?: BedHistoryEntry[] | {
        bedHistory?: BedHistoryEntry[];
    };
    total?: number;
}

/**
 * Get bed history for a client by enrollId
 */
export async function getBedHistory(enrollId: string): Promise<ApiResponse<BedHistoryResponse>> {
    try {
        const endpoint = API_CONFIG.ENDPOINTS.USERS.BED_HISTORY(enrollId);
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data?: BedHistoryResponse;
            error?: string;
        }>(endpoint);

        if (response.data.statusCode === 200 && response.data.data) {
            return {
                data: response.data.data,
                message: response.data.message || 'Bed history fetched successfully',
            };
        }

        return {
            error: response.data.error || response.data.message || 'Failed to fetch bed history',
        };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to fetch bed history'),
        };
    }
}

/**
 * Verify client phone OTP (SMS)
 */
export async function verifyClientSmsOtp(enrollId: string | number, phone: string, otp: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.VERIFY_SMS_OTP, {
            enrollId,
            phone,
            countryCode: countryCode || '+1',
            otp,
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to verify OTP' };
        }
        return { message: msg || 'SMS OTP verified successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to verify OTP') };
    }
}

/**
 * Send OTP to client WhatsApp
 */
export async function sendClientWhatsappOtp(phone: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.SEND_WHATSAPP_OTP, {
            phone,
            countryCode: countryCode || '+1',
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to send WhatsApp OTP' };
        }
        return { message: msg || 'WhatsApp OTP sent successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to send WhatsApp OTP') };
    }
}

/**
 * Verify client WhatsApp OTP
 */
export async function verifyClientWhatsappOtp(enrollId: string | number, phone: string, otp: string, countryCode?: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.VERIFY_WHATSAPP_OTP, {
            enrollId,
            phone,
            countryCode: countryCode || '+1',
            otp,
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to verify WhatsApp OTP' };
        }
        return { message: msg || 'WhatsApp OTP verified successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to verify WhatsApp OTP') };
    }
}

/**
 * Send OTP to client Email
 */
export async function sendClientEmailOtp(enrollId: string | number, email: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.SEND_EMAIL_OTP, {
            enrollId,
            email,
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to send Email OTP' };
        }
        return { message: msg || 'Email OTP sent successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to send Email OTP') };
    }
}

/**
 * Verify client Email OTP
 */
export async function verifyClientEmailOtp(enrollId: string | number, otp: string): Promise<{ message?: string; error?: string }> {
    try {
        const response = await axiosInstance.post<{
            statusCode?: number;
            message?: string;
            data?: { message?: string };
            error?: string;
        }>(API_CONFIG.ENDPOINTS.CLIENTS.VERIFY_EMAIL_OTP, {
            enrollId,
            otp,
        });
        const msg = response.data.data?.message || response.data.message;
        if (response.data.statusCode && response.data.statusCode >= 400) {
            return { error: response.data.error || msg || 'Failed to verify Email OTP' };
        }
        return { message: msg || 'Email OTP verified successfully' };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to verify Email OTP') };
    }
}