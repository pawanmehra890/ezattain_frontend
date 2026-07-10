import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';
import { PlanFeature } from '@/types/auth';

export interface MemberPlanOption {
  id: string;
  name: string;
  description?: string;
  price: number;
  monthlyPrice?: number;
  yearlyPrice?: number;
  billingInterval: string;
  isPopular?: boolean;
  isActive?: boolean;
  features?: PlanFeature[];
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

export async function getAvailablePlans(): Promise<ApiResponse<MemberPlanOption[]>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/member-plans/plans/available'));
    const payload = response.data?.data ?? response.data;
    const plans = Array.isArray(payload) ? payload : [];
    return { data: plans };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to load plans') };
  }
}

export interface CompanySubscriptionHistoryItem {
  id: string;
  planId: string;
  planName: string | null;
  price: number | null;
  unitPrice?: number | null;
  clientCount?: number | null;
  totalAmount?: number | null;
  billingInterval: string | null;
  yearCount?: number | null;
  monthCount?: number | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  shelterName: string | null;
  companyName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function getCompanySubscriptionHistory(shelterId?: string): Promise<ApiResponse<CompanySubscriptionHistoryItem[]>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/member-plans/company/subscription/history'), {
      params: shelterId ? { shelterId } : undefined
    });
    const payload = response.data?.data ?? response.data;
    const history = Array.isArray(payload) ? payload : [];
    return { data: history };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to load subscription history') };
  }
}

export async function getCompanySubscription(shelterId?: string): Promise<ApiResponse<{
  hasPlan: boolean;
  planId: string | null;
  planName?: string | null;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  billingInterval?: string | null;
  clientCount?: number | null;
  features?: PlanFeature[];
}>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/member-plans/company/subscription'), {
      params: shelterId ? { shelterId } : undefined
    });
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to load subscription') };
  }
}

export type PlanResourceKey = 'facilities' | 'devices' | 'clients' | 'rooms';

export interface CompanyPlanLimits {
  planId: string | null;
  planName: string | null;
  limits: Record<PlanResourceKey, number | null>;
  usage: Record<PlanResourceKey, number>;
  remaining: Record<PlanResourceKey, number | null>;
}

export async function getCompanyPlanLimits(shelterId?: string): Promise<ApiResponse<CompanyPlanLimits>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/member-plans/company/limits'), {
      params: shelterId ? { shelterId } : undefined
    });
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to load plan limits') };
  }
}

export function canAddPlanResource(
  limits: CompanyPlanLimits | undefined,
  resource: PlanResourceKey,
): boolean {
  if (!limits) return true;
  const max = limits.limits[resource];
  if (max == null) return true;
  return limits.usage[resource] < max;
}

export async function createCheckoutSession(
  planId: string,
  options: { billingInterval: 'monthly' | 'yearly'; clientCount: number; yearCount?: number; monthCount?: number; couponCode?: string },
): Promise<ApiResponse<{
  checkoutUrl: string | null;
  totalAmount: number;
  discountAmount: number;
  payableAmount: number;
}>> {
  try {
    const response = await axiosInstance.post(getApiUrl('/member-plans/company/create-checkout-session'), {
      planId,
      billingInterval: options.billingInterval,
      clientCount: options.clientCount,
      yearCount: options.yearCount,
      monthCount: options.monthCount,
      couponCode: options.couponCode,
    });
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to initialize payment') };
  }
}

export async function subscribeToPlan(
  planId: string | undefined,
  options: {
    billingInterval: 'monthly' | 'yearly';
    clientCount: number;
    shelterId?: string;
    yearCount?: number;
    monthCount?: number;
    couponCode?: string;
    paymentIntentId?: string;
    sessionId?: string;
  },
): Promise<ApiResponse<{
  hasPlan: boolean;
  planId?: string;
  planName?: string;
  message?: string;
  billingInterval?: string;
  clientCount?: number;
  unitPrice?: number;
  totalAmount?: number;
}>> {
  try {
    const response = await axiosInstance.post(getApiUrl('/member-plans/company/subscribe'), {
      // Only include planId if it is a non-empty string
      ...(planId ? { planId } : {}),
      billingInterval: options.billingInterval,
      clientCount: options.clientCount,
      shelterId: options.shelterId,
      yearCount: options.yearCount,
      monthCount: options.monthCount,
      couponCode: options.couponCode,
      paymentIntentId: options.paymentIntentId,
      sessionId: options.sessionId,
    });
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to subscribe to plan') };
  }
}

