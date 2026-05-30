import axiosInstance from './interceptor';
import { getApiUrl } from '../config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

export type CompanyRegistrationStatus = 'pending' | 'approved' | 'activated' | 'rejected' | 'deactive';

export interface CompanyRegistrationRequest {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    mobileNumber: string;
    countryCode?: string;
    companyName: string;
    companyAddress: string;
    country: string;
    state: string;
    city: string;
    status: CompanyRegistrationStatus;
    createdAt: string;
    approvedAt?: string;
    activatedAt?: string;
}

export interface CompanyRegisterPayload {
    firstName: string;
    lastName: string;
    email: string;
    mobileNumber: string;
    countryCode?: string;
    companyName: string;
    companyAddress: string;
    country: string;
    state: string;
    city: string;
}

export interface CompanyRegisterVerifyPayload extends CompanyRegisterPayload {
    otp: string;
}

export interface CompanyActivationDetails {
    firstName: string;
    lastName: string;
    email: string;
    mobileNumber: string;
    countryCode?: string;
    companyName: string;
    companyAddress: string;
    country: string;
    state: string;
    city: string;
}

interface ApiWrapper<T> {
    statusCode: number;
    message: string;
    data: T;
}

function unwrap<T>(payload: any): T {
    if (payload?.data !== undefined && payload?.statusCode !== undefined) return payload.data as T;
    return payload as T;
}

/** Activation GET returns fields directly under `data` after the global API wrapper. */
function extractActivationDetails(payload: any): CompanyActivationDetails {
    const unwrapped = unwrap<any>(payload);
    const details =
        unwrapped?.email != null
            ? unwrapped
            : unwrapped?.data?.email != null
                ? unwrapped.data
                : null;
    if (!details?.email) {
        throw new Error('Invalid activation response');
    }
    return details as CompanyActivationDetails;
}

export async function sendCompanyRegistrationOtp(data: CompanyRegisterPayload): Promise<{ message: string; mobileNumber?: string }> {
    try {
        const response = await axiosInstance.post<ApiWrapper<{ message: string; mobileNumber?: string }>>(
            getApiUrl('/auth/company-register/send-otp'),
            data,
            { skipAuth: true },
        );
        const body = unwrap<{ message: string; mobileNumber?: string }>(response.data);
        return { message: body.message || response.data.message || 'OTP sent to your mobile number.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to send OTP'));
    }
}

export async function registerCompanyRequest(data: CompanyRegisterVerifyPayload): Promise<{ message: string }> {
    try {
        const response = await axiosInstance.post<ApiWrapper<{ message: string }>>(
            getApiUrl('/auth/company-register'),
            data,
            { skipAuth: true },
        );
        const body = unwrap<{ message: string; request?: CompanyRegistrationRequest }>(response.data);
        return { message: body.message || response.data.message || 'Registration submitted successfully.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Registration failed'));
    }
}

export async function getCompanyRegistrations(): Promise<CompanyRegistrationRequest[]> {
    try {
        const response = await axiosInstance.get<ApiWrapper<{ data: CompanyRegistrationRequest[]; total: number }>>(
            getApiUrl('/auth/company-registrations'),
        );
        const body = unwrap<{ data: CompanyRegistrationRequest[]; total: number }>(response.data);
        return body.data ?? [];
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to load company registrations'));
    }
}

export async function getCompanyRegistration(id: string): Promise<CompanyRegistrationRequest> {
    try {
        const response = await axiosInstance.get<ApiWrapper<{ data: CompanyRegistrationRequest }>>(
            getApiUrl(`/auth/company-registrations/${id}`),
        );
        const body = unwrap<{ data: CompanyRegistrationRequest }>(response.data);
        return body.data;
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to load registration details'));
    }
}

export async function approveCompanyRegistration(id: string): Promise<{ message: string }> {
    try {
        const response = await axiosInstance.post<ApiWrapper<{ message: string }>>(
            getApiUrl(`/auth/company-registrations/${id}/approve`),
        );
        const body = unwrap<{ message: string }>(response.data);
        return { message: body.message || response.data.message || 'Company approved.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to approve company'));
    }
}

export async function getCompanyActivationDetails(token: string): Promise<CompanyActivationDetails> {
    try {
        const response = await axiosInstance.get(
            getApiUrl(`/auth/company-activation/${encodeURIComponent(token)}`),
            { skipAuth: true },
        );
        return extractActivationDetails(response.data);
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Invalid or expired activation link'));
    }
}

export async function activateCompanyAccount(token: string, password: string): Promise<{ message: string }> {
    try {
        const response = await axiosInstance.post<ApiWrapper<{ message: string }>>(
            getApiUrl(`/auth/company-activation/${encodeURIComponent(token)}`),
            { password },
            { skipAuth: true },
        );
        const body = unwrap<{ message: string }>(response.data);
        return { message: body.message || response.data.message || 'Account activated successfully.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to activate account'));
    }
}

export async function deleteCompanyRegistration(id: string): Promise<{ message: string }> {
    try {
        const response = await axiosInstance.delete<ApiWrapper<{ message: string }>>(
            getApiUrl(`/auth/company-registrations/${id}`),
        );
        const body = unwrap<{ message: string }>(response.data);
        return { message: body.message || response.data.message || 'Registration deleted.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to delete registration'));
    }
}

export async function updateCompanyRegistration(id: string, data: Partial<CompanyRegistrationRequest>): Promise<{ message: string }> {
    try {
        const response = await axiosInstance.patch<ApiWrapper<{ message: string }>>(
            getApiUrl(`/auth/company-registrations/${id}`),
            data,
        );
        const body = unwrap<{ message: string }>(response.data);
        return { message: body.message || response.data.message || 'Registration updated.' };
    } catch (error) {
        throw new Error(extractApiErrorMessage(error, 'Failed to update registration'));
    }
}

