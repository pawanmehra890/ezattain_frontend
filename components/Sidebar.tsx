'use client';

import { useState, ReactElement, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { navigationItems, getFilteredNavigationItems } from '@/lib/routes';
import { routes } from '@/lib/routes';
import { useRouter, usePathname } from 'next/navigation';
import type { AuthUser } from '@/types/auth';
import { useUserDisplayName } from '@/hooks/useUserDisplayName';


// Icon components
const Icon = ({ name, className }: { name: string; className?: string }) => {

    const iconClass = `w-5 h-5 ${className || ''}`;

    const icons: Record<string, ReactElement> = {
        grid: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
        ),
        building: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
        ),
        users: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
        ),
        'user-check': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
        ),
        bed: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
        ),
        'clipboard-check': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
        ),
        utensils: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
        ),
        wrench: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        ),
        'bar-chart': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
        ),
        'log-in': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
        ),
        'log-out': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
        ),
        list: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
        ),
        calendar: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
        ),
        activity: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
        ),
        'file-text': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
        ),
        'file-bar-chart': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
        ),
        'shield-check': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
        ),
        megaphone: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
            </svg>
        ),
        chevron: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
        ),
        cpu: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
            </svg>
        ),
        package: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
        ),
        clock: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
        ),
        settings: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
        ),
        tag: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
        ),
        mail: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
        ),
        image: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
        ),
        user: (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
        ),
        'credit-card': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
        ),
        'refresh-cw': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
        ),
        'calendar-days': (
            <svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01M16 17h.01" />
            </svg>
        ),
    };

    return icons[name] || <div className={iconClass} />;
};

interface NavItemProps {
    item: typeof navigationItems[0];
    pathname: string;
    isOpen: boolean;
    onToggle: () => void;
    resolvedLabel: string;
    filteredItems: typeof navigationItems;
    isCollapsed: boolean;
}

