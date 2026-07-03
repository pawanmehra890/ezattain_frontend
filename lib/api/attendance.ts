import { AxiosError } from 'axios';
import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface AttendanceRecord {
    id: number;
    staffId: number;
    staffNumber: string;
    caresId?: string | null;
    enrollId: number;
    staffName: string;
    type: 0 | 1 | 2 | 3; // 0: Equipment check-in, 1: Geographic check-in, 2: Supplementary check-in, 3: Field check-in
    supplementId: string;
    arriveTime: string;
    arriveTimeStr: string;
    series: string;
    mode: number; // 0: Fingerprint, 1: Card, 2: Password
    inout: 0 | 1; // 0: Sign in on host, 1: Sign in on slave
    event: number; // 1: on duty, 2: off duty, 3: overtime, 4: end
    checkpointId: string;
    longitude: string;
    latitude: string;
    address: string;
    remark: string;
    customerId: number;
    logimage: string; // BASE64 format
    temperature: number;
    temperatureFah: string;
    deptId: number;
    deptName: string;
    machineType?: string; // Type/category of device (e.g., "check in", "check out")
    machineFor?: string; // e.g., "attendance"
    assignedRoomNumber?: string; // Assigned room number
    assignedBedNumber?: string; // Assigned bed number
    entryType?: string; // e.g., "Manually Added"
    isManual?: boolean; // true when source === 'manual'
    shelterName?: string; // Shelter name
    createdByName?: string; // Who created the record
    createdByType?: string; // "employee" | "shelter" | "admin"
    /** Pass flag: 'onTime' = within pass window, 'early' = arrived before window, 'late' = arrived after window, null = no active pass */
    passFlag?: 'onTime' | 'early' | 'late' | null;
}

export interface AttendanceResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: {
        total: number;
        rows: AttendanceRecord[];
    };
}

export interface GetAttendanceRecordsParams {
    startdate?: string; // Format: YYYY-MM-DD
    enddate?: string; // Format: YYYY-MM-DD
    enrollId?: number;
    staffNumber?: string;
    caresId?: string;
    staffName?: string;
    series?: string;
    pageNum?: number;
    limit?: number;
    queryPic?: 0 | 1; // 1: yes, 0: no
    departmentName?: string;
    machineFor?: string; // "meals" or "attendance"
    machineType?: string; // "arrival" or "departure"
    checkIn?: boolean;
    bedNumber?: string; // Bed number filter
    roomNumber?: string; // Room number filter
    shelterId?: string; // Shelter ID filter
    roomId?: string; // Room ID filter
    meals?: boolean; // Add 'meals' query parameter when true
    atten?: boolean; // Add 'atten' query parameter when true
    remark?: string; // Filter by remark (Breakfast, Lunch, Dinner)
    event?: string;
    sortBy?: string;
    sortOrder?: 'ASC' | 'DESC';
    phone?: string; // Mobile Number filter
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

export interface GetAttendanceReportParams {
    enrollId?: number;
    machineType?: string; // "check in" or "check out"
    checkIn?: boolean;
    series?: string; // Device serial number
    startdate: string; // Format: YYYY-MM-DD
    enddate: string; // Format: YYYY-MM-DD
}

export interface AttendanceReportRecord {
    id?: number;
    staffId?: number;
    staffNumber?: string;
    enrollId?: number;
    staffName?: string;
    arriveTime?: string;
    arriveTimeStr?: string;
    series?: string;
    machineType?: string;
    mode?: number;
    deptId?: number;
    deptName?: string;
    assignedRoomNumber?: string; // Assigned room number
    assignedBedNumber?: string; // Assigned bed number
    [key: string]: any; // Allow additional fields
}

/**
 * Load attendance data from local JSON file
 */
async function loadLocalAttendanceData(): Promise<AttendanceResponse | null> {
    try {
        // Fetch from public folder - Next.js serves files from /public at root
        const response = await fetch('/attandane.json');
        if (!response.ok) {
            throw new Error('Failed to fetch attendance data');
        }
        const data = await response.json();

        return {
            result: (data.result === 200 || data.result === 500) ? data.result : 200,
            errCode: data.errCode || 0,
            msg: data.msg || '',
            data: {
                total: data.data?.total || 0,
                rows: (data.data?.rows || []).map((record: any) => ({
                    ...record,
                    type: record.type as 0 | 1 | 2 | 3,
                    mode: record.mode || 0,
                    inout: record.inout as 0 | 1,
                    event: record.event || 0,
                })) as AttendanceRecord[],
            },
        };
    } catch (error) {
        console.error('Failed to load local attendance data:', error);
        return null;
    }
}

/**
 * Filter attendance records based on parameters
 */
function filterAttendanceRecords(
    records: AttendanceRecord[],
    params: GetAttendanceRecordsParams
): AttendanceRecord[] {
    let filtered = [...records];

    // Filter by date range
    if (params.startdate) {
        const startDate = new Date(params.startdate + 'T00:00:00');
        filtered = filtered.filter((record) => {
            if (!record.arriveTimeStr) return false;
            try {
                const recordDate = new Date(record.arriveTimeStr.replace(' ', 'T'));
                return !isNaN(recordDate.getTime()) && recordDate >= startDate;
            } catch {
                return false;
            }
        });
    }

    if (params.enddate) {
        const endDate = new Date(params.enddate + 'T23:59:59');
        filtered = filtered.filter((record) => {
            if (!record.arriveTimeStr) return false;
            try {
                const recordDate = new Date(record.arriveTimeStr.replace(' ', 'T'));
                return !isNaN(recordDate.getTime()) && recordDate <= endDate;
            } catch {
                return false;
            }
        });
    }

    // Filter by enrollId
    if (params.enrollId !== undefined && params.enrollId !== null) {
        filtered = filtered.filter((record) => record.enrollId === params.enrollId);
    }

    // Filter by staffNumber
    if (params.staffNumber && params.staffNumber.trim() !== '') {
        const staffNumberLower = params.staffNumber.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.staffNumber?.toLowerCase().includes(staffNumberLower)
        );
    }

