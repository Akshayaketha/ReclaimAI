import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useReclaim } from '../services/store';
import { VerificationAttempt } from '../types';
import { AgentPipelinePanel } from './AgentPipelinePanel';
import { ItemVisual } from './ItemVisual';

export const VerificationView: React.FC = () => {
  const {
    reports,
    matches,
    selectedMatchId,
    setSelectedMatchId,
    verifyMatchOwnership,
    setView,
    isOrchestrating,
    showToast,
  } = useReclaim();

  const activeMatch =
    matches.find((m) => m.id === selectedMatchId) ||
    matches.find((m) => m.status === 'pending') ||
    matches[0];

  const [answers, setAnswers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attemptResult, setAttemptResult] = useState<VerificationAttempt | null>(null);

  useEffect(() => {
    if (activeMatch) {
      setAnswers(activeMatch.verificationQuestions.map(() => ''));
      setAttemptResult(null);
      setError(null);
    }
  }, [activeMatch?.id, activeMatch?.verificationQuestions.length]);

  if (!activeMatch) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#EAEAF0] bg-white p-10 text-center">
        <h2 className="mb-2 font-display text-xl font-bold text-[#202433]">
          No Matches Ready for Verification
        </h2>
        <p className="mb-5 text-sm text-[#777D8C]">
          Submit a lost or found report first so the Ownership Verification Agent can generate blind
          challenge questions.
        </p>
        <button
          type="button"
          onClick={() => setView('matching')}
          className="rounded-xl bg-[#6558D3] px-4 py-2.5 text-xs font-semibold text-white"
        >
          View AI Matches
        </button>
      </div>
    );
  }

  const lost = reports.find((r) => r.id === activeMatch.lostReportId);
  const found = reports.find((r) => r.id === activeMatch.foundReportId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (answers.some((a) => a.trim().length < 2)) {
      setError('Please answer every verification question before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await verifyMatchOwnership(activeMatch.id, answers);
      setAttemptResult(result);
      showToast({
        title: result.passed ? 'Ownership verified' : 'Verification needs review',
        description: result.passed
          ? 'Human administrator approval is the final step before pickup.'
          : 'Your answers did not clear automated threshold and may require admin review.',
        variant: result.passed ? 'success' : 'warning',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification check failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyVerified =
    activeMatch.status === 'verified' ||
    activeMatch.status === 'awaiting_handover' ||
    activeMatch.status === 'recovered';

  return (
    <div className="space-y-6">
      <div className="border-b border-[#EAEAF0] pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
          Ownership Verification
        </h1>
        <p className="mt-1 text-sm text-[#777D8C]">
          Blind verification protects owner secrets from finders and ensures human administrator
          approval before any campus handover.
        </p>
      </div>

      {(isOrchestrating || attemptResult) && <AgentPipelinePanel />}

      {matches.length > 1 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAEAF0] bg-white p-4 sm:flex-row sm:items-center">
          <span className="text-xs font-semibold text-[#202433]">Select Match Case:</span>
          <select
            value={activeMatch.id}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2 text-xs font-medium text-[#202433] focus:border-[#6558D3] focus:outline-none"
          >
            {matches.map((m) => {
              const l = reports.find((r) => r.id === m.lostReportId);
              return (
                <option key={m.id} value={m.id}>
                  {l?.itemName || m.id} ({m.confidence}% · {m.status.replace('_', ' ')})
                </option>
              );
            })}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#EAEAF0] bg-white lg:col-span-5">
          <div className="aspect-[4/3] w-full bg-[#F8F8F6]">
            <ItemVisual
              src={found?.imageUrl || lost?.imageUrl}
              alt={found?.itemName || 'Matched Item'}
              category={found?.category || lost?.category || 'Other'}
              className="h-full w-full"
            />
          </div>
          <div className="space-y-4 p-6">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs text-[#777D8C]">
                <span className="font-mono font-semibold text-[#6558D3] tabular-nums">
                  {activeMatch.confidence}% ranking signal
                </span>
                <span aria-hidden="true">•</span>
                <span className="capitalize">{activeMatch.status.replace('_', ' ')}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-[#202433]">
                {lost?.itemName || found?.itemName}
              </h2>
              <p className="mt-1 text-xs text-[#777D8C]">
                Found at {found?.location || 'Campus Desk'}
              </p>
            </div>

            <div className="flex items-start gap-2.5 border-t border-[#EAEAF0] pt-4 text-xs text-[#777D8C]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6558D3]" />
              <p className="leading-relaxed">
                Ownership Verification policy: Expected answers are never disclosed to finders, and
                high match scores never auto-approve ownership.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAEAF0] bg-white p-6 sm:p-7 lg:col-span-7">
          <div className="mb-2 flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#6558D3]" />
            <h2 className="font-display text-xl font-bold text-[#202433]">
              Security Challenge Questions
            </h2>
          </div>
          <p className="mb-6 text-sm text-[#777D8C]">
            Agent 4 compares your answers against the original owner&apos;s protected vault.
            Borderline responses can be reviewed by a human campus administrator.
          </p>

          {isAlreadyVerified ? (
            <div className="space-y-3 rounded-2xl border border-[#259B72]/30 bg-[#EAF7F2] p-5">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#259B72]">
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  {activeMatch.status === 'verified'
                    ? 'Ownership Verified · Pending Human Approval'
                    : activeMatch.status === 'awaiting_handover'
                    ? 'Ownership Verified & Approved for Handover'
                    : 'Ownership Verified & Recovered'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#202433]/85">
                {activeMatch.verificationFeedback ||
                  'Owner verification passed. Human administrator approval unlocks final campus desk pickup.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedMatchId(activeMatch.id);
                  setView('recovery');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#259B72] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1F8662]"
              >
                Open Recovery Tracker
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {activeMatch.verificationQuestions.map((question, idx) => (
                <div key={idx}>
                  <label className="mb-1.5 block text-xs font-semibold text-[#202433]">
                    Question {idx + 1}: {question}
                  </label>
                  <input
                    type="text"
                    value={answers[idx] || ''}
                    onChange={(e) => {
                      const next = [...answers];
                      next[idx] = e.target.value;
                      setAnswers(next);
                    }}
                    placeholder="Enter your answer..."
                    className="w-full rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] px-3.5 py-2.5 text-sm text-[#202433] focus:border-[#6558D3] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                  />
                </div>
              ))}

              {error && (
                <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {attemptResult && !attemptResult.passed && (
                <div className="space-y-2 rounded-xl border border-[#E5A34B]/40 bg-[#FDF6EA] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#8C5B12]">
                    <span className="inline-flex items-center gap-1.5">
                      <XCircle className="h-4 w-4" />
                      Verification Not Confirmed
                    </span>
                    <span className="font-mono tabular-nums">{attemptResult.score}% match</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#8C5B12]/90">
                    {attemptResult.feedback}
                  </p>
                  {attemptResult.requiresHumanAdminReview && (
                    <div className="flex items-center justify-between gap-3 border-t border-[#E5A34B]/30 pt-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C5B12]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Flagged for human administrator review
                      </span>
                      <button
                        type="button"
                        onClick={() => setView('admin')}
                        className="text-xs font-semibold text-[#202433] underline"
                      >
                        Open Admin Review
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setView('matching')}
                  className="rounded-xl border border-[#EAEAF0] bg-white px-4 py-2.5 text-xs font-medium text-[#202433]"
                >
                  Back to Matches
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6558D3] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-50"
                >
                  {submitting ? 'Running Agents 4 & 5...' : 'Submit Verification Answers'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
