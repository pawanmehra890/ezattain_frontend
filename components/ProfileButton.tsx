'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';
import { User, LogOut } from 'lucide-react';
import { useUserDisplayName } from '@/hooks/useUserDisplayName';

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
  const { displayName, displaySubtitle } = useUserDisplayName(user);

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

  // Primary label in header trigger and dropdown (logged-in person's name)
  const getDisplayName = () => displayName;
  const getDisplaySubtitle = () => displaySubtitle;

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
    <div className="relative shrink-0">
      {/* Profile Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-3 px-2 py-1.5 rounded-lg text-left transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 shrink-0"
        aria-label="Profile menu"
        aria-expanded={isOpen}
      >
        <div className="flex flex-col items-end justify-center shrink-0 max-w-[120px] sm:max-w-[180px]">
          <span className="text-sm font-medium text-foreground truncate w-full text-right">
            {getDisplayName()}
          </span>
          <span className="text-xs text-muted-foreground truncate w-full text-right hidden sm:block">
            {getDisplaySubtitle()}
          </span>
        </div>

        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-primary-foreground shadow-sm shrink-0">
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
