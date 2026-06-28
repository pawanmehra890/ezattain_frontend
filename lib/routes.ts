import type { PlanFeature } from '@/types/auth';

// Routes configuration - centralized route definitions
export const routes = {
    // Public routes
    login: '/login',
    adminLogin: '/login/admin',
    forgotPassword: '/forgot-password',
    signup: '/signup',
    home: '/',

    // Protected routes
    dashboard: '/dashboard',
    shelters: '/facilities',
    employees: '/employees',
    clients: '/clients',
    passHistory: '/clients/pass-history',
    roomsBeds: '/rooms-beds',
    rooms: '/rooms',
    checkIn: '/check-in',
    checkOut: '/check-out',
    clientList: '/clock-list',
    mealsRoster: '/meals-roster',
    mealsTracking: '/meals-tracking',
    mealsReport: '/meals-report',
    workOrders: '/work-orders',
    workOrderHistory: '/work-orders/history',
    workOrderEmailSettings: '/work-orders/email-settings',
    workOrderCategories: '/work-orders/categories',
    complianceList: '/compliance-list',
    announcements: '/announcements',
    machines: '/machines',
    stockManagement: '/stock-management',
    occupancyReport: '/reports/occupancy',
    bedsReport: '/reports/occupancy/bedreports',
    clientsReport: '/reports/occupancy/clientreport',
    dailyReport: '/reports/daily',
    attendance: '/attendance',
    attendanceReport: '/attendance/report',
    leaveManagement: '/attendance/leave-management',
    departments: '/system-settings/departments',
    departmentRequests: '/system-settings/department-requests',
    logos: '/system-settings/logos',
    organisations: '/organisations',
    departmentMaster: '/department-master',
    profile: '/system-settings/profile',
    sync: '/system-settings/sync',
    meals: '/attendance/meals',
    curfewLateComing: '/attendance/curfew',
    rolesPermissions: '/roles-permissions',
    teamMembers: '/team-members',
    memberPlans: '/member-plans',
    logs: '/logs',
    companyShelters: '/company/shelters',
    companySelectFacility: '/company/select-facility',
    companySelectPlan: '/company/select-plan',
    companyRegistrations: '/company-registrations',
    signupActivate: '/signup/activate',
    nightlyRoster: '/nightly-roster',
    notifications: '/notifications',
    coupons: '/coupons',
    menus: '/menus',
} as const;

type PlanGateUser = { role?: string; hasPlan?: boolean } | null | undefined;

/** Company users must pick a plan before accessing the app. */
export function companyNeedsPlanSelection(user: PlanGateUser): boolean {
    return user?.role === 'company' && user.hasPlan !== true;
}

// Navigation menu structure
export interface NavItem {
    label: string;
    labelByRole?: Record<string, string>; // Role-specific label overrides
    path: string;
    icon: string;
    children?: NavItem[];
    roles?: string[]; // Roles that can access this item
    permissionKey?: string; // Permission page key that gates this item for team_member
    planFeatureLabel?: string; // Feature label in the active plan required to access this item
}

/**
 * Maps a permission page key to the nav item label(s) it controls.
 * Used to decide which nav items to show for team_member role.
 */
const PERMISSION_KEY_TO_NAV_LABELS: Record<string, string[]> = {
    // Operational pages — these must NOT include the Reports-menu labels, otherwise a
    // report item would be unlocked by its operational permission instead of its report_* one.
    employees: ['Employees'],
    clients: ['Clients'],
    rooms_beds: ['Rooms', 'Rooms & Beds'],
    manual_punch: ['Manual Punch'],
    check_in_out: ['Check In / Out'],
    attendance_daily: ['Daily Punch-in/out'],
    attendance_meals: ['Meals Punch-in'],
    attendance_curfew: ['Curfew Violations'],
    work_orders: ['Work Orders'],
    work_order_categories: ['Categories'],
    work_order_email_settings: ['Email Settings', 'Vendor List'],
    // Reports menu — each gated solely by its own report_* permission.
    report_daily: ['Daily Report'],
    report_occupancy: ['Occupancy Report'],
    report_beds: ['Beds Report'],
    report_clients: ['Clients Report'],
    report_meals: ['Meals Report'],
    report_attendance: ['Attendance Report'],
    report_daily_logs: ['Daily Logs Report'],
    report_curfew: ['Late Comes (Curfew)'],
    report_manual_punch: ['Manual Punch In/Out'],
    report_announcements: ['Announcement Report'],
    report_employees: ['Employee Report'],
    report_work_orders: ['Work Order Report'],
    team_members: ['Team Members'],
    facilities: ['Facilities'],
    organisations: ['Organisations'],
    devices: ['Devices'],
    announcements: ['Announcements'],
    departments: ['Departments'],
    roles_permissions: ['Roles & Permissions'],
    nightly_roster: ['Nightly Signature Roster'],
};

