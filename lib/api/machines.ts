import { AxiosError } from 'axios';
import { API_CONFIG, getApiUrl } from '../config';
import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface AddDeviceRequest {
    series: string; // Required - serial number
    type: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9; // Required - device type
    name: string; // Required - device name
    departmentIds: number[]; // Required - Department IDs array
    modelname?: string; // Optional - model
    location?: string; // Optional - location
    machineType?: string; // Optional - Type/category of machine (e.g., "check in", "check out")
    machineFor?: string; // Optional - What the machine is used for (e.g., "client", "staff", "visitor")
    facilityId?: string; // Required for company role — maps to shelterId on the backend
    sortBy?: string;
    sortOrder?: string;
}

export interface UpdateDeviceRequest {
    series?: string;
    name?: string;
    machineType?: string;
    machineFor?: string;
    location?: string;
    remark?: string;
    shelterId?: string;
    departmentIds?: number[];
}

export interface Device {
    _id: string;
    series: string;
    type: number;
    name: string;
    departmentIds: number[];
    staffIds: number[];
    spstaffIds: number[];
    modelname: string;
    location?: string;
    machineType?: string; // Type/category of machine (e.g., "check in", "check out")
    machineFor?: string; // What the machine is used for (e.g., "client", "staff", "visitor")
    customerId: number;
    shelterId?: string; // Shelter ID from API
    shelterName?: string; // Shelter name from API
    shelterCode?: string | null;
    deleteRequest?: number;
    id?: string;
    createdAt: string;
    updatedAt: string;
    __v: number;
}

export interface DeviceStatusResponse {
    series: string;
    name: string;
    status: number; // 1 = Online, 0 = Offline
    statusText: string; // "Online" or "Offline"
}

export interface DeviceStatusApiResponse {
    statusCode: number;
    message: string;
    data: {
        message: string;
        data: DeviceStatusResponse;
        externalApiResponse: {
            result: number;
            errCode: number;
            msg: string;
            data: {
                series: string;
                name: string;
                status: number;
            };
        };
    };
}

export interface DevicesListResponse {
    statusCode: number;
    message: string;
    data: Device[];
    pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface DeviceApiResponse {
    statusCode: number;
    message: string;
    data?: {
        message?: string;
        externalApiResponse?: {
            result?: number;
            errCode?: number;
            msg?: string;
            data?: string;
        };
        localDevice?: Device;
    };
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Check if a device exists in Yunatt and/or our DB before adding.
 * Returns { inYunatt, inDb }.
 */
export async function checkDevice(series: string): Promise<ApiResponse<{ inYunatt: boolean; inDb: boolean }>> {
    try {
        const response = await axiosInstance.get<{ data: { inYunatt: boolean; inDb: boolean } }>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.CHECK(series))
        );
        const payload = (response.data as any)?.data ?? response.data;
        return { data: { inYunatt: !!payload?.inYunatt, inDb: !!payload?.inDb } };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to check device',
        };
    }
}

/**
 * Device model name options (master list)
 */
export interface DeviceModelNameOption {
    id: string;
    name: string;
    isActive?: boolean;
    sortOrder?: number;
}

export interface DeviceModelNamesResponse {
    statusCode: number;
    message: string;
    data: DeviceModelNameOption[];
}

/**
 * GET /api/devices/model-names
 * Returns active device model name options for the Add Device dropdown.
 */
export async function getDeviceModelNames(): Promise<ApiResponse<DeviceModelNamesResponse>> {
    try {
        const response = await axiosInstance.get<any>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.MODEL_NAMES),
        );
        const inner = response.data?.data ?? response.data;
        const list: DeviceModelNameOption[] = Array.isArray(inner?.data)
            ? inner.data
            : Array.isArray(inner)
                ? inner
                : [];
        return {
            data: {
                statusCode: 200,
                message: inner?.message ?? 'OK',
                data: list,
            },
        };
    } catch (error) {
        return { error: extractApiErrorMessage(error, 'Failed to fetch device model names') };
    }
}

/**
 * Add device using local API
 */
