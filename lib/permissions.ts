/**
 * Role-based permissions utility
 * Centralized permission checks for the application
 */

import { AuthUser } from '@/types/auth';

export type UserRole = 'admin' | 'shelter' | 'staff';

export interface Permissions {
  // Employee permissions
  canAddEmployee: boolean;
  canViewEmployees: boolean;
  canUpdateEmployeePassword: boolean; // Update employee password (admin only)
  canUpdateEmployee: boolean; // Update employee full details (shelter and admin)
  canDeleteEmployee: boolean; // Delete employee (shelter and admin)
  
  // Client permissions
  canAddClient: boolean;
  canUploadClientExcel: boolean;
  canViewClients: boolean;
  
  // Shelter permissions
  canManageShelters: boolean;
  
    // Machine permissions
    canAddMachine: boolean;
    canViewMachines: boolean;
    canManageMachines: boolean; // Edit, delete, check status, etc.
    canUpdateMachine: boolean; // Update machine details (admin only)
  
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
    canAddEmployee: role === 'shelter', // Only shelter can add employees
    canViewEmployees: role === 'admin' || role === 'shelter' || role === 'staff',
    canUpdateEmployeePassword: role === 'admin', // Only admin can update employee passwords
    canUpdateEmployee: role === 'admin' || role === 'shelter', // Admin and shelter can update employees
    canDeleteEmployee: role === 'admin' || role === 'shelter', // Admin and shelter can delete employees
    
    // Client permissions
    canAddClient: role === 'staff', // Only staff can add clients
    canUploadClientExcel: role === 'staff', // Only staff can upload Excel
    canViewClients: role === 'admin' || role === 'shelter' || role === 'staff',
    
    // Shelter permissions
    canManageShelters: role === 'admin', // Only admin can manage shelters
    
    // Machine permissions
    canAddMachine: role === 'shelter', // Only shelter can add machines
    canViewMachines: role === 'admin' || role === 'shelter' || role === 'staff', // All can view machines
    canManageMachines: role === 'shelter', // Only shelter can manage machines (check status, edit, delete, etc.)
    canUpdateMachine: role === 'admin', // Only admin can update machine details
    
    // Department permissions
    canManageDepartments: role === 'admin', // Only admin can manage departments
    
    // Check-in/Check-out permissions
    canCheckInOut: role === 'staff' || role === 'shelter', // Staff and shelter can check-in/out
    canViewClockList: role === 'admin' || role === 'shelter' || role === 'staff', // All can view clock list
    
    // Room & Bed permissions
    canAddRoom: role === 'shelter', // Only shelter can add rooms
    canViewRooms: role === 'admin' || role === 'shelter' || role === 'staff', // All can view rooms
    canManageRooms: role === 'shelter', // Only shelter can manage (edit, delete, assign) rooms
  };
}

/**
 * Hook to get permissions (for use in components)
 */
export function usePermissions(user: AuthUser | null): Permissions {
  return getPermissions(user);
}

