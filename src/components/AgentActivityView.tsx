import React, { useMemo, useState } from 'react';
import { Clock, Play, Sparkles } from 'lucide-react';
import { useReclaim } from '../services/store';
import { AgentPipelinePanel } from './AgentPipelinePanel';

function formatRunTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const AgentActivityView: React.FC = () => {
  const {
    reports,
    orchestrationRuns,
    latestOrchestrationRun,
    isOrchestrating,
    runManualMatchScan,
    setView,
    showToast,
  } = useReclaim();

  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string>(reports[0]?.id || '');

  const activeReportId = useMemo(() => {
    if (selectedReportId && reports.some((r) => r.id === selectedReportId)) {
      return selectedReportId;
    }
    return reports[0]?.id || '';
  }, [reports, selectedReportId]);

  const activeRun = useMemo(() => {
    if (isOrchestrating) return latestOrchestrationRun;
    if (selectedRunId) {
      const found = orchestrationRuns.find((r) => r.runId === selectedRunId);
      if (found) return found;
    }
    return latestOrchestrationRun;
  }, [isOrchestrating, selectedRunId, orchestrationRuns, latestOrchestrationRun]);

  const handleRunLiveOrchestration = async () => {
    if (!activeReportId) return;
    setSelectedRunId(null);
    const res = await runManualMatchScan(activeReportId);
    if (res.error) {
      showToast({ title: 'Orchestration notice', description: res.error, variant: 'warning' });
    } else if (res.createdMatches.length > 0) {
      showToast({
        title: 'Live pipeline completed',
        description: `Ranked ${res.createdMatches.length} new candidate pair(s).`,
        variant: 'success',
      });
    } else {
      showToast({
        title: 'Pipeline finished',
        description: 'All 5 agents completed. No duplicate candidates exceeded threshold.',
        variant: 'info',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAF0] pb-6 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
            AI Agent Center
          </h1>
          <p className="mt-1 text-sm text-[#777D8C]">
            Monitor real-time agent status, inspect execution logs, or trigger a live 5-agent scan
            on any report.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
          <select
            value={activeReportId}
            onChange={(e) => setSelectedReportId(e.target.value)}
            disabled={isOrchestrating || reports.length === 0}
            aria-label="Select campus report to orchestrate"
            className="w-full rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2.5 text-xs font-medium text-[#202433] focus:border-[#6558D3] focus:outline-none sm:w-auto sm:max-w-xs"
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                [{r.type.toUpperCase()}] {r.itemName} — {r.location}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRunLiveOrchestration}
            disabled={isOrchestrating || !activeReportId}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {isOrchestrating ? 'Running 5 Agents...' : 'Run Live Pipeline'}
          </button>
        </div>
      </div>

      {/* 5 Agent Cards + Central Orchestration Timeline */}
      <AgentPipelinePanel run={activeRun} />

      {/* Recent Real Execution Runs */}
      <section className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white">
        <div className="flex items-center justify-between border-b border-[#EAEAF0] px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#6558D3]" />
            <h2 className="font-display text-sm font-semibold text-[#202433]">
              Recent Orchestration Runs
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#777D8C] tabular-nums">
              {orchestrationRuns.length} recorded
            </span>
            <button
              type="button"
              onClick={() => setView('matching')}
              className="text-xs font-semibold text-[#6558D3] hover:underline"
            >
              View AI Matches
            </button>
          </div>
        </div>

        {orchestrationRuns.length === 0 ? (
          <div className="p-6 text-xs text-[#777D8C]">No runs recorded yet.</div>
        ) : (
          <div className="divide-y divide-[#EAEAF0]">
            {orchestrationRuns.map((run) => {
              const isSelected = activeRun?.runId === run.runId;
              const completedCount = run.steps.filter((s) => s.status === 'completed').length;
              return (
                <button
                  key={run.runId}
                  type="button"
                  onClick={() => setSelectedRunId(run.runId)}
                  className={`flex w-full flex-col justify-between gap-2 px-6 py-3.5 text-left transition sm:flex-row sm:items-center ${
                    isSelected ? 'bg-[#F1F0FA]/60' : 'hover:bg-[#F8F8F6]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="truncate font-display font-semibold text-[#202433]">
                        {run.itemName}
                      </span>
                      <span className="text-[#EAEAF0]" aria-hidden="true">
                        •
                      </span>
                      <span className="capitalize text-[#777D8C]">
                        {run.trigger.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#777D8C]">{run.runId}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-4 text-xs">
                    <span className="text-[#202433] tabular-nums">
                      {completedCount}/5 agents completed
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#777D8C] tabular-nums">
                      <Clock className="h-3 w-3" />
                      {formatRunTime(run.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