    // Filter by staffName
    if (params.staffName && params.staffName.trim() !== '') {
        const staffNameLower = params.staffName.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.staffName?.toLowerCase().includes(staffNameLower)
        );
    }

    // Filter by series (device serial number)
    if (params.series && params.series.trim() !== '') {
        const seriesLower = params.series.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.series?.toLowerCase().includes(seriesLower)
        );
    }

    // Filter by departmentName
    if (params.departmentName && params.departmentName.trim() !== '') {
        const deptNameLower = params.departmentName.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.deptName?.toLowerCase().includes(deptNameLower)
        );
    }

    return filtered;
}

/**
 * Sync attendance from live server to database
 */
export async function syncAttendance(): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.post(API_CONFIG.ENDPOINTS.ATTENDANCE.SYNC, undefined, {
            skipFacilitySwitchTracking: true,
        });

        // Check for rate limiting in response - suppress this error
        if (response.data?.statusCode === 400 &&
            (response.data?.message === 'Too many requests' ||
                response.data?.error?.toLowerCase().includes('rate limit'))) {
            // Suppress rate limiting error - return success without error
            console.log('[Attendance API] Rate limiting detected, suppressing error');
            return {
                data: { success: true, message: 'Sync request received' },
            };
        }

        return { data: response.data };
    } catch (error) {
        const axiosError = error as AxiosError<{
            statusCode?: number;
            message?: string;
            error?: string;
        }>;

        // Check if it's a rate limiting error in the catch block
        if (axiosError.response?.data?.statusCode === 400 &&
            (axiosError.response?.data?.message === 'Too many requests' ||
                axiosError.response?.data?.error?.toLowerCase().includes('rate limit'))) {
            // Suppress rate limiting error - return success without error
            console.log('[Attendance API] Rate limiting error caught, suppressing error');
            return {
                data: { success: true, message: 'Sync request received' },
            };
        }

        // For other errors, check error message for rate limiting
        const errorMessage = axiosError.response?.data?.error ||
            axiosError.response?.data?.message ||
            axiosError.message || '';

        if (errorMessage.toLowerCase().includes('rate limit') ||
            errorMessage.toLowerCase().includes('too many requests')) {
            // Suppress rate limiting error
            console.log('[Attendance API] Rate limiting detected in error message, suppressing error');
            return {
                data: { success: true, message: 'Sync request received' },
            };
        }

        // For all other errors, suppress them as well (as per previous implementation)
        return {
            data: { success: true, message: 'Sync request received' },
        };
    }
}

