import axios, { AxiosError } from 'axios';
import { MACHINE_API_CONFIG } from '../config';

export interface AddDeviceRequest {
    series: string; // Required - serial number
    type: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9; // Required - device type
    name: string; // Required - device name
    departmentIds: number[]; // Required - Department IDs array
    staffIds?: number[]; // Optional - Device Administrator
    spstaffIds?: number[]; // Optional - Device Super User
    modelname?: string; // Optional - model
    ip?: string; // Optional - IP address
    remark?: string; // Optional - remark
}

export interface DeviceApiResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: string;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Add device using Yunatt API
 */
export async function addDevice(deviceData: AddDeviceRequest): Promise<ApiResponse<DeviceApiResponse>> {
    try {
        const requestBody = {
            apiToken: MACHINE_API_CONFIG.API_TOKEN,
            cusId: MACHINE_API_CONFIG.CUSTOMER_ID,
            series: deviceData.series,
            type: deviceData.type,
            name: deviceData.name,
            departmentIds: deviceData.departmentIds,
            ...(deviceData.staffIds && deviceData.staffIds.length > 0 && { staffIds: deviceData.staffIds }),
            ...(deviceData.spstaffIds && deviceData.spstaffIds.length > 0 && { spstaffIds: deviceData.spstaffIds }),
            ...(deviceData.modelname && { modelname: deviceData.modelname }),
            ...(deviceData.ip && { ip: deviceData.ip }),
            ...(deviceData.remark && { remark: deviceData.remark }),
        };

        const response = await axios.post<DeviceApiResponse>(
            `${MACHINE_API_CONFIG.BASE_URL}${MACHINE_API_CONFIG.ENDPOINTS.ADD_DEVICE}`,
            requestBody
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to add device',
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

