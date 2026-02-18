'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { AxiosError } from 'axios';
import { API_CONFIG } from '@/lib/config';
import axiosInstance from '@/lib/api/interceptor';
import { getFacilityLogo } from '@/lib/api/logos';
import { verifyLoginOTP } from '@/lib/api/auth';
import type { LoginRequest, LoginResponse, AuthUser } from '@/types/auth';

interface AuthContextType {
    isAuthenticated: boolean;
    user: AuthUser | null;
    accessToken: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<boolean>;
    loginWithOTP: (email: string, otp: string, role: string) => Promise<boolean>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<AuthUser | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Check for existing session on mount
    useEffect(() => {
        if (typeof window !== 'undefined') {
            try {
                const authStatus = localStorage.getItem('isAuthenticated');
                const userData = localStorage.getItem('user');
                const token = localStorage.getItem('access_token');

                if (authStatus === 'true' && userData && token) {
                    try {
                        const parsedUser = JSON.parse(userData);
                        setIsAuthenticated(true);
                        setUser(parsedUser);
                        setAccessToken(token);
                    } catch (parseError) {
                        // If JSON parse fails, clear corrupted data
                        console.error('Failed to parse user data from localStorage:', parseError);
                        localStorage.removeItem('isAuthenticated');
                        localStorage.removeItem('user');
                        localStorage.removeItem('access_token');
                        localStorage.removeItem('facility_logo');
                        localStorage.removeItem('facility_profile_logo');
                    }
                }
            } catch (error) {
                // Handle any localStorage errors (e.g., in private browsing mode)
                console.error('Error accessing localStorage:', error);
            } finally {
                setIsLoading(false);
            }
        } else {
            setIsLoading(false);
        }
    }, []);

    const login = async (email: string, password: string): Promise<boolean> => {
        try {
            const loginRequest: LoginRequest = {
                email,
                password,
            };

            // Use skipAuth for login endpoint since we don't have a token yet
            const response = await axiosInstance.post<LoginResponse>(
                API_CONFIG.ENDPOINTS.AUTH.LOGIN,
                loginRequest,
                { skipAuth: true }
            );

            const data = response.data;

            if (data.statusCode === 200 && data.data) {
                const { access_token, user: apiUser } = data.data;

                // Create user object with initials
                const userInitials = apiUser.email
                    .split('@')[0]
                    .split('.')
                    .map((n) => n[0]?.toUpperCase() || '')
                    .join('')
                    .slice(0, 2) || 'AD';

                const userData: AuthUser = {
                    email: apiUser.email,
                    role: apiUser.role,
                    name: apiUser.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
                    initials: userInitials,
                    facilityCode: apiUser.facilityCode,
                    facilityId: apiUser.facilityId,
                    facilityName: apiUser.facilityName,
                };

                setIsAuthenticated(true);
                setUser(userData);
                setAccessToken(access_token);

                if (typeof window !== 'undefined') {
                    localStorage.setItem('isAuthenticated', 'true');
                    localStorage.setItem('user', JSON.stringify(userData));
                    localStorage.setItem('access_token', access_token);
                    // Store facility name separately for easy access
                    if (apiUser.facilityName) {
                        localStorage.setItem('facility_name', apiUser.facilityName);
                    }

                    // Store profile/logo images based on role for use in header/profile button
                    if (apiUser.role === 'facility') {
                        // Store profile logo (for profile button on right side)
                        if ((apiUser as any).profileLogo) {
                            const profileLogo = (apiUser as any).profileLogo;
                            const profileLogoData = typeof profileLogo === 'string' && profileLogo.startsWith('data:')
                                ? profileLogo
                                : `data:image/png;base64,${profileLogo}`;
                            localStorage.setItem('facility_profile_logo', profileLogoData);
                        }

                        // Store regular logo (for sidebar/header)
                        if ((apiUser as any).logo) {
                            const logo = (apiUser as any).logo;
                            if (typeof logo === 'string' && (logo.startsWith('data:') || logo.startsWith('http'))) {
                                localStorage.setItem('facility_logo', logo);
                            }
                        } else if (apiUser.facilityId) {
                            // If logo not in response, fetch it
                            getFacilityLogo(apiUser.facilityId).then((response) => {
                                if (response.data) {
                                    const logo = response.data.logo || response.data.file;
                                    if (logo) {
                                        localStorage.setItem('facility_logo', logo);
                                    }
                                }
                            }).catch((error) => {
                                console.error('Failed to fetch facility logo:', error);
                            });
                        }
                    } else if (apiUser.role === 'staff' || apiUser.role === 'employee') {
                        // Store employee profile picture from login response
                        if ((apiUser as any).profilePicture) {
                            const profilePicture = (apiUser as any).profilePicture;
                            const pictureData = typeof profilePicture === 'string' && profilePicture.startsWith('data:')
                                ? profilePicture
                                : `data:image/png;base64,${profilePicture}`;
                            localStorage.setItem('employee_profile_picture', pictureData);
                        }
                    }
                }

                return true;
            } else {
                throw new Error(data.message || 'Login failed');
            }
        } catch (error) {
            console.error('Login error:', error);

            const axiosError = error as AxiosError<{ message?: string; error?: string }>;
            const message =
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                axiosError.message ||
                'Login failed';

            // Surface a clean error message to the caller (login page)
            throw new Error(message);
        }
    };

