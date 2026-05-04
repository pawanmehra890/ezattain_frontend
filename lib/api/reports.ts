import { AxiosError } from 'axios';
import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

// Daily Report Interfaces
export interface DailyReportRecord {
    _id: string;
    id: number;
    staffName: string;
    staffNumber: string;
    departmentName: string;
    date: string;
    dateStr: string;
    totalShould: number;
    totalOnTime: number;
    totalLeave: number;
    totalLeaveHour: number;
    totalHoliday: number;
    totalHolidayHour: number;
    totalVacation: number;
    totalVacationHour: number;
    totalAbsent: number;
    totalLate: number;
    totalLateMinute: number;
    totalLv: number;
    totalLvMinute: number;
    totalNormalOvertimeHour: number;
    totalWeekendOvertimeHour: number;
    totalHolidayOvertimeHour: number;
    totalTrip: number;
    totalTripHour: number;
    totalAbsentHour: number;
    totalWorkHour: number;
    totalOvertimeHour: number;
    customerId: number;
    remark: string;
    createdAt: string;
    updatedAt: string;
    __v: number;
    // Legacy fields for backward compatibility
    day?: string;
    shiftName?: string;
    work1?: string;
    work2?: string;
    work3?: string;
    rest?: number;
    should?: number;
    ontime?: number;
    workHour?: number;
    leave?: number;
    leaveHour?: number;
    holiday?: number;
    holidayHour?: number;
    vacation?: number;
    vacationHour?: number;
    absent?: number;
    absentHour?: number;
    late?: number;
    lateMinute?: number;
    lv?: number;
    lvMinute?: number;
    normalOvertimeHour?: number;
    weekendOvertimeHour?: number;
    holidayOvertimeHour?: number;
    trip?: number;
    tripHour?: number;
}

export interface DayReportsResponse {
    statusCode: number;
    message: string;
    data: {
        total: number;
        page: number;
        limit: number;
        rows: DailyReportRecord[];
    } | DailyReportRecord[]; // some API versions return plain array, others return paginated object
}

export interface GetDailyReportParams {
    search?: string; // staff number, name, mobile phone number
    startdate: string; // Required, format: YYYY-MM-DD
    enddate: string; // Required, format: YYYY-MM-DD
    pageNum?: number; // Default: 1
    limit?: number; // Default: 15, Maximum 2000
    departmentIds?: number[]; // Department ID array
    late?: 0 | 1; // Is there any lateness? 1=yes, 0=no
    lv?: 0 | 1; // Is there early leave? 1=yes, 0=no
    absent?: 0 | 1; // Is there absenteeism? 1=yes, 0=no
    overtime?: 0 | 1; // Is there overtime? 1=yes, 0=no
    leave?: 0 | 1; // Is there a leave? 1=yes, 0=no
}

// Monthly Report Interfaces
export interface MonthlyReportRecord {
    _id: string;
    id: number;
    staffId: number;
    staffName: string;
    staffNumber: string;
    departmentName: string;
    month: string;
    totalShould: number;
    totalOnTime: number;
    totalLeave: number;
    totalLeaveHour: number;
    totalHoliday: number;
    totalHolidayHour: number;
    totalVacation: number;
    totalVacationHour: number;
    totalAbsent: number;
    totalLate: number;
    totalLateMinute: number;
    totalLv: number;
    totalLvMinute: number;
    totalNormalOvertimeHour: number;
    totalWeekendOvertimeHour: number;
    totalHolidayOvertimeHour: number;
    totalTrip: number;
    totalTripHour: number;
    totalAbsentHour: number;
    totalWorkHour: number;
    totalOvertimeHour: number;
    customerId: number;
    remark: string;
    createdAt: string;
    updatedAt: string;
    __v: number;
}

export interface MonthReportsResponse {
    statusCode: number;
    message: string;
    data: MonthlyReportRecord[] | { total: number; page: number; limit: number; rows: MonthlyReportRecord[] };
}

export interface GetMonthlyReportParams {
    search?: string; // staff number, name, mobile phone number
    pageNum?: number; // Default: 1
    limit?: number; // Default: 15, Maximum 2000
    departmentIds?: number[]; // Department ID array
    month: string; // Required, format: YYYY-MM
}

export interface ApiResponse<T> {
    data?: T;
    error?: string;
}

/**
 * Sync day reports from live server to database
 */
export async function syncDayReports(): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.post(getApiUrl(API_CONFIG.ENDPOINTS.DAY_REPORTS.SYNC));
        
        // Check for rate limiting in response
        if (response.data?.statusCode === 400 && response.data?.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }
        
        return { data: response.data };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to sync day reports'),
        };
    }
}

/**
 * Filter daily report records based on parameters
 */
