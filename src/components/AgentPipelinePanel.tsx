import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FileText,
  Loader2,
  PackageCheck,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReclaim } from '../services/store';
import {
  AgentExecutionStatus,
  AgentId,
  OrchestrationRun,
  OrchestrationTimelineEvent,
} from '../types';

const AGENT_META: Array<{
  id: AgentId;
  code: string;
  name: string;
  defaultTask: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'image_intelligence',
    code: '01',
    name: 'Image Intelligence',
    defaultTask: 'Vision object, color & brand scan',
    icon: Eye,
  },
  {
    id: 'description_analyst',
    code: '02',
    name: 'Description Analyst',
    defaultTask: 'Text & attribute standardization',
    icon: FileText,
  },
  {
    id: 'match_detective',
    code: '03',
    name: 'Match Detective',
    defaultTask: '6-factor weighted match scoring',
    icon: SearchCheck,
  },
  {
    id: 'ownership_verification',
    code: '04',
    name: 'Ownership Verification',
    defaultTask: 'Security question check & grading',
    icon: ShieldCheck,
  },
  {
    id: 'recovery_coordinator',
    code: '05',
    name: 'Recovery Coordinator',
    defaultTask: 'Owner alerts & handover routing',
    icon: PackageCheck,
  },
];

type CardDisplayStatus = 'Idle' | 'Processing' | 'Completed' | 'Failed';

function toCardStatus(status: AgentExecutionStatus): CardDisplayStatus {
  if (status === 'running') return 'Processing';
  if (status === 'completed') return 'Completed';
  if (status === 'failed') return 'Failed';
  return 'Idle';
}

function formatClockTime(iso?: string): string {
  if (!iso) return '--:--:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function StatusDot({ status }: { status: CardDisplayStatus }) {
  if (status === 'Processing') {
    return (
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6558D3] opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#6558D3]" />
      </span>
    );
  }
  if (status === 'Completed') {
    return <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#259B72]" aria-hidden="true" />;
  }
  if (status === 'Failed') {
    return <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-rose-600" aria-hidden="true" />;
  }
  return <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[#EAEAF0]" aria-hidden="true" />;
}

function StatusLabel({ status }: { status: CardDisplayStatus }) {
  const colorClass =
    status === 'Processing'
      ? 'text-[#6558D3]'
      : status === 'Completed'
      ? 'text-[#259B72]'
      : status === 'Failed'
      ? 'text-rose-600'
      : 'text-[#777D8C]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${colorClass}`}>
      <StatusDot status={status} />
      {status === 'Processing' && <Loader2 className="h-3 w-3 animate-spin" />}
      <span>{status}</span>
    </span>
  );
}

interface AgentPipelinePanelProps {
  compact?: boolean;
  run?: OrchestrationRun | null;
  onOpenActivityCenter?: () => void;
}