/**
 * Get attendance records from API endpoint
 * Fetches data from {{base_url}}/api/attendance?page=1&limit=10
 */
export async function getAttendanceRecords(
    params: GetAttendanceRecordsParams
): Promise<ApiResponse<AttendanceResponse>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams({
            page: (params.pageNum || 1).toString(),
            limit: (params.limit || 15).toString(),
        });

        // Add optional filters
        if (params.startdate) {
            queryParams.append('startdate', params.startdate);
        }
        if (params.enddate) {
            queryParams.append('enddate', params.enddate);
        }

        // Build query string up to enddate, then add meals/atten right after enddate
        let queryString = queryParams.toString();

        // Add meals or atten query parameter right after enddate (without value, just the parameter name)
        if (params.meals === true) {
            queryString += '&meals';
        } else if (params.atten === true) {
            queryString += '&atten';
        }

        // Continue adding other parameters manually to maintain order
        if (params.enrollId !== undefined && params.enrollId !== null) {
            queryString += `&enrollId=${encodeURIComponent(params.enrollId.toString())}`;
        }
        if (params.staffNumber) {
            queryString += `&staffNumber=${encodeURIComponent(params.staffNumber)}`;
        }
        if (params.caresId) {
            queryString += `&caresId=${encodeURIComponent(params.caresId)}`;
        }
        if (params.staffName) {
            queryString += `&clientName=${encodeURIComponent(params.staffName)}`;
        }
        if (params.series) {
            queryString += `&series=${encodeURIComponent(params.series)}`;
        }
        if (params.departmentName) {
            queryString += `&departmentName=${encodeURIComponent(params.departmentName)}`;
        }
        if (params.machineFor) {
            queryString += `&machinefor=${encodeURIComponent(params.machineFor)}`;
        }
        if (params.machineType) {
            queryString += `&machinetype=${encodeURIComponent(params.machineType)}`;
        }
        if (params.checkIn !== undefined) {
            queryString += `&checkIn=${encodeURIComponent(params.checkIn.toString())}`;
        }
        if (params.bedNumber) {
            queryString += `&bedNumber=${encodeURIComponent(params.bedNumber)}`;
        }
        if (params.roomNumber) {
            queryString += `&roomNumber=${encodeURIComponent(params.roomNumber)}`;
        }
        if (params.shelterId) {
            queryString += `&shelterId=${encodeURIComponent(params.shelterId)}`;
        }
        if (params.roomId) {
            queryString += `&roomId=${encodeURIComponent(params.roomId)}`;
        }
        if (params.remark) {
            queryString += `&remark=${encodeURIComponent(params.remark)}`;
        }
        if (params.event) {
            queryString += `&event=${encodeURIComponent(params.event)}`;
        }
        if (params.phone) {
            queryString += `&phone=${encodeURIComponent(params.phone)}`;
            queryString += `&mobile=${encodeURIComponent(params.phone)}`;
        }
        if (params.sortBy) queryString += `&sortBy=${encodeURIComponent(params.sortBy)}`;
        if (params.sortOrder) queryString += `&sortOrder=${encodeURIComponent(params.sortOrder)}`;

        // Call API endpoint /api/attendance
        const response = await axiosInstance.get<{
            message?: string;
            data?: {
                total: number;
                rows: any[];
            };
            // Backend may also return flat { total, rows } without a data wrapper
            total?: number;
            rows?: any[];
        }>(`${API_CONFIG.ENDPOINTS.ATTENDANCE.BASE}?${queryString}`);

        // Normalise both response shapes:
        //   Shape A (wrapped):   { message: 'Success', data: { total, rows } }
        //   Shape B (flat):      { total, rows, timezone }
        const responseData = response.data;
        let total: number;
        let rawRows: any[];

        if (responseData.data && Array.isArray(responseData.data.rows)) {
            // Shape A
            total = responseData.data.total ?? 0;
            rawRows = responseData.data.rows;
        } else if (Array.isArray((responseData as any).rows)) {
            // Shape B
            total = (responseData as any).total ?? 0;
            rawRows = (responseData as any).rows;
        } else {
            return {
                error: responseData.message || 'Failed to fetch attendance records',
            };
        }

        // Map API response to AttendanceRecord format
        const records: AttendanceRecord[] = rawRows.map((row: any) => ({
            id: row.id || 0,
            staffId: row.staffId || 0,
            staffNumber: row.staffNumber || '',
            caresId: row.caresId ?? null,
            enrollId: row.enrollId || 0,
            staffName: row.staffName || '',
            type: (row.type !== undefined ? row.type : 0) as 0 | 1 | 2 | 3,
            supplementId: row.supplementId || '',
            arriveTime: row.arriveTime || '',
            arriveTimeStr: row.arriveTimeStr || '',
            series: row.series || '',
            mode: row.mode ?? null,
            inout: (row.inout !== undefined ? row.inout : 0) as 0 | 1,
            event: row.event || 0,
            checkpointId: row.checkpointId || '',
            longitude: row.longitude || '',
            latitude: row.latitude || '',
            address: row.address || '',
            remark: row.remark || '',
            customerId: row.customerId || 0,
            logimage: row.logimage || '',
            temperature: row.temperature || 0,
            temperatureFah: row.temperatureFah || '',
            deptId: row.deptId || 0,
            deptName: row.deptName || '',
            machineType: row.machineType || undefined,
            machineFor: row.machineFor || undefined,
            assignedRoomNumber: row.assignedRoomNumber || undefined,
            assignedBedNumber: row.assignedBedNumber || undefined,
            entryType: row.entryType || undefined,
            isManual: row.isManual || false,
            createdByName: row.createdByName || undefined,
            createdByType: row.createdByType || undefined,
            shelterName: row.shelterName || row.shelter?.name || row.shelter || row.shelterId?.name || undefined,
            passFlag: row.passFlag ?? null,
        }));

        return {
            data: {
                result: 200,
                errCode: 0,
                msg: '',
                data: {
                    total: total,
                    rows: records,
                },
            },
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch attendance records',
        };
    }
}

