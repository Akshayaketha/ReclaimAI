import React, { useState } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { useReclaim } from '../services/store';
import { MatchStatus, ReportStatus } from '../types';

export const AdminView: React.FC = () => {
  const {
    reports,
    matches,
    stats,
    updateReportStatusAdmin,
    updateMatchStatusAdmin,
    deleteReportAdmin,
    resetDemoData,
    requestConfirm,
    setView,
    setSelectedMatchId,
  } = useReclaim();

  const [activeTab, setActiveTab] = useState<'reports' | 'matches'>('matches');
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    const ok = await requestConfirm({
      title: 'Reset Demo Dataset',
      description:
        'Restore the default campus demo reports, matching pairs, and notifications? Custom test reports will be cleared.',
      confirmLabel: 'Reset Data',
      tone: 'danger',
    });
    if (!ok) return;

    setResetting(true);
    try {
      await resetDemoData();
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteReport = async (reportId: string, itemName: string) => {
    const ok = await requestConfirm({
      title: 'Delete Report',
      description: `Permanently delete "${itemName}" and any linked match pairs? This action cannot be undone.`,
      confirmLabel: 'Delete Report',
      tone: 'danger',
    });
    if (!ok) return;
    await deleteReportAdmin(reportId);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#EAEAF0] pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
          Admin Operations
        </h1>
        <p className="mt-1 text-sm text-[#777D8C]">
          Human-in-the-loop review queue, final handover approvals, and campus dataset management.
        </p>
      </div>

      {/* Admin KPI Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-5">
          <p className="mb-2 text-xs font-semibold text-[#777D8C]">Total Reports</p>
          <span className="font-mono text-3xl font-semibold text-[#202433] tabular-nums">
            {stats.totalReported}
          </span>
        </div>
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-5">
          <p className="mb-2 text-xs font-semibold text-[#777D8C]">Pending Matches</p>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-[#6558D3] tabular-nums">
              {stats.potentialMatches}
            </span>
            {stats.adminReviewQueue > 0 && (
              <span className="text-xs font-semibold text-[#B7781E] tabular-nums">
                {stats.adminReviewQueue} flagged
              </span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-5">
          <p className="mb-2 text-xs font-semibold text-[#777D8C]">Verified Owners</p>
          <span className="font-mono text-3xl font-semibold text-[#202433] tabular-nums">
            {stats.verifiedOwners}
          </span>
        </div>
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-5">
          <p className="mb-2 text-xs font-semibold text-[#777D8C]">Recovered Items</p>
          <span className="font-mono text-3xl font-semibold text-[#259B72] tabular-nums">
            {stats.successfulRecoveries}
          </span>
        </div>
      </section>

      {/* Management Panel */}
      <section className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center self-start rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'matches'
                  ? 'bg-white text-[#6558D3] shadow-2xs'
                  : 'text-[#777D8C] hover:text-[#202433]'
              }`}
            >
              Matches &amp; Human Review ({matches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'reports'
                  ? 'bg-white text-[#6558D3] shadow-2xs'
                  : 'text-[#777D8C] hover:text-[#202433]'
              }`}
            >
              Reports ({reports.length})
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2 text-xs font-medium text-[#202433] transition hover:bg-[#F8F8F6] disabled:opacity-50 sm:self-auto"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
            {resetting ? 'Resetting...' : 'Reset Demo Data'}
          </button>
        </div>

        {activeTab === 'reports' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EAEAF0] bg-[#F8F8F6] text-xs font-semibold text-[#777D8C]">
                  <th className="px-6 py-3">Item</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Reported</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAF0] text-xs">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8F8F6]/60">
                    <td className="px-6 py-3.5 font-semibold text-[#202433]">
                      <div>{r.itemName}</div>
                      <div className="text-[11px] font-normal text-[#777D8C]">{r.category}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-semibold uppercase ${
                          r.type === 'lost' ? 'text-rose-600' : 'text-[#259B72]'
                        }`}
                      >
                        {r.type}
                      </span>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3.5 text-[#777D8C]">
                      {r.location}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[#777D8C] tabular-nums">
                      {r.dateTime}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          updateReportStatusAdmin(r.id, e.target.value as ReportStatus)
                        }
                        className="rounded-lg border border-[#EAEAF0] bg-white px-2.5 py-1.5 text-xs text-[#202433] focus:border-[#6558D3] focus:outline-none"
                      >
                        <option value="open">Open</option>
                        <option value="matched">Matched</option>
                        <option value="verified">Verified</option>
                        <option value="recovered">Recovered</option>
                      </select>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(r.id, r.itemName)}
                        className="inline-flex items-center gap-1 font-medium text-rose-600 hover:text-rose-700"
                        aria-label={`Delete ${r.itemName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EAEAF0] bg-[#F8F8F6] text-xs font-semibold text-[#777D8C]">
                  <th className="px-6 py-3">Matched Item</th>
                  <th className="px-4 py-3">Ranking Signal</th>
                  <th className="px-4 py-3">Review Flag</th>
                  <th className="px-4 py-3">Handover Desk</th>
                  <th className="px-4 py-3">Workflow Status</th>
                  <th className="px-6 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAF0] text-xs">
                {matches.map((m) => {
                  const lost = reports.find((r) => r.id === m.lostReportId);
                  return (
                    <tr key={m.id} className="hover:bg-[#F8F8F6]/60">
                      <td className="px-6 py-3.5 font-semibold text-[#202433]">
                        <div>{lost?.itemName || m.id}</div>
                        {m.verificationFeedback && (
                          <div className="max-w-[260px] truncate text-[11px] font-normal text-[#777D8C]">
                            {m.verificationFeedback}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-[#6558D3] tabular-nums">
                        {m.confidence}%
                      </td>
                      <td className="px-4 py-3.5">
                        {m.requiresAdminReview ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#B7781E]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Human Review
                          </span>
                        ) : (
                          <span className="text-[#777D8C]">Standard</span>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3.5 text-[#777D8C]">
                        {m.handoverLocation}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={m.status}
                          onChange={(e) =>
                            updateMatchStatusAdmin(m.id, e.target.value as MatchStatus)
                          }
                          className="rounded-lg border border-[#EAEAF0] bg-white px-2.5 py-1.5 text-xs text-[#202433] focus:border-[#6558D3] focus:outline-none"
                        >
                          <option value="pending">Pending</option>
                          <option value="verified">Verified</option>
                          <option value="awaiting_handover">Awaiting Handover</option>
                          <option value="rejected">Rejected</option>
                          <option value="recovered">Recovered</option>
                        </select>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-3">
                          {m.status === 'verified' && (
                            <button
                              type="button"
                              onClick={() => updateMatchStatusAdmin(m.id, 'awaiting_handover')}
                              className="rounded-lg bg-[#259B72] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1F8662]"
                            >
                              Approve Handover
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMatchId(m.id);
                              setView(m.status === 'pending' ? 'verification' : 'recovery');
                            }}
                            className="font-semibold text-[#6558D3] hover:underline"
                          >
                            Open Case
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
