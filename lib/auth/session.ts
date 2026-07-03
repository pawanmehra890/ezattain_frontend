export function checkLocalStorageAuth(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const authStatus = localStorage.getItem('isAuthenticated');
    const token = localStorage.getItem('access_token');
    return authStatus === 'true' && token !== null;
  } catch {
    return false;
  }
}

export function getStoredUser(): {
  role?: string;
  hasPlan?: boolean;
  email?: string;
} | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
