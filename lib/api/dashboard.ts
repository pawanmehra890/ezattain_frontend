import axiosInstance from './interceptor';
import { getApiUrl, API_CONFIG } from '../config';
import { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

// Dashboard Summary Interfaces
export interface ShelterSummary {
  total: number;
  active: number;
}

export interface EmployeeSummary {
  total: number;
  active: number;
}

export interface ClientSummary {
  total: number;
  active: number;
}

export interface DeviceSummary {
  total: number;
}

export interface RoomSummary {
  total: number;
  totalBeds: number;
  occupied?: number;
  available?: number;
  outOfOrder?: number;
}

export interface AttendanceSummary {
  total: number;
  today: number;
  last7Days: number;
}

export interface CheckInSummary {
  total: number;
  today?: number;
  last7Days?: number;
}

export interface WorkOrderSummary {
  total: number;
  pending?: number;
  inProgress?: number;
  completed?: number;
  cancelled?: number;
}

export interface MyClientsSummary {
  total: number;
  active: number;
  addedLast7Days: number;
}

// Admin Dashboard Response
export interface AdminDashboardSummary {
  shelters: ShelterSummary;
  employees: EmployeeSummary;
  clients: ClientSummary;
  devices: DeviceSummary;
  rooms: RoomSummary;
  attendance: AttendanceSummary;
  checkIns: CheckInSummary;
  workOrders?: WorkOrderSummary;
}

export interface AdminDashboardResponse {
  role: 'admin';
  summary: AdminDashboardSummary;
}

// Shelter Dashboard Response
export interface ShelterDashboardSummary {
  employees: EmployeeSummary;
  clients: ClientSummary;
  devices: DeviceSummary;
  rooms: RoomSummary;
  attendance: AttendanceSummary;
  checkIns: CheckInSummary;
  workOrders?: WorkOrderSummary;
}

export interface ShelterDashboardResponse {
  role: 'shelter';
  shelterId: string;
  summary: ShelterDashboardSummary;
}

// Employee Dashboard Response
export interface EmployeeDashboardSummary {
  myClients: MyClientsSummary;
  employees: EmployeeSummary;
  clients: ClientSummary;
  devices: DeviceSummary;
  rooms: RoomSummary;
  attendance: AttendanceSummary;
  checkIns: CheckInSummary;
  workOrders?: WorkOrderSummary;
}

export interface EmployeeDashboardResponse {
  role: 'employee';
  employeeId: string;
  shelterId: string;
  summary: EmployeeDashboardSummary;
}

export interface CompanyDashboardSummary {
  shelters: {
    total: number;
    active: number;
    inactive: number;
  };
  employees: EmployeeSummary;
  clients: ClientSummary;
  devices: DeviceSummary;
  rooms: RoomSummary;
  attendance: AttendanceSummary;
  checkIns: CheckInSummary;
  workOrders: WorkOrderSummary;
}

export interface CompanyDashboardResponse {
  role: 'company';
  companyId: string;
  summary: CompanyDashboardSummary;
  breakdown?: {
    byShelter: Array<{
      shelterId: string;
      name: string;
      code: string;
      isActive: boolean;
      employees: number;
      clients: number;
      devices: number;
      rooms: number;
      attendance: number;
    }>;
  };
}

// Union type for all dashboard responses
export type DashboardResponse = AdminDashboardResponse | ShelterDashboardResponse | EmployeeDashboardResponse | CompanyDashboardResponse;

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

/**
 * API Response wrapper interface
 */
interface DashboardApiResponse {
  statusCode: number;
  message: string;
  data: DashboardResponse;
}

/**
 * Get dashboard statistics based on user role
 */
export async function getDashboard(shelterId?: string): Promise<ApiResponse<DashboardResponse>> {
  try {
    const response = await axiosInstance.get<DashboardApiResponse>(
      getApiUrl(API_CONFIG.ENDPOINTS.DASHBOARD.BASE),
      { params: shelterId ? { shelterId } : undefined }
    );

    if (response.data.statusCode === 200 && response.data.data) {
      return { data: response.data.data };
    }

    return {
      error: response.data.message || 'No data received from dashboard API',
    };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return {
      error: extractApiErrorMessage(axiosError) || 'Failed to fetch dashboard data',
    };
  }
}

// Occupancy Report Interfaces
// Occupancy Report Interfaces
export interface OccupancyStats {
  totalCapacity: number;
  currentlyOccupied: number;
  availableBeds: number;
  outOfOrderBeds: number;
  vacantBeds: number;
  occupancyRate: number;
}

export interface ShelterBreakdown {
  _id: string;
  shelterId: string;
  name: string;
  code?: string | null;
  totalCapacity: number;
  occupied: number;
  outOfOrder: number;
  vacant: number;
  available: number;
  occupancyRate: number;
}

export interface BedStatus {
  bedNumber: string;
  status: string;
}

export interface RoomBreakdown {
  _id: string;
  roomNumber: string;
  floor: number;
  shelterId: string;
  shelterName: string;
  totalBeds: number;
  occupiedBeds: number;
  outOfOrderBeds: number;
  vacantBeds: number;
  beds: BedStatus[];
}

export interface OccupancyTrend {
  month: string;
  occupancyRate: number;
  checkedIn?: number;
}

export interface OccupancyReportData {
  period: string;
  stats: OccupancyStats;
  breakdown: {
    byShelter: ShelterBreakdown[];
    byRoom: RoomBreakdown[];
  };
  trend: OccupancyTrend[];
}

/**
 * Get occupancy report data
 */
export async function getOccupancyReport(period: string = 'month', shelterId?: string): Promise<ApiResponse<OccupancyReportData>> {
  try {
    const response = await axiosInstance.get<{ statusCode: number; message: string; data: OccupancyReportData }>(
      getApiUrl(API_CONFIG.ENDPOINTS.DASHBOARD.OCCUPANCY),
      { params: { period, ...(shelterId ? { shelterId } : {}) } }
    );

    if (response.data.statusCode === 200 && response.data.data) {
      return { data: response.data.data };
    }

    return {
      error: response.data.message || 'No occupancy data received',
    };
  } catch (error) {
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    return {
      error: extractApiErrorMessage(axiosError) || 'Failed to fetch occupancy report',
    };
  }
}