export async function addDevice(deviceData: AddDeviceRequest): Promise<ApiResponse<DeviceApiResponse>> {
    try {
        const requestBody = {
            series: deviceData.series,
            type: deviceData.type,
            name: deviceData.name,
            departmentIds: deviceData.departmentIds,
            ...(deviceData.modelname && { modelname: deviceData.modelname }),
            ...(deviceData.location && { location: deviceData.location }),
            ...(deviceData.machineType && { machineType: deviceData.machineType }),
            ...(deviceData.machineFor && { machineFor: deviceData.machineFor }),
            ...(deviceData.facilityId && { facilityId: deviceData.facilityId }),
        };

        const response = await axiosInstance.post<DeviceApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.ADD),
            requestBody
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            // Prioritize error field over message field for more specific error messages
            const errorMessage = (response.data as any).error || response.data.message || 'Failed to add device';
            return {
                error: errorMessage,
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string; statusCode?: number }>;
        // Prioritize error field over message field for more specific error messages
        const errorMessage =
            axiosError.response?.data?.error ||
            axiosError.response?.data?.message ||
            axiosError.message ||
            'Failed to add device';
        return {
            error: errorMessage,
        };
    }
}

/**
 * Get all devices from API
 */
export async function getDevices(shelterId?: string, page: number = 1, limit: number = 15, sortBy?: string, sortOrder?: string): Promise<ApiResponse<DevicesListResponse>> {
    try {
        const queryParams = new URLSearchParams();
        if (shelterId) queryParams.append('shelterId', shelterId);
        queryParams.append('page', String(page));
        queryParams.append('limit', String(limit));
        if (sortBy) queryParams.append('sortBy', sortBy);
        if (sortOrder) queryParams.append('sortOrder', sortOrder);

        const url = getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.BASE);
        const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

        const response = await axiosInstance.get<DevicesListResponse>(fullUrl);

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch devices',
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
                'Failed to fetch devices',
        };
    }
}

/**
 * Get device status by series
 */
export async function getDeviceStatus(series: string): Promise<ApiResponse<DeviceStatusApiResponse>> {
    try {
        const response = await axiosInstance.get<DeviceStatusApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.STATUS(series))
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch device status',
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
                'Failed to fetch device status',
        };
    }
}

/**
 * Update device using local API
 */
export async function updateDevice(series: string, deviceData: UpdateDeviceRequest): Promise<ApiResponse<DeviceApiResponse>> {
    try {
        const requestBody: Record<string, any> = {};

        if (deviceData.series !== undefined) requestBody.series = deviceData.series;
        if (deviceData.name !== undefined) requestBody.name = deviceData.name;
        if (deviceData.machineType !== undefined) requestBody.machineType = deviceData.machineType;
        if (deviceData.machineFor !== undefined) requestBody.machineFor = deviceData.machineFor;
        if (deviceData.location !== undefined) requestBody.location = deviceData.location;
        if (deviceData.remark !== undefined) requestBody.remark = deviceData.remark;
        if (deviceData.shelterId !== undefined) requestBody.shelterId = deviceData.shelterId;
        if (deviceData.departmentIds !== undefined) requestBody.departmentIds = deviceData.departmentIds;

        const response = await axiosInstance.put<DeviceApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.UPDATE(series)),
            requestBody
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to update device',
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
                'Failed to update device',
        };
    }
}

/**
 * Delete device (Admin only) - permanently removes the device
 */
export async function deleteDevice(series: string): Promise<ApiResponse<DeviceApiResponse>> {
    try {
        const response = await axiosInstance.delete<DeviceApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.DELETE(series))
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to delete device',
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
                'Failed to delete device',
        };
    }
}

/**
 * Request device deletion (Shelter only) - sends email to admin for review
 */
export async function requestDeviceDeletion(series: string): Promise<ApiResponse<DeviceApiResponse>> {
    try {
        const response = await axiosInstance.post<DeviceApiResponse>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.DELETE_REQUEST(series))
        );

        // Accept both 200 and 201 as success status codes
        if (response.data.statusCode !== 200 && response.data.statusCode !== 201) {
            return {
                error: response.data.message || 'Failed to send delete request',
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
                'Failed to send delete request',
        };
    }
}

export interface DeviceDeleteRequest extends Device {
    deleteRequest: number;
}