export const AgentPipelinePanel: React.FC<AgentPipelinePanelProps> = ({
  compact = false,
  run,
  onOpenActivityCenter,
}) => {
  const { agentStatuses, agentTasks, isOrchestrating, latestOrchestrationRun } = useReclaim();
  const [expandedEventIds, setExpandedEventIds] = useState<Record<string, boolean>>({});

  const displayRun = run !== undefined ? run : latestOrchestrationRun;
  const isDisplayingLiveRun =
    !run || (latestOrchestrationRun && run.runId === latestOrchestrationRun.runId);

  const timelineEvents: OrchestrationTimelineEvent[] = useMemo(() => {
    if (!displayRun) return [];
    if (displayRun.timelineEvents && displayRun.timelineEvents.length > 0) {
      return displayRun.timelineEvents;
    }
    const derived: OrchestrationTimelineEvent[] = [
      {
        id: `${displayRun.runId}-start`,
        timestamp: displayRun.createdAt,
        status: 'info',
        message: `${
          displayRun.trigger === 'ownership_verification'
            ? 'Ownership verification started'
            : displayRun.trigger === 'handover_update'
            ? 'Recovery handover initiated'
            : 'Item report received'
        } for "${displayRun.itemName}".`,
      },
    ];
    displayRun.steps.forEach((step, idx) => {
      derived.push({
        id: `${displayRun.runId}-step-${idx}`,
        timestamp: step.completedAt || step.startedAt || displayRun.createdAt,
        agentId: step.agentId,
        status: step.status === 'idle' ? 'info' : step.status,
        message: `${step.agentName.replace(/ Agent$/, '')}: ${step.summary}`,
      });
    });
    return derived;
  }, [displayRun]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              isOrchestrating
                ? 'border-[#6558D3]/30 bg-[#F1F0FA] text-[#6558D3]'
                : 'border-[#EAEAF0] bg-white text-[#202433]'
            }`}
          >
            <Activity className={`h-4 w-4 ${isOrchestrating ? 'animate-pulse' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-base font-semibold text-[#202433]">
                Agent Execution Pipeline
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777D8C]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isOrchestrating ? 'animate-pulse bg-[#6558D3]' : 'bg-[#259B72]'
                  }`}
                />
                {isOrchestrating ? 'Processing live intake' : 'Synchronized'}
              </span>
            </div>
            <p className="truncate text-xs text-[#777D8C]">
              {displayRun
                ? `Run: ${displayRun.itemName} · ${displayRun.trigger.replace(/_/g, ' ')}`
                : 'Five specialized agents coordinated by central orchestrator'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4">
          {displayRun && (
            <span className="hidden font-mono text-xs text-[#777D8C] tabular-nums sm:inline">
              {displayRun.runId}
            </span>
          )}
          {onOpenActivityCenter && (
            <button
              type="button"
              onClick={onOpenActivityCenter}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6558D3] hover:underline"
            >
              Open Agent Center
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 5 Clean Operations Agent Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {AGENT_META.map((agent) => {
          const Icon = agent.icon;
          const step = displayRun?.steps.find((s) => s.agentId === agent.id);
          const rawStatus: AgentExecutionStatus =
            isDisplayingLiveRun && isOrchestrating
              ? agentStatuses[agent.id] || step?.status || 'idle'
              : step?.status || (isDisplayingLiveRun ? agentStatuses[agent.id] : 'idle') || 'idle';

          const cardStatus = toCardStatus(rawStatus);

          const currentTask =
            isDisplayingLiveRun && isOrchestrating && agentTasks[agent.id]
              ? agentTasks[agent.id]!
              : step?.role || agent.defaultTask;

          const outputSummary =
            cardStatus === 'Processing' && !step
              ? agentTasks[agent.id] || 'Processing incoming payload...'
              : step?.summary ||
                (rawStatus === 'skipped'
                  ? 'Skipped for this run.'
                  : 'Standing by for report intake or match scan.');

          const executionTimestamp =
            cardStatus === 'Processing' && !step
              ? 'Active'
              : formatClockTime(step?.completedAt || step?.startedAt);

          return (
            <motion.article
              key={agent.id}
              layout="position"
              initial={{ opacity: 0.94, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-4 transition ${
                cardStatus === 'Processing'
                  ? 'border-[#6558D3]/60 bg-[#F1F0FA]/30'
                  : cardStatus === 'Failed'
                  ? 'border-rose-300'
                  : 'border-[#EAEAF0]'
              }`}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                      cardStatus === 'Processing'
                        ? 'border-[#6558D3]/25 bg-[#F1F0FA] text-[#6558D3]'
                        : cardStatus === 'Completed'
                        ? 'border-[#259B72]/25 bg-[#EAF7F2] text-[#259B72]'
                        : cardStatus === 'Failed'
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-[#EAEAF0] bg-[#F8F8F6] text-[#777D8C]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <StatusLabel status={cardStatus} />
                </div>

                <div className="mb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-display text-sm font-semibold text-[#202433]">
                      {agent.name}
                    </h3>
                    <span className="font-mono text-[11px] text-[#777D8C] tabular-nums">
                      {agent.code}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-[#6558D3]">
                    {currentTask}
                  </p>
                </div>

                <div className="mb-3">
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-[#777D8C] uppercase">
                    Output Summary
                  </p>
                  <p className="line-clamp-3 text-xs leading-relaxed text-[#777D8C]">
                    {outputSummary}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#EAEAF0] pt-2.5 text-[11px] text-[#777D8C]">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3 w-3 text-[#777D8C]" />
                  {executionTimestamp}
                </span>
                {step && step.durationMs > 0 && (
                  <span className="font-mono text-[#202433] tabular-nums">{step.durationMs}ms</span>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Central Orchestration Timeline */}
      {!compact && (
        <div className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white">
          <div className="flex flex-col justify-between gap-2 border-b border-[#EAEAF0] px-6 py-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#202433]">
                Central Orchestration Timeline
              </h3>
              <p className="text-xs text-[#777D8C]">
                Chronological sequence of real execution events and expandable step outputs
              </p>
            </div>
            <span className="font-mono text-xs text-[#777D8C] tabular-nums">
              {timelineEvents.length} {timelineEvents.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          {timelineEvents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#777D8C]">
              No orchestration events recorded yet. Submit a report or run a scan to watch live
              execution events.
            </div>
          ) : (
            <div className="p-6">
              <ol className="space-y-4">
                <AnimatePresence initial={false}>
                  {timelineEvents.map((evt, index) => {
                    const isLast = index === timelineEvents.length - 1;
                    const clock = formatClockTime(evt.timestamp);
                    const dotColor =
                      evt.status === 'completed'
                        ? 'bg-[#259B72]'
                        : evt.status === 'running'
                        ? 'animate-pulse bg-[#6558D3]'
                        : evt.status === 'failed'
                        ? 'bg-rose-600'
                        : evt.status === 'skipped'
                        ? 'bg-[#EAEAF0]'
                        : 'bg-[#202433]';
                    const hasDetail = Boolean(evt.detail);
                    const expanded = Boolean(expandedEventIds[evt.id]);

                    return (
                      <motion.li
                        key={evt.id}
                        initial={{ opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="relative flex items-start gap-4"
                      >
                        <span className="w-16 shrink-0 pt-0.5 font-mono text-xs font-semibold text-[#202433] tabular-nums">
                          {clock}
                        </span>

                        <div className="relative flex shrink-0 flex-col items-center pt-1.5">
                          <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className="mt-1.5 h-full min-h-[24px] w-px bg-[#EAEAF0]"
                            />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 pb-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium leading-snug text-[#202433]">
                              {evt.message}
                            </p>
                            <div className="flex shrink-0 items-center gap-2">
                              {hasDetail && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedEventIds((prev) => ({
                                      ...prev,
                                      [evt.id]: !prev[evt.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6558D3] hover:underline"
                                >
                                  {expanded ? 'Hide' : 'Details'}
                                  {expanded ? (
                                    <ChevronUp className="h-3 w-3" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" />
                                  )}
                                </button>
                              )}
                              {evt.status === 'completed' && (
                                <CheckCircle2 className="h-4 w-4 text-[#259B72]" />
                              )}
                              {evt.status === 'running' && (
                                <Loader2 className="h-4 w-4 animate-spin text-[#6558D3]" />
                              )}
                              {evt.status === 'failed' && (
                                <AlertCircle className="h-4 w-4 text-rose-600" />
                              )}
                            </div>
                          </div>
                          {evt.detail && (expanded || index === timelineEvents.length - 1) && (
                            <p className="mt-1 rounded-lg border border-[#EAEAF0] bg-[#F8F8F6] px-3 py-2 text-xs leading-relaxed text-[#777D8C]">
                              {evt.detail}
                            </p>
                          )}
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
