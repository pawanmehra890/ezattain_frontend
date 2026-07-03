import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '@/lib/config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';
import type { LoginUser } from '@/types/auth';

export interface RequestOTPRequest {
    email: string;
}

export interface RequestOTPResponse {
    message: string;
    email: string;
    expiresIn: string;
    emailSent: boolean;
}

export interface VerifyOTPRequest {
    email: string;
    otp: string;
}

export interface VerifyOTPResponse {
    message: string;
    email: string;
    role: string;
}

export interface ResetPasswordRequest {
    email: string;
    password: string;
}

export interface ResetPasswordResponse {
    message: string;
    email?: string;
}

// Login with OTP (e.g. when logging in from shelter)
export interface VerifyLoginOTPRequest {
    email: string;
    otp: string;
    role: string;
}

export interface RequestLoginOTPRequest {
    email: string;
    password: string;
}

export interface CompanyLoginRequest {
    loginMethod: 'email' | 'mobile';
    email?: string;
    mobileNumber?: string;
    countryCode?: string;
    password: string;
}
export interface RequestLoginOTPResponse {
    message?: string;
    email?: string;
    emailSent?: boolean;
    role?: string;
    channel?: 'email' | 'sms';
    mobileNumber?: string;
    countryCode?: string;
    expiresIn?: string;
    // When MFA is disabled, backend returns token directly
    mfaEnabled?: boolean;
    access_token?: string;
    user?: any;
}

interface LoginOTPResponseData {
    access_token: string;
    user: LoginUser & {
        userId?: string;
        logo?: string;
        profileLogo?: string;
        profilePicture?: string;
    };
}

interface ApiResponseWrapper<T> {
    statusCode: number;
    message: string;
    data: T;
}

export async function requestOTP(data: RequestOTPRequest): Promise<RequestOTPResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<RequestOTPResponse>>(
            getApiUrl(API_CONFIG.ENDPOINTS.AUTH.FORGOT_PASSWORD_REQUEST_OTP),
            data,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to send OTP');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to send OTP');
        throw new Error(errorMessage);
    }
}

export async function verifyOTP(data: VerifyOTPRequest): Promise<VerifyOTPResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<VerifyOTPResponse>>(
            getApiUrl(API_CONFIG.ENDPOINTS.AUTH.FORGOT_PASSWORD_VERIFY_OTP),
            data,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to verify OTP');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to verify OTP');
        throw new Error(errorMessage);
    }
}

export async function resetPassword(data: ResetPasswordRequest): Promise<ResetPasswordResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<ResetPasswordResponse>>(
            getApiUrl(API_CONFIG.ENDPOINTS.AUTH.FORGOT_PASSWORD_RESET),
            data,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to reset password');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to reset password');
        throw new Error(errorMessage);
    }
}

export async function requestCompanyLoginOTP(data: CompanyLoginRequest): Promise<RequestLoginOTPResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<RequestLoginOTPResponse>>(
            getApiUrl('/auth/company/login'),
            data,
            { skipAuth: true },
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to send OTP');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to send OTP');
        throw new Error(errorMessage);
    }
}

export async function requestLoginOTP(data: RequestLoginOTPRequest): Promise<RequestLoginOTPResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<RequestLoginOTPResponse>>(
            getApiUrl(API_CONFIG.ENDPOINTS.AUTH.LOGIN_REQUEST_OTP),
            data,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to send OTP');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to send OTP');
        throw new Error(errorMessage);
    }
}

export async function verifyLoginOTP(data: VerifyLoginOTPRequest): Promise<LoginOTPResponseData> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<LoginOTPResponseData>>(
            getApiUrl(API_CONFIG.ENDPOINTS.AUTH.LOGIN_VERIFY_OTP),
            data,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }

        throw new Error(response.data.message || 'Failed to verify OTP');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to verify OTP');
        throw new Error(errorMessage);
    }
}

export interface MfaStatusResponse {
    mfaEnabled: boolean;
}

export async function getMfaStatus(): Promise<MfaStatusResponse> {
    try {
        const response = await axiosInstance.get<ApiResponseWrapper<MfaStatusResponse>>(
            getApiUrl('/auth/mfa')
        );
        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }
        throw new Error(response.data.message || 'Failed to get MFA status');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to get MFA status');
        throw new Error(errorMessage);
    }
}

export async function updateMfaStatus(mfaEnabled: boolean): Promise<{ mfaEnabled: boolean; message: string }> {
    try {
        const response = await axiosInstance.patch<ApiResponseWrapper<{ mfaEnabled: boolean; message: string }>>(
            getApiUrl('/auth/mfa'),
            { mfaEnabled }
        );
        if (response.data.statusCode === 200 && response.data.data) {
            return response.data.data;
        }
        throw new Error(response.data.message || 'Failed to update MFA status');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Failed to update MFA status');
        throw new Error(errorMessage);
    }
}

// ─── Company Signup ───────────────────────────────────────────────────────────

export interface SignupRequest {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    mobileNumber: string;
    role: 'company';
}

export interface SignupResponse {
    message: string;
    email?: string;
}

export async function signupCompany(data: Omit<SignupRequest, 'role'>): Promise<SignupResponse> {
    try {
        const response = await axiosInstance.post<ApiResponseWrapper<SignupResponse>>(
            getApiUrl('/auth/signup'),
            { ...data, role: 'company' } satisfies SignupRequest,
            { skipAuth: true }
        );

        if (response.data.statusCode === 200 || response.data.statusCode === 201) {
            return response.data.data ?? { message: response.data.message };
        }

        throw new Error(response.data.message || 'Signup failed');
    } catch (error) {
        const errorMessage = extractApiErrorMessage(error, 'Signup failed');
        throw new Error(errorMessage);
    }
}
