'use client';

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import type { AxiosError } from 'axios';
import { API_CONFIG } from '@/lib/config';
import axiosInstance from '@/lib/api/interceptor';
import { getShelterLogo } from '@/lib/api/logos';
import { getShelterProfile, getEmployeeProfile, getAdminProfile } from '@/lib/api/profile';
import { verifyLoginOTP } from '@/lib/api/auth';
import type { LoginRequest, LoginResponse, AuthUser } from '@/types/auth';
import { loadsCustomRolePermissions } from '@/types/auth';
import { beginFacilitySwitch, getFacilitySwitchState, subscribeFacilitySwitch } from '@/lib/facilitySwitch';
import { getCompanySubscription } from '@/lib/api/memberPlans';

interface AuthContextType {
    isAuthenticated: boolean;
    user: AuthUser | null;
    accessToken: string | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<boolean>;
    loginWithOTP: (email: string, otp: string, role: string) => Promise<boolean>;
    loginDirect: (access_token: string, apiUser: any) => Promise<boolean>;
    logout: () => void;
    updateUser: (patch: Partial<AuthUser>) => void;
    selectCompanyShelter: (shelter: { id: string; name: string; code?: string } | null) => void;
    isFacilitySwitching: boolean;
    /** Re-fetches the active plan's features and updates user.planFeatures in context + localStorage */
    refreshPlanFeatures: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Fetches permissions for a team_member via the dedicated /roles/my-permissions endpoint.
 *  Must be called AFTER the access_token has been written to localStorage. */
async function fetchAndStoreTeamMemberPermissions(): Promise<AuthUser['permissions']> {
    try {
        const res = await axiosInstance.get('/roles/my-permissions');
        const permissions = res.data?.permissions ?? res.data?.data?.permissions;
        if (permissions) {
            localStorage.setItem('team_member_permissions', JSON.stringify(permissions));
            return permissions;
        }
    } catch (e) {
        console.warn('Could not fetch team_member role permissions:', e);
    }
    return undefined;
}

/** Fetches plan features and client count for a company or staff user.
 *  Must be called AFTER the access_token has been written to localStorage. */
async function fetchAndStorePlanFeatures(): Promise<{
    features: AuthUser['planFeatures'];
    clientCount: AuthUser['planClientCount'];
    hasPlan?: boolean;
}> {
    try {
        const res = await getCompanySubscription();
        const features = res.data?.features;
        const clientCount = res.data?.clientCount ?? null;
        const hasPlan = res.data?.hasPlan;
        if (features && features.length > 0) {
            localStorage.setItem('company_plan_features', JSON.stringify(features));
        } else {
            localStorage.removeItem('company_plan_features');
        }
        if (clientCount != null) {
            localStorage.setItem('company_plan_client_count', String(clientCount));
        }
        return { features, clientCount, hasPlan };
    } catch (e) {
        console.warn('Could not fetch company plan features:', e);
    }
    return { features: undefined, clientCount: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<AuthUser | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isFacilitySwitching, setIsFacilitySwitching] = useState(false);
    // Guard: prevents the plan-features auto-fetch from looping when the company
    // has no active plan (API returns no features, so planFeatures stays empty
    // and the effect would re-fire on every setUser call).
    const hasFetchedPlanFeatures = useRef(false);

    useEffect(() => {
        return subscribeFacilitySwitch(() => {
            setIsFacilitySwitching(getFacilitySwitchState().isActive);
        });
    }, []);

    // Whenever a company or staff user is authenticated but planFeatures haven't been loaded yet,
    // fetch them from the API. This handles:
    //   1. Users already logged in before this feature was deployed
    //   2. Any case where planFeatures is missing from the stored session
    // NOTE: We use a ref guard (hasFetchedPlanFeatures) so that when a company has no active
    // plan the API returns no features, planFeatures stays empty, and we do NOT loop.
    useEffect(() => {
        if (!isAuthenticated || isLoading) return;
        if (!user) return;
        if (user.role !== 'company' && user.role !== 'staff') return;
        if (user.planFeatures && user.planFeatures.length > 0) return; // already loaded
        if (hasFetchedPlanFeatures.current) return; // already attempted — don't loop

        hasFetchedPlanFeatures.current = true;
        fetchAndStorePlanFeatures().then(({ features, clientCount, hasPlan }) => {
            setUser((prev) => {
                if (!prev) return null;
                const updated = { ...prev, planFeatures: features, planClientCount: clientCount };
                if (hasPlan !== undefined) {
                    updated.hasPlan = hasPlan;
                }
                localStorage.setItem('user', JSON.stringify(updated));
                return updated;
            });
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated, isLoading, user?.role, user?.planFeatures]);

    // Check for existing session on mount
    useEffect(() => {
        if (typeof window !== 'undefined') {
            try {
                const authStatus = localStorage.getItem('isAuthenticated');
                const userData = localStorage.getItem('user');
                const token = localStorage.getItem('access_token');

                if (authStatus === 'true' && userData && token) {
                    try {
                        const parsedUser = JSON.parse(userData) as AuthUser;
                        // Restore team_member permissions from localStorage
                        if (loadsCustomRolePermissions(parsedUser)) {
                            const storedPerms = localStorage.getItem('team_member_permissions');
                            if (storedPerms) {
                                try { parsedUser.permissions = JSON.parse(storedPerms); } catch { /* ignore */ }
                            }
                        }
                        // Restore plan features from localStorage for company and staff
                        if (parsedUser.role === 'company' || parsedUser.role === 'staff') {
                            const storedFeatures = localStorage.getItem('company_plan_features');
                            const storedClientCount = localStorage.getItem('company_plan_client_count');
                            if (storedFeatures) {
                                try { parsedUser.planFeatures = JSON.parse(storedFeatures); } catch { /* ignore */ }
                            }
                            if (storedClientCount) {
                                try { parsedUser.planClientCount = Number(storedClientCount); } catch { /* ignore */ }
                            }
                        }
                        // Restore company/staff selected shelter from localStorage
                        if (parsedUser.role === 'company' || parsedUser.role === 'staff') {
                            const savedShelterId = localStorage.getItem('company_selected_shelter_id');
                            const savedShelterName = localStorage.getItem('company_selected_shelter_name');
                            if (savedShelterId && savedShelterName) {
                                parsedUser.shelterId = savedShelterId;
                                parsedUser.shelterName = savedShelterName;
                            } else if (parsedUser.role === 'company') {
                                // Clear any stale shelterId so the select page shows
                                parsedUser.shelterId = undefined;
                                parsedUser.shelterName = undefined;
                            }
                        }
                        setIsAuthenticated(true);
                        setUser(parsedUser);
                        setAccessToken(token);
                        setIsLoading(false);

                        // Always re-fetch granular permissions from the API on restore so that
                        // role permission changes propagate on reload (not only after re-login).
                        // Cached perms (restored above) are used as the initial value to avoid a flash.
                        if (loadsCustomRolePermissions(parsedUser)) {
                            fetchAndStoreTeamMemberPermissions().then((perms) => {
                                if (perms) {
                                    setUser(prev => {
                                        if (!prev) return null;
                                        const updated = { ...prev, permissions: perms };
                                        localStorage.setItem('user', JSON.stringify(updated));
                                        return updated;
                                    });
                                }
                            });
                        }

                        // Re-fetch active plan features on restore for company and staff
                        if (parsedUser.role === 'company' || parsedUser.role === 'staff') {
                            fetchAndStorePlanFeatures().then(({ features, clientCount, hasPlan }) => {
                                setUser(prev => {
                                    if (!prev) return null;
                                    const updated = { ...prev, planFeatures: features, planClientCount: clientCount };
                                    if (hasPlan !== undefined) {
                                        updated.hasPlan = hasPlan;
                                    }
                                    localStorage.setItem('user', JSON.stringify(updated));
                                    return updated;
                                });
                            });
                        }

                        // If shelter user is missing dhsid / firstName / lastName, backfill from /shelters/me
                        if (parsedUser.role === 'shelter' && (!parsedUser.dhsid || !parsedUser.firstName)) {
                            getShelterProfile().then((profile) => {
                                const f = profile.firstName?.[0]?.toUpperCase() || '';
                                const l = profile.lastName?.[0]?.toUpperCase() || '';
                                const initials = (f + l) || parsedUser.initials;
                                const updated = {
                                    ...parsedUser,
                                    ...(profile.dhsid && { dhsid: profile.dhsid }),
                                    ...(profile.firstName && { firstName: profile.firstName }),
                                    ...(profile.lastName && { lastName: profile.lastName }),
                                    initials,
                                };
                                setUser(updated);
                                localStorage.setItem('user', JSON.stringify(updated));
                            }).catch(() => { /* non-critical — silently ignore */ });
                        }

                        // Backfill staff/employee name for header display
                        if ((parsedUser.role === 'staff' || parsedUser.role === 'employee') && !parsedUser.firstName && !parsedUser.name) {
                            getEmployeeProfile().then((profile) => {
                                const fullName =
                                    profile.fullName?.trim() ||
                                    [profile.firstName, profile.lastName].filter(Boolean).join(' ');
                                const f = profile.firstName?.[0]?.toUpperCase() || '';
                                const l = profile.lastName?.[0]?.toUpperCase() || '';
                                const initials = (f + l) || parsedUser.initials;
                                const updated = {
                                    ...parsedUser,
                                    ...(profile.firstName && { firstName: profile.firstName }),
                                    ...(profile.lastName && { lastName: profile.lastName }),
                                    ...(fullName && { name: fullName }),
                                    initials,
                                };
                                setUser(updated);
                                localStorage.setItem('user', JSON.stringify(updated));
                            }).catch(() => { /* non-critical */ });
                        }

                        // Backfill admin/company/team_member name for header display
                        if ((parsedUser.role === 'admin' || parsedUser.role === 'company' || parsedUser.role === 'team_member') && !parsedUser.firstName) {
                            getAdminProfile().then((profile) => {
                                const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
                                const f = profile.firstName?.[0]?.toUpperCase() || '';
                                const l = profile.lastName?.[0]?.toUpperCase() || '';
                                const initials = (f + l) || parsedUser.initials;
                                const updated = {
                                    ...parsedUser,
                                    ...(profile.firstName && { firstName: profile.firstName }),
                                    ...(profile.lastName && { lastName: profile.lastName }),
                                    ...(fullName && { name: fullName }),
                                    ...(parsedUser.role === 'company' && profile.companyName && { companyName: profile.companyName }),
                                    initials,
                                };
                                setUser(updated);
                                localStorage.setItem('user', JSON.stringify(updated));
                            }).catch(() => { /* non-critical */ });
                        }
                    } catch (parseError) {
                        console.error('Failed to parse user data from localStorage:', parseError);
                        localStorage.removeItem('isAuthenticated');
                        localStorage.removeItem('user');
                        localStorage.removeItem('access_token');
                        localStorage.removeItem('shelter_logo');
                        localStorage.removeItem('shelter_profile_logo');
                    }
                }
            } catch (error) {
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
                    shelterCode: apiUser.shelterCode,
                    shelterId: apiUser.shelterId,
                    shelterName: apiUser.shelterName,
                    dhsid: (apiUser as any).dhsid,
                    customRole: apiUser.customRole,
                    ...(apiUser.role === 'company' && {
                        companyId: (apiUser as any).userId,
                        hasPlan: apiUser.hasPlan ?? false,
                    }),
                };

                setIsAuthenticated(true);
                setUser(userData);
                setAccessToken(access_token);

                if (typeof window !== 'undefined') {
                    localStorage.setItem('isAuthenticated', 'true');
                    localStorage.setItem('user', JSON.stringify(userData));
                    localStorage.setItem('access_token', access_token);
                    // Store shelter name separately for easy access
                    if (apiUser.shelterName) {
                        localStorage.setItem('shelter_name', apiUser.shelterName);
                    }

                    // Fetch and store permissions for team_member / sub_admin / staff (customRole)
                    if (loadsCustomRolePermissions(apiUser)) {
                        const perms = await fetchAndStoreTeamMemberPermissions();
                        if (perms) {
                            userData.permissions = perms;
                            setUser({ ...userData });
                            localStorage.setItem('user', JSON.stringify(userData));
                        }
                    }

                    // Fetch and store active plan features for company and staff
                    if (apiUser.role === 'company' || apiUser.role === 'staff') {
                        const { features, clientCount, hasPlan } = await fetchAndStorePlanFeatures();
                        userData.planFeatures = features;
                        userData.planClientCount = clientCount;
                        if (hasPlan !== undefined) {
                            userData.hasPlan = hasPlan;
                        }
                        setUser({ ...userData });
                        localStorage.setItem('user', JSON.stringify(userData));
                    }

                    // Store profile/logo images based on role for use in header/profile button
                    if (apiUser.role === 'shelter') {
                        // Store profile logo (for profile button on right side)
                        if ((apiUser as any).profileLogo) {
                            const profileLogo = (apiUser as any).profileLogo;
                            const profileLogoData = typeof profileLogo === 'string' && profileLogo.startsWith('data:')
                                ? profileLogo
                                : `data:image/png;base64,${profileLogo}`;
                            localStorage.setItem('shelter_profile_logo', profileLogoData);
                        }

                        // Store regular logo (for sidebar/header)
                        if ((apiUser as any).logo) {
                            const logo = (apiUser as any).logo;
                            if (typeof logo === 'string' && (logo.startsWith('data:') || logo.startsWith('http'))) {
                                localStorage.setItem('shelter_logo', logo);
                            }
                        } else if (apiUser.shelterId) {
                            // If logo not in response, fetch it
                            getShelterLogo(apiUser.shelterId).then((response) => {
                                if (response.data) {
                                    const logo = response.data.logo || response.data.file;
                                    if (logo) {
                                        localStorage.setItem('shelter_logo', logo);
                                    }
                                }
                            }).catch((error) => {
                                console.error('Failed to fetch shelter logo:', error);
                            });
                        }

                        // Fetch firstName/lastName to build proper initials
                        getShelterProfile().then((profile) => {
                            const f = profile.firstName?.[0]?.toUpperCase() || '';
                            const l = profile.lastName?.[0]?.toUpperCase() || '';
                            const initials = (f + l) || userData.initials;
                            const updated = {
                                ...userData,
                                ...(profile.firstName && { firstName: profile.firstName }),
                                ...(profile.lastName && { lastName: profile.lastName }),
                                ...(profile.timezone && { timezone: profile.timezone }),
                                initials,
                            };
                            setUser(updated);
                            localStorage.setItem('user', JSON.stringify(updated));
                        }).catch(() => { /* non-critical */ });
                    } else if (apiUser.role === 'staff' || apiUser.role === 'employee') {
                        // Store employee profile picture from login response
                        if ((apiUser as any).profilePicture) {
                            const profilePicture = (apiUser as any).profilePicture;
                            const pictureData = typeof profilePicture === 'string' && profilePicture.startsWith('data:')
                                ? profilePicture
                                : `data:image/png;base64,${profilePicture}`;
                            localStorage.setItem('employee_profile_picture', pictureData);
                        }
                        // Fetch employee profile details for header display
                        getEmployeeProfile().then((profile) => {
                            const fullName =
                                profile.fullName?.trim() ||
                                [profile.firstName, profile.lastName].filter(Boolean).join(' ');
                            const f = profile.firstName?.[0]?.toUpperCase() || '';
                            const l = profile.lastName?.[0]?.toUpperCase() || '';
                            const initials = (f + l) || userData.initials;
                            const updated = {
                                ...userData,
                                ...(profile.firstName && { firstName: profile.firstName }),
                                ...(profile.lastName && { lastName: profile.lastName }),
                                ...(fullName && { name: fullName }),
                                ...(profile.timezone && { timezone: profile.timezone }),
                                initials,
                            };
                            setUser(updated);
                            localStorage.setItem('user', JSON.stringify(updated));
                        }).catch(() => { /* non-critical */ });
                    } else if (apiUser.role === 'company') {
                        if ((apiUser as any).profilePicture) {
                            const profilePicture = (apiUser as any).profilePicture;
                            const pictureData = typeof profilePicture === 'string' && (profilePicture.startsWith('data:') || profilePicture.startsWith('http'))
                                ? profilePicture
                                : `data:image/png;base64,${profilePicture}`;
                            localStorage.setItem('company_profile_picture', pictureData);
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
                shelterCode: apiUser.shelterCode,
                shelterId: apiUser.shelterId,
                shelterName: apiUser.shelterName,
                dhsid: (apiUser as any).dhsid,
                customRole: (apiUser as any).customRole,
                ...(apiUser.role === 'company' && {
                    companyId: (apiUser as any).userId,
                    hasPlan: apiUser.hasPlan ?? false,
                }),
            };

            setIsAuthenticated(true);
            setUser(userData);
            setAccessToken(access_token);

            if (typeof window !== 'undefined') {
                localStorage.setItem('isAuthenticated', 'true');
                localStorage.setItem('user', JSON.stringify(userData));
                localStorage.setItem('access_token', access_token);
                if (apiUser.shelterName) {
                    localStorage.setItem('shelter_name', apiUser.shelterName);
                }

                // Fetch and store permissions for team_member / sub_admin / staff (customRole)
                if (loadsCustomRolePermissions(apiUser)) {
                    const perms = await fetchAndStoreTeamMemberPermissions();
                    if (perms) {
                        userData.permissions = perms;
                        setUser({ ...userData });
                        localStorage.setItem('user', JSON.stringify(userData));
                    }
                }

                // Fetch and store active plan features for company and staff
                if (apiUser.role === 'company' || apiUser.role === 'staff') {
                    const { features, clientCount, hasPlan } = await fetchAndStorePlanFeatures();
                    userData.planFeatures = features;
                    userData.planClientCount = clientCount;
                    if (hasPlan !== undefined) {
                        userData.hasPlan = hasPlan;
                    }
                    setUser({ ...userData });
                    localStorage.setItem('user', JSON.stringify(userData));
                }

                if (apiUser.role === 'shelter') {
                    if ((apiUser as any).profileLogo) {
                        const profileLogo = (apiUser as any).profileLogo;
                        const profileLogoData = typeof profileLogo === 'string' && profileLogo.startsWith('data:')
                            ? profileLogo
                            : `data:image/png;base64,${profileLogo}`;
                        localStorage.setItem('shelter_profile_logo', profileLogoData);
                    }
                    if ((apiUser as any).logo) {
                        const logo = (apiUser as any).logo;
                        if (typeof logo === 'string' && (logo.startsWith('data:') || logo.startsWith('http'))) {
                            localStorage.setItem('shelter_logo', logo);
                        }
                    } else if (apiUser.shelterId) {
                        getShelterLogo(apiUser.shelterId).then((response) => {
                            if (response.data) {
                                const logo = response.data.logo || response.data.file;
                                if (logo) localStorage.setItem('shelter_logo', logo);
                            }
                        }).catch((err) => console.error('Failed to fetch shelter logo:', err));
                    }

                    // Fetch firstName/lastName to build proper initials
                    getShelterProfile().then((profile) => {
                        const f = profile.firstName?.[0]?.toUpperCase() || '';
                        const l = profile.lastName?.[0]?.toUpperCase() || '';
                        const initials = (f + l) || userData.initials;
                        const updated = {
                            ...userData,
                            ...(profile.firstName && { firstName: profile.firstName }),
                            ...(profile.lastName && { lastName: profile.lastName }),
                            ...(profile.timezone && { timezone: profile.timezone }),
                            initials,
                        };
                        setUser(updated);
                        localStorage.setItem('user', JSON.stringify(updated));
                    }).catch(() => { /* non-critical */ });
                } else if (apiUser.role === 'staff' || apiUser.role === 'employee') {
                    if ((apiUser as any).profilePicture) {
                        const picture = (apiUser as any).profilePicture;
                        const pictureData = typeof picture === 'string' && picture.startsWith('data:')
                            ? picture
                            : `data:image/png;base64,${picture}`;
                        localStorage.setItem('employee_profile_picture', pictureData);
                    }
                    // Fetch employee profile details for header display
                    getEmployeeProfile().then((profile) => {
                        const fullName =
                            profile.fullName?.trim() ||
                            [profile.firstName, profile.lastName].filter(Boolean).join(' ');
                        const f = profile.firstName?.[0]?.toUpperCase() || '';
                        const l = profile.lastName?.[0]?.toUpperCase() || '';
                        const initials = (f + l) || userData.initials;
                        const updated = {
                            ...userData,
                            ...(profile.firstName && { firstName: profile.firstName }),
                            ...(profile.lastName && { lastName: profile.lastName }),
                            ...(fullName && { name: fullName }),
                            ...(profile.timezone && { timezone: profile.timezone }),
                            initials,
                        };
                        setUser(updated);
                        localStorage.setItem('user', JSON.stringify(updated));
                    }).catch(() => { /* non-critical */ });
                } else if (apiUser.role === 'company') {
                    if ((apiUser as any).profilePicture) {
                        const picture = (apiUser as any).profilePicture;
                        const pictureData = typeof picture === 'string' && (picture.startsWith('data:') || picture.startsWith('http'))
                            ? picture
                            : `data:image/png;base64,${picture}`;
                        localStorage.setItem('company_profile_picture', pictureData);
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

    // Direct login when MFA is disabled — receives token + user from step 1
    const loginDirect = async (access_token: string, apiUser: any): Promise<boolean> => {
        const userInitials = apiUser.email
            .split('@')[0]
            .split('.')
            .map((n: string) => n[0]?.toUpperCase() || '')
            .join('')
            .slice(0, 2) || 'AD';

        const userData: AuthUser = {
            email: apiUser.email,
            role: apiUser.role,
            name: apiUser.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
            initials: userInitials,
            shelterCode: apiUser.shelterCode,
            shelterId: apiUser.shelterId,
            shelterName: apiUser.shelterName,
            dhsid: apiUser.dhsid,
            customRole: apiUser.customRole,
            ...(apiUser.role === 'company' && {
                companyId: apiUser.userId,
                hasPlan: apiUser.hasPlan ?? false,
            }),
        };

        setIsAuthenticated(true);
        setUser(userData);
        setAccessToken(access_token);

        if (typeof window !== 'undefined') {
            localStorage.setItem('isAuthenticated', 'true');
            localStorage.setItem('user', JSON.stringify(userData));
            localStorage.setItem('access_token', access_token);
            if (apiUser.shelterName) localStorage.setItem('shelter_name', apiUser.shelterName);

            // Fetch and store permissions for team_member / sub_admin / staff (customRole)
            if (loadsCustomRolePermissions(apiUser)) {
                const perms = await fetchAndStoreTeamMemberPermissions();
                if (perms) {
                    userData.permissions = perms;
                    setUser({ ...userData });
                    localStorage.setItem('user', JSON.stringify(userData));
                }
            }

            // Fetch and store active plan features for company and staff
            if (apiUser.role === 'company' || apiUser.role === 'staff') {
                const { features, clientCount, hasPlan } = await fetchAndStorePlanFeatures();
                userData.planFeatures = features;
                userData.planClientCount = clientCount;
                if (hasPlan !== undefined) {
                    userData.hasPlan = hasPlan;
                }
                setUser({ ...userData });
                localStorage.setItem('user', JSON.stringify(userData));
            }
            if (apiUser.role === 'shelter') {
                if (apiUser.profileLogo) {
                    const logoData = typeof apiUser.profileLogo === 'string' && apiUser.profileLogo.startsWith('data:')
                        ? apiUser.profileLogo : `data:image/png;base64,${apiUser.profileLogo}`;
                    localStorage.setItem('shelter_profile_logo', logoData);
                }

                // Fetch firstName/lastName/timezone to build proper initials
                getShelterProfile().then((profile) => {
                    const f = profile.firstName?.[0]?.toUpperCase() || '';
                    const l = profile.lastName?.[0]?.toUpperCase() || '';
                    const initials = (f + l) || userData.initials;
                    const updated = {
                        ...userData,
                        ...(profile.firstName && { firstName: profile.firstName }),
                        ...(profile.lastName && { lastName: profile.lastName }),
                        ...(profile.timezone && { timezone: profile.timezone }),
                        initials,
                    };
                    setUser(updated);
                    localStorage.setItem('user', JSON.stringify(updated));
                }).catch(() => { /* non-critical */ });
            } else if (apiUser.role === 'staff' || apiUser.role === 'employee') {
                if (apiUser.profilePicture) {
                    const picData = typeof apiUser.profilePicture === 'string' && apiUser.profilePicture.startsWith('data:')
                        ? apiUser.profilePicture : `data:image/png;base64,${apiUser.profilePicture}`;
                    localStorage.setItem('employee_profile_picture', picData);
                }
                // Fetch employee profile details for header display
                getEmployeeProfile().then((profile) => {
                    const fullName =
                        profile.fullName?.trim() ||
                        [profile.firstName, profile.lastName].filter(Boolean).join(' ');
                    const f = profile.firstName?.[0]?.toUpperCase() || '';
                    const l = profile.lastName?.[0]?.toUpperCase() || '';
                    const initials = (f + l) || userData.initials;
                    const updated = {
                        ...userData,
                        ...(profile.firstName && { firstName: profile.firstName }),
                        ...(profile.lastName && { lastName: profile.lastName }),
                        ...(fullName && { name: fullName }),
                        ...(profile.timezone && { timezone: profile.timezone }),
                        initials,
                    };
                    setUser(updated);
                    localStorage.setItem('user', JSON.stringify(updated));
                }).catch(() => { /* non-critical */ });
            } else if (apiUser.role === 'company') {
                if (apiUser.profilePicture) {
                    const picData = typeof apiUser.profilePicture === 'string' && (apiUser.profilePicture.startsWith('data:') || apiUser.profilePicture.startsWith('http'))
                        ? apiUser.profilePicture
                        : `data:image/png;base64,${apiUser.profilePicture}`;
                    localStorage.setItem('company_profile_picture', picData);
                }
            }
        }
        return true;
    };

    const logout = () => {
        setIsAuthenticated(false);
        setUser(null);
        setAccessToken(null);
        hasFetchedPlanFeatures.current = false; // reset so next login re-fetches

        if (typeof window !== 'undefined') {
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('user');
            localStorage.removeItem('access_token');
            localStorage.removeItem('shelter_logo');
            localStorage.removeItem('shelter_profile_logo');
            localStorage.removeItem('shelter_name');
            localStorage.removeItem('employee_profile_picture');
            localStorage.removeItem('company_profile_picture');
            localStorage.removeItem('team_member_permissions');
            localStorage.removeItem('company_plan_features');
            localStorage.removeItem('company_selected_shelter_id');
            localStorage.removeItem('company_selected_shelter_name');
        }
    };

    const updateUser = useCallback((patch: Partial<AuthUser>) => {
        setUser((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, ...patch };
            if (typeof window !== 'undefined') {
                localStorage.setItem('user', JSON.stringify(updated));
            }
            return updated;
        });
    }, []);

    /** Company & staff: set the active facility so pages scope data to it */
    const selectCompanyShelter = (shelter: { id: string; name: string; code?: string } | null) => {
        let shouldBeginSwitch = false;

        setUser((prev) => {
            if (!prev) return prev;
            const nextShelterId = shelter?.id ?? undefined;
            shouldBeginSwitch = (prev.role === 'company' || prev.role === 'staff') && prev.shelterId !== nextShelterId;

            const updated: AuthUser = {
                ...prev,
                shelterId: nextShelterId,
                shelterName: shelter?.name ?? undefined,
                shelterCode: shelter?.code ?? undefined,
            };
            if (typeof window !== 'undefined') {
                localStorage.setItem('user', JSON.stringify(updated));
                if (shelter) {
                    localStorage.setItem('company_selected_shelter_id', shelter.id);
                    localStorage.setItem('company_selected_shelter_name', shelter.name);
                } else {
                    localStorage.removeItem('company_selected_shelter_id');
                    localStorage.removeItem('company_selected_shelter_name');
                }
            }
            return updated;
        });

        if (shouldBeginSwitch) {
            beginFacilitySwitch();
        }
    };

    const contextValue: AuthContextType = {
        isAuthenticated,
        user,
        accessToken,
        isLoading,
        login,
        loginWithOTP,
        loginDirect,
        logout,
        updateUser,
        selectCompanyShelter,
        isFacilitySwitching,
        refreshPlanFeatures: async () => {
            const { features, clientCount, hasPlan } = await fetchAndStorePlanFeatures();
            setUser((prev) => {
                if (!prev) return null;
                const updated = { ...prev, planFeatures: features, planClientCount: clientCount };
                if (hasPlan !== undefined) {
                    updated.hasPlan = hasPlan;
                }
                localStorage.setItem('user', JSON.stringify(updated));
                return updated;
            });
        },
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

