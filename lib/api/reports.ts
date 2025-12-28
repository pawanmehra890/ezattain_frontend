import axios, { AxiosError } from 'axios';
import { ATTENDANCE_API_CONFIG } from '../config';

// Daily Report Interfaces
export interface DailyReportRecord {
    day: string; // date
    shiftName?: string; // Shift Name
    work1?: string; // On Work 1/Off work 1
    work2?: string; // On Work 2 / Off work 2
    work3?: string; // On work 3 / Off work 3
    rest?: number; // rest
    should?: number; // Should (Days)
    ontime?: number; // Actual (Days)
    workHour?: number; // Actual (Hrs)
    leave?: number; // Leave (Days)
    leaveHour?: number; // leave (hours)
    holiday?: number; // Holiday (Days)
    holidayHour?: number; // Length of holiday (hours)
    vacation?: number; // Vacation (days)
    vacationHour?: number; // Vacation (hours)
    absent?: number; // Absence (Days)
    absentHour?: number; // Absenteeism duration (hours)
    late?: number; // Late (Times)
    lateMinute?: number; // Late (minutes)
    lv?: number; // Leave early (Times)
    lvMinute?: number; // Leave early (minutes)
    normalOvertimeHour?: number; // Normal overtime hours (hours)
    weekendOvertimeHour?: number; // Weekend overtime hours (hours)
    holidayOvertimeHour?: number; // Holiday overtime hours (hours)
    trip?: number; // Business Trip (Days)
    tripHour?: number; // Business trip duration (hours)
    staffName?: string; // Name
    staffNumber?: string; // staff number
    departmentName?: string; // department
}

export interface DailyReportResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: {
        total: number;
        rows: DailyReportRecord[];
    };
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
    staffNumber: string; // staff number
    staffName: string; // Name
    departmentName: string; // department
    totalShould?: number; // should (day)
    totalOnTime?: number; // Actual (Days)
    totalWorkHour?: number; // Actual (Hour)
    totalLeave?: number; // Ask for leave (Days)
    totalLeaveHour?: number; // Ask for leave (Hour)
    totalHoliday?: number; // Holiday (Days)
    totalHolidayHour?: number; // Holidays (Hour)
    totalVacation?: number; // Vacation (Days)
    totalVacationHour?: number; // Vacation (Hrs)
    totalAbsent?: number; // Absence (Days)
    totalAbsentHour?: number; // Absence (Hour)
    totalLate?: number; // be late (Times)
    totalLateMinute?: number; // be late (minute)
    totalLv?: number; // Leave early (Times)
    totalLvMinute?: number; // Leave early (minute)
    totalNormalOvertimeHour?: number; // Normal overtime (Hour)
    totalWeekendOvertimeHour?: number; // Weekend overtime (Hour)
    totalHolidayOvertimeHour?: number; // Overtime during holidays (Hour)
    totalTrip?: number; // business trip (days)
    totalTripHour?: number; // business trip (Hour)
    staffId?: number;
}

export interface MonthlyReportResponse {
    result: 200 | 500;
    errCode: number;
    msg: string;
    data: {
        total: number;
        rows: MonthlyReportRecord[];
    };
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
 * Load daily report data from local JSON file
 */
async function loadLocalDailyReportData(): Promise<DailyReportResponse | null> {
    try {
        const response = await fetch('/daily.json');
        if (!response.ok) {
            throw new Error('Failed to fetch daily report data');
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
                })) as DailyReportRecord[],
            },
        };
    } catch (error) {
        console.error('Failed to load local daily report data:', error);
        return null;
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
        filtered = filtered.filter((record) => record.day >= params.startdate);
    }
    if (params.enddate) {
        filtered = filtered.filter((record) => record.day <= params.enddate);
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
            filtered = filtered.filter((record) => (record.late || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.late || 0) === 0);
        }
    }

    // Filter by lv (early leave)
    if (params.lv !== undefined) {
        if (params.lv === 1) {
            filtered = filtered.filter((record) => (record.lv || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.lv || 0) === 0);
        }
    }

    // Filter by absent
    if (params.absent !== undefined) {
        if (params.absent === 1) {
            filtered = filtered.filter((record) => (record.absent || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.absent || 0) === 0);
        }
    }

    // Filter by overtime
    if (params.overtime !== undefined) {
        if (params.overtime === 1) {
            filtered = filtered.filter((record) =>
                (record.normalOvertimeHour || 0) > 0 ||
                (record.weekendOvertimeHour || 0) > 0 ||
                (record.holidayOvertimeHour || 0) > 0
            );
        } else {
            filtered = filtered.filter((record) =>
                (record.normalOvertimeHour || 0) === 0 &&
                (record.weekendOvertimeHour || 0) === 0 &&
                (record.holidayOvertimeHour || 0) === 0
            );
        }
    }

    // Filter by leave
    if (params.leave !== undefined) {
        if (params.leave === 1) {
            filtered = filtered.filter((record) => (record.leave || 0) > 0);
        } else {
            filtered = filtered.filter((record) => (record.leave || 0) === 0);
        }
    }

    return filtered;
}

