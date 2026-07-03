import { AxiosError } from 'axios';

export interface ApiErrorResponse {
    statusCode?: number;
    message?: string;
    error?: string;
    timestamp?: string;
    path?: string;
    method?: string;
}

/**
 * Extract error message from API error response
 * Handles rate limiting, API errors, and other error formats
 */
export function extractApiErrorMessage(
    error: unknown,
    defaultMessage: string = 'An error occurred'
): string {
    const axiosError = error as AxiosError<ApiErrorResponse>;

    // Check if it's a rate limiting error
    if (
        axiosError.response?.data?.statusCode === 400 &&
        axiosError.response?.data?.message === 'Too many requests'
    ) {
        return axiosError.response.data.error || 'The API server is rate limiting requests. Please try again later.';
    }

    // Check for API error with specific error message
    if (
        axiosError.response?.data?.statusCode === 400 &&
        axiosError.response?.data?.message === 'API error'
    ) {
        return axiosError.response.data.error || 'API error occurred';
    }

    // For 400 errors, prioritize error field over message field for more specific error messages
    if (axiosError.response?.status === 400 || axiosError.response?.data?.statusCode === 400) {
        return (
            axiosError.response?.data?.error ||
            axiosError.response?.data?.message ||
            axiosError.message ||
            defaultMessage
        );
    }

    // For 409 Conflict and other non-400 errors, prefer the descriptive message
    // over the generic HTTP error name (e.g. "Conflict", "Not Found")
    const httpErrorNames = ['Conflict', 'Not Found', 'Forbidden', 'Unauthorized', 'Bad Request', 'Internal Server Error'];
    const errorField = axiosError.response?.data?.error;
    const messageField = axiosError.response?.data?.message;

    if (errorField && httpErrorNames.includes(errorField) && messageField) {
        return messageField;
    }

    return (
        errorField ||
        messageField ||
        axiosError.message ||
        defaultMessage
    );
}

/**
 * Check if error is a rate limiting error
 */
export function isRateLimitError(error: unknown): boolean {
    const axiosError = error as AxiosError<ApiErrorResponse>;
    return (
        axiosError.response?.data?.statusCode === 400 &&
        axiosError.response?.data?.error === 'Too many requests'
    );
}

/**
 * Check if error is an API error (400 with "API error" message)
 */
export function isApiError(error: unknown): boolean {
    const axiosError = error as AxiosError<ApiErrorResponse>;
    return (
        axiosError.response?.data?.statusCode === 400 &&
        axiosError.response?.data?.message === 'API error'
    );
}

