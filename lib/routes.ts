// Routes configuration - centralized route definitions
export const routes = {
    // Public routes
    login: '/login',
    forgotPassword: '/forgot-password',
    home: '/',

    // Protected routes
    dashboard: '/dashboard',
    facilities: '/facilities',
    employees: '/employees',
    clients: '/clients',
    passHistory: '/clients/pass-history',
    roomsBeds: '/rooms-beds',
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
    attendance: '/attendance',
    attendanceReport: '/attendance/report',
    leaveManagement: '/attendance/leave-management',
    departments: '/system-settings/departments',
    logos: '/system-settings/logos',
    profile: '/system-settings/profile',
    meals: '/attendance/meals',
    curfewLateComing: '/attendance/curfew',
} as const;

// Navigation menu structure
export interface NavItem {
    label: string;
    path: string;
    icon: string;
    children?: NavItem[];
    roles?: string[]; // Roles that can access this item
}

// Filter navigation items based on user role
export function getFilteredNavigationItems(role: string | undefined): NavItem[] {
    if (!role) return [];

    return navigationItems
        .filter((item) => {
            // If item has roles specified, check if user role is included
            if (item.roles && item.roles.length > 0) {
                return item.roles.includes(role);
            }
            // If no roles specified, allow access (for backward compatibility)
            return true;
        })
        .map((item) => {
            // Filter children as well
            if (item.children) {
                const filteredChildren = item.children.filter((child) => {
                    if (child.roles && child.roles.length > 0) {
                        return child.roles.includes(role);
                    }
                    return true;
                });
                return { ...item, children: filteredChildren.length > 0 ? filteredChildren : undefined };
            }
            return item;
        })
        .filter((item) => {
            // Remove items with no children if they were meant to have children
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
        label: 'Facilities',
        path: routes.facilities,
        icon: 'building',
        roles: ['admin'], // Only admin can create/manage facilities
    },
    {
        label: 'Employees',
        path: routes.employees,
        icon: 'users',
        roles: ['admin', 'facility'], // Admin and facility can manage employees
    },
    {
        label: 'Attendance',
        path: '#',
        icon: 'clock',
        children: [
            {
                label: 'Daily Punch-in/out',
                path: routes.attendance,
                icon: 'list',
            },
            {
                label: 'Meals Punch-in',
                path: routes.meals,
                icon: 'list',
            },
            {
                label: 'Curfew Late Comming',
                path: routes.curfewLateComing,
                icon: 'list',
            },

            // {
            //     label: 'Attendance Report',
            //     path: routes.attendanceReport,
            //     icon: 'file-bar-chart',
            // },
            // {
            //     label: 'Leave Management',
            //     path: routes.leaveManagement,
            //     icon: 'calendar',
            // },
        ],
    },
    {
        label: 'Clients',
        path: routes.clients,
        icon: 'user-check',
        roles: ['admin', 'facility', 'staff'], // All roles can view clients, but only facility can add
    },
    {
        label: 'Rooms & Beds',
        path: routes.roomsBeds,
        icon: 'bed',
    },
    {
        label: 'Manual Punch',
        path: routes.clientList,
        icon: 'clipboard-check',
        roles: ['admin', 'facility', 'staff'], // All roles can see manual punch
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
        children: [
            {
                label: 'Work Orders',
                path: routes.workOrders,
                icon: 'list',
            },
            {
                label: 'Categories',
                path: routes.workOrderCategories,
                icon: 'tag',
                roles: ['facility'],
            },
            {
                label: 'Email Settings',
                path: routes.workOrderEmailSettings,
                icon: 'mail',
                roles: ['facility'],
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
        roles: ['admin', 'facility'], // All roles can view devices, but only facility can manage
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
    },
    {
        label: 'Reports',
        path: '#',
        icon: 'bar-chart',
        children: [
            {
                label: 'Occupancy Report',
                path: routes.occupancyReport,
                icon: 'file-bar-chart',
            },
            {
                label: 'Beds Report',
                path: routes.bedsReport,
                icon: 'bed',
            },
            {
                label: 'Clients Report',
                path: routes.clientsReport,
                icon: 'users',
            },
            {
                label: 'Meals Report',
                path: routes.meals,
                icon: 'utensils',
            },
            {
                label: 'Late Comes (Curfew)',
                path: routes.curfewLateComing,
                icon: 'clock',
            },
            {
                label: 'Attendance Report',
                path: routes.attendance,
                icon: 'file-bar-chart',
            },
            {
                label: 'Manual Punch In/Out',
                path: routes.clientList,
                icon: 'clipboard-check',
            },
            {
                label: 'Work Order Report',
                path: routes.workOrders,
                icon: 'file-text',
            },
            {
                label: 'Announcement Report',
                path: routes.announcements,
                icon: 'megaphone',
            },
            {
                label: 'Employee Report',
                path: routes.employees,
                icon: 'users',
            },
            {
                label: 'Daily Logs Report',
                path: routes.attendanceReport,
                icon: 'file-bar-chart',
            },
        ],
    },
    {
        label: 'System Settings',
        path: '#',
        icon: 'settings',
        roles: ['admin', 'facility', 'staff'], // Admin, facility, and staff can access system settings
        children: [
            {
                label: 'Departments',
                path: routes.departments,
                icon: 'building',
                roles: ['admin', 'facility'],
            },
            {
                label: 'Logos',
                path: routes.logos,
                icon: 'image',
                roles: ['admin'],
            },
            {
                label: 'Profile',
                path: routes.profile,
                icon: 'user',
                roles: ['admin', 'facility', 'staff'],
            },
        ],
    },
];