/** Returns true if a nav item label is accessible given the team_member's permissions */
function isNavLabelAllowed(
    label: string,
    permissions: Record<string, { add: boolean; view: boolean; edit: boolean; delete: boolean }> | undefined
): boolean {
    if (!permissions) return false;
    for (const [permKey, labels] of Object.entries(PERMISSION_KEY_TO_NAV_LABELS)) {
        if (labels.includes(label)) {
            const perm = permissions[permKey];
            // Show the nav item if at least one action is granted
            return !!(perm && (perm.view || perm.add || perm.edit || perm.delete));
        }
    }
    // Items with no permission mapping (e.g. Dashboard) are always shown
    return true;
}

/** Returns true if the plan feature is enabled for company/staff roles */
function isNavPlanFeatureAllowed(
    item: NavItem,
    role: string | undefined,
    planFeatures: PlanFeature[] | undefined
): boolean {
    // Only apply plan feature checks for 'company' and 'staff' roles
    if (role !== 'company' && role !== 'staff') return true;

    // If the item doesn't require a specific plan feature, it's allowed
    if (!item.planFeatureLabel) return true;

    // If features haven't loaded yet, hide plan-gated items to avoid flashing
    if (!planFeatures) return false;

    // Check if the plan feature is included/enabled
    const feature = planFeatures.find(f => f.label === item.planFeatureLabel);
    return !!(feature && feature.included);
}

// Filter navigation items based on user role
export function getFilteredNavigationItems(
    role: string | undefined,
    permissions?: Record<string, { add: boolean; view: boolean; edit: boolean; delete: boolean }>,
    customRole?: string,
    planFeatures?: PlanFeature[],
): NavItem[] {
    if (!role) return [];

    // Permission-driven roles:
    //  - team_member / sub_admin: always filtered by their assigned role's permissions
    //  - staff WITH a customRole: filtered by that role's permissions. We enter this branch
    //    whenever a customRole exists (even if permissions are empty or still loading) so that
    //    removing all permissions hides items instead of falling back to the full menu.
    //  Staff WITHOUT a customRole fall through to the default role-based visibility below.
    const hasPermissions = !!permissions && Object.keys(permissions).length > 0;
    if (role === 'team_member' || (role === 'staff' && !!customRole)) {
        // If permissions haven't loaded yet, show nothing except Dashboard
        // (avoids flash of all items before permissions resolve).
        return navigationItems
            .filter((item) => {
                // Always show Dashboard
                if (item.label === 'Dashboard') return true;
                // Strip items explicitly restricted to other roles only
                if (item.roles && item.roles.length > 0 && !item.roles.includes(role)) return false;
                // Apply plan feature gating
                if (!isNavPlanFeatureAllowed(item, role, planFeatures)) return false;
                // If permissions not loaded yet, hide everything else
                if (!hasPermissions) return false;
                // For parent group items: evaluate after child filtering below
                if (item.path === '#') return true; // will re-filter after .map
                // For leaf items: check permission
                return isNavLabelAllowed(item.label, permissions);
            })
            .map((item) => {
                if (!item.children) return item;
                const filteredChildren = item.children.filter((child) => {
                    // Drop children restricted to other roles only
                    if (child.roles && child.roles.length > 0 && !child.roles.includes(role)) return false;
                    // Apply plan feature gating for children
                    if (!isNavPlanFeatureAllowed(child, role, planFeatures)) return false;
                    if (!hasPermissions) return false;
                    return isNavLabelAllowed(child.label, permissions);
                });
                return { ...item, children: filteredChildren.length > 0 ? filteredChildren : undefined };
            })
            // Remove group items that ended up with no visible children
            .filter((item) => {
                if (item.path === '#') return item.children && item.children.length > 0;
                return true;
            });
    }

    return navigationItems
        .filter((item) => {
            if (item.roles && item.roles.length > 0) {
                if (!item.roles.includes(role)) return false;
            }
            // Apply plan feature gating
            if (!isNavPlanFeatureAllowed(item, role, planFeatures)) return false;
            return true;
        })
        .map((item) => {
            if (item.children) {
                const filteredChildren = item.children.filter((child) => {
                    if (child.roles && child.roles.length > 0) {
                        if (!child.roles.includes(role)) return false;
                    }
                    // Apply plan feature gating for children
                    if (!isNavPlanFeatureAllowed(child, role, planFeatures)) return false;
                    return true;
                });
                return { ...item, children: filteredChildren.length > 0 ? filteredChildren : undefined };
            }
            return item;
        })
        .filter((item) => {
            if (item.path === '#' && (!item.children || item.children.length === 0)) {
                return false;
            }
            return true;
        });
}

