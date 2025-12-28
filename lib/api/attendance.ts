import axios, { AxiosError } from 'axios';
import axiosInstance from './interceptor';
import { ATTENDANCE_API_CONFIG, API_BASE_URL, getApiUrl } from '../config';

// Log configuration on module load (for debugging)
if (typeof window !== 'undefined') {
    console.log('[Attendance API] Configuration loaded:');
    console.log('  API_BASE_URL:', API_BASE_URL);
    console.log('  getApiUrl("/attendance"):', getApiUrl('/attendance'));
    console.log('  getApiUrl("/attendance/bulk"):', getApiUrl('/attendance/bulk'));
    console.log('  Yunatt BASE_URL:', ATTENDANCE_API_CONFIG.BASE_URL);
    console.log('  Yunatt Endpoint:', ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD);
}

export interface AttendanceRecord {
    id: number;
    staffId: number;
    staffNumber: string;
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
    startdate: string; // Format: YYYY-MM-DD
    enddate: string; // Format: YYYY-MM-DD
    enrollId?: number;
    staffNumber?: string;
    staffName?: string;
    series?: string;
    pageNum?: number;
    limit?: number;
    queryPic?: 0 | 1; // 1: yes, 0: no
    departmentName?: string;
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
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
 * Get attendance records from API endpoint
 * Fetches data from {{base_url}}/attendance?page=1&limit=10
 */
export async function getAttendanceRecords(
    params: GetAttendanceRecordsParams
): Promise<ApiResponse<AttendanceResponse>> {
    try {
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;

        // Log base configuration
        console.log('[getAttendanceRecords] API Base URL:', getApiUrl('/'));
        console.log('[getAttendanceRecords] Endpoint:', '/attendance');

        // Build query parameters
        const queryParams = new URLSearchParams({
            page: pageNum.toString(),
            limit: limit.toString(),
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
        if (params.staffName) {
            queryParams.append('staffName', params.staffName);
        }
        if (params.series) {
            queryParams.append('series', params.series);
        }
        if (params.departmentName) {
            queryParams.append('departmentName', params.departmentName);
        }

        const fullUrl = `${getApiUrl('/attendance')}?${queryParams.toString()}`;
        console.log('========================================');
        console.log('[getAttendanceRecords] Generated URL:');
        console.log('Full URL:', fullUrl);
        console.log('Base URL:', getApiUrl('/attendance'));
        console.log('Query Params:', queryParams.toString());
        console.log('All Params:', Object.fromEntries(queryParams));
        console.log('========================================');

        const response = await axiosInstance.get<AttendanceResponse>(fullUrl);

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch attendance records',
            };
        }

        return { data: response.data };
    } catch (error) {
        // Fallback to local JSON if API fails
        console.warn('API call failed, falling back to local data:', error);
        const localData = await loadLocalAttendanceData();
        if (!localData) {
            return {
                error: error instanceof Error ? error.message : 'Failed to fetch attendance records',
            };
        }

        // Filter the records based on parameters
        const filteredRecords = filterAttendanceRecords(localData.data.rows, params);

        // Apply pagination
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;
        const startIndex = (pageNum - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

        return {
            data: {
                result: 200,
                errCode: 0,
                msg: '',
                data: {
                    total: filteredRecords.length,
                    rows: paginatedRecords,
                },
            },
        };
    }
}

/**
 * Sync attendance data from live server to database
 * Calls {{base_url}}/attendance/bulk with current date data
 */
export interface BulkAttendanceSyncRequest {
    rows: AttendanceRecord[];
}

export async function syncAttendanceBulk(
    records: AttendanceRecord[],
    token?: string
): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        console.log('[syncAttendanceBulk] Starting bulk sync...');
        console.log('[syncAttendanceBulk] Records count:', records.length);
        console.log('[syncAttendanceBulk] Token provided:', !!token);

        const config: any = {
            headers: {
                'Content-Type': 'application/json',
            },
        };

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        const payload = { rows: records };
        const fullUrl = getApiUrl('/attendance/bulk');

        console.log('========================================');
        console.log('[syncAttendanceBulk] Generated URL:');
        console.log('Full URL:', fullUrl);
        console.log('Method: POST');
        console.log('Payload rows count:', payload.rows.length);
        console.log('Headers:', config.headers);
        console.log('========================================');

        const response = await axiosInstance.post<{ success: boolean; message: string }>(
            fullUrl,
            payload,
            config
        );

        console.log('[syncAttendanceBulk] Sync successful:', response.data);
        return { data: response.data };
    } catch (error) {
        console.error('[syncAttendanceBulk] Error:', error);
        const axiosError = error as AxiosError<{ msg?: string; error?: string; message?: string }>;
        return {
            error:
                axiosError.response?.data?.msg ||
                axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to sync attendance data',
        };
    }
}

