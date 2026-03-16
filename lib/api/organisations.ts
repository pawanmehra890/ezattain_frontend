import axiosInstance from './interceptor';
import { API_CONFIG, getApiUrl } from '../config';
import { extractApiErrorMessage } from './errorHandler';

export interface Organisation {
  _id: string;
  id?: string; // Backend (TypeORM/PostgreSQL) returns 'id'; normalised to '_id' at API layer
  name: string;
  country?: string;
  state?: string;
  logo?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Normalise backend `id` → `_id` so all consumers work unchanged */
function normaliseOrganisation(raw: any): Organisation {
  return { ...raw, _id: raw._id || raw.id };
}

export interface CreateOrganisationRequest {
  name: string;
  country?: string;
  state?: string;
  logo?: string;
  isActive?: boolean;
}

export interface UpdateOrganisationRequest {
  name?: string;
  country?: string;
  state?: string;
  logo?: string;
  isActive?: boolean;
}

export interface ApiResponse<T> {
  data?: T;
  message?: string;
  error?: string;
}

/**
 * Get all organisations
 */
export async function getOrganisations(): Promise<ApiResponse<{ data: Organisation[] }>> {
  try {
    const response = await axiosInstance.get<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: Organisation | Organisation[];
    }>(getApiUrl('/organisations'));

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      const data = response.data.data;
      const raw = Array.isArray(data) ? data : (data ? [data] : []);
      const organisations = raw.map(normaliseOrganisation);
      return {
        data: { data: organisations },
        message: response.data.message || 'Organisations retrieved successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to get organisations',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get organisations'),
    };
  }
}

/**
 * Create organisation
 */
export async function createOrganisation(
  organisation: CreateOrganisationRequest
): Promise<ApiResponse<Organisation>> {
  try {
    const response = await axiosInstance.post<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: Organisation;
    }>(getApiUrl('/organisations'), organisation);

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data ? normaliseOrganisation(response.data.data) : undefined,
        message: response.data.message || 'Organisation created successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to create organisation',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to create organisation'),
    };
  }
}

/**
 * Update organisation
 */
export async function updateOrganisation(
  id: string,
  organisation: UpdateOrganisationRequest
): Promise<ApiResponse<Organisation>> {
  try {
    const response = await axiosInstance.patch<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: Organisation;
    }>(getApiUrl(`/organisations/${id}`), organisation);

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data ? normaliseOrganisation(response.data.data) : undefined,
        message: response.data.message || 'Organisation updated successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to update organisation',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to update organisation'),
    };
  }
}

/**
 * Upload organisation logo
 */
export async function uploadOrganisationLogo(
  file: string,
  organisationId: string
): Promise<ApiResponse<{ logo: string }>> {
  try {
    const response = await axiosInstance.post<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: { logo: string };
    }>(getApiUrl(`/organisations/${organisationId}/logo`), {
      file,
    });

    if (response.data.statusCode === 200 || response.data.statusCode === 201) {
      return {
        data: response.data.data,
        message: response.data.message || 'Organisation logo uploaded successfully',
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to upload organisation logo',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to upload organisation logo'),
    };
  }
}

/**
 * Delete organisation
 */
export async function deleteOrganisation(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<{
      statusCode?: number;
      message?: string;
      error?: string;
      data?: Organisation;
    }>(getApiUrl(`/organisations/${id}`));

    if (response.data.statusCode === 200 || response.data.statusCode === 201 || response.data.statusCode === 204) {
      return {
        data: {
          success: true,
          message: response.data.message || 'Organisation deleted successfully',
        },
      };
    }

    return {
      error: response.data.error || response.data.message || 'Failed to delete organisation',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to delete organisation'),
    };
  }
}
