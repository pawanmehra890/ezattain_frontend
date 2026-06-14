/**
 * Canonical list of pages that can have permissions assigned.
 * Each entry has a unique `key` (stored in DB) and a display `label`.
 * `group` is used for visual grouping in the permissions matrix.
 */
export interface PermissionPage {
  key: string;
  label: string;
  group: string;
}

export const PERMISSION_PAGES: PermissionPage[] = [
  // People
  { key: 'employees',    label: 'Employees',    group: 'People' },
  { key: 'clients',      label: 'Clients',      group: 'People' },
  { key: 'team_members', label: 'Team Members', group: 'People' },

  // Operations
  { key: 'rooms_beds',   label: 'Rooms & Beds',    group: 'Operations' },
  { key: 'check_in_out', label: 'Check In / Out',  group: 'Operations' },
  { key: 'manual_punch', label: 'Manual Punch',    group: 'Operations' },
  { key: 'announcements',label: 'Announcements',   group: 'Operations' },
  { key: 'work_orders',              label: 'Work Orders',        group: 'Work Orders' },
  { key: 'work_order_categories',    label: 'WO Categories',      group: 'Work Orders' },
  { key: 'work_order_email_settings',label: 'WO Email Settings',  group: 'Work Orders' },

  // Attendance
  { key: 'attendance_daily',  label: 'Daily Punch-in/out',  group: 'Attendance' },
  { key: 'attendance_meals',  label: 'Meals Punch-in',      group: 'Attendance' },
  { key: 'attendance_curfew', label: 'Curfew Violations',   group: 'Attendance' },

  // Reports
  { key: 'report_daily',         label: 'Daily Report',           group: 'Reports' },
  { key: 'report_occupancy',     label: 'Occupancy Report',       group: 'Reports' },
  { key: 'report_beds',          label: 'Beds Report',            group: 'Reports' },
  { key: 'report_clients',       label: 'Clients Report',         group: 'Reports' },
  { key: 'report_meals',         label: 'Meals Report',           group: 'Reports' },
  { key: 'report_attendance',    label: 'Attendance Report',      group: 'Reports' },
  { key: 'report_curfew',        label: 'Late Comes (Curfew)',    group: 'Reports' },
  { key: 'report_manual_punch',  label: 'Manual Punch Report',    group: 'Reports' },
  { key: 'report_work_orders',   label: 'Work Order Report',      group: 'Reports' },
  { key: 'report_announcements', label: 'Announcement Report',    group: 'Reports' },
  { key: 'report_employees',     label: 'Employee Report',        group: 'Reports' },
  { key: 'report_daily_logs',    label: 'Daily Logs Report',      group: 'Reports' },

  // Settings
  { key: 'facilities',       label: 'Facilities',        group: 'Settings' },
  // { key: 'devices',          label: 'Devices',           group: 'Settings' },
  { key: 'departments',      label: 'Departments',       group: 'Settings' },
  { key: 'logos',            label: 'Logos',             group: 'Settings' },
  { key: 'roles_permissions',label: 'Roles & Permissions', group: 'Settings' },
];

export type PermissionAction = 'add' | 'view' | 'edit' | 'delete';
export const PERMISSION_ACTIONS: PermissionAction[] = ['add', 'view', 'edit', 'delete'];

/** Returns a default permissions object with all pages and all actions set to false */
export function buildDefaultPermissions(): Record<string, { add: boolean; view: boolean; edit: boolean; delete: boolean }> {
  return Object.fromEntries(
    PERMISSION_PAGES.map((p) => [p.key, { add: false, view: false, edit: false, delete: false }])
  );
}
