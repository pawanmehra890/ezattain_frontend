// Login Request Interface
export interface LoginRequest {
  email: string;
  password: string;
}

// Login Response Interfaces
export interface LoginUser {
  email: string;
  role: string;
  facilityCode?: string;
  facilityId?: string;
  facilityName?: string;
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
  facilityCode?: string;
  facilityId?: string;
  facilityName?: string;
}

