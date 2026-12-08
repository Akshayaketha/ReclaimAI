import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Bot,
  CheckCheck,
  ChevronDown,
  FileSearch,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useReclaim } from '../services/store';
import { AppView } from '../types';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'Overview',
  login: 'Sign In',
  signup: 'Create Account',
  'forgot-password': 'Reset Password',
  dashboard: 'Overview',
  'lost-items': 'Lost Items',
  'found-items': 'Found Items',
  'report-lost': 'Report Lost Item',
  'report-found': 'Report Found Item',
  matching: 'AI Matches',
  verification: 'Ownership Verification',
  recovery: 'Recovery Tracker',
  activity: 'AI Agent Center',
  history: 'Activity History',
  notifications: 'Notifications',
  settings: 'Settings',
  admin: 'Admin Operations',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const WorkspaceLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    view,
    setView,
    userProfile,
    isDemoMode,
    isAdminUser,
    signOutUser,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    setSelectedMatchId,
    globalSearchQuery,
    setGlobalSearchQuery,
    stats,
    isOrchestrating,
    loadingData,
  } = useReclaim();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifPopoverOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = userProfile?.fullName || 'Campus Member';
  const displayEmail = userProfile?.email || 'member@university.edu';
  const initials = useMemo(() => getInitials(displayName), [displayName]);

  const workspaceNav: NavItem[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'lost-items', label: 'Lost Items', icon: FileSearch, badge: stats.lostCount },
    { id: 'found-items', label: 'Found Items', icon: PackageCheck, badge: stats.foundCount },
    { id: 'matching', label: 'AI Matches', icon: Sparkles, badge: stats.potentialMatches || undefined },
    { id: 'recovery', label: 'Recovery Tracker', icon: CheckCheck },
  ];

  const intelligenceNav: NavItem[] = [
    { id: 'activity', label: 'AI Agent Center', icon: Bot },
    { id: 'history', label: 'Activity History', icon: History },
  ];

  const managementNav: NavItem[] = [
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotificationCount || undefined,
    },
    { id: 'settings', label: 'Settings', icon: Settings },
    ...(isAdminUser
      ? [
          {
            id: 'admin' as AppView,
            label: 'Admin Operations',
            icon: ShieldAlert,
            badge: stats.adminReviewQueue || undefined,
          },
        ]
      : []),
  ];

  const handleNavigate = (id: AppView) => {
    setView(id);
    setMobileMenuOpen(false);
  };

  const renderNavSection = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[11px] font-semibold tracking-[0.07em] text-[#777D8C] uppercase">
        {title}
      </p>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive =
          view === item.id ||
          (item.id === 'lost-items' && view === 'report-lost') ||
          (item.id === 'found-items' && view === 'report-found') ||
          (item.id === 'matching' && view === 'verification');
        const showLivePulse = item.id === 'activity' && isOrchestrating;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavigate(item.id)}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
              isActive
                ? 'bg-[#F1F0FA] font-semibold text-[#6558D3]'
                : 'text-[#202433]/80 hover:bg-[#F8F8F6] hover:text-[#202433]'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#6558D3]' : 'text-[#777D8C] group-hover:text-[#202433]'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </span>
            {showLivePulse ? (
              <span className="relative flex h-2 w-2 shrink-0" title="AI pipeline active">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6558D3] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#6558D3]" />
              </span>
            ) : typeof item.badge === 'number' && item.badge > 0 ? (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                  isActive
                    ? 'bg-white text-[#6558D3]'
                    : 'bg-[#F8F8F6] text-[#777D8C] group-hover:bg-[#EAEAF0]/70'
                }`}
              >
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#EAEAF0] px-5">
        <BrandLogo onClick={() => handleNavigate('dashboard')} />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-[#777D8C] hover:bg-[#F8F8F6] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {renderNavSection('Workspace', workspaceNav)}
        {renderNavSection('Intelligence', intelligenceNav)}
        {renderNavSection('Management', managementNav)}
      </nav>

      {/* Bottom Profile Card */}
      <div className="shrink-0 border-t border-[#EAEAF0] p-3">
        <div className="rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6558D3] font-display text-xs font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#202433]">{displayName}</p>
              <p className="truncate text-[11px] text-[#777D8C]">{displayEmail}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-[#EAEAF0] pt-2 text-[11px]">
            <span className="font-medium text-[#777D8C]">
              {isDemoMode ? 'Demo Workspace' : userProfile?.institution || 'Campus Verified'}
            </span>
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="font-semibold text-[#6558D3] hover:underline"
            >
              Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#202433]">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[250px] border-r border-[#EAEAF0] bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#202433]/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-[264px] border-r border-[#EAEAF0] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-[250px]">
        {/* Minimal Top Utility Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#EAEAF0] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-[#EAEAF0] bg-white p-2 text-[#202433] hover:bg-[#F8F8F6] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <span className="hidden text-xs font-semibold text-[#777D8C] sm:inline-block">
              {VIEW_TITLES[view]}
            </span>

            {/* Global Search */}
            <div className="relative max-w-md flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#777D8C]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearchQuery.trim()) {
                    if (view !== 'lost-items' && view !== 'found-items' && view !== 'matching') {
                      handleNavigate('lost-items');
                    }
                  }
                }}
                placeholder="Search lost & found items, locations, brands..."
                aria-label="Search campus items"
                className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] py-1.5 pr-8 pl-9 text-xs text-[#202433] placeholder:text-[#777D8C]/75 focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15 sm:text-[13px]"
              />
              {globalSearchQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#777D8C] hover:text-[#202433]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isOrchestrating && (
              <button
                type="button"
                onClick={() => handleNavigate('activity')}
                className="hidden items-center gap-1.5 rounded-lg bg-[#F1F0FA] px-2.5 py-1.5 text-xs font-semibold text-[#6558D3] sm:inline-flex"
              >
                <Activity className="h-3.5 w-3.5 animate-pulse" />
                Agents Running
              </button>
            )}

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifPopoverOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Open notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAEAF0] bg-white text-[#202433] transition hover:bg-[#F8F8F6]"
              >
                <Bell className="h-4 w-4 text-[#777D8C]" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#6558D3] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white shadow-xl shadow-[#202433]/10 sm:w-96">
                  <div className="flex items-center justify-between border-b border-[#EAEAF0] px-4 py-3">
                    <span className="text-xs font-semibold text-[#202433]">
                      Notifications ({unreadNotificationCount} unread)
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-semibold text-[#6558D3] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifPopoverOpen(false);
                          handleNavigate('notifications');
                        }}
                        className="text-[11px] font-medium text-[#777D8C] hover:text-[#202433]"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 divide-y divide-[#EAEAF0] overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifPopoverOpen(false);
                          if (n.relatedMatchId) {
                            setSelectedMatchId(n.relatedMatchId);
                            handleNavigate('matching');
                          }
                        }}
                        className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-[#F8F8F6] ${
                          !n.read ? 'bg-[#F1F0FA]/50' : ''
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                            !n.read ? 'bg-[#6558D3]' : 'bg-[#EAEAF0]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#202433]">{n.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#777D8C]">
                            {n.message}
                          </p>
                        </div>
                      </button>
                    ))}
                    {notifications.length === 0 && (
                      <p className="px-4 py-8 text-center text-xs text-[#777D8C]">
                        No notifications yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifPopoverOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-[#EAEAF0] bg-white py-1.5 pr-2.5 pl-1.5 text-left transition hover:bg-[#F8F8F6]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F1F0FA] font-display text-[11px] font-bold text-[#6558D3]">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate text-xs font-semibold text-[#202433] sm:inline-block">
                  {displayName.split(' ')[0]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#777D8C]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white py-1.5 shadow-xl shadow-[#202433]/10">
                  <div className="border-b border-[#EAEAF0] px-4 py-2.5">
                    <p className="truncate text-xs font-semibold text-[#202433]">{displayName}</p>
                    <p className="truncate text-[11px] text-[#777D8C]">{displayEmail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleNavigate('settings');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-medium text-[#202433] hover:bg-[#F8F8F6]"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#777D8C]" />
                    Account Settings
                  </button>
                  {isAdminUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleNavigate('admin');
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-medium text-[#202433] hover:bg-[#F8F8F6]"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-[#777D8C]" />
                      Admin Operations
                    </button>
                  )}
                  <div className="my-1 border-t border-[#EAEAF0]" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      signOutUser();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {loadingData ? (
            <div className="space-y-6">
              <div className="h-10 w-64 animate-pulse rounded-xl bg-[#EAEAF0]/70" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-2xl border border-[#EAEAF0] bg-white"
                  />
                ))}
              </div>
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="h-80 animate-pulse rounded-2xl border border-[#EAEAF0] bg-white lg:col-span-2" />
                <div className="h-80 animate-pulse rounded-2xl border border-[#EAEAF0] bg-white" />
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
};
