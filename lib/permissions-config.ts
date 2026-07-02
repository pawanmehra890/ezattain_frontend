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
export function buildDefaultPermissions(
  pages: PermissionPage[] = PERMISSION_PAGES
): Record<string, { add: boolean; view: boolean; edit: boolean; delete: boolean }> {
  return Object.fromEntries(
    pages.map((p) => [p.key, { add: false, view: false, edit: false, delete: false }])
  );
}

/**
 * Converts a flat list of Private menus from the API into a PermissionPage[].
 * Parent menus (parentId = '0') become group names.
 * Child menus use their parent's label as the group.
 * Leaf top-level menus (no children) use their own label as the group.
 */
export interface ApiMenu {
  id: string;
  menuCode: string;
  menuLabel: string;
  parentId: string;
  isActive: boolean;
  order: number;
}

export function buildPermissionPagesFromMenus(menus: ApiMenu[]): PermissionPage[] {
  // Build a lookup: id -> label for parent menus
  const parentLabels: Record<string, string> = {};
  menus.forEach((m) => {
    if (m.parentId === '0') {
      parentLabels[m.id] = m.menuLabel;
    }
  });

  // Find which parent IDs actually have children
  const parentIdsWithChildren = new Set(
    menus.filter((m) => m.parentId !== '0').map((m) => m.parentId)
  );

  const pages: PermissionPage[] = [];

  menus.forEach((m) => {
    // Skip parent/group menus (they are just group headers, not actionable pages)
    if (parentIdsWithChildren.has(m.id)) return;

    let group: string;
    if (m.parentId === '0') {
      // Top-level leaf — use its own label as the group
      group = m.menuLabel;
    } else {
      // Child menu — use parent's label as the group
      group = parentLabels[m.parentId] ?? 'Other';
    }

    pages.push({
      key: m.menuCode,
      label: m.menuLabel,
      group,
    });
  });

  return pages;
}