function NavItemComponent({ item, pathname, isOpen, onToggle, resolvedLabel, filteredItems, isCollapsed }: NavItemProps) {

    const hasChildren = item.children && item.children.length > 0;

    // A top-level item with children is only active if the current path matches
    // one of its children AND no other top-level item (without children) also claims that path.
    // This prevents "Reports" from lighting up when you're on /employees just because
    // "Employee Report" shares the same path as the top-level Employees item.
    const isActive = pathname === item.path || (
        hasChildren &&
        item.children?.some(child => pathname === child.path) &&
        !filteredItems.some(
            topLevel => !topLevel.children && topLevel.path === pathname
        )
    );
    const isExpanded = isOpen;

    if (hasChildren) {
        return (
            <div className="relative group/tooltip w-full">
                <button
                    onClick={isCollapsed ? undefined : onToggle}
                    className={`w-full flex items-center transition-all duration-300 py-3 text-sm font-medium ${isCollapsed ? 'justify-between lg:justify-center lg:px-0' : 'px-4 justify-between'
                        } ${isActive
                            ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                            : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                        }`}
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex-shrink-0 ${isCollapsed ? 'lg:w-16 lg:flex lg:justify-center' : ''}`}>
                            <Icon name={item.icon} />
                        </div>
                        <span className={`transition-all duration-300 truncate whitespace-nowrap ${isCollapsed ? 'lg:hidden' : ''
                            }`}>{resolvedLabel}</span>
                    </div>
                    <div className={`transition-all duration-300 ${isCollapsed ? 'lg:hidden' : ''
                        }`}>
                        <Icon name="chevron" className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </div>
                </button>

                {/* Collapsed floating submenu (desktop only) */}
                {isCollapsed && (
                    <div className="absolute left-full top-0 ml-1 py-2 w-48 bg-popover text-popover-foreground border border-border rounded-md shadow-lg z-50 opacity-0 scale-95 pointer-events-none lg:group-hover/tooltip:opacity-100 lg:group-hover/tooltip:scale-100 lg:group-hover/tooltip:pointer-events-auto transition-all duration-150 ease-out origin-left hidden lg:block">
                        <div className="px-4 py-1.5 text-xs font-semibold text-muted-foreground border-b border-border mb-1">
                            {resolvedLabel}
                        </div>
                        {item.children?.map((child) => {
                            const isChildActive = pathname === child.path;
                            return (
                                <Link
                                    key={child.path}
                                    href={child.path}
                                    className={`flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors ${isChildActive
                                            ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                                            : 'text-popover-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                                        }`}
                                >
                                    <Icon name={child.icon} className="w-4 h-4" />
                                    <span>{child.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                )}

                {/* Expanded inline submenu (visible when expanded, hidden on desktop if collapsed) */}
                {isExpanded && (
                    <div className={`bg-sidebar-accent/30 ${isCollapsed ? 'lg:hidden' : ''}`}>
                        {item.children?.map((child) => {
                            const isChildActive = pathname === child.path;
                            return (
                                <Link
                                    key={child.path}
                                    href={child.path}
                                    className={`flex items-center gap-3 px-4 py-2.5 pl-12 text-sm transition-colors ${isChildActive
                                        ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                                        : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                                        }`}
                                >
                                    <div className="flex-shrink-0">
                                        <Icon name={child.icon} />
                                    </div>
                                    <span className="truncate whitespace-nowrap">{child.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    }

    return (
        <Link
            href={item.path}
            className={`relative group/tooltip flex items-center py-3 text-sm font-medium transition-all duration-300 ${isCollapsed ? 'px-4 gap-3 lg:justify-center lg:px-0 lg:gap-0' : 'px-4 gap-3'
                } ${isActive
                    ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
        >
            <div className={`flex-shrink-0 ${isCollapsed ? 'lg:w-16 lg:flex lg:justify-center' : ''}`}>
                <Icon name={item.icon} />
            </div>
            <span className={`transition-all duration-300 truncate whitespace-nowrap ${isCollapsed ? 'lg:hidden' : ''
                }`}>{resolvedLabel}</span>

            {/* Tooltip for collapsed state (desktop only) */}
            {isCollapsed && (
                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-popover text-popover-foreground border border-border text-xs font-medium rounded-md py-1.5 px-3 z-50 pointer-events-none opacity-0 scale-95 lg:group-hover/tooltip:opacity-100 lg:group-hover/tooltip:scale-100 transition-all duration-150 ease-out origin-left whitespace-nowrap shadow-md hidden lg:block">
                    {resolvedLabel}
                </div>
            )}
        </Link>
    );
}

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const { isCollapsed } = useSidebar();
    const pathname = usePathname();
    const router = useRouter();
    const { user, logout, isAuthenticated } = useAuth();
    const { displayName, displaySubtitle } = useUserDisplayName(user);
    const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
    const hasRedirected = useRef<boolean>(false);

    // Filter navigation items based on user role
    // Use JSON.stringify of permissions and planFeatures as dep so useMemo re-runs when they change
    const permissions = (user as any)?.permissions as AuthUser['permissions'] | undefined;
    const permissionsKey = permissions ? JSON.stringify(permissions) : null;
    const planFeatures = user?.planFeatures;
    const planFeaturesKey = planFeatures ? JSON.stringify(planFeatures) : null;


    const filteredNavigationItems = useMemo(() => {
        return getFilteredNavigationItems(user?.role, permissions, user?.customRole, planFeatures);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.role, user?.customRole, permissionsKey, planFeaturesKey]);

    const toggleItem = (label: string) => {
        setExpandedItems(prev => ({ ...prev, [label]: !prev[label] }));
    };

    // 🔹 Initial route redirect
    useEffect(() => {
        if (hasRedirected.current) return;

        if (pathname === '/') {
            hasRedirected.current = true;

            if (isAuthenticated) {
                router.replace(routes.dashboard);
            } else {
                router.replace('/');
            }
        }
    }, [isAuthenticated, pathname, router, user]);

    return (
        <>
            {/* Mobile overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
                    onClick={onClose}
                />
            )}

            {/* Sidebar */}
            <aside
                className={`fixed top-0 left-0 h-full bg-sidebar-background text-sidebar-foreground z-50 transition-all duration-300 ease-in-out lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'
                    } ${isCollapsed ? 'w-64 lg:w-16 lg:overflow-visible' : 'w-64'} flex flex-col`}
            >
                {/* Header */}
                <div className="border-b border-sidebar-border overflow-hidden h-[73px] flex items-center justify-start lg:justify-center">
                    {/* Collapsed logo for desktop */}
                    {isCollapsed && (
                        <div className="hidden lg:flex items-center justify-center w-16 h-8">
                            <img src={'/logo.png'} alt="Facility Logo" className="w-8 h-8 object-left object-cover shrink-0" />
                        </div>
                    )}

                    {/* Standard logo for mobile, and desktop if not collapsed */}
                    <div className={`py-[20px] px-[20px] transition-all duration-300 flex-shrink-0 w-[200px] ${isCollapsed ? 'lg:hidden' : ''}`}>
                        <img src={'/logo.png'} alt="Facility Logo" className="min-w-[160px] h-8 w-auto" />
                    </div>
                </div>

                {/* Navigation */}
                <nav className={`flex-1 ${isCollapsed ? 'overflow-y-auto lg:overflow-y-visible' : 'overflow-y-auto'} py-4`}>
                    {filteredNavigationItems.map((item) => (
                        <NavItemComponent
                            key={item.label}
                            item={item}
                            pathname={pathname}
                            isOpen={expandedItems[item.label] || false}
                            onToggle={() => toggleItem(item.label)}
                            resolvedLabel={(user?.role && item.labelByRole?.[user.role]) || item.label}
                            filteredItems={filteredNavigationItems}
                            isCollapsed={isCollapsed}
                        />
                    ))}
                </nav>

                {/* User Profile */}
                <div className="p-4 border-t border-sidebar-border overflow-hidden">
                    {/* Collapsed desktop profile (vertical layout) */}
                    {isCollapsed && (
                        <div className="hidden lg:flex flex-col items-center gap-4">
                            <div className="relative group/profile w-10 h-10 bg-sidebar-accent rounded-full shrink-0 flex items-center justify-center text-sm font-medium text-sidebar-accent-foreground cursor-default">
                                {user?.initials || 'AD'}
                                {/* Tooltip for Profile Info */}
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-popover text-popover-foreground border border-border text-xs rounded-md py-2 px-3 z-50 pointer-events-none opacity-0 scale-95 group-hover/profile:opacity-100 group-hover/profile:scale-100 transition-all duration-150 ease-out origin-left whitespace-nowrap shadow-md">
                                    <p className="font-semibold">{displayName}</p>
                                    <p className="text-muted-foreground text-[10px]">{displaySubtitle}</p>
                                </div>
                            </div>
                            <button
                                onClick={logout}
                                className="relative group/logout p-2 hover:bg-sidebar-accent rounded transition-all duration-300 text-sidebar-foreground shrink-0"
                                aria-label="Logout"
                            >
                                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                </svg>
                                {/* Tooltip for Logout */}
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-popover text-popover-foreground border border-border text-xs font-medium rounded-md py-1.5 px-3 z-50 pointer-events-none opacity-0 scale-95 group-hover/logout:opacity-100 group-hover/logout:scale-100 transition-all duration-150 ease-out origin-left whitespace-nowrap shadow-md">
                                    Logout
                                </div>
                            </button>
                        </div>
                    )}

                    {/* Standard layout (visible on mobile, and on desktop if NOT collapsed) */}
                    <div className={`flex items-center justify-between gap-2 ${isCollapsed ? 'lg:hidden' : ''}`}>
                        <div className="flex items-center gap-3 shrink-0 min-w-0 flex-1">
                            <div className="w-10 h-10 bg-sidebar-accent rounded-full shrink-0 flex items-center justify-center text-sm font-medium text-sidebar-accent-foreground">
                                {user?.initials || 'AD'}
                            </div>
                            <div className="shrink-0">
                                <p className="text-sm font-medium text-sidebar-foreground truncate max-w-[120px] whitespace-nowrap">
                                    {displayName}
                                </p>
                                <p className="text-xs text-sidebar-foreground/60 truncate max-w-[120px] whitespace-nowrap">
                                    {displaySubtitle}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={logout}
                            className="p-2 hover:bg-sidebar-accent rounded transition-all duration-300 text-sidebar-foreground shrink-0"
                            aria-label="Logout"
                        >
                            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                        </button>
                    </div>
                </div>
            </aside>
        </>
    );
}

