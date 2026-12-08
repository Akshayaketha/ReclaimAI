import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useReclaim } from '../services/store';
import { MatchPriority, MatchStatus, MatchWeightsBreakdown } from '../types';
import { AgentPipelinePanel } from './AgentPipelinePanel';
import { ItemVisual } from './ItemVisual';

function getPriorityInfo(confidence: number, explicit?: MatchPriority) {
  const priority: MatchPriority =
    explicit || (confidence >= 80 ? 'high' : confidence >= 60 ? 'possible' : 'low');
  if (priority === 'high') {
    return {
      priority,
      label: 'High Priority',
      badgeClass: 'bg-[#EAF7F2] text-[#259B72]',
      barClass: 'bg-[#259B72]',
    };
  }
  if (priority === 'possible') {
    return {
      priority,
      label: 'Possible Match',
      badgeClass: 'bg-[#F1F0FA] text-[#6558D3]',
      barClass: 'bg-[#6558D3]',
    };
  }
  return {
    priority,
    label: 'Low Confidence',
    badgeClass: 'bg-[#FDF6EA] text-[#B7781E]',
    barClass: 'bg-[#E5A34B]',
  };
}

const WEIGHT_DIMENSIONS: Array<{
  key: keyof MatchWeightsBreakdown;
  label: string;
  weightLabel: string;
}> = [
  { key: 'categoryScore', label: 'Category', weightLabel: '20%' },
  { key: 'visualSimilarityScore', label: 'Visual Similarity', weightLabel: '25%' },
  { key: 'colorAttributesScore', label: 'Color & Attributes', weightLabel: '15%' },
  { key: 'descriptionSimilarityScore', label: 'Description', weightLabel: '20%' },
  { key: 'locationProximityScore', label: 'Location Proximity', weightLabel: '10%' },
  { key: 'timeProximityScore', label: 'Time Proximity', weightLabel: '10%' },
];

