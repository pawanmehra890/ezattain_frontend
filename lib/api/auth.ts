import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '@/lib/config';
import type { AxiosError } from 'axios';
import { extractApiErrorMessage } from './errorHandler';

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

// Login with OTP (e.g. when logging in from facility)
export interface VerifyLoginOTPRequest {
    email: string;
    otp: string;
    role: string;
}

export interface RequestLoginOTPRequest {
    email: string;
    password: string;
}
export interface RequestLoginOTPResponse {
    message?: string;
    email?: string;
    emailSent?: boolean;
    role?: string;
}

interface LoginOTPResponseData {
    access_token: string;
    user: {
        email: string;
        role: string;
        facilityCode?: string;
        facilityId?: string;
        facilityName?: string;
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
