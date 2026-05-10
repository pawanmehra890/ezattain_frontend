'use client';

import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_TIMEZONE } from '@/lib/utils/timezone';

/**
 * Returns the IANA timezone string for the currently logged-in user.
 * Falls back to DEFAULT_TIMEZONE if none is set.
 */
export function useTimezone(): string {
  const { user } = useAuth();

  console.log('DEFAULT_TIMEZONE', DEFAULT_TIMEZONE)
  return user?.timezone || DEFAULT_TIMEZONE;
}
