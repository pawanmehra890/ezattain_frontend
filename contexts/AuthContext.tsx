'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { AxiosError } from 'axios';
import { API_CONFIG } from '@/lib/config';
import axiosInstance from '@/lib/api/interceptor';
import type { LoginRequest, LoginResponse, AuthUser } from '@/types/auth';

interface AuthContextType {
    isAuthenticated: boolean;
    user: AuthUser | null;
    accessToken: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<boolean>;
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
                // For shelter users, use shelterName; for others, derive from email
                const userName = apiUser.role === 'shelter' && apiUser.shelterName
                    ? apiUser.shelterName
                    : apiUser.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

                const userInitials = apiUser.role === 'shelter' && apiUser.shelterName
                    ? apiUser.shelterName
                        .split(' ')
                        .map((n) => n[0]?.toUpperCase() || '')
                        .join('')
                        .slice(0, 2) || 'SH'
                    : apiUser.email
                        .split('@')[0]
                        .split('.')
                        .map((n) => n[0]?.toUpperCase() || '')
                        .join('')
                        .slice(0, 2) || 'AD';

                const userData: AuthUser = {
                    email: apiUser.email,
                    role: apiUser.role,
                    name: userName,
                    initials: userInitials,
                    shelterCode: apiUser.shelterCode,
                    shelterId: apiUser.shelterId,
                };

                setIsAuthenticated(true);
                setUser(userData);
                setAccessToken(access_token);

                if (typeof window !== 'undefined') {
                    localStorage.setItem('isAuthenticated', 'true');
                    localStorage.setItem('user', JSON.stringify(userData));
                    localStorage.setItem('access_token', access_token);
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

    const logout = () => {
        setIsAuthenticated(false);
        setUser(null);
        setAccessToken(null);

        if (typeof window !== 'undefined') {
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('user');
            localStorage.removeItem('access_token');
        }
    };

    const contextValue: AuthContextType = {
        isAuthenticated,
        user,
        accessToken,
        isLoading,
        login,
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

