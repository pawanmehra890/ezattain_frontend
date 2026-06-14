'use client';

import { useState, useEffect, useCallback } from 'react';
import { getAdminProfile, getShelterProfile, getEmployeeProfile } from '@/lib/api/profile';
import type { AuthUser } from '@/types/auth';

export function resolveUserDisplayName(authUser?: AuthUser | null): string {
  if (!authUser) return 'User';
  if (authUser.firstName || authUser.lastName) {
    return [authUser.firstName, authUser.lastName].filter(Boolean).join(' ');
  }
  if (authUser.name?.trim()) return authUser.name;
  if (authUser.role === 'company') {
    return authUser.companyName || authUser.email;
  }
  return authUser.email || 'User';
}

export function getUserRoleDisplay(user?: AuthUser | null): string {
  if (!user?.role) return '';
  if (user.role === 'team_member') {
    return user.customRole || 'Team Member';
  }
  const roleMap: Record<string, string> = {
    admin: 'Super Admin',
    shelter: 'Facility Admin',
    staff: 'Staff Member',
    employee: 'Employee',
    company: 'Company',
  };
  return roleMap[user.role] || user.role;
}

export function getUserDisplaySubtitle(user?: AuthUser | null): string {
  if (!user) return '';
  if (user.role === 'company') {
    return user.email;
  }
  return getUserRoleDisplay(user);
}

export function useUserDisplayName(user?: AuthUser | null) {
  const [displayName, setDisplayName] = useState('');

  const resolveFromUser = useCallback(
    (authUser?: AuthUser | null) => resolveUserDisplayName(authUser),
    [],
  );

  useEffect(() => {
    if (!user) {
      setDisplayName('User');
      return;
    }

    setDisplayName(resolveFromUser(user));

    const fetchProfileName = async () => {
      try {
        if (user.role === 'admin' || user.role === 'company' || user.role === 'team_member') {
          const profile = await getAdminProfile();
          const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
          if (name) {
            setDisplayName(name);
            return;
          }
          if (user.role === 'company' && profile.companyName) {
            setDisplayName(profile.companyName);
          }
        } else if (user.role === 'shelter') {
          const profile = await getShelterProfile();
          const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
          if (name) setDisplayName(name);
        } else if (user.role === 'staff' || user.role === 'employee') {
          const profile = await getEmployeeProfile();
          const name =
            profile.fullName?.trim() ||
            [profile.firstName, profile.lastName].filter(Boolean).join(' ');
          if (name) setDisplayName(name);
        }
      } catch {
        // Keep name derived from auth context
      }
    };

    fetchProfileName();
  }, [user, resolveFromUser]);

  return {
    displayName: displayName || resolveFromUser(user),
    displaySubtitle: getUserDisplaySubtitle(user),
  };
}
