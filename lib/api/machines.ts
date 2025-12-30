import { AxiosError } from 'axios';
import { API_CONFIG } from '../config';
import axiosInstance from './interceptor';

export interface AddDeviceRequest {
    series: string; // Required - serial number
    type: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9; // Required - device type
    name: string; // Required - device name
    departmentIds: number[]; // Required - Department IDs array
    modelname?: string; // Optional - model
}

export interface DeviceApiResponse {
    statusCode: number;
    message: string;
    data?: any;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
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
        };

        const response = await axiosInstance.post<DeviceApiResponse>(
            API_CONFIG.ENDPOINTS.DEVICES.ADD,
            requestBody
        );

        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to add device',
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
                'Failed to add device',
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