/**
 * Get attendance report from API endpoint
 * Fetches data from /api/attendance/report with filters
 */
export async function getAttendanceReport(
    params: GetAttendanceReportParams
): Promise<ApiResponse<{ total: number; rows: AttendanceReportRecord[] }>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams();

        if (params.enrollId !== undefined && params.enrollId !== null) {
            queryParams.append('enrollId', params.enrollId.toString());
        }
        if (params.machineType) {
            queryParams.append('machineType', params.machineType);
        }
        if (params.checkIn !== undefined) {
            queryParams.append('checkIn', params.checkIn.toString());
        }
        if (params.series) {
            queryParams.append('series', params.series);
        }
        if (params.startdate) {
            queryParams.append('startdate', params.startdate);
        }
        if (params.enddate) {
            queryParams.append('enddate', params.enddate);
        }

        // Call API endpoint /api/attendance/report
        const url = getApiUrl(API_CONFIG.ENDPOINTS.ATTENDANCE.REPORT);
        const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

        const response = await axiosInstance.get<{
            message?: string;
            statusCode?: number;
            data?: {
                total: number;
                rows: any[];
            };
        }>(fullUrl);

        // Handle different response formats
        // Check if response has data property
        const responseData = response.data;

        // Handle case where statusCode is 200 or message is "Success"
        if ((responseData.statusCode === 200 || responseData.message === 'Success') && responseData.data) {
            // Ensure rows is an array
            const rows = Array.isArray(responseData.data.rows) ? responseData.data.rows : [];

            const records: AttendanceReportRecord[] = rows.map((row: any) => ({
                id: row.id,
                staffId: row.staffId,
                staffNumber: row.staffNumber,
                enrollId: row.enrollId,
                staffName: row.staffName,
                arriveTime: row.arriveTime,
                arriveTimeStr: row.arriveTimeStr,
                series: row.series,
                machineType: row.machineType,
                mode: row.mode,
                deptId: row.deptId,
                deptName: row.deptName,
                assignedRoomNumber: row.assignedRoomNumber,
                assignedBedNumber: row.assignedBedNumber,
                ...row, // Include all other fields
            }));

            return {
                data: {
                    total: responseData.data.total || records.length,
                    rows: records,
                },
            };
        }

        return {
            error: responseData.message || 'Failed to fetch attendance report',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch attendance report',
        };
    }
}

/**
 * Get manual attendance records from API endpoint
 * Fetches data from /api/attendance/manual
 */