export const navigationItems: NavItem[] = [
    {
        label: 'Dashboard',
        path: routes.dashboard,
        icon: 'grid',
    },
    {
        label: 'Department Requests',
        path: routes.departmentRequests,
        icon: 'building',
        roles: ['admin'],
    },
    {
        label: 'Company Requests',
        path: routes.companyRegistrations,
        icon: 'building',
        roles: ['admin'],
    },


    {
        label: 'My Facilities',
        path: routes.companyShelters,
        icon: 'building',
        roles: ['company'],
    },
    {
        label: 'Subscription Plan',
        path: routes.companySelectPlan,
        icon: 'credit-card',
        roles: ['company'],
    },
    {
        label: 'Facilities',
        path: routes.shelters,
        icon: 'building',
        roles: ['admin', 'team_member'],

    },
    {
        label: 'Employees',
        labelByRole: { admin: 'Company Employees' },
        path: routes.employees,
        icon: 'users',
        roles: ['admin', 'shelter', 'company', 'team_member'],
    },
    {
        label: 'Roles & Permissions',
        path: routes.rolesPermissions,
        icon: 'shield-check',
        roles: ['shelter', 'company', 'team_member'],
        planFeatureLabel: 'Roles & Permissions',
    },

    {
        label: 'Attendance',
        path: '#',
        icon: 'clock',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        children: [
            {
                label: 'Daily Punch-in/out',
                path: routes.attendance,
                icon: 'list',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Meals Punch-in',
                path: routes.meals,
                icon: 'list',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
                planFeatureLabel: 'Meal Attendance'
            },
            {
                label: 'Curfew Violations',
                path: routes.curfewLateComing,
                icon: 'list',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
                planFeatureLabel: 'Curfew Attendance'
            },
        ],
    },
    {
        label: 'Clients',
        path: routes.clients,
        icon: 'user-check',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        planFeatureLabel: 'Clients Management',
    },
    // {
    //     label: 'Rooms',
    //     path: routes.rooms,
    //     icon: 'building',
    //     roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
    // },
    {
        label: 'Rooms & Beds',
        path: routes.roomsBeds,
        icon: 'bed',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        planFeatureLabel: 'Rooms & Bed Management',
    },
    {
        label: 'Manual Punch',
        path: routes.clientList,
        icon: 'clipboard-check',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
    },
    {
        label: 'Nightly Signature Roster',
        path: routes.nightlyRoster,
        icon: 'file-text',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        planFeatureLabel: 'Night Signature Roster'
    },
    // {
    //     label: 'Meals',
    //     path: '#',
    //     icon: 'utensils',
    //     children: [
    //         {
    //             label: 'Meals Roster',
    //             path: routes.mealsRoster,
    //             icon: 'calendar',
    //         },
    //         {
    //             label: 'Meals Tracking',
    //             path: routes.mealsTracking,
    //             icon: 'activity',
    //         },
    //         {
    //             label: 'Meals Report',
    //             path: routes.mealsReport,
    //             icon: 'file-text',
    //         },
    //     ],
    // },
    {
        label: 'Work Orders',
        path: '#',
        icon: 'wrench',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        planFeatureLabel: 'Work Order Management',
        children: [
            {
                label: 'Work Orders',
                path: routes.workOrders,
                icon: 'list',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
                planFeatureLabel: 'Work Orders',
            },
            {
                label: 'Categories',
                path: routes.workOrderCategories,
                icon: 'tag',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Vendor List',
                path: routes.workOrderEmailSettings,
                icon: 'mail',
                roles: ['shelter', 'company'],
            },
        ],
    },
    // {
    //     label: 'Complaint List',
    //     path: routes.complianceList,
    //     icon: 'shield-check',
    // },
    {
        label: 'Devices',
        path: routes.machines,
        icon: 'cpu',
        roles: ['admin', 'shelter', 'team_member', 'company', 'staff'],
    },
    // {
    //     label: 'Stock Management',
    //     path: routes.stockManagement,
    //     icon: 'package',
    // },
    {
        label: 'Announcements',
        path: routes.announcements,
        icon: 'megaphone',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        planFeatureLabel: 'Announcement'
    },
    {
        label: 'Reports',
        path: '#',
        icon: 'bar-chart',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        children: [
            {
                label: 'Daily Report',
                path: routes.dailyReport,
                icon: 'calendar-days',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Occupancy Report',
                path: routes.occupancyReport,
                icon: 'file-bar-chart',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Beds Report',
                path: routes.bedsReport,
                icon: 'bed',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Clients Report',
                path: routes.clientsReport,
                icon: 'users',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Meals Report',
                path: routes.meals,
                icon: 'utensils',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Late Comes (Curfew)',
                path: routes.curfewLateComing,
                icon: 'clock',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Attendance Report',
                path: routes.attendance,
                icon: 'file-bar-chart',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Manual Punch In/Out',
                path: routes.clientList,
                icon: 'clipboard-check',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Work Order Report',
                path: routes.workOrders,
                icon: 'file-text',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Announcement Report',
                path: routes.announcements,
                icon: 'megaphone',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Employee Report',
                path: routes.employees,
                icon: 'users',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
            {
                label: 'Daily Logs Report',
                path: routes.attendanceReport,
                icon: 'file-bar-chart',
                roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
            },
        ],
    },
    {
        label: 'Administrator',
        path: '#',
        icon: 'shield-check',
        roles: ['admin'],
        children: [
            {
                label: 'Menu Management',
                path: routes.menus,
                icon: 'list',
                roles: ['admin'],
            },
            {
                label: 'Roles and Permissions',
                path: routes.rolesPermissions,
                icon: 'shield-check',
                roles: ['admin'],
            },
            {
                label: 'Department',
                path: routes.departmentMaster,
                icon: 'building',
                roles: ['admin'],
            },
            {
                label: 'Team Member',
                path: routes.teamMembers,
                icon: 'users',
                roles: ['admin'],
            },
            {
                label: 'Subscription Plans',
                path: routes.memberPlans,
                icon: 'credit-card',
                roles: ['admin'],
            },
            {
                label: 'Logs',
                path: routes.logs,
                icon: 'file-text',
                roles: ['admin'],
            },
            {
                label: 'Organisations',
                path: routes.organisations,
                icon: 'tag',
                roles: ['admin'],
            },
            {
                label: 'Coupons',
                path: routes.coupons,
                icon: 'tag',
                roles: ['admin'],
            },
        ],
    },
    {
        label: 'System Settings',
        path: '#',
        icon: 'settings',
        roles: ['admin', 'shelter', 'company', 'staff', 'team_member'],
        children: [
            {
                label: 'Departments',
                path: routes.departments,
                icon: 'building',
                roles: ['admin', 'shelter', 'company', 'team_member'],
            },
            {
                label: 'Sync',
                path: routes.sync,
                icon: 'refresh-cw',
                roles: ['admin', 'shelter', 'company'],
            },
        ],
    },
];

