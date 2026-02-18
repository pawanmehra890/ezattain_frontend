/**
 * Role-based permissions utility
 * Centralized permission checks for the application
 */

import { AuthUser } from '@/types/auth';

export type UserRole = 'admin' | 'facility' | 'staff';

export interface Permissions {
  // Employee permissions
  canAddEmployee: boolean;
  canViewEmployees: boolean;
  canUpdateEmployeePassword: boolean; // Update employee password (admin only)
  canUpdateEmployee: boolean; // Update employee full details (facility and admin)
  canDeleteEmployee: boolean; // Delete employee (facility and admin)

  // Client permissions
  canAddClient: boolean;
  canUploadClientExcel: boolean;
  canViewClients: boolean;

  // Facility permissions
  canManageFacilities: boolean;

  // Device permissions
  canAddDevice: boolean;
  canViewDevices: boolean;
  canManageDevices: boolean; // Edit, delete, check status, etc.
  canUpdateDevice: boolean; // Update device details (admin only)

  // Department permissions
  canManageDepartments: boolean;

  // Check-in/Check-out permissions
  canCheckInOut: boolean;
  canViewClockList: boolean;

  // Room & Bed permissions
  canAddRoom: boolean;
  canViewRooms: boolean;
  canManageRooms: boolean; // Edit, delete, assign beds, etc.
}

/**
 * Get permissions based on user role
 */
export function getPermissions(user: AuthUser | null): Permissions {
  const role = user?.role as UserRole | undefined;

  return {
    // Employee permissions
    canAddEmployee: role === 'facility', // Only facility can add employees
    canViewEmployees: role === 'admin' || role === 'facility' || role === 'staff',
    canUpdateEmployeePassword: role === 'admin', // Only admin can update employee passwords
    canUpdateEmployee: role === 'admin' || role === 'facility', // Admin and facility can update employees
    canDeleteEmployee: role === 'admin' || role === 'facility', // Admin and facility can delete employees

    // Client permissions
    canAddClient: role === 'staff' || role === 'facility', // Staff and facility can add clients
    canUploadClientExcel: role === 'staff', // Only staff can upload Excel
    canViewClients: role === 'admin' || role === 'facility' || role === 'staff',

    // Facility permissions
    canManageFacilities: role === 'admin', // Only admin can manage facilities

    // Device permissions
    canAddDevice: role === 'facility', // Only facility can add devices
    canViewDevices: role === 'admin' || role === 'facility' || role === 'staff', // All can view devices
    canManageDevices: role === 'facility', // Only facility can manage devices (check status, edit, delete, etc.)
    canUpdateDevice: role === 'admin', // Only admin can update device details

    // Department permissions
    canManageDepartments: role === 'admin', // Only admin can manage departments

    // Check-in/Check-out permissions
    canCheckInOut: role === 'staff' || role === 'facility', // Staff and facility can check-in/out
    canViewClockList: role === 'admin' || role === 'facility' || role === 'staff', // All can view clock list

    // Room & Bed permissions
    canAddRoom: role === 'facility' || role === 'staff', // Facility and staff can add rooms
    canViewRooms: role === 'admin' || role === 'facility' || role === 'staff', // All can view rooms
    canManageRooms: role === 'facility' || role === 'staff', // Facility and staff can manage (edit, delete, assign) rooms
  };
}

/**
 * Hook to get permissions (for use in components)
 */
export function usePermissions(user: AuthUser | null): Permissions {
  return getPermissions(user);
}

