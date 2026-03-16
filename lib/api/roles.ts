import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface PagePermission {
  add: boolean;
  view: boolean;
  edit: boolean;
  delete: boolean;
}

export interface RolePermissions {
  [pageKey: string]: PagePermission;
}

export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions: RolePermissions;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleRequest {
  name: string;
  description?: string;
  permissions: RolePermissions;
}

export interface UpdateRoleRequest {
  name?: string;
  description?: string;
  permissions?: RolePermissions;
  isActive?: boolean;
}

export async function getRoles(): Promise<Role[]> {
  try {
    const res = await axiosInstance.get('/roles');
    // Unwrap any { data: [...] } envelope; fall back to raw value
    const payload = res.data;
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function getRoleById(id: string): Promise<Role> {
  try {
    const res = await axiosInstance.get(`/roles/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function createRole(data: CreateRoleRequest): Promise<Role> {
  try {
    const res = await axiosInstance.post('/roles', data);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function updateRole(id: string, data: UpdateRoleRequest): Promise<Role> {
  try {
    const res = await axiosInstance.patch(`/roles/${id}`, data);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function deleteRole(id: string): Promise<{ message: string }> {
  try {
    const res = await axiosInstance.delete(`/roles/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}
