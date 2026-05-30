import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface LogoResponse {
  file?: string; // base64 encoded image (data:image/png;base64,...)
  logo?: string; // URL to logo image (e.g., Cloudinary URL)
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

/** True when value is a newly cropped base64 image — not an existing CDN/blob URL. */
export function isBase64ImageData(value: string | null | undefined): boolean {
  if (!value?.trim()) return false;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('blob:')) return false;
  if (!trimmed.startsWith('data:image/') || !trimmed.includes(';base64,')) return false;
  const base64Part = trimmed.split(';base64,')[1];
  return Boolean(base64Part && base64Part.length > 32);
}

/**
 * Get admin logo
 */
export async function getAdminLogo(): Promise<ApiResponse<LogoResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: {
        logo?: string;
        file?: string;
      };
      file?: string;
    }>(getApiUrl(API_CONFIG.ENDPOINTS.LOGOS.ADMIN));

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const logoData = response.data.data;
      return {
        data: {
          logo: logoData?.logo,
          file: logoData?.file || response.data.file || '',
        },
        message: response.data.message || 'Logo retrieved successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to get admin logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get admin logo'),
    };
  }
}

/**
 * Upload admin logo
 */
export async function uploadAdminLogo(file: string): Promise<ApiResponse<LogoResponse>> {
  try {
    const response = await axiosInstance.post<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: LogoResponse;
    }>(getApiUrl(API_CONFIG.ENDPOINTS.LOGOS.ADMIN), {
      file,
    });

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Logo uploaded successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to upload admin logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload admin logo'),
    };
  }
}

/**
 * Get shelter logo
 */
export async function getShelterLogo(shelterId?: string): Promise<ApiResponse<LogoResponse & { organisationLogo?: string; organisationName?: string }>> {
  try {
    const endpoint = API_CONFIG.ENDPOINTS.LOGOS.SHELTER(shelterId);
    const response = await axiosInstance.get<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: {
        logo?: string;
        file?: string;
        organisationLogo?: string;
        organisationName?: string;
      };
      file?: string;
      logo?: string;
      organisationLogo?: string;
      organisationName?: string;
    }>(getApiUrl(endpoint));

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const logoData = response.data.data;
      // Handle both response formats: data.logo/data.organisationLogo/data.organisationName or direct
      return {
        data: {
          logo: logoData?.logo || response.data.logo,
          file: logoData?.file || response.data.file || '',
          organisationLogo: logoData?.organisationLogo || response.data.organisationLogo,
          organisationName: logoData?.organisationName || (response.data as any).organisationName,
        },
        message: response.data.message || 'Logo retrieved successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to get shelter logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get shelter logo'),
    };
  }
}

/**
 * Upload shelter logo
 */
export async function uploadShelterLogo(file: string, shelterId?: string): Promise<ApiResponse<LogoResponse>> {
  // Only upload newly cropped images — skip existing CDN URLs (preview-only on edit)
  if (!isBase64ImageData(file)) {
    return { message: 'No logo change' };
  }

  try {
    const endpoint = API_CONFIG.ENDPOINTS.LOGOS.SHELTER(shelterId);
    const response = await axiosInstance.post<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: LogoResponse;
      logo?: string;
    }>(getApiUrl(endpoint), {
      file,
    });

    const body = response.data;
    if (body.statusCode === 200 || body.statusCode === 201) {
      return {
        data: body.data,
        message: body.message || 'Logo uploaded successfully',
      };
    }

    if (body.logo) {
      return {
        data: { logo: body.logo },
        message: body.message || 'Logo uploaded successfully',
      };
    }

    if (body.data?.logo) {
      return {
        data: body.data,
        message: body.message || 'Logo uploaded successfully',
      };
    }

    return {
      error: body.error || body.message || 'Failed to upload shelter logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload shelter logo'),
    };
  }
}

/**
 * Get all logos (admin only)
 */
export interface AllLogosResponse {
  admin?: LogoResponse;
  shelter?: LogoResponse;
  adminLogo?: string; // Direct admin logo URL from API
  shelterLogo?: string | null; // Direct shelter logo URL from API
}

export async function getAllLogos(): Promise<ApiResponse<AllLogosResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: AllLogosResponse | {
        adminLogo?: string;
        shelterLogo?: string | null;
      };
    }>(getApiUrl(API_CONFIG.ENDPOINTS.LOGOS.ALL));

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      // Handle both response formats:
      // 1. { data: { admin: { logo: "..." }, shelter: { logo: "..." } } }
      // 2. { data: { adminLogo: "...", shelterLogo: null } }
      const responseData = response.data.data;
      if (responseData) {
        // Check if it's the new format with adminLogo/shelterLogo directly
        if ('adminLogo' in responseData || 'shelterLogo' in responseData) {
          return {
            data: {
              adminLogo: responseData.adminLogo,
              shelterLogo: responseData.shelterLogo || null,
            },
            message: response.data.message || 'Logos retrieved successfully',
          };
        }
        // Otherwise, use the old format
        return {
          data: responseData as AllLogosResponse,
          message: response.data.message || 'Logos retrieved successfully',
        };
      }
    }

    return {
      error: response.data.error || response.data.message || 'Failed to get logos',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get logos'),
    };
  }
}
