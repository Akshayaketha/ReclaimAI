import React, { useState } from 'react';
import { Check, CheckCircle2, MapPin, PackageCheck, ShieldCheck } from 'lucide-react';
import { useReclaim } from '../services/store';
import { MatchStatus } from '../types';
import { ItemVisual } from './ItemVisual';

const RECOVERY_STAGES = [
  'Report Submitted',
  'Potential Match Found',
  'Ownership Verification',
  'Awaiting Handover',
  'Successfully Recovered',
];

function getStageIndex(status: MatchStatus): number {
  if (status === 'recovered') return 4;
  if (status === 'awaiting_handover') return 3;
  if (status === 'verified') return 2;
  return 1;
}

export const RecoveryView: React.FC = () => {
  const {
    reports,
    matches,
    selectedMatchId,
    setSelectedMatchId,
    confirmRecoveryHandover,
    updateMatchStatusAdmin,
    isAdminUser,
    requestConfirm,
    setView,
  } = useReclaim();

  const [locationDrafts, setLocationDrafts] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const orderedMatches = [...matches].sort((a, b) => {
    if (selectedMatchId && a.id === selectedMatchId) return -1;
    if (selectedMatchId && b.id === selectedMatchId) return 1;
    const rank: Record<string, number> = {
      awaiting_handover: 0,
      verified: 1,
      recovered: 2,
      pending: 3,
      rejected: 4,
    };
    return (rank[a.status] ?? 5) - (rank[b.status] ?? 5);
  });

  const handleConfirm = async (matchId: string, itemName: string, fallbackLoc: string) => {
    const targetLocation = locationDrafts[matchId] ?? fallbackLoc;
    const confirmed = await requestConfirm({
      title: 'Confirm Recovery Handover',
      description: `Mark "${itemName}" as handed over to its verified owner at ${targetLocation}? This closes both linked lost and found reports.`,
      confirmLabel: 'Confirm Handover',
      tone: 'primary',
    });
    if (!confirmed) return;

    setConfirmingId(matchId);
    try {
      await confirmRecoveryHandover(matchId, targetLocation);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleApproveHandover = async (matchId: string) => {
    setApprovingId(matchId);
    try {
      await updateMatchStatusAdmin(matchId, 'awaiting_handover');
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#EAEAF0] pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
          Recovery Tracker
        </h1>
        <p className="mt-1 text-sm text-[#777D8C]">
          Track every matched belonging from intake to verified campus handover. Handover unlocks
          only after ownership verification and human administrator approval.
        </p>
      </div>

      {orderedMatches.length === 0 ? (
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-12 text-center">
          <p className="mb-4 text-sm text-[#777D8C]">No active recovery records yet.</p>
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="rounded-xl bg-[#6558D3] px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Overview
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {orderedMatches.map((match) => {
            const lost = reports.find((r) => r.id === match.lostReportId);
            const found = reports.find((r) => r.id === match.foundReportId);
            const isVerifiedAwaitingAdmin = match.status === 'verified';
            const isHandoverApproved = match.status === 'awaiting_handover';
            const isRecovered = match.status === 'recovered';
            const currentStage = getStageIndex(match.status);
            const itemTitle = lost?.itemName || found?.itemName || 'Campus Belonging';

            return (
              <article
                key={match.id}
                className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white"
              >
                <div className="flex flex-col gap-6 p-6 md:flex-row">
                  <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] md:w-48">
                    <ItemVisual
                      src={found?.imageUrl || lost?.imageUrl}
                      alt={itemTitle}
                      category={lost?.category || 'Other'}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs text-[#777D8C]">
                          {lost?.category || 'Campus Item'} ·{' '}
                          <span className="font-mono tabular-nums">{match.confidence}% match signal</span>
                        </span>
                        <h2 className="mt-0.5 font-display text-lg font-bold text-[#202433]">
                          {itemTitle}
                        </h2>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          isRecovered
                            ? 'bg-[#EAF7F2] text-[#259B72]'
                            : isHandoverApproved
                            ? 'bg-[#F1F0FA] text-[#6558D3]'
                            : isVerifiedAwaitingAdmin
                            ? 'bg-[#FDF6EA] text-[#B7781E]'
                            : 'bg-[#F8F8F6] text-[#777D8C]'
                        }`}
                      >
                        {isRecovered ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : isHandoverApproved || isVerifiedAwaitingAdmin ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <PackageCheck className="h-3.5 w-3.5" />
                        )}
                        {isRecovered
                          ? 'Successfully Recovered'
                          : isHandoverApproved
                          ? 'Approved · Awaiting Handover'
                          : isVerifiedAwaitingAdmin
                          ? 'Verified · Awaiting Human Approval'
                          : 'Pending Verification'}
                      </span>
                    </div>

                    {/* 5-Stage Visual Progress Tracker */}
                    <div className="rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] p-4">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                        {RECOVERY_STAGES.map((stageLabel, idx) => {
                          const completed = idx < currentStage || isRecovered;
                          const active = idx === currentStage && !isRecovered;
                          return (
                            <div key={stageLabel} className="flex items-start gap-2">
                              <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                  completed
                                    ? 'bg-[#259B72] text-white'
                                    : active
                                    ? 'bg-[#6558D3] text-white'
                                    : 'border border-[#EAEAF0] bg-white text-[#777D8C]'
                                }`}
                              >
                                {completed ? <Check className="h-3 w-3" /> : idx + 1}
                              </span>
                              <span
                                className={`text-[11px] leading-tight font-medium ${
                                  completed || active ? 'text-[#202433]' : 'text-[#777D8C]'
                                }`}
                              >
                                {stageLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {isHandoverApproved || isVerifiedAwaitingAdmin || isRecovered ? (
                      <div className="grid grid-cols-1 gap-4 border-t border-[#EAEAF0] pt-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#202433]">
                            <MapPin className="h-3.5 w-3.5 text-[#6558D3]" />
                            <span>Safe Handover Location</span>
                          </div>
                          {isHandoverApproved ? (
                            <input
                              type="text"
                              value={locationDrafts[match.id] ?? match.handoverLocation}
                              onChange={(e) =>
                                setLocationDrafts((prev) => ({
                                  ...prev,
                                  [match.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3 py-2 text-xs text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none"
                            />
                          ) : (
                            <p className="text-xs text-[#777D8C]">{match.handoverLocation}</p>
                          )}
                        </div>

                        <div>
                          <p className="mb-1.5 text-xs font-semibold text-[#202433]">
                            Recovery Instructions
                          </p>
                          <p className="text-xs leading-relaxed text-[#777D8C]">
                            {match.recoveryInstructions}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="border-t border-[#EAEAF0] pt-3 text-xs text-[#777D8C]">
                        Safe handover instructions unlock once the claimant passes blind ownership
                        verification and receives human administrator approval.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                      {isVerifiedAwaitingAdmin && (
                        <>
                          <span className="mr-auto text-xs text-[#B7781E]">
                            Ownership verified. Human administrator approval is required before
                            releasing pickup.
                          </span>
                          {isAdminUser ? (
                            <button
                              type="button"
                              onClick={() => handleApproveHandover(match.id)}
                              disabled={approvingId === match.id}
                              className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              {approvingId === match.id
                                ? 'Approving...'
                                : 'Approve Handover (Admin)'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setView('admin')}
                              className="rounded-xl border border-[#EAEAF0] bg-white px-4 py-2 text-xs font-semibold text-[#202433]"
                            >
                              Open Admin Queue
                            </button>
                          )}
                        </>
                      )}

                      {isHandoverApproved && (
                        <button
                          type="button"
                          onClick={() => handleConfirm(match.id, itemTitle, match.handoverLocation)}
                          disabled={confirmingId === match.id}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#259B72] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1F8662] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {confirmingId === match.id
                            ? 'Confirming with Agent 5...'
                            : 'Confirm Recovery Handover'}
                        </button>
                      )}

                      {!isHandoverApproved && !isVerifiedAwaitingAdmin && !isRecovered && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMatchId(match.id);
                            setView('verification');
                          }}
                          className="rounded-xl bg-[#6558D3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5548C2]"
                        >
                          Verify Ownership First
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