export const MatchingView: React.FC = () => {
  const {
    reports,
    matches,
    selectedMatchId,
    setSelectedMatchId,
    setView,
    runManualMatchScan,
    isOrchestrating,
    globalSearchQuery,
    showToast,
  } = useReclaim();

  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [scanningAll, setScanningAll] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleDetails = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredMatches = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    const list = matches.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      const lost = reports.find((r) => r.id === m.lostReportId);
      const found = reports.find((r) => r.id === m.foundReportId);
      return (
        (lost?.itemName || '').toLowerCase().includes(q) ||
        (found?.itemName || '').toLowerCase().includes(q) ||
        (lost?.location || '').toLowerCase().includes(q) ||
        (found?.location || '').toLowerCase().includes(q) ||
        m.aiExplanation.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (selectedMatchId && a.id === selectedMatchId) return -1;
      if (selectedMatchId && b.id === selectedMatchId) return 1;
      return b.confidence - a.confidence;
    });
  }, [matches, statusFilter, selectedMatchId, globalSearchQuery, reports]);

  const handleScanAllOpen = async () => {
    const openReports = reports.filter((r) => r.status === 'open');
    if (openReports.length === 0) {
      showToast({
        title: 'All reports paired',
        description: 'All open lost and found reports already have active match evaluations.',
        variant: 'info',
      });
      return;
    }
    setScanningAll(true);
    let newCount = 0;
    let lastErr = '';
    for (const r of openReports.slice(0, 3)) {
      const res = await runManualMatchScan(r.id);
      if (res.error) lastErr = res.error;
      newCount += res.createdMatches.length;
    }
    setScanningAll(false);
    if (lastErr && newCount === 0) {
      showToast({ title: 'AI scan error', description: lastErr, variant: 'error' });
    } else if (newCount > 0) {
      showToast({
        title: 'Candidates ranked',
        description: `Match Detective found ${newCount} new candidate pair(s).`,
        variant: 'success',
      });
    } else {
      showToast({
        title: 'Scan complete',
        description: 'Open reports did not produce any new matches above threshold.',
        variant: 'info',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
            AI Matches
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            Confidence scores rank candidate pairs only. Ownership always requires blind verification
            and human approval.
          </p>
        </div>

        <button
          type="button"
          onClick={handleScanAllOpen}
          disabled={scanningAll}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-[#6558D3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60 md:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {scanningAll ? 'Scanning Open Reports...' : 'Scan Open Reports'}
        </button>
      </div>

      {isOrchestrating && <AgentPipelinePanel compact={false} />}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#EAEAF0] bg-white p-1">
          {(['all', 'pending', 'verified', 'awaiting_handover', 'recovered'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === tab
                  ? 'bg-[#F1F0FA] text-[#6558D3]'
                  : 'text-[#777D8C] hover:text-[#202433]'
              }`}
            >
              {tab.replace('_', ' ')}
            </button>
          ))}
        </div>

        <span className="font-mono text-xs text-[#777D8C] tabular-nums">
          {filteredMatches.length} {filteredMatches.length === 1 ? 'pair' : 'pairs'}
        </span>
      </div>

      {filteredMatches.length === 0 ? (
        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-12 text-center">
          <p className="font-display text-base font-semibold text-[#202433]">
            No match pairs in this filter
          </p>
          <p className="mt-1 mb-4 text-xs text-[#777D8C]">
            Submit a report or run an AI scan to evaluate candidate matches.
          </p>
          <button
            type="button"
            onClick={() => setView('report-lost')}
            className="rounded-xl bg-[#6558D3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5548C2]"
          >
            Report Lost Item
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredMatches.map((match) => {
            const lost = reports.find((r) => r.id === match.lostReportId);
            const found = reports.find((r) => r.id === match.foundReportId);
            const isHighlighted = selectedMatchId === match.id;
            const contradictions = match.contradictions || [];
            const priorityMeta = getPriorityInfo(match.confidence, match.matchPriority);
            const isExpanded = Boolean(expandedIds[match.id] || isHighlighted);

            return (
              <article
                key={match.id}
                className={`overflow-hidden rounded-2xl border bg-white transition ${
                  isHighlighted ? 'border-[#6558D3] shadow-xs' : 'border-[#EAEAF0]'
                }`}
              >
                {/* Top Summary Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] px-6 py-4 sm:flex-row sm:items-center">
                  <div className="flex flex-1 flex-wrap items-center gap-5">
                    <div className="min-w-[180px]">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-2xl font-bold text-[#202433] tabular-nums">
                          {match.confidence}%
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${priorityMeta.badgeClass}`}
                        >
                          {priorityMeta.label}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-44 overflow-hidden rounded-full bg-[#EAEAF0]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${match.confidence}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className={`h-full rounded-full ${priorityMeta.barClass}`}
                        />
                      </div>
                    </div>

                    <div className="hidden h-8 w-px bg-[#EAEAF0] sm:block" />

                    <div>
                      <span className="block text-[11px] font-medium text-[#777D8C]">
                        Workflow Status
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          match.status === 'recovered' ||
                          match.status === 'verified' ||
                          match.status === 'awaiting_handover'
                            ? 'text-[#259B72]'
                            : 'text-[#202433]'
                        }`}
                      >
                        {(match.status === 'recovered' ||
                          match.status === 'verified' ||
                          match.status === 'awaiting_handover') && (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {match.status === 'pending'
                          ? 'Pending Ownership Verification'
                          : match.status === 'verified'
                          ? 'Verified · Awaiting Human Approval'
                          : match.status === 'awaiting_handover'
                          ? 'Approved · Awaiting Handover'
                          : match.status === 'recovered'
                          ? 'Recovered'
                          : 'Rejected'}
                      </span>
                    </div>

                    {match.requiresAdminReview && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF6EA] px-2.5 py-1 text-[11px] font-semibold text-[#B7781E]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Admin Review Required
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleDetails(match.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EAEAF0] bg-white px-3 py-2 text-xs font-semibold text-[#202433] transition hover:bg-[#F8F8F6]"
                    >
                      View Details
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-[#777D8C]" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-[#777D8C]" />
                      )}
                    </button>

                    {match.status === 'pending' || match.status === 'rejected' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMatchId(match.id);
                          setView('verification');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#6558D3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5548C2]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verify Ownership
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMatchId(match.id);
                          setView('recovery');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#259B72] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1F8662]"
                      >
                        Open Recovery
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Side-by-Side Lost vs Found Comparison */}
                <div className="grid grid-cols-1 divide-y divide-[#EAEAF0] border-b border-[#EAEAF0] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  <div className="flex gap-4 p-6">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#EAEAF0] bg-[#F8F8F6]">
                      <ItemVisual
                        src={lost?.imageUrl}
                        alt={lost?.itemName || 'Lost Item'}
                        category={lost?.category || 'Other'}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-rose-600">
                        <span>Lost Report</span>
                        <span className="text-[#EAEAF0]">•</span>
                        <span className="font-mono font-normal text-[#777D8C]">
                          {lost?.dateTime}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#202433]">
                        {lost?.itemName || 'Lost Item'}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#777D8C]">
                        {lost?.description}
                      </p>
                      <p className="mt-2 text-xs text-[#777D8C]">
                        {lost?.location} · {lost?.color || 'N/A'} · {lost?.brand || 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4 p-6">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#EAEAF0] bg-[#F8F8F6]">
                      <ItemVisual
                        src={found?.imageUrl}
                        alt={found?.itemName || 'Found Item'}
                        category={found?.category || 'Other'}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#259B72]">
                        <span>Found Intake</span>
                        <span className="text-[#EAEAF0]">•</span>
                        <span className="font-mono font-normal text-[#777D8C]">
                          {found?.dateTime}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#202433]">
                        {found?.itemName || 'Found Item'}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#777D8C]">
                        {found?.description}
                      </p>
                      <p className="mt-2 text-xs text-[#777D8C]">
                        {found?.location} · {found?.color || 'N/A'} ·{' '}
                        {found?.visibleFeatures || found?.brand || 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Attributes & AI Explanation */}
                <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
                  <div className="lg:col-span-4">
                    <p className="mb-2 text-xs font-semibold text-[#202433]">Matched Attributes</p>
                    <ul className="space-y-1.5 text-xs text-[#777D8C]">
                      {match.matchingAttributes.map((attr, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#259B72]" />
                          <span className="text-[#202433]/85">{attr}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="lg:col-span-4">
                    <p className="mb-2 text-xs font-semibold text-[#202433]">
                      Conflicting or Unmatched Details
                    </p>
                    {contradictions.length === 0 ? (
                      <p className="text-xs text-[#259B72]">
                        No category, color, brand, or timeline contradictions flagged.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-xs text-[#B7781E]">
                        {contradictions.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="lg:col-span-4">
                    <div className="mb-2 flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 text-[#6558D3]" />
                      <p className="text-xs font-semibold text-[#202433]">AI Reasoning</p>
                    </div>
                    <p className="text-xs leading-relaxed text-[#777D8C]">{match.aiExplanation}</p>
                  </div>
                </div>

                {/* Expandable 6-Factor Breakdown + 5 Agent Contributions */}
                {isExpanded && (
                  <div className="space-y-5 border-t border-[#EAEAF0] bg-[#F8F8F6] px-6 py-5">
                    {match.weightsBreakdown && (
                      <div>
                        <p className="mb-3 text-xs font-semibold text-[#202433]">
                          6-Factor Weighted Scoring Breakdown (Ranking Signal Only)
                        </p>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                          {WEIGHT_DIMENSIONS.map((dim) => {
                            const score = match.weightsBreakdown![dim.key];
                            return (
                              <div
                                key={dim.key}
                                className="rounded-xl border border-[#EAEAF0] bg-white p-3"
                              >
                                <div className="mb-1.5 flex items-baseline justify-between text-[11px]">
                                  <span className="truncate font-medium text-[#777D8C]">
                                    {dim.label}
                                  </span>
                                  <span className="ml-1 font-mono text-[#777D8C]">
                                    {dim.weightLabel}
                                  </span>
                                </div>
                                <div className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-[#EAEAF0]">
                                  <div
                                    className="h-full rounded-full bg-[#6558D3]"
                                    style={{ width: `${score}%` }}
                                  />
                                </div>
                                <span className="font-mono text-xs font-semibold text-[#202433] tabular-nums">
                                  {score}/100
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="mb-3 text-xs font-semibold text-[#202433]">
                        Agent Contributions
                      </p>
                      {match.agentContributions ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          {[
                            {
                              title: '1 · Image Intelligence',
                              text: match.agentContributions.imageIntelligence,
                            },
                            {
                              title: '2 · Description Analyst',
                              text: match.agentContributions.descriptionAnalyst,
                            },
                            {
                              title: '3 · Match Detective',
                              text: match.agentContributions.matchDetective,
                            },
                            {
                              title: '4 · Ownership Verifier',
                              text: match.agentContributions.ownershipVerification,
                            },
                            {
                              title: '5 · Recovery Coordinator',
                              text: match.agentContributions.recoveryCoordinator,
                            },
                          ].map((c) => (
                            <div
                              key={c.title}
                              className="rounded-xl border border-[#EAEAF0] bg-white p-3.5 text-xs"
                            >
                              <span className="mb-1 block font-semibold text-[#202433]">
                                {c.title}
                              </span>
                              <span className="leading-relaxed text-[#777D8C]">{c.text}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#777D8C]">{match.agentAnalysis}</p>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
