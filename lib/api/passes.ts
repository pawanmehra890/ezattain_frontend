import { API_CONFIG, getApiUrl } from '@/lib/config';
import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface CreatePassRequest {
  enrollId: number;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm e.g. 09:00
  endDate: string;   // YYYY-MM-DD
  endTime: string;   // HH:mm e.g. 10:00
}

export interface CreatePassResponse {
  _id?: string;
  clientId?: string;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  message?: string;
}

/** Pass as returned by GET /passes/client/:enrollId */
export interface PassRecord {
  id?: string;   // PostgreSQL/TypeORM primary key
  _id?: string;  // legacy alias (may still appear in some responses)
  clientId: { fullName?: string; email?: string; phone?: string } | string;
  shelterId: { name?: string; code?: string } | string;
  startDate: string; // UTC ISO datetime (full date+time stored in UTC)
  endDate: string;   // UTC ISO datetime (full date+time stored in UTC)
  // Legacy fields — present on old records only, ignored for display
  startTime?: string;
  endTime?: string;
  timezone?: string;
  createdAt?: string;
  isExpired: boolean;
}


export async function createPass(
  data: CreatePassRequest
): Promise<{ data?: CreatePassResponse; error?: string }> {
  try {
    const response = await axiosInstance.post<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.PASSES.BASE),
      data
    );
    const body = response.data;

    // Backend returns HTTP 201 with the pass object directly (no wrapper)
    // Guard: if it looks like an error wrapper, surface the message
    if (body?.statusCode && body.statusCode >= 400) {
      return { error: body.message || 'Failed to create pass' };
    }

    // Success: body IS the created pass (may be nested under .data for some response shapes)
    const pass = body?.data ?? body;
    if (pass?._id || pass?.startDate) {
      return { data: pass as CreatePassResponse };
    }

    return { error: body?.message || 'Failed to create pass' };
  } catch (error) {
    const message = extractApiErrorMessage(error, 'Failed to create pass');
    return { error: message };
  }
}

export async function getPassesByClient(
  enrollId: string | number
): Promise<{ data?: PassRecord[]; error?: string }> {
  try {
    const response = await axiosInstance.get<any>(
      getApiUrl(API_CONFIG.ENDPOINTS.PASSES.BY_CLIENT(String(enrollId)))
    );
    const body = response.data;

    // Backend returns the array directly, or wrapped under .data
    if (body?.statusCode && body.statusCode >= 400) {
      return { error: body.message || 'Failed to fetch passes' };
    }

    const raw = body?.data ?? body;
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    return { data: list as PassRecord[] };
  } catch (error) {
    const message = extractApiErrorMessage(error, 'Failed to fetch passes');
    return { error: message };
  }
}