function filterDailyReportRecords(
    records: DailyReportRecord[],
    params: GetDailyReportParams
): DailyReportRecord[] {
    let filtered = [...records];

    // Filter by search (staff number, name, mobile)
    if (params.search && params.search.trim() !== '') {
        const searchLower = params.search.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.staffNumber?.toLowerCase().includes(searchLower) ||
            record.staffName?.toLowerCase().includes(searchLower)
        );
    }

    // Filter by date range
    if (params.startdate) {
        filtered = filtered.filter((record) => {
            const recordDate = record.dateStr || record.date || record.day || '';
            return recordDate >= params.startdate;
        });
    }
    if (params.enddate) {
        filtered = filtered.filter((record) => {
            const recordDate = record.dateStr || record.date || record.day || '';
            return recordDate <= params.enddate;
        });
    }

    // Filter by departmentIds
    if (params.departmentIds && params.departmentIds.length > 0) {
        filtered = filtered.filter((record) =>
            params.departmentIds?.some((deptId) =>
                record.departmentName?.includes(deptId.toString())
            )
        );
    }

    // Filter by late
    if (params.late !== undefined) {
        if (params.late === 1) {
            filtered = filtered.filter((record) => (record.totalLate || record.late || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.totalLate || record.late || 0) === 0);
        }
    }

    // Filter by lv (early leave)
    if (params.lv !== undefined) {
        if (params.lv === 1) {
            filtered = filtered.filter((record) => (record.totalLv || record.lv || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.totalLv || record.lv || 0) === 0);
        }
    }

    // Filter by absent
    if (params.absent !== undefined) {
        if (params.absent === 1) {
            filtered = filtered.filter((record) => (record.totalAbsent || record.absent || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.totalAbsent || record.absent || 0) === 0);
        }
    }

    // Filter by overtime
    if (params.overtime !== undefined) {
        if (params.overtime === 1) {
            filtered = filtered.filter((record) =>
                (record.totalNormalOvertimeHour || record.normalOvertimeHour || 0) > 0 ||
                (record.totalWeekendOvertimeHour || record.weekendOvertimeHour || 0) > 0 ||
                (record.totalHolidayOvertimeHour || record.holidayOvertimeHour || 0) > 0
            );
        } else {
            filtered = filtered.filter((record) =>
                (record.totalNormalOvertimeHour || record.normalOvertimeHour || 0) === 0 &&
                (record.totalWeekendOvertimeHour || record.weekendOvertimeHour || 0) === 0 &&
                (record.totalHolidayOvertimeHour || record.holidayOvertimeHour || 0) === 0
            );
        }
    }

    // Filter by leave
    if (params.leave !== undefined) {
        if (params.leave === 1) {
            filtered = filtered.filter((record) => (record.totalLeave || record.leave || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.totalLeave || record.leave || 0) === 0);
        }
    }

    return filtered;
}

/**
 * Get daily report from API endpoint
 */
export async function getDailyReport(
    params: GetDailyReportParams
): Promise<ApiResponse<{ statusCode: number; message: string; data: { total: number; rows: DailyReportRecord[] } }>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams();
        
        if (params.pageNum) {
            queryParams.append('page', params.pageNum.toString());
        }
        if (params.limit) {
            queryParams.append('limit', params.limit.toString());
        }
        if (params.startdate) {
            queryParams.append('startDate', params.startdate);
        }
        if (params.enddate) {
            queryParams.append('endDate', params.enddate);
        }
        if (params.search) {
            queryParams.append('search', params.search);
        }
        if (params.departmentIds && params.departmentIds.length > 0) {
            queryParams.append('departmentIds', params.departmentIds.join(','));
        }
        if (params.late !== undefined) {
            queryParams.append('late', params.late.toString());
        }
        if (params.lv !== undefined) {
            queryParams.append('lv', params.lv.toString());
        }
        if (params.absent !== undefined) {
            queryParams.append('absent', params.absent.toString());
        }
        if (params.overtime !== undefined) {
            queryParams.append('overtime', params.overtime.toString());
        }
        if (params.leave !== undefined) {
            queryParams.append('leave', params.leave.toString());
        }

        const url = getApiUrl(API_CONFIG.ENDPOINTS.DAY_REPORTS.BASE);
        const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

        const response = await axiosInstance.get<DayReportsResponse>(fullUrl);
        
        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch day reports',
            };
        }

        // API returns either a paginated object { total, page, limit, rows } or a plain array
        const rawData = response.data.data;
        const records: DailyReportRecord[] = Array.isArray(rawData)
            ? rawData
            : Array.isArray((rawData as any)?.rows)
            ? (rawData as any).rows
            : [];
        
        // Apply client-side filtering if needed (for fields not supported by API)
        const filteredRecords = filterDailyReportRecords(records, params);

        // Apply pagination
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;
        const startIndex = (pageNum - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

        return {
            data: {
                statusCode: response.data.statusCode,
                message: response.data.message,
                data: {
                    total: filteredRecords.length,
                    rows: paginatedRecords,
                },
            },
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        console.error('[Day Reports API] Error fetching day reports:', axiosError);
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch day reports',
        };
    }
}

