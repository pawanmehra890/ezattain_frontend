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
 * Get facility logo
 */
export async function getFacilityLogo(facilityId?: string): Promise<ApiResponse<LogoResponse & { organisationLogo?: string; organisationName?: string }>> {
  try {
    const endpoint = API_CONFIG.ENDPOINTS.LOGOS.SHELTER(facilityId);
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
      error: response.data.error || response.data.message || 'Failed to get facility logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get facility logo'),
    };
  }
}

/**
 * Upload facility logo
 */
export async function uploadFacilityLogo(file: string, facilityId?: string): Promise<ApiResponse<LogoResponse>> {
  try {
    const endpoint = API_CONFIG.ENDPOINTS.LOGOS.SHELTER(facilityId);
    const response = await axiosInstance.post<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: LogoResponse;
    }>(getApiUrl(endpoint), {
      file,
    });

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Logo uploaded successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to upload facility logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload facility logo'),
    };
  }
}

/**
 * Get all logos (admin only)
 */
export interface AllLogosResponse {
  admin?: LogoResponse;
  facility?: LogoResponse;
  adminLogo?: string; // Direct admin logo URL from API
  facilityLogo?: string | null; // Direct facility logo URL from API
}

export async function getAllLogos(): Promise<ApiResponse<AllLogosResponse>> {
  try {
    const response = await axiosInstance.get<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: AllLogosResponse | {
        adminLogo?: string;
        facilityLogo?: string | null;
      };
    }>(getApiUrl(API_CONFIG.ENDPOINTS.LOGOS.ALL));

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      // Handle both response formats:
      // 1. { data: { admin: { logo: "..." }, facility: { logo: "..." } } }
      // 2. { data: { adminLogo: "...", facilityLogo: null } }
      const responseData = response.data.data;
      if (responseData) {
        // Check if it's the new format with adminLogo/facilityLogo directly
        if ('adminLogo' in responseData || 'facilityLogo' in responseData) {
          return {
            data: {
              adminLogo: responseData.adminLogo,
              facilityLogo: responseData.facilityLogo || null,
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
