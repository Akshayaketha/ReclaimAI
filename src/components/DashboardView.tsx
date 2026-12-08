import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  FileSearch,
  MapPin,
  PackageCheck,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useReclaim } from '../services/store';
import { ItemVisual } from './ItemVisual';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const DashboardView: React.FC = () => {
  const {
    userProfile,
    reports,
    matches,
    agentLogs,
    stats,
    setView,
    setSelectedMatchId,
    globalSearchQuery,
    isOrchestrating,
  } = useReclaim();

  const firstName = useMemo(() => {
    const raw = userProfile?.fullName?.trim();
    if (!raw) return 'Akshaya';
    return raw.split(/\s+/)[0];
  }, [userProfile]);

  const filteredReports = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    const list = q
      ? reports.filter(
          (r) =>
            r.itemName.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q) ||
            r.location.toLowerCase().includes(q) ||
            (r.brand || '').toLowerCase().includes(q) ||
            (r.color || '').toLowerCase().includes(q)
        )
      : reports;
    return list.slice(0, 6);
  }, [reports, globalSearchQuery]);

  const highConfidenceCount = useMemo(
    () => matches.filter((m) => m.confidence >= 80).length,
    [matches]
  );

  const activeInvestigationsCount = useMemo(
    () => matches.filter((m) => m.status === 'pending' || m.status === 'verified').length,
    [matches]
  );

  const pendingVerificationCount = useMemo(
    () => matches.filter((m) => m.status === 'pending' || m.requiresAdminReview).length,
    [matches]
  );

  const kpiCards = [
    {
      label: 'Total Reports',
      value: stats.totalReported,
      sublabel: `${stats.lostCount} lost · ${stats.foundCount} found`,
      icon: FileSearch,
      tone: 'text-[#6558D3] bg-[#F1F0FA]',
      onClick: () => setView('lost-items'),
    },
    {
      label: 'Potential Matches',
      value: stats.potentialMatches,
      sublabel: `${highConfidenceCount} high confidence`,
      icon: Sparkles,
      tone: 'text-[#6558D3] bg-[#F1F0FA]',
      onClick: () => setView('matching'),
    },
    {
      label: 'Items Recovered',
      value: stats.successfulRecoveries,
      sublabel: 'Confirmed handovers',
      icon: PackageCheck,
      tone: 'text-[#259B72] bg-[#EAF7F2]',
      onClick: () => setView('recovery'),
    },
    {
      label: 'Pending Verification',
      value: pendingVerificationCount,
      sublabel: 'Awaiting ownership check',
      icon: ShieldCheck,
      tone: 'text-[#E5A34B] bg-[#FDF6EA]',
      onClick: () => setView('verification'),
    },
  ];

  const handleOpenReport = (reportId: string, type: 'lost' | 'found') => {
    const linkedMatch = matches.find(
      (m) => m.lostReportId === reportId || m.foundReportId === reportId
    );
    if (linkedMatch) {
      setSelectedMatchId(linkedMatch.id);
      setView('matching');
    } else {
      setView(type === 'lost' ? 'lost-items' : 'found-items');
    }
  };

  return (
    <div className="space-y-8">
      {/* Greeting Header & Primary Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433] sm:text-3xl">
            {getTimeGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            Here&apos;s what&apos;s happening across your campus today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setView('report-lost')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2]"
          >
            <Plus className="h-4 w-4" />
            Report Lost Item
          </button>
          <button
            type="button"
            onClick={() => setView('report-found')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EAEAF0] bg-white px-4 py-2.5 text-sm font-semibold text-[#202433] transition hover:bg-[#F8F8F6]"
          >
            <Plus className="h-4 w-4 text-[#6558D3]" />
            Report Found Item
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="group rounded-2xl border border-[#EAEAF0] bg-white p-5 text-left transition hover:border-[#A99CEB]/70 hover:shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#777D8C]">{card.label}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tracking-tight text-[#202433] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#777D8C]">{card.sublabel}</p>
            </button>
          );
        })}
      </section>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Recent Reports */}
        <section className="rounded-2xl border border-[#EAEAF0] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#EAEAF0] px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#202433]">
                Recent Reports
              </h2>
              <p className="text-xs text-[#777D8C]">
                Latest lost and found campus submissions
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setView('lost-items')}
                className="text-[#777D8C] hover:text-[#202433]"
              >
                Lost ({stats.lostCount})
              </button>
              <button
                type="button"
                onClick={() => setView('found-items')}
                className="text-[#6558D3] hover:underline"
              >
                Found ({stats.foundCount})
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#EAEAF0]">
            {filteredReports.map((report) => {
              const statusColor =
                report.status === 'recovered'
                  ? 'bg-[#EAF7F2] text-[#259B72]'
                  : report.status === 'verified'
                  ? 'bg-[#F1F0FA] text-[#6558D3]'
                  : report.status === 'matched'
                  ? 'bg-[#FDF6EA] text-[#B7781E]'
                  : 'bg-[#F8F8F6] text-[#777D8C]';

              return (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => handleOpenReport(report.id, report.type)}
                  className="flex w-full items-center gap-4 px-6 py-4 text-left transition hover:bg-[#F8F8F6]/70"
                >
                  <ItemVisual
                    src={report.imageUrl}
                    alt={report.itemName}
                    category={report.category}
                    className="h-14 w-14 shrink-0 rounded-xl border border-[#EAEAF0]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wide ${
                          report.type === 'lost' ? 'text-rose-600' : 'text-[#259B72]'
                        }`}
                      >
                        {report.type}
                      </span>
                      <span className="text-[#EAEAF0]">•</span>
                      <span className="truncate text-xs text-[#777D8C]">{report.category}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#202433]">
                      {report.itemName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#777D8C]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{report.location}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${statusColor}`}
                    >
                      {report.status}
                    </span>
                    <span className="font-mono text-[11px] text-[#777D8C] tabular-nums">
                      {formatShortTime(report.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}

            {filteredReports.length === 0 && (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-[#202433]">No matching reports found</p>
                <p className="mt-1 text-xs text-[#777D8C]">
                  Try clearing your search filter or submit a new lost/found report.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right: AI Detective Summary + Latest AI Activity */}
        <div className="space-y-6 lg:col-span-5">
          {/* AI Detective Compact Summary */}
          <section className="rounded-2xl border border-[#EAEAF0] bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F1F0FA] text-[#6558D3]">
                  <Bot className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#202433]">
                    AI Detective
                  </h2>
                  <p className="text-xs text-[#777D8C]">
                    Weighted multi-agent match ranking
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#259B72]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#259B72]" />
                {isOrchestrating ? 'Processing' : 'Ready'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 divide-x divide-[#EAEAF0] rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] py-3.5 text-center">
              <div className="px-2">
                <p className="font-display text-xl font-bold text-[#202433] tabular-nums">
                  {matches.length}
                </p>
                <p className="mt-0.5 text-[11px] text-[#777D8C]">Matches found</p>
              </div>
              <div className="px-2">
                <p className="font-display text-xl font-bold text-[#6558D3] tabular-nums">
                  {highConfidenceCount}
                </p>
                <p className="mt-0.5 text-[11px] text-[#777D8C]">High confidence</p>
              </div>
              <div className="px-2">
                <p className="font-display text-xl font-bold text-[#202433] tabular-nums">
                  {activeInvestigationsCount}
                </p>
                <p className="mt-0.5 text-[11px] text-[#777D8C]">Investigating</p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#777D8C]">
              Confidence scores rank candidates only. Ownership always requires blind security
              verification and administrator approval.
            </p>

            <button
              type="button"
              onClick={() => setView('matching')}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F1F0FA] px-4 py-2.5 text-xs font-semibold text-[#6558D3] transition hover:bg-[#E7E5F8]"
            >
              View all matches
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </section>

          {/* Latest AI Activity */}
          <section className="rounded-2xl border border-[#EAEAF0] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAEAF0] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[#202433]">
                Latest AI Activity
              </h2>
              <button
                type="button"
                onClick={() => setView('activity')}
                className="text-xs font-semibold text-[#6558D3] hover:underline"
              >
                Agent Center
              </button>
            </div>

            <div className="divide-y divide-[#EAEAF0]">
              {agentLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="flex items-start gap-3 px-6 py-3.5">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      log.status === 'failed'
                        ? 'text-rose-600'
                        : log.status === 'skipped'
                        ? 'text-[#777D8C]'
                        : 'text-[#259B72]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-[#202433]">{log.action}</p>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-[#777D8C] tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatShortTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#777D8C]">
                      {log.summary}
                    </p>
                  </div>
                </div>
              ))}
              {agentLogs.length === 0 && (
                <p className="px-6 py-8 text-center text-xs text-[#777D8C]">
                  Submit a report to run the 5-agent orchestration pipeline.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
