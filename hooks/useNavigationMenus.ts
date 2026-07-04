/**
 * useNavigationMenus
 *
 * Fetches menus from the database and builds a filtered navigation tree
 * based on the logged-in user's role, plan features, and permissions.
 *
 * Filtering rules:
 *  - admin       → all menus (Admin + Private)
 *  - shelter     → Private menus only, no plan gate
 *  - company     → Private menus gated by planFeature (if menu has no feature → always show)
 *  - staff (customRole) → company plan gate + permission gate
 *  - team_member / staff (no customRole) → permission gate only
 */

import { useState, useEffect, useRef } from 'react';
import type { AuthUser, PlanFeature } from '@/types/auth';
import { loadsCustomRolePermissions } from '@/types/auth';
import { getNavigationMenus, type Menu } from '@/lib/api/menus';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DynamicNavItem {
  id: string;
  menuCode: string;
  label: string;
  path: string;
  icon: string;
  parentId: string;
  order: number;
  children?: DynamicNavItem[];
  planFeature?: { id: string; name: string };
}

// ─── Lucide icon name → existing Sidebar icon key ────────────────────────────
// The Sidebar renders icons by a short key name (e.g. 'grid', 'users').
// DB stores Lucide icon names (e.g. 'LayoutDashboard', 'Users').
// This map bridges the two.

const ICON_MAP: Record<string, string> = {
  LayoutDashboard: 'grid',
  Building2: 'building',
  Building: 'building',
  Users: 'users',
  UserCheck: 'user-check',
  BedDouble: 'bed',
  ClipboardCheck: 'clipboard-check',
  Utensils: 'utensils',
  Wrench: 'wrench',
  FileBarChart: 'file-bar-chart',
  FileText: 'file-text',
  ShieldCheck: 'shield-check',
  Megaphone: 'megaphone',
  Cpu: 'cpu',
  Key: 'tag',
  Mail: 'mail',
  Clock: 'clock',
  Settings: 'settings',
  RefreshCw: 'refresh-cw',
  CalendarDays: 'calendar-days',
  Edit: 'file-text',
  // Fallback — if not mapped, use the raw string (sidebar will show empty div)
};

function mapIcon(dbIcon: string | undefined): string {
  if (!dbIcon) return 'grid';
  return ICON_MAP[dbIcon] ?? dbIcon;
}

// ─── Plan feature gate ────────────────────────────────────────────────────────

/**
 * Returns true if the menu item is allowed based on the user's plan.
 *  - If the menu has no planFeature → always allowed (no plan gate)
 *  - If it has a planFeature → must be included in the user's active plan
 */
function isAllowedByPlan(
  menu: Menu,
  planFeatures: PlanFeature[] | undefined,
  role: string | undefined,
): boolean {
  // Only apply plan gating for company and staff roles
  if (role !== 'company' && role !== 'staff') return true;

  // No feature linked → always show
  if (!menu.planFeature) return true;

  // Features not loaded yet → hide (avoid flash)
  if (!planFeatures || planFeatures.length === 0) return false;

  // Must find a matching included feature
  return planFeatures.some(
    (f) => f.label === menu.planFeature!.name && f.included,
  );
}

// ─── Permission gate ──────────────────────────────────────────────────────────

/**
 * Returns true if a menu item is allowed based on the user's permissions.
 * Used for team_member and staff-with-customRole.
 * Dashboard is always allowed. Items with no permission entry are allowed.
 */
function isAllowedByPermission(
  menu: Menu,
  permissions: AuthUser['permissions'],
): boolean {
  if (!permissions) return false;
  if (menu.menuCode === 'dashboard') return true;

  const perm = permissions[menu.menuCode];
  // If no permission entry exists for this key → show it (no restriction mapped)
  if (!perm) return true;

  return perm.view || perm.add || perm.edit || perm.delete;
}

// ─── Tree builder ─────────────────────────────────────────────────────────────