export interface DeviceDeleteRequestsListResponse {
    statusCode: number;
    message: string;
    data: Device[];
    pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export async function getDeviceDeleteRequests(
    params: { shelterId?: string; page?: number; limit?: number } = {},
): Promise<ApiResponse<Device[]> & { pagination?: DeviceDeleteRequestsListResponse['pagination'] }> {
    try {
        const queryParams = new URLSearchParams();
        if (params.shelterId) queryParams.append('shelterId', params.shelterId);
        if (params.page) queryParams.append('page', params.page.toString());
        if (params.limit) queryParams.append('limit', params.limit.toString());

        const endpoint = queryParams.toString()
            ? `${API_CONFIG.ENDPOINTS.DEVICES.DELETE_REQUESTS}?${queryParams.toString()}`
            : API_CONFIG.ENDPOINTS.DEVICES.DELETE_REQUESTS;

        const response = await axiosInstance.get<
            DeviceDeleteRequestsListResponse
            | { statusCode: number; message: string; data: DeviceDeleteRequestsListResponse }
        >(getApiUrl(endpoint));

        const payload = response.data;
        const inner = payload.data as DeviceDeleteRequestsListResponse | Device[] | undefined;

        let requests: Device[] = [];
        let pagination: DeviceDeleteRequestsListResponse['pagination'];

        if (Array.isArray(inner)) {
            requests = inner;
        } else if (inner && Array.isArray(inner.data)) {
            requests = inner.data;
            pagination = inner.pagination;
        } else if (Array.isArray(payload.data)) {
            requests = payload.data as Device[];
            pagination = (payload as DeviceDeleteRequestsListResponse).pagination;
        }

        if (!Array.isArray(requests)) {
            return { error: 'Failed to fetch delete requests' };
        }

        return { data: requests, pagination };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch delete requests',
        };
    }
}

export interface DeletedDevice {
    id: string;
    series: string;
    type: number;
    name: string;
    departmentIds: number[];
    modelname?: string;
    customerId?: number;
    location?: string;
    machineType?: string;
    machineFor?: string;
    shelterId: string;
    shelterName?: string | null;
    companyId?: string;
    deletedBy: string;
    createdAt: string;
}

export interface DeletedDevicesListResponse {
    statusCode: number;
    message: string;
    data: DeletedDevice[];
    pagination?: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export async function getDeletedDevices(
    params: { shelterId?: string; page?: number; limit?: number } = {},
): Promise<ApiResponse<DeletedDevice[]> & { pagination?: DeletedDevicesListResponse['pagination'] }> {
    try {
        const queryParams = new URLSearchParams();
        if (params.shelterId) queryParams.append('shelterId', params.shelterId);
        if (params.page) queryParams.append('page', params.page.toString());
        if (params.limit) queryParams.append('limit', params.limit.toString());

        const endpoint = queryParams.toString()
            ? `${API_CONFIG.ENDPOINTS.DEVICES.DELETED}?${queryParams.toString()}`
            : API_CONFIG.ENDPOINTS.DEVICES.DELETED;

        const response = await axiosInstance.get<DeletedDevicesListResponse>(getApiUrl(endpoint));

        const payload = response.data;
        const inner = payload.data as DeletedDevicesListResponse | DeletedDevice[] | undefined;

        let devices: DeletedDevice[] = [];
        let pagination: DeletedDevicesListResponse['pagination'];

        if (Array.isArray(inner)) {
            devices = inner;
            pagination = payload.pagination;
        } else if (inner && Array.isArray((inner as DeletedDevicesListResponse).data)) {
            devices = (inner as DeletedDevicesListResponse).data;
            pagination = (inner as DeletedDevicesListResponse).pagination;
        }

        if (!Array.isArray(devices)) {
            return { error: 'Failed to fetch deleted devices' };
        }

        return { data: devices, pagination };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to fetch deleted devices',
        };
    }
}

export async function approveDeviceDeleteRequest(id: string): Promise<ApiResponse<{ message?: string }>> {
    try {
        const response = await axiosInstance.post<{ message?: string }>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.DELETE_REQUEST_APPROVE(id)),
        );
        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to approve delete request',
        };
    }
}

export async function rejectDeviceDeleteRequest(id: string): Promise<ApiResponse<{ message?: string }>> {
    try {
        const response = await axiosInstance.post<{ message?: string }>(
            getApiUrl(API_CONFIG.ENDPOINTS.DEVICES.DELETE_REQUEST_REJECT(id)),
        );
        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{ message?: string; error?: string }>;
        return {
            error:
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Failed to reject delete request',
        };
    }
}

/**
 * Get device type label
 */
export function getDeviceTypeLabel(type: number): string {
    const typeMap: Record<number, string> = {
        0: 'Attendance machine',
        1: 'Access control machine',
        2: 'Access control machine (two doors)',
        3: 'Access control machine (four doors)',
        4: 'Face attendance machine',
        5: 'Face access control machine',
        6: 'Palm print attendance machine',
        7: 'Palm print access control machine',
        9: 'AI dynamic face machine',
    };
    return typeMap[type] || `Type ${type}`;
}