export async function getManualAttendanceRecords(
    params: GetAttendanceRecordsParams
): Promise<ApiResponse<AttendanceResponse>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams({
            page: (params.pageNum || 1).toString(),
            limit: (params.limit || 15).toString(),
        });

        // Add optional filters
        if (params.startdate) {
            queryParams.append('startdate', params.startdate);
        }
        if (params.enddate) {
            queryParams.append('enddate', params.enddate);
        }
        if (params.enrollId !== undefined && params.enrollId !== null) {
            queryParams.append('enrollId', params.enrollId.toString());
        }
        if (params.staffNumber) {
            queryParams.append('staffNumber', params.staffNumber);
        }
        if (params.caresId) {
            queryParams.append('caresId', params.caresId);
        }
        if (params.staffName) {
            queryParams.append('clientName', params.staffName);
        }
        if (params.series) {
            queryParams.append('series', params.series);
        }
        if (params.departmentName) {
            queryParams.append('departmentName', params.departmentName);
        }
        if (params.machineFor) {
            queryParams.append('machinefor', params.machineFor);
        }
        if (params.machineType) {
            queryParams.append('machinetype', params.machineType);
        }
        if (params.checkIn !== undefined) {
            queryParams.append('checkIn', params.checkIn.toString());
        }
        if (params.bedNumber) {
            queryParams.append('bedNumber', params.bedNumber);
        }
        if (params.roomNumber) {
            queryParams.append('roomNumber', params.roomNumber);
        }
        if (params.shelterId) {
            queryParams.append('shelterId', params.shelterId);
        }
        if (params.phone) {
            queryParams.append('phone', params.phone);
            queryParams.append('mobile', params.phone);
        }
        if (params.sortBy) {
            queryParams.append('sortBy', params.sortBy);
        }
        if (params.sortOrder) {
            queryParams.append('sortOrder', params.sortOrder);
        }

        // Call API endpoint /api/attendance/manual
        const response = await axiosInstance.get<{
            statusCode: number;
            message: string;
            data?: {
                total: number;
                rows: any[];
            };
            error?: string;
        }>(`${API_CONFIG.ENDPOINTS.ATTENDANCE.MANUAL}?${queryParams.toString()}`);

        // Handle success response
        if (response.data.statusCode === 200 && response.data.data) {
            // Map API response to AttendanceRecord format
            const records: AttendanceRecord[] = response.data.data.rows.map((row: any) => ({
                id: row.id || row._id || 0,
                staffId: row.staffId || 0,
                staffNumber: row.staffNumber || '',
                caresId: row.caresId ?? null,
                enrollId: row.enrollId || 0,
                staffName: row.staffName || '',
                type: (row.type !== undefined ? row.type : 0) as 0 | 1 | 2 | 3,
                supplementId: row.supplementId || '',
                arriveTime: row.arriveTime || '',
                arriveTimeStr: row.arriveTimeStr || '',
                series: row.series || '',
                mode: row.mode ?? null,
                inout: (row.inout !== undefined ? row.inout : 0) as 0 | 1,
                event: row.event || 0,
                checkpointId: row.checkpointId || '',
                longitude: row.longitude || '',
                latitude: row.latitude || '',
                address: row.address || '',
                remark: row.remark || '',
                customerId: row.customerId || 0,
                logimage: row.logimage || '',
                temperature: row.temperature || 0,
                temperatureFah: row.temperatureFah || '',
                deptId: row.deptId || 0,
                deptName: row.deptName || '',
                machineType: row.machineType || undefined,
                machineFor: row.machineFor || undefined,
                assignedRoomNumber: row.assignedRoomNumber || row.roomNumber || undefined,
                assignedBedNumber: row.assignedBedNumber || row.bedNumber || undefined,
                entryType: row.entryType || undefined,
                isManual: row.isManual || false,
                createdByName: row.createdByName || undefined,
                createdByType: row.createdByType || undefined,
                shelterName: row.shelterName || row.shelter?.name || row.shelter || row.shelterId?.name || undefined,
                passFlag: row.passFlag ?? null,
            }));

            return {
                data: {
                    result: 200,
                    errCode: 0,
                    msg: '',
                    data: {
                        total: response.data.data.total || records.length,
                        rows: records,
                    },
                },
            };
        }

        // Handle error response
        return {
            error: response.data.error || response.data.message || 'Failed to fetch manual attendance records',
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch manual attendance records',
        };
    }
}