    const loginWithOTP = async (email: string, otp: string, role: string): Promise<boolean> => {
        try {
            const data = await verifyLoginOTP({ email, otp, role });

            const { access_token, user: apiUser } = data;

            const userInitials = apiUser.email
                .split('@')[0]
                .split('.')
                .map((n) => n[0]?.toUpperCase() || '')
                .join('')
                .slice(0, 2) || 'AD';

            const userData: AuthUser = {
                email: apiUser.email,
                role: apiUser.role,
                name: apiUser.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
                initials: userInitials,
                facilityCode: apiUser.facilityCode,
                facilityId: apiUser.facilityId,
                facilityName: apiUser.facilityName,
            };

            setIsAuthenticated(true);
            setUser(userData);
            setAccessToken(access_token);

            if (typeof window !== 'undefined') {
                localStorage.setItem('isAuthenticated', 'true');
                localStorage.setItem('user', JSON.stringify(userData));
                localStorage.setItem('access_token', access_token);
                if (apiUser.facilityName) {
                    localStorage.setItem('facility_name', apiUser.facilityName);
                }

                if (apiUser.role === 'facility') {
                    if ((apiUser as any).profileLogo) {
                        const profileLogo = (apiUser as any).profileLogo;
                        const profileLogoData = typeof profileLogo === 'string' && profileLogo.startsWith('data:')
                            ? profileLogo
                            : `data:image/png;base64,${profileLogo}`;
                        localStorage.setItem('facility_profile_logo', profileLogoData);
                    }
                    if ((apiUser as any).logo) {
                        const logo = (apiUser as any).logo;
                        if (typeof logo === 'string' && (logo.startsWith('data:') || logo.startsWith('http'))) {
                            localStorage.setItem('facility_logo', logo);
                        }
                    } else if (apiUser.facilityId) {
                        getFacilityLogo(apiUser.facilityId).then((response) => {
                            if (response.data) {
                                const logo = response.data.logo || response.data.file;
                                if (logo) localStorage.setItem('facility_logo', logo);
                            }
                        }).catch((err) => console.error('Failed to fetch facility logo:', err));
                    }
                } else if (apiUser.role === 'staff' || apiUser.role === 'employee') {
                    if ((apiUser as any).profilePicture) {
                        const picture = (apiUser as any).profilePicture;
                        const pictureData = typeof picture === 'string' && picture.startsWith('data:')
                            ? picture
                            : `data:image/png;base64,${picture}`;
                        localStorage.setItem('employee_profile_picture', pictureData);
                    }
                }
            }

            return true;
        } catch (error) {
            console.error('Login with OTP error:', error);
            const axiosError = error as AxiosError<{ message?: string; error?: string }>;
            const message =
                axiosError.response?.data?.message ||
                axiosError.response?.data?.error ||
                (error instanceof Error ? error.message : 'OTP verification failed');
            throw new Error(message);
        }
    };

    const logout = () => {
        setIsAuthenticated(false);
        setUser(null);
        setAccessToken(null);

        if (typeof window !== 'undefined') {
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('user');
            localStorage.removeItem('access_token');
            localStorage.removeItem('facility_logo');
            localStorage.removeItem('facility_profile_logo');
            localStorage.removeItem('facility_name');
            localStorage.removeItem('employee_profile_picture');
        }
    };

    const contextValue: AuthContextType = {
        isAuthenticated,
        user,
        accessToken,
        isLoading,
        login,
        loginWithOTP,
        logout,
    };

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