/**
 * Get daily report from local JSON file (temporary solution)
 * TODO: Replace with API call after implementing 5-minute sync to DB
 */
export async function getDailyReport(
    params: GetDailyReportParams
): Promise<ApiResponse<DailyReportResponse>> {
    try {
        const localData = await loadLocalDailyReportData();

        if (!localData) {
            return {
                error: 'Failed to load daily report data from local file',
            };
        }

        // Filter records
        const filteredRecords = filterDailyReportRecords(localData.data.rows, params);

        // Apply pagination
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;
        const startIndex = (pageNum - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

        return {
            data: {
                ...localData,
                data: {
                    total: filteredRecords.length,
                    rows: paginatedRecords,
                },
            },
        };
    } catch (error) {
        console.error('Error in getDailyReport:', error);
        return {
            error: error instanceof Error ? error.message : 'Failed to fetch daily report',
        };
    }
}

/**
 * Load monthly report data from local JSON file
 */
async function loadLocalMonthlyReportData(): Promise<MonthlyReportResponse | null> {
    try {
        const response = await fetch('/monthly.json');
        if (!response.ok) {
            throw new Error('Failed to fetch monthly report data');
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
                })) as MonthlyReportRecord[],
            },
        };
    } catch (error) {
        console.error('Failed to load local monthly report data:', error);
        return null;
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

    // Filter by month (if day is in the record, filter by it)
    if (params.month) {
        // For monthly reports, we typically filter by the month field if available
        // Since the data structure may vary, we'll keep all records for now
        // This can be enhanced based on actual data structure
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
 * Get monthly report from local JSON file (temporary solution)
 * TODO: Replace with API call after implementing 5-minute sync to DB
 */
export async function getMonthlyReport(
    params: GetMonthlyReportParams
): Promise<ApiResponse<MonthlyReportResponse>> {
    try {
        const localData = await loadLocalMonthlyReportData();

        if (!localData) {
            return {
                error: 'Failed to load monthly report data from local file',
            };
        }

        // Filter records
        const filteredRecords = filterMonthlyReportRecords(localData.data.rows, params);

        // Apply pagination
        const pageNum = params.pageNum || 1;
        const limit = params.limit || 15;
        const startIndex = (pageNum - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedRecords = filteredRecords.slice(startIndex, endIndex);

        return {
            data: {
                ...localData,
                data: {
                    total: filteredRecords.length,
                    rows: paginatedRecords,
                },
            },
        };
    } catch (error) {
        console.error('Error in getMonthlyReport:', error);
        return {
            error: error instanceof Error ? error.message : 'Failed to fetch monthly report',
        };
    }
}

/**
 * Get daily report from the global API (for future use)
 */
export async function getDailyReportFromAPI(
    params: GetDailyReportParams
): Promise<ApiResponse<DailyReportResponse>> {
    try {
        const queryParams = new URLSearchParams({
            apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
            cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
            startdate: params.startdate,
            enddate: params.enddate,
            ...(params.search && { search: params.search }),
            ...(params.pageNum && { pageNum: params.pageNum.toString() }),
            ...(params.limit && { limit: params.limit.toString() }),
            ...(params.departmentIds && params.departmentIds.length > 0 && {
                departmentIds: params.departmentIds.join(','),
            }),
            ...(params.late !== undefined && { late: params.late.toString() }),
            ...(params.lv !== undefined && { lv: params.lv.toString() }),
            ...(params.absent !== undefined && { absent: params.absent.toString() }),
            ...(params.overtime !== undefined && { overtime: params.overtime.toString() }),
            ...(params.leave !== undefined && { leave: params.leave.toString() }),
        });

        const response = await axios.get<DailyReportResponse>(
            `${ATTENDANCE_API_CONFIG.BASE_URL}/getDayReport?${queryParams.toString()}`
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch daily report',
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
                'Failed to fetch daily report',
        };
    }
}

/**
 * Get monthly report from the global API (for future use)
 */
export async function getMonthlyReportFromAPI(
    params: GetMonthlyReportParams
): Promise<ApiResponse<MonthlyReportResponse>> {
    try {
        const queryParams = new URLSearchParams({
            apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
            cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
            month: params.month,
            ...(params.search && { search: params.search }),
            ...(params.pageNum && { pageNum: params.pageNum.toString() }),
            ...(params.limit && { limit: params.limit.toString() }),
            ...(params.departmentIds && params.departmentIds.length > 0 && {
                departmentIds: params.departmentIds.join(','),
            }),
        });

        const response = await axios.get<MonthlyReportResponse>(
            `${ATTENDANCE_API_CONFIG.BASE_URL}/getMonthReport?${queryParams.toString()}`
        );

        if (response.data.result === 500) {
            return {
                error: response.data.msg || 'Failed to fetch monthly report',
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
                'Failed to fetch monthly report',
        };
    }
}

