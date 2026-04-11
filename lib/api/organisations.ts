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
 * Extract a single organisation from any response shape the backend may return.
 * Backend controllers return the raw TypeORM entity (no statusCode envelope).
 */
function extractOrganisation(responseData: any): Organisation | undefined {
  if (!responseData) return undefined;
  // Enveloped: { statusCode, data: { id, name, ... } }
  if (responseData.statusCode && responseData.data) return normaliseOrganisation(responseData.data);
  // Raw entity: { id, name, ... }
  if (responseData.id || responseData._id) return normaliseOrganisation(responseData);
  return undefined;
}

/**
 * Get all organisations
 */
export async function getOrganisations(): Promise<ApiResponse<{ data: Organisation[] }>> {
  try {
    const response = await axiosInstance.get<any>(getApiUrl('/organisations'));

    // Backend returns a plain array directly (no statusCode envelope)
    const raw: any[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.data)
        ? response.data.data
        : response.data?.data
          ? [response.data.data]
          : [];

    const organisations = raw.map(normaliseOrganisation);
    return {
      data: { data: organisations },
      message: 'Organisations retrieved successfully',
    };
  } catch (error) {
    return {
      error: extractApiErrorMessage(error, 'Failed to get organisations'),
    };
  }
}

/**
 * Create organisation
 * Backend returns raw saved entity (no statusCode envelope).
 */
export async function createOrganisation(
  organisation: CreateOrganisationRequest
): Promise<ApiResponse<Organisation>> {
  try {
    const response = await axiosInstance.post<any>(getApiUrl('/organisations'), organisation);
    const org = extractOrganisation(response.data);
    if (org) {
      return { data: org, message: 'Organisation created successfully' };
    }
    return { error: response.data?.message || response.data?.error || 'Failed to create organisation' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to create organisation') };
  }
}

/**
 * Update organisation
 * Backend returns raw saved entity (no statusCode envelope).
 */
export async function updateOrganisation(
  id: string,
  organisation: UpdateOrganisationRequest
): Promise<ApiResponse<Organisation>> {
  try {
    const response = await axiosInstance.patch<any>(getApiUrl(`/organisations/${id}`), organisation);
    const org = extractOrganisation(response.data);
    if (org) {
      return { data: org, message: 'Organisation updated successfully' };
    }
    return { error: response.data?.message || response.data?.error || 'Failed to update organisation' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to update organisation') };
  }
}

/**
 * Upload organisation logo
 * Backend (LogoService.uploadOrganisationLogo) returns { logo: string, message: string } directly.
 */
export async function uploadOrganisationLogo(
  file: string,
  organisationId: string
): Promise<ApiResponse<{ logo: string }>> {
  try {
    const response = await axiosInstance.post<any>(
      getApiUrl(`/organisations/${organisationId}/logo`),
      { file },
    );
    const data = response.data;
    // Raw: { logo: '...', message: '...' }
    if (data?.logo) {
      return { data: { logo: data.logo }, message: data.message || 'Organisation logo uploaded successfully' };
    }
    // Enveloped: { statusCode, data: { logo, message } }
    if (data?.data?.logo) {
      return { data: { logo: data.data.logo }, message: data.data.message || 'Organisation logo uploaded successfully' };
    }
    return { error: data?.message || data?.error || 'Failed to upload organisation logo' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to upload organisation logo') };
  }
}

/**
 * Delete organisation
 * Backend returns { message: string } directly.
 */
export async function deleteOrganisation(id: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
  try {
    const response = await axiosInstance.delete<any>(getApiUrl(`/organisations/${id}`));
    const data = response.data;
    // Success if HTTP 2xx (axios doesn't throw) and response has a message or is empty
    const message = data?.message || data?.data?.message || 'Organisation deleted successfully';
    return { data: { success: true, message } };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to delete organisation') };
  }
}