function buildTree(flatMenus: Menu[]): DynamicNavItem[] {
  const byId: Record<string, DynamicNavItem> = {};
  const roots: DynamicNavItem[] = [];

  // First pass: create all nodes
  flatMenus.forEach((m) => {
    byId[m.id] = {
      id: m.id,
      menuCode: m.menuCode,
      label: m.menuLabel,
      path: m.menuSlug,
      icon: mapIcon(m.menuIcon),
      parentId: m.parentId,
      order: m.order,
      planFeature: m.planFeature ? { id: m.planFeature.id, name: m.planFeature.name } : undefined,
    };
  });

  // Second pass: assemble tree
  flatMenus.forEach((m) => {
    if (m.parentId === '0') {
      roots.push(byId[m.id]);
    } else {
      const parent = byId[m.parentId];
      if (parent) {
        parent.children = parent.children ?? [];
        parent.children.push(byId[m.id]);
      }
    }
  });

  // Sort roots and children by order
  roots.sort((a, b) => a.order - b.order);
  roots.forEach((r) => {
    if (r.children) r.children.sort((a, b) => a.order - b.order);
  });

  return roots;
}

// ─── Access Type gate ─────────────────────────────────────────────────────────

/**
 * Returns true if the menu's accessType includes the given role.
 * accessType is now a comma-separated string of roles, e.g. "admin,company,staff".
 * An empty accessType means the menu is hidden from everyone.
 */
function isAllowedByAccessType(menu: Menu, role: string): boolean {
  if (!menu.accessType) return false;
  const allowedRoles = menu.accessType.split(',').map((r) => r.trim());
  return allowedRoles.includes(role);
}

// ─── Main filter function ─────────────────────────────────────────────────────

function filterMenus(
  flatMenus: Menu[],
  user: AuthUser | null,
): Menu[] {
  if (!user) return [];

  const role = user.role;
  const planFeatures = user.planFeatures;
  const permissions = user.permissions;

  // Determine if this user is permission-gated (team_member / staff with customRole)
  const isPermissionGated = loadsCustomRolePermissions(user);
  const hasPermissions = !!permissions && Object.keys(permissions).length > 0;

  return flatMenus.filter((menu) => {
    // 1. Role/access type gate — menu's accessType must include the user's role
    if (!isAllowedByAccessType(menu, role)) return false;

    // 2. Plan gate (company / staff) — menu with planFeature requires it in user's plan
    if (!isAllowedByPlan(menu, planFeatures, role)) return false;

    // 3. Permission gate — team_member / staff with customRole check their permissions
    if (isPermissionGated) {
      if (!hasPermissions) return menu.menuCode === 'dashboard';
      return isAllowedByPermission(menu, permissions);
    }

    return true;
  });
}


// ─── Global Cache ─────────────────────────────────────────────────────────────

let cachedMenus: Menu[] | null = null;
let fetchPromise: Promise<Menu[]> | null = null;
const updateListeners = new Set<() => void>();

export function refreshNavigationMenus() {
  cachedMenus = null;
  fetchPromise = null;
  updateListeners.forEach(listener => listener());
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useNavigationMenus(user: AuthUser | null): {
  navItems: DynamicNavItem[];
  isLoading: boolean;
} {
  const [flatMenus, setFlatMenus] = useState<Menu[]>(cachedMenus || []);
  const [isLoading, setIsLoading] = useState(!cachedMenus);

  useEffect(() => {
    if (!user) return;

    const loadMenus = () => {
      if (cachedMenus) {
        setFlatMenus(cachedMenus);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      if (!fetchPromise) {
        fetchPromise = getNavigationMenus()
          .then((menus) => {
            cachedMenus = menus;
            return menus;
          })
          .catch(() => {
            return [];
          });
      }

      fetchPromise.then((menus) => {
        setFlatMenus(menus);
        setIsLoading(false);
      });
    };

    loadMenus();

    updateListeners.add(loadMenus);
    return () => {
      updateListeners.delete(loadMenus);
    };
  }, [user]);

  // Re-run filtering whenever user's plan/permissions change (no re-fetch)
  const filtered = filterMenus(flatMenus, user);

  // Remove parent items that would end up with no children after filtering
  // (e.g. Work Orders parent when all children are plan-gated)
  const filteredWithParents = filtered.filter((m) => {
    if (m.menuSlug !== '#') return true; // leaf — keep
    // Parent — keep only if at least one child is in the filtered set
    return filtered.some((c) => c.parentId === m.id);
  });

  const navItems = buildTree(filteredWithParents);

  return { navItems, isLoading };
}
