/**
 * Role-based permissions utility
 * Centralized permission checks for the application.
 *
 * For admin / shelter / staff roles, permissions are derived from the role name.
 * For team_member role, permissions are derived from the `user.permissions` object
 * (fetched from the assigned custom role at login time).
 */

import { AuthUser } from '@/types/auth';

export type UserRole = 'admin' | 'shelter' | 'staff' | 'team_member' | 'company';

export interface Permissions {
  // Employee permissions
  canAddEmployee: boolean;
  canViewEmployees: boolean;
  canUpdateEmployeePassword: boolean;
  canUpdateEmployee: boolean;
  canDeleteEmployee: boolean;

  // Client permissions
  canAddClient: boolean;
  canUploadClientExcel: boolean;
  canViewClients: boolean;
  canEditClient: boolean;
  canDeleteClient: boolean;

  // Shelter / Facility permissions
  canManageShelters: boolean;
  canAddFacility: boolean;
  canEditFacility: boolean;
  canDeleteFacility: boolean;

  // Device permissions
  canAddDevice: boolean;
  canViewDevices: boolean;
  canManageDevices: boolean;
  canUpdateDevice: boolean;
  canDeleteDevice: boolean;
  canAdminDeleteDevice: boolean;

  // Department permissions
  canViewDepartments: boolean;
  canManageDepartments: boolean;
  canAddDepartment: boolean;
  canEditDepartment: boolean;
  canDeleteDepartment: boolean;

  // Check-in/Check-out permissions
  canCheckInOut: boolean;
  canViewClockList: boolean;

  // Room & Bed permissions
  canAddRoom: boolean;
  canViewRooms: boolean;
  canManageRooms: boolean;
  canEditRoom: boolean;
  canDeleteRoom: boolean;

  // Attendance permissions
  canViewAttendance: boolean;
  canManualPunch: boolean;

  // Work Order permissions
  canViewWorkOrders: boolean;
  canAddWorkOrder: boolean;
  canEditWorkOrder: boolean;
  canDeleteWorkOrder: boolean;

  // Announcement permissions
  canViewAnnouncements: boolean;
  canAddAnnouncement: boolean;
  canEditAnnouncement: boolean;
  canDeleteAnnouncement: boolean;

  // Roles & Permissions
  canManageRoles: boolean;
  canAddRole: boolean;
  canEditRole: boolean;
  canDeleteRole: boolean;

  // Team Members
  canViewTeamMembers: boolean;

  // Logos
  canManageLogos: boolean;

  // Reports (view-only pages)
  canViewOccupancyReport: boolean;
  canViewBedsReport: boolean;
  canViewClientsReport: boolean;
  canViewMealsReport: boolean;
  canViewAttendanceReport: boolean;
  canViewWorkOrderReport: boolean;
}

/** Shorthand: read a boolean action from team_member permissions object */
function tp(
  perms: AuthUser['permissions'],
  key: string,
  action: 'view' | 'add' | 'edit' | 'delete'
): boolean {
  return !!(perms?.[key]?.[action]);
}

/**
 * Build a Permissions object for a team_member using their assigned role's
 * granular permissions (stored in user.permissions after login).
 */
