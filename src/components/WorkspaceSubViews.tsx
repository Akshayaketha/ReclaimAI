import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Clock,
  Loader2,
  LogOut,
  Shield,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useReclaim } from '../services/store';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ActivityHistoryView: React.FC = () => {
  const { agentLogs, globalSearchQuery, setView } = useReclaim();

  const filteredLogs = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return agentLogs;
    return agentLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        (l.status || '').toLowerCase().includes(q)
    );
  }, [agentLogs, globalSearchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
            Activity History
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            Chronological audit trail of multi-agent extractions, match scores, and recovery steps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setView('activity')}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#F1F0FA] px-4 py-2 text-xs font-semibold text-[#6558D3] hover:bg-[#E7E5F8] sm:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Open Live Agent Center
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white">
        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#777D8C]">
            No activity history entries match your search.
          </div>
        ) : (
          <div className="divide-y divide-[#EAEAF0]">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-[#202433]">
                      {log.action}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        log.status === 'failed'
                          ? 'bg-rose-50 text-rose-600'
                          : log.status === 'skipped'
                          ? 'bg-[#F8F8F6] text-[#777D8C]'
                          : 'bg-[#EAF7F2] text-[#259B72]'
                      }`}
                    >
                      {log.status || 'completed'}
                    </span>
                    {typeof log.confidence === 'number' && (
                      <span className="font-mono text-xs font-semibold text-[#6558D3] tabular-nums">
                        {log.confidence}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#777D8C]">{log.summary}</p>
                </div>

                <div className="flex shrink-0 items-center gap-4 text-xs text-[#777D8C]">
                  {typeof log.durationMs === 'number' && log.durationMs > 0 && (
                    <span className="font-mono tabular-nums">{log.durationMs}ms</span>
                  )}
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatTimestamp(log.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    setSelectedMatchId,
    setView,
  } = useReclaim();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filter]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            Real-time match alerts, verification verdicts, and campus desk updates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-[#EAEAF0] bg-white p-1">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === tab ? 'bg-[#F1F0FA] text-[#6558D3]' : 'text-[#777D8C]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {unreadNotificationCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2 text-xs font-semibold text-[#202433] hover:bg-[#F8F8F6]"
            >
              <CheckCheck className="h-3.5 w-3.5 text-[#6558D3]" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white">
        {visible.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto mb-2.5 h-6 w-6 text-[#777D8C]" />
            <p className="text-sm font-medium text-[#202433]">
              {filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EAEAF0]">
            {visible.map((n) => (
              <div
                key={n.id}
                className={`flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center ${
                  !n.read ? 'bg-[#F1F0FA]/35' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      !n.read ? 'bg-[#6558D3]' : 'bg-[#EAEAF0]'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#202433]">{n.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#777D8C]">{n.message}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#777D8C]">
                      {formatTimestamp(n.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  {n.relatedMatchId && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        setSelectedMatchId(n.relatedMatchId!);
                        setView('matching');
                      }}
                      className="rounded-lg bg-[#F1F0FA] px-3 py-1.5 text-xs font-semibold text-[#6558D3] hover:bg-[#E7E5F8]"
                    >
                      Open Match
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-xs font-medium text-[#777D8C] hover:text-[#202433]"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const { userProfile, isDemoMode, isAdminUser, updateUserProfile, signOutUser, setView } =
    useReclaim();

  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [institution, setInstitution] = useState(userProfile?.institution || 'Northgate University');
  const [studentId, setStudentId] = useState(userProfile?.studentId || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName);
      setInstitution(userProfile.institution);
      setStudentId(userProfile.studentId || '');
    }
  }, [userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !institution.trim()) return;
    setSaving(true);
    try {
      await updateUserProfile({ fullName, institution, studentId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[#EAEAF0] pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-[#777D8C]">
          Manage your campus profile details, authentication session, and workspace role.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#EAEAF0] bg-white p-6 sm:p-7"
      >
        <div className="flex items-center gap-3 border-b border-[#EAEAF0] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F0FA] text-[#6558D3]">
            <UserIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#202433]">
              Campus Profile
            </h2>
            <p className="text-xs text-[#777D8C]">{userProfile?.email}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-name"
              className="mb-1.5 block text-xs font-semibold text-[#202433]"
            >
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="settings-institution"
              className="mb-1.5 block text-xs font-semibold text-[#202433]"
            >
              College / Institution
            </label>
            <input
              id="settings-institution"
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="settings-student-id"
              className="mb-1.5 block text-xs font-semibold text-[#202433]"
            >
              Student ID (Optional)
            </label>
            <input
              id="settings-student-id"
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#202433]">
              Authentication Mode
            </span>
            <div className="rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-xs font-medium text-[#777D8C]">
              {isDemoMode ? 'Judge Demo Session (In-Memory)' : 'Firebase Authenticated Account'}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Profile Changes
          </button>
        </div>
      </form>

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EAEAF0] bg-white p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 text-[#6558D3]" />
          <div>
            <p className="text-sm font-semibold text-[#202433]">Session &amp; Permissions</p>
            <p className="mt-0.5 text-xs text-[#777D8C]">
              {isAdminUser
                ? 'Your account has administrator handover approval permissions.'
                : 'Standard campus member permissions active.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminUser && (
            <button
              type="button"
              onClick={() => setView('admin')}
              className="rounded-xl border border-[#EAEAF0] bg-white px-4 py-2 text-xs font-semibold text-[#202433] hover:bg-[#F8F8F6]"
            >
              Admin Operations
            </button>
          )}
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
