// Login Request Interface
export interface LoginRequest {
  email: string;
  password: string;
}

// Login Response Interfaces
export interface LoginUser {
  email: string;
  role: string;
  shelterCode?: string;
  shelterId?: string;
  shelterName?: string;
  dhsid?: string;
  customRole?: string;
  hasPlan?: boolean;
  companyName?: string;
}

export interface LoginResponseData {
  access_token: string;
  user: LoginUser;
}

export interface LoginResponse {
  statusCode: number;
  message: string;
  data: LoginResponseData;
}

export interface PlanFeature {
  featureId: string;
  label: string;
  value?: string;
  included: boolean;
}

// Auth User Interface (for context)
export interface AuthUser {
  email: string;
  role: string;
  name: string;
  initials: string;
  firstName?: string;
  lastName?: string;
  shelterCode?: string;
  shelterId?: string;
  shelterName?: string;
  dhsid?: string;
  // team_member specific
  customRole?: string;          // Role name e.g. "Manager"
  permissions?: Record<string, { add: boolean; view: boolean; edit: boolean; delete: boolean }>;
  timezone?: string;            // IANA timezone e.g. "America/New_York"
  // company specific
  companyId?: string;           // The company's own userId (from JWT)
  companyName?: string;
  hasPlan?: boolean;            // Whether company has selected a subscription plan
  planFeatures?: PlanFeature[]; // Active plan features
  planClientCount?: number | null; // Client count limit from active plan subscription
}

export function isSubAdminUser(user?: { role?: string; customRole?: string }): boolean {
  return user?.role === 'admin' && user?.customRole === 'sub_admin';
}

export function isSuperAdminUser(user?: { role?: string; customRole?: string }): boolean {
  return user?.role === 'admin' && user?.customRole !== 'sub_admin';
}

/** Accounts that load granular permissions from /roles/my-permissions */
export function usesTeamMemberPermissions(user?: { role?: string; customRole?: string }): boolean {
  return user?.role === 'team_member' || isSubAdminUser(user);
}

/**
 * Accounts whose granular permissions are loaded from /roles/my-permissions based on
 * their assigned customRole. Includes team_member, sub_admin, and staff. Staff sidebar
 * visibility is driven by these permissions (their customRole is stored in the roles table).
 */
export function loadsCustomRolePermissions(user?: { role?: string; customRole?: string }): boolean {
  return usesTeamMemberPermissions(user) || (user?.role === 'staff' && !!user?.customRole);
}