function getTeamMemberPermissions(perms: AuthUser['permissions']): Permissions {
  return {
    // Employees
    canAddEmployee:              tp(perms, 'employees', 'add'),
    canViewEmployees:            tp(perms, 'employees', 'view'),
    canUpdateEmployeePassword:   tp(perms, 'employees', 'edit'),
    canUpdateEmployee:           tp(perms, 'employees', 'edit'),
    canDeleteEmployee:           tp(perms, 'employees', 'delete'),

    // Clients
    canAddClient:                tp(perms, 'clients', 'add'),
    canUploadClientExcel:        tp(perms, 'clients', 'add'),
    canViewClients:              tp(perms, 'clients', 'view'),
    canEditClient:               tp(perms, 'clients', 'edit'),
    canDeleteClient:             tp(perms, 'clients', 'delete'),

    // Facilities
    canManageShelters:           tp(perms, 'facilities', 'add') || tp(perms, 'facilities', 'edit'),
    canAddFacility:              tp(perms, 'facilities', 'add'),
    canEditFacility:             tp(perms, 'facilities', 'edit'),
    canDeleteFacility:           tp(perms, 'facilities', 'delete'),

    // Devices
    canAddDevice:                tp(perms, 'devices', 'add'),
    canViewDevices:              tp(perms, 'devices', 'view'),
    canManageDevices:            tp(perms, 'devices', 'edit') || tp(perms, 'devices', 'add'),
    canUpdateDevice:             tp(perms, 'devices', 'edit'),
    canDeleteDevice:             tp(perms, 'devices', 'delete'),
    canAdminDeleteDevice:        false,

    // Departments
    canViewDepartments:          tp(perms, 'departments', 'view') || tp(perms, 'departments', 'add') || tp(perms, 'departments', 'edit'),
    canManageDepartments:        tp(perms, 'departments', 'add') || tp(perms, 'departments', 'edit'),
    canAddDepartment:            tp(perms, 'departments', 'add'),
    canEditDepartment:           tp(perms, 'departments', 'edit'),
    canDeleteDepartment:         tp(perms, 'departments', 'delete'),

    // Check-in/out & Clock list
    canCheckInOut:               tp(perms, 'check_in_out', 'add') || tp(perms, 'check_in_out', 'view'),
    canViewClockList:            tp(perms, 'manual_punch', 'view'),

    // Rooms & Beds
    canAddRoom:                  tp(perms, 'rooms_beds', 'add'),
    canViewRooms:                tp(perms, 'rooms_beds', 'view'),
    canManageRooms:              tp(perms, 'rooms_beds', 'edit') || tp(perms, 'rooms_beds', 'add'),
    canEditRoom:                 tp(perms, 'rooms_beds', 'edit'),
    canDeleteRoom:               tp(perms, 'rooms_beds', 'delete'),

    // Attendance
    canViewAttendance:           tp(perms, 'attendance_daily', 'view') || tp(perms, 'attendance_meals', 'view') || tp(perms, 'attendance_curfew', 'view'),
    canManualPunch:              tp(perms, 'manual_punch', 'add') || tp(perms, 'manual_punch', 'view'),

    // Work Orders
    canViewWorkOrders:           tp(perms, 'work_orders', 'view') || tp(perms, 'work_order_categories', 'view') || tp(perms, 'work_order_email_settings', 'view'),
    canAddWorkOrder:             tp(perms, 'work_orders', 'add') || tp(perms, 'work_order_categories', 'add'),
    canEditWorkOrder:            tp(perms, 'work_orders', 'edit') || tp(perms, 'work_order_categories', 'edit') || tp(perms, 'work_order_email_settings', 'edit'),
    canDeleteWorkOrder:          tp(perms, 'work_orders', 'delete') || tp(perms, 'work_order_categories', 'delete'),

    // Announcements
    canViewAnnouncements:        tp(perms, 'announcements', 'view'),
    canAddAnnouncement:          tp(perms, 'announcements', 'add'),
    canEditAnnouncement:         tp(perms, 'announcements', 'edit'),
    canDeleteAnnouncement:       tp(perms, 'announcements', 'delete'),

    // Roles & Permissions
    canManageRoles:              tp(perms, 'roles_permissions', 'add') || tp(perms, 'roles_permissions', 'edit'),
    canAddRole:                  tp(perms, 'roles_permissions', 'add'),
    canEditRole:                 tp(perms, 'roles_permissions', 'edit'),
    canDeleteRole:               tp(perms, 'roles_permissions', 'delete'),

    // Team Members
    canViewTeamMembers:          tp(perms, 'team_members', 'view') || tp(perms, 'team_members', 'add') || tp(perms, 'team_members', 'edit'),

    // Logos
    canManageLogos:              tp(perms, 'logos', 'edit') || tp(perms, 'logos', 'add'),

    // Reports
    canViewOccupancyReport:      tp(perms, 'report_occupancy', 'view'),
    canViewBedsReport:           tp(perms, 'report_beds', 'view'),
    canViewClientsReport:        tp(perms, 'report_clients', 'view'),
    canViewMealsReport:          tp(perms, 'report_meals', 'view'),
    canViewAttendanceReport:     tp(perms, 'report_attendance', 'view') || tp(perms, 'report_daily_logs', 'view'),
    canViewWorkOrderReport:      tp(perms, 'report_work_orders', 'view'),
  };
}