/**
 * Sync month reports from live server to database
 */
export async function syncMonthReports(): Promise<ApiResponse<{ success: boolean; message: string }>> {
    try {
        const response = await axiosInstance.post(getApiUrl(API_CONFIG.ENDPOINTS.MONTH_REPORTS.SYNC));
        
        // Check for rate limiting in response
        if (response.data?.statusCode === 400 && response.data?.message === 'Too many requests') {
            return {
                error: response.data.error || 'The API server is rate limiting requests. Please try again later.',
            };
        }
        
        return { data: response.data };
    } catch (error) {
        return {
            error: extractApiErrorMessage(error, 'Failed to sync month reports'),
        };
    }
}

/**
 * Filter monthly report records based on parameters
 */
function filterMonthlyReportRecords(
    records: MonthlyReportRecord[],
    params: GetMonthlyReportParams
): MonthlyReportRecord[] {
    let filtered = [...records];

    // Filter by search (staff number, name, mobile)
    if (params.search && params.search.trim() !== '') {
        const searchLower = params.search.toLowerCase().trim();
        filtered = filtered.filter((record) =>
            record.staffNumber?.toLowerCase().includes(searchLower) ||
            record.staffName?.toLowerCase().includes(searchLower)
        );
    }

    // Filter by month
    if (params.month) {
        filtered = filtered.filter((record) => record.month === params.month);
    }

    // Filter by departmentIds
    if (params.departmentIds && params.departmentIds.length > 0) {
        filtered = filtered.filter((record) =>
            params.departmentIds?.some((deptId) =>
                record.departmentName?.includes(deptId.toString())
            )
        );
    }

    return filtered;
}

/**
 * Get monthly report from API endpoint
 */
export async function getMonthlyReport(
    params: GetMonthlyReportParams
): Promise<ApiResponse<{ statusCode: number; message: string; data: { total: number; rows: MonthlyReportRecord[] } }>> {
    try {
        // Build query parameters
        const queryParams = new URLSearchParams();
        
        if (params.pageNum) {
            queryParams.append('page', params.pageNum.toString());
        }
        if (params.limit) {
            queryParams.append('limit', params.limit.toString());
        }
        if (params.month) {
            queryParams.append('month', params.month);
        }
        if (params.search) {
            queryParams.append('search', params.search);
        }
        if (params.departmentIds && params.departmentIds.length > 0) {
            queryParams.append('departmentIds', params.departmentIds.join(','));
        }

        const url = getApiUrl(API_CONFIG.ENDPOINTS.MONTH_REPORTS.BASE);
        const fullUrl = queryParams.toString() ? `${url}?${queryParams.toString()}` : url;

        const response = await axiosInstance.get<MonthReportsResponse>(fullUrl);
        
        if (response.data.statusCode !== 200) {
            return {
                error: response.data.message || 'Failed to fetch month reports',
            };
        }

        // Map the data to match the expected format
        const rawData = response.data.data;
        const records: MonthlyReportRecord[] = Array.isArray(rawData)
          ? rawData
          : Array.isArray((rawData as any)?.rows)
          ? (rawData as any).rows
          : [];
        const serverTotal: number = (rawData as any)?.total ?? records.length;

        // Apply client-side filtering if needed (for fields not supported by API)
        const filteredRecords = filterMonthlyReportRecords(records, params);

        // If server returned paginated results already, don't re-paginate
        const isPaginated = !Array.isArray(rawData) && (rawData as any)?.rows !== undefined;
        if (isPaginated) {
          return {
            data: {
              statusCode: response.data.statusCode,
              message: response.data.message,
              data: { total: serverTotal, rows: filteredRecords },
            },
          };
        }

        // Apply pagination for legacy plain-array responses
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;
        const startIndex = (pageNum - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

        return {
            data: {
                statusCode: response.data.statusCode,
                message: response.data.message,
                data: {
                    total: filteredRecords.length,
                    rows: paginatedRecords,
                },
            },
        };
    } catch (error) {
        const axiosError = error as AxiosError<{ error?: string; message?: string }>;
        console.error('[Month Reports API] Error fetching month reports:', axiosError);
        return {
            error: axiosError.response?.data?.error ||
                axiosError.response?.data?.message ||
                axiosError.message ||
                'Failed to fetch month reports',
        };
    }
}


