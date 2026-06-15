import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface Coupon {
  id: string;
  code: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  maxUses?: number;
  usedCount: number;
  maxUsesPerUser?: number;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCouponRequest {
  code: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  maxUses?: number;
  maxUsesPerUser?: number;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export interface UpdateCouponRequest {
  code?: string;
  description?: string;
  discountType?: 'percentage' | 'flat';
  discountValue?: number;
  maxUses?: number;
  maxUsesPerUser?: number;
  minOrderAmount?: number;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export interface ValidateCouponRequest {
  code: string;
  orderAmount: number;
}

export interface UseCouponRequest {
  code: string;
  orderAmount: number;
  orderId: string;
}

export interface ValidateCouponResponse {
  coupon: {
    id: string;
    code: string;
    discountType: 'percentage' | 'flat';
    discountValue: string | number;
    maxUses?: number;
    usedCount: number;
    maxUsesPerUser?: number;
    minOrderAmount?: string | number;
  };
  discountAmount: number;
  payableAmount: number;
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

/**
 * Normalise backend uuid properties if needed
 */
function normaliseCoupon(raw: any): Coupon {
  return {
    ...raw,
    discountValue: parseFloat(raw.discountValue) || 0,
    minOrderAmount: raw.minOrderAmount ? parseFloat(raw.minOrderAmount) : undefined,
  };
}

/**
 * Get all coupons
 */
export async function getCoupons(params?: { companyId?: string }): Promise<ApiResponse<{ data: Coupon[] }>> {
  try {
    const response = await axiosInstance.get<any>(getApiUrl('/coupons'), { params });
    const raw: any[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.data)
        ? response.data.data
        : response.data?.data
          ? [response.data.data]
          : [];
    const coupons = raw.map(normaliseCoupon);
    return {
      data: { data: coupons },
      message: 'Coupons retrieved successfully',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get coupons'),
    };
  }
}

/**
 * Get coupon details by ID
 */
export async function getCouponById(id: string): Promise<ApiResponse<Coupon>> {
  try {
    const response = await axiosInstance.get<any>(getApiUrl(`/coupons/${id}`));
    const raw = response.data?.data || response.data;
    if (raw) {
      return { data: normaliseCoupon(raw), message: 'Coupon retrieved successfully' };
    }
    return { error: 'Failed to retrieve coupon details' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get coupon details'),
    };
  }
}

/**
 * Create a new coupon
 */
export async function createCoupon(coupon: CreateCouponRequest): Promise<ApiResponse<Coupon>> {
  try {
    const response = await axiosInstance.post<any>(getApiUrl('/coupons'), coupon);
    const raw = response.data?.data || response.data;
    if (raw) {
      return { data: normaliseCoupon(raw), message: 'Coupon created successfully' };
    }
    return { error: 'Failed to create coupon' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create coupon'),
    };
  }
}

/**
 * Update a coupon by ID
 */
export async function updateCoupon(id: string, coupon: UpdateCouponRequest): Promise<ApiResponse<Coupon>> {
  try {
    const response = await axiosInstance.put<any>(getApiUrl(`/coupons/${id}`), coupon);
    const raw = response.data?.data || response.data;
    if (raw) {
      return { data: normaliseCoupon(raw), message: 'Coupon updated successfully' };
    }
    return { error: 'Failed to update coupon' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update coupon'),
    };
  }
}

/**
 * Delete a coupon (soft delete)
 */
export async function deleteCoupon(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<any>(getApiUrl(`/coupons/${id}`));
    const data = response.data;
    const message = data?.message || data?.data?.message || 'Coupon deleted successfully';
    return { data: { success: true, message } };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete coupon'),
    };
  }
}

/**
 * Validate a coupon (check eligibility & calculate discount)
 */
export async function validateCoupon(req: ValidateCouponRequest): Promise<ApiResponse<ValidateCouponResponse>> {
  try {
    const response = await axiosInstance.post<any>(getApiUrl('/coupons/validate'), req);
    const raw = response.data?.data || response.data;
    if (raw) {
      return { data: raw, message: 'Coupon validated successfully' };
    }
    return { error: 'Failed to validate coupon' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to validate coupon'),
    };
  }
}

/**
 * Use a coupon (increment used count & log usage record)
 */
export async function useCoupon(req: UseCouponRequest): Promise<ApiResponse<any>> {
  try {
    const response = await axiosInstance.post<any>(getApiUrl('/coupons/use'), req);
    const raw = response.data?.data || response.data;
    return { data: raw, message: 'Coupon applied successfully' };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to apply coupon'),
    };
  }
}