/**
 * Get current date attendance records from live server (Yunatt API)
 * Used for syncing current date data every 5 minutes
 */
export async function getCurrentDateAttendanceFromLiveServer(): Promise<ApiResponse<AttendanceResponse>> {
    console.log('========================================');
    console.log('[getCurrentDateAttendanceFromLiveServer] Function called');
    console.log('[getCurrentDateAttendanceFromLiveServer] Timestamp:', new Date().toISOString());

    try {
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        console.log('[getCurrentDateAttendanceFromLiveServer] Fetching data for date:', today);

        const queryParams = new URLSearchParams({
            apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
            cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
            startdate: today,
            enddate: today,
            pageNum: '1',
            limit: '2000', // Get all records for current date
        });

        const apiUrl = `${ATTENDANCE_API_CONFIG.BASE_URL}${ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD}?${queryParams.toString()}`;

        console.log('========================================');
        console.log('[getCurrentDateAttendanceFromLiveServer] Generated URL:');
        console.log('Full URL:', apiUrl);
        console.log('Base URL:', ATTENDANCE_API_CONFIG.BASE_URL);
        console.log('Endpoint:', ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD);
        console.log('Query Params:', queryParams.toString());
        console.log('All Params:', Object.fromEntries(queryParams));
        console.log('API Token:', ATTENDANCE_API_CONFIG.API_TOKEN);
        console.log('Customer ID:', ATTENDANCE_API_CONFIG.CUSTOMER_ID);
        console.log('========================================');

        const response = await axios.get<AttendanceResponse>(apiUrl);

        console.log('[getCurrentDateAttendanceFromLiveServer] Response received');
        console.log('[getCurrentDateAttendanceFromLiveServer] Response status:', response.status);
        console.log('[getCurrentDateAttendanceFromLiveServer] Response data result:', response.data.result);
        console.log('[getCurrentDateAttendanceFromLiveServer] Records count:', response.data.data?.rows?.length || 0);
        console.log('========================================');

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch current date attendance records',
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
                'Failed to fetch current date attendance records',
        };
    }
}

/**
 * Get attendance records from the API (original implementation - kept for future use)
 * TODO: Use this after implementing 5-minute sync to DB
 */
export async function getAttendanceRecordsFromAPI(
    params: GetAttendanceRecordsParams
): Promise<ApiResponse<AttendanceResponse>> {
    try {
        const queryParams = new URLSearchParams({
            apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
            cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
            startdate: params.startdate,
            enddate: params.enddate,
            ...(params.enrollId && { enrollId: params.enrollId.toString() }),
            ...(params.staffNumber && { staffNumber: params.staffNumber }),
            ...(params.staffName && { staffName: params.staffName }),
            ...(params.series && { series: params.series }),
            ...(params.pageNum && { pageNum: params.pageNum.toString() }),
            ...(params.limit && { limit: params.limit.toString() }),
            ...(params.queryPic !== undefined && { queryPic: params.queryPic.toString() }),
            ...(params.departmentName && { departmentName: params.departmentName }),
        });

        const response = await axios.get<AttendanceResponse>(
            `${ATTENDANCE_API_CONFIG.BASE_URL}${ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD}?${queryParams.toString()}`
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch attendance records',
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
                'Failed to fetch attendance records',
        };
    }
}

