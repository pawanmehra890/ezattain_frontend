// Routes configuration - centralized route definitions
export const routes = {
    // Public routes
    login: '/login',
    home: '/',

    // Protected routes
    dashboard: '/dashboard',
    shelters: '/shelters',
    employees: '/employees',
    clients: '/clients',
    roomsBeds: '/rooms-beds',
    checkIn: '/check-in',
    checkOut: '/check-out',
    clientList: '/clock-list',
    mealsRoster: '/meals-roster',
    mealsTracking: '/meals-tracking',
    mealsReport: '/meals-report',
    workOrders: '/work-orders',
    complianceList: '/compliance-list',
    announcements: '/announcements',
    machines: '/machines',
    stockManagement: '/stock-management',
    occupancyReport: '/reports/occupancy',
    attendance: '/attendance',
    attendanceReport: '/attendance/report',
    leaveManagement: '/attendance/leave-management',
    departments: '/system-settings/departments',
} as const;

// Navigation menu structure
export interface NavItem {
    label: string;
    path: string;
    icon: string;
    children?: NavItem[];
}

export const navigationItems: NavItem[] = [
    {
        label: 'Dashboard',
        path: routes.dashboard,
        icon: 'grid',
    },
    {
        label: 'Shelters',
        path: routes.shelters,
        icon: 'building',
    },
    {
        label: 'Employees',
        path: routes.employees,
        icon: 'users',
    },
    {
        label: 'Attendance',
        path: '#',
        icon: 'clock',
        children: [
            {
                label: 'Attendance Management',
                path: routes.attendance,
                icon: 'list',
            },
            {
                label: 'Attendance Report',
                path: routes.attendanceReport,
                icon: 'file-bar-chart',
            },
            {
                label: 'Leave Management',
                path: routes.leaveManagement,
                icon: 'calendar',
            },
        ],
    },
    {
        label: 'Clients',
        path: routes.clients,
        icon: 'user-check',
    },
    {
        label: 'Rooms & Beds',
        path: routes.roomsBeds,
        icon: 'bed',
    },
    {
        label: 'Clock-In/Out',
        path: '#',
        icon: 'clipboard-check',
        children: [
            {
                label: 'Clock-In',
                path: routes.checkIn,
                icon: 'log-in',
            },
            {
                label: 'Clock-Out',
                path: routes.checkOut,
                icon: 'log-out',
            },
            {
                label: 'Clock list',
                path: routes.clientList,
                icon: 'list',
            },
        ],
    },
    {
        label: 'Meals',
        path: '#',
        icon: 'utensils',
        children: [
            {
                label: 'Meals Roster',
                path: routes.mealsRoster,
                icon: 'calendar',
            },
            {
                label: 'Meals Tracking',
                path: routes.mealsTracking,
                icon: 'activity',
            },
            {
                label: 'Meals Report',
                path: routes.mealsReport,
                icon: 'file-text',
            },
        ],
    },
    {
        label: 'Work Orders',
        path: routes.workOrders,
        icon: 'wrench',
    },
    {
        label: 'Complaint List',
        path: routes.complianceList,
        icon: 'shield-check',
    },
    {
        label: 'Machines',
        path: routes.machines,
        icon: 'cpu',
    },
    {
        label: 'Stock Management',
        path: routes.stockManagement,
        icon: 'package',
    },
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
        ],
    },
    {
        label: 'System Settings',
        path: '#',
        icon: 'settings',
        children: [
            {
                label: 'Departments',
                path: routes.departments,
                icon: 'building',
            },
        ],
    },
];

