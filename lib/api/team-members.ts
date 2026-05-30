import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface TeamMember {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  customRole?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTeamMemberRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  customRole?: string;
}

export interface UpdateTeamMemberRequest {
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  customRole?: string;
  isActive?: boolean;
  password?: string;
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  try {
    const res = await axiosInstance.get('/auth/team-members');
    const d = res.data;
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.data)) return d.data;
    return [];
  } catch (err) { throw new Error(extractApiErrorMessage(err)); }
}

export async function createTeamMember(data: CreateTeamMemberRequest): Promise<TeamMember> {
  try {
    const res = await axiosInstance.post('/auth/team-members', data);
    return res.data;
  } catch (err) { throw new Error(extractApiErrorMessage(err)); }
}

export async function updateTeamMember(id: string, data: UpdateTeamMemberRequest): Promise<TeamMember> {
  try {
    const res = await axiosInstance.patch(`/auth/team-members/${id}`, data);
    return res.data;
  } catch (err) { throw new Error(extractApiErrorMessage(err)); }
}

export async function deleteTeamMember(id: string): Promise<{ message: string }> {
  try {
    const res = await axiosInstance.delete(`/auth/team-members/${id}`);
    return res.data;
  } catch (err) { throw new Error(extractApiErrorMessage(err)); }
}
