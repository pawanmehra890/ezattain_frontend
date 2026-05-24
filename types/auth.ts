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
}

