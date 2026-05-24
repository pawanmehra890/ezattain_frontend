'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';
import { User, LogOut } from 'lucide-react';

interface ProfileButtonProps {
  userLogo?: string | null;
  isLoadingLogo?: boolean;
}

export default function ProfileButton({ userLogo, isLoadingLogo }: ProfileButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { user, logout } = useAuth();
  const router = useRouter();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        buttonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Get user initials for display
  const getUserInitials = () => {
    if (!user) return 'U';
    if (user.initials) return user.initials;
    // Prefer firstName + lastName
    if (user.firstName || user.lastName) {
      const f = user.firstName?.[0]?.toUpperCase() || '';
      const l = user.lastName?.[0]?.toUpperCase() || '';
      return (f + l) || f || l || 'U';
    }
    if (user.name) {
      const parts = user.name.split(' ');
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return user.name.substring(0, 2).toUpperCase();
    }
    if (user.email) {
      return user.email.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  // Primary label in header trigger and dropdown
  const getDisplayName = () => {
    if (!user) return 'User';
    if (user.role === 'company') {
      return user.companyName || user.name || user.email;
    }
    return user.shelterName || user.name || 'Admin User';
  };

  // Secondary label under the name
  const getDisplaySubtitle = () => {
    if (!user) return '';
    if (user.role === 'company') {
      return user.email;
    }
    return getRoleDisplay();
  };

  // Get user role display text
  const getRoleDisplay = () => {
    if (!user?.role) return '';
    if (user.role === 'team_member') {
      return (user as any).customRole || 'Team Member';
    }
    const roleMap: Record<string, string> = {
      admin: 'Super Admin',
      shelter: 'Facility Admin',
      staff: 'Staff Member',
      employee: 'Employee',
      company: 'Company',
    };
    return roleMap[user.role] || user.role;
  };

  const handleProfileClick = () => {
    setIsOpen(false);
    router.push(routes.profile);
  };

  const handleLogout = async () => {
    setIsOpen(false);
    await logout();
    router.push(routes.login);
  };

  return (
    <div className="relative">
      {/* Profile Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-2 py-1.5 rounded-lg text-left transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        aria-label="Profile menu"
        aria-expanded={isOpen}
      >
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-primary-foreground shadow-sm">
          {isLoadingLogo ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-foreground"></div>
          ) : userLogo ? (
            <img
              src={userLogo}
              alt="Profile"
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <span className="text-sm font-semibold">
              {getUserInitials()}
            </span>
          )}
        </div>

        <div className="hidden md:block min-w-0">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate max-w-[180px]">
            {getDisplayName()}
          </p>
          <p className="text-xs text-gray-400 truncate max-w-[180px]">
            {getDisplaySubtitle()}
          </p>
        </div>
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute right-0 mt-2 w-72 bg-card rounded-lg shadow-lg border border-border overflow-hidden animate-fade-in-scale z-50"
        >
          {/* User Info Header */}
          <div className="px-4 py-3 border-b border-border bg-muted/50">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground">
                {userLogo ? (
                  <img
                    src={userLogo}
                    alt="Profile"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-semibold">
                    {getUserInitials()}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-card-foreground truncate">
                  {getDisplayName()}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {getDisplaySubtitle()}
                </p>
                {user?.role === 'shelter' && (
                  <div className="mt-1 space-y-0.5">
                    {user?.shelterCode && (
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-card-foreground">SID:</span>{' '}
                        <span className="font-mono">{user.shelterCode}</span>
                      </p>
                    )}
                    {user?.dhsid && (
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-card-foreground">DHS ID:</span>{' '}
                        <span className="font-mono">{user.dhsid}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="py-1">
            <button
              onClick={handleProfileClick}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-card-foreground hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <User className="w-5 h-5 text-muted-foreground" />
              <span>My Profile</span>
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