/**
 * Get permissions based on user role.
 * For team_member, uses granular permissions from their assigned custom role.
 */
export function getPermissions(user: AuthUser | null): Permissions {
  const role = user?.role as UserRole | undefined;

  // team_member: use their granular permissions object
  if (role === 'team_member') {
    return getTeamMemberPermissions((user as any)?.permissions);
  }

  return {
    // Employees
    canAddEmployee:              role === 'shelter' || role === 'company',
    canViewEmployees:            role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canUpdateEmployeePassword:   role === 'admin' || role === 'company',
    canUpdateEmployee:           role === 'shelter' || role === 'company',
    canDeleteEmployee:           role === 'admin' || role === 'shelter' || role === 'company',

    // Clients
    canAddClient:                role === 'staff' || role === 'shelter' || role === 'company',
    canUploadClientExcel:        role === 'staff' || role === 'company',
    canViewClients:              role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canEditClient:               role === 'shelter' || role === 'staff' || role === 'company',
    canDeleteClient:             role === 'shelter' || role === 'company',

    // Facilities
    canManageShelters:           role === 'admin' || role === 'company',
    canAddFacility:              role === 'admin' || role === 'company',
    canEditFacility:             role === 'admin' || role === 'company',
    canDeleteFacility:           role === 'admin' || role === 'company',

    // Devices
    canAddDevice:                role === 'shelter' || role === 'company',
    canViewDevices:              role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canManageDevices:            role === 'shelter' || role === 'company',
    canUpdateDevice:             role === 'admin' || role === 'company',
    canDeleteDevice:             role === 'shelter' || role === 'company',
    canAdminDeleteDevice:        role === 'admin' || role === 'company',

    // Departments
    canViewDepartments:          role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canManageDepartments:        role === 'admin' || role === 'shelter' || role === 'company',
    canAddDepartment:            role === 'admin' || role === 'company',
    canEditDepartment:           role === 'admin' || role === 'company',
    canDeleteDepartment:         role === 'admin' || role === 'company',

    // Check-in/out
    canCheckInOut:               role === 'staff' || role === 'shelter' || role === 'company',
    canViewClockList:            role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',

    // Rooms & Beds
    canAddRoom:                  role === 'shelter' || role === 'staff' || role === 'company',
    canViewRooms:                role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canManageRooms:              role === 'shelter' || role === 'staff' || role === 'company',
    canEditRoom:                 role === 'shelter' || role === 'staff' || role === 'company',
    canDeleteRoom:               role === 'shelter' || role === 'staff' || role === 'company',

    // Attendance
    canViewAttendance:           role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canManualPunch:              role === 'shelter' || role === 'staff' || role === 'company',

    // Work Orders
    canViewWorkOrders:           role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canAddWorkOrder:             role === 'shelter' || role === 'staff' || role === 'company',
    canEditWorkOrder:            role === 'shelter' || role === 'staff' || role === 'company',
    canDeleteWorkOrder:          role === 'shelter' || role === 'staff' || role === 'company',

    // Announcements
    canViewAnnouncements:        role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canAddAnnouncement:          role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canEditAnnouncement:         role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canDeleteAnnouncement:       role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',

    // Roles & Permissions
    canManageRoles:              role === 'admin' || role === 'shelter' || role === 'company',
    canAddRole:                  role === 'admin' || role === 'shelter' || role === 'company',
    canEditRole:                 role === 'admin' || role === 'shelter' || role === 'company',
    canDeleteRole:               role === 'admin' || role === 'shelter' || role === 'company',

    // Team Members
    canViewTeamMembers:          role === 'admin' || role === 'shelter' || role === 'company',

    // Logos
    canManageLogos:              role === 'admin' || role === 'shelter' || role === 'company',

    // Reports
    canViewOccupancyReport:      role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canViewBedsReport:           role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canViewClientsReport:        role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canViewMealsReport:          role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canViewAttendanceReport:     role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
    canViewWorkOrderReport:      role === 'admin' || role === 'shelter' || role === 'staff' || role === 'company',
  };
}

/** Hook to get permissions (for use in components) */
export function usePermissions(user: AuthUser | null): Permissions {
  return getPermissions(user);
}
