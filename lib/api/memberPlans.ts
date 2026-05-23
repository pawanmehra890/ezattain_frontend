import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface MemberPlanOption {
  id: string;
  name: string;
  description?: string;
  price: number;
  billingInterval: string;
  isPopular?: boolean;
  isActive?: boolean;
  features?: Array<{ featureId: string; label: string; value?: string; included: boolean }>;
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

export async function getCompanySubscription(): Promise<ApiResponse<{
  hasPlan: boolean;
  planId: string | null;
  planName?: string | null;
  status?: string | null;
  startDate?: string | null;
}>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/member-plans/company/subscription'));
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to load subscription') };
  }
}

export async function subscribeToPlan(planId: string): Promise<ApiResponse<{ hasPlan: boolean; planId?: string; planName?: string; message?: string }>> {
  try {
    const response = await axiosInstance.post(getApiUrl('/member-plans/company/subscribe'), { planId });
    const payload = response.data?.data ?? response.data;
    return { data: payload };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to subscribe to plan') };
  }
}
