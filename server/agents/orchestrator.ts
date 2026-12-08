import crypto from 'crypto';
import { runDescriptionAnalystAgent } from './descriptionAnalystAgent';
import { runImageIntelligenceAgent } from './imageIntelligenceAgent';
import { runMatchDetectiveAgent } from './matchDetectiveAgent';
import {
  evaluateOwnershipAnswers,
  generateVerificationQuestions,
} from './ownershipVerificationAgent';
import { runRecoveryCoordinatorAgent } from './recoveryCoordinatorAgent';
import {
  AgentContributions,
  AgentExecutionStatus,
  AgentId,
  AgentTraceStep,
  DescriptionAnalystOutput,
  ImageIntelligenceOutput,
  OrchestrationIntakeResult,
  OrchestrationTimelineEvent,
  OrchestrationVerificationResult,
  PublicReportPayload,
  RecoveryCoordinatorOutput,
} from './types';

function makeRunId(): string {
  return `run-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export type OrchestrationProgressEvent =
  | { type: 'init'; runId: string; trigger: string; itemName: string; createdAt: string }
  | { type: 'agent_status'; agentId: AgentId; status: AgentExecutionStatus; task?: string }
  | { type: 'step'; step: AgentTraceStep }
  | { type: 'timeline'; event: OrchestrationTimelineEvent };

export async function orchestrateReportIntake(input: {
  trigger: 'report_intake' | 'manual_scan';
  report: PublicReportPayload;
  imageDataUrl?: string;
  candidates: PublicReportPayload[];
  privateDetails?: string;
  candidatePrivateDetailsMap?: Record<string, string>;
  onProgress?: (event: OrchestrationProgressEvent) => void;
}): Promise<OrchestrationIntakeResult> {
  const runId = makeRunId();
  const createdAt = nowIso();
  const steps: AgentTraceStep[] = [];
  const timelineEvents: OrchestrationTimelineEvent[] = [];

  const emitTimeline = (
    status: OrchestrationTimelineEvent['status'],
    message: string,
    agentId?: AgentId,
    detail?: string
  ) => {
    const evt: OrchestrationTimelineEvent = {
      id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: nowIso(),
      agentId,
      status,
      message,
      detail,
    };
    timelineEvents.push(evt);
    input.onProgress?.({ type: 'timeline', event: evt });
  };

  const emitStatus = (agentId: AgentId, status: AgentExecutionStatus, task?: string) => {
    input.onProgress?.({ type: 'agent_status', agentId, status, task });
  };

  const emitStep = (step: AgentTraceStep) => {
    steps.push(step);
    input.onProgress?.({ type: 'step', step });
  };

  input.onProgress?.({
    type: 'init',
    runId,
    trigger: input.trigger,
    itemName: input.report.itemName,
    createdAt,
  });

  const reportKindLabel = input.report.type === 'lost' ? 'Lost' : 'Found';
  emitTimeline(
    'info',
    input.trigger === 'manual_scan'
      ? `${reportKindLabel} item scan started for "${input.report.itemName}".`
      : `${reportKindLabel} item report received for "${input.report.itemName}".`
  );

  // 1. AGENT 1: IMAGE INTELLIGENCE AGENT & 2. AGENT 2: DESCRIPTION ANALYST AGENT (run concurrently)
  let imageIntelligence: ImageIntelligenceOutput | null = null;
  let descriptionAnalysis: DescriptionAnalystOutput | null = null;
  const imgStart = Date.now();
  const imgStartIso = nowIso();
  const descStart = Date.now();
  const descStartIso = nowIso();

  const hasImagePayload = Boolean(input.imageDataUrl || input.report.imageUrl);
  if (hasImagePayload) {
    emitStatus('image_intelligence', 'running', `Inspecting photo for ${input.report.itemName}`);
  } else {
    emitStatus('image_intelligence', 'idle', 'No image attached');
  }
  emitStatus(
    'description_analyst',
    'running',
    `Extracting attributes & location from "${input.report.itemName}"`
  );

  const [imgOutcome, descOutcome] = await Promise.all([
    (async () => {
      if (!hasImagePayload) {
        const step: AgentTraceStep = {
          agentId: 'image_intelligence',
          agentName: 'Image Intelligence Agent',
          role: 'Vision Feature Extraction',
          status: 'skipped',
          startedAt: imgStartIso,
          completedAt: nowIso(),
          durationMs: Date.now() - imgStart,
          summary: 'No image attached; skipped vision pass.',
        };
        emitStep(step);
        emitStatus('image_intelligence', 'skipped');
        return { kind: 'no-image' as const };
      }
      try {
        const result = await runImageIntelligenceAgent({
          imageDataUrl: input.imageDataUrl,
          imageUrl: input.report.imageUrl,
          contextHint: input.report.itemName,
        });
        if (result) {
          const step: AgentTraceStep = {
            agentId: 'image_intelligence',
            agentName: 'Image Intelligence Agent',
            role: 'Vision Feature Extraction',
            status: 'completed',
            startedAt: imgStartIso,
            completedAt: nowIso(),
            durationMs: Date.now() - imgStart,
            summary: `Identified ${result.color} ${result.shape} (${result.category}, ${result.brand}).`,
            highlights: result.distinctiveCharacteristics.slice(0, 3),
          };
          emitStep(step);
          emitStatus('image_intelligence', 'completed');
          emitTimeline(
            'completed',
            `Image Intelligence identified a ${result.color.toLowerCase()} ${result.shape.toLowerCase()} (${result.category}).`,
            'image_intelligence',
            result.distinctiveCharacteristics.slice(0, 2).join(' · ')
          );
        } else {
          const step: AgentTraceStep = {
            agentId: 'image_intelligence',
            agentName: 'Image Intelligence Agent',
            role: 'Vision Feature Extraction',
            status: 'skipped',
            startedAt: imgStartIso,
            completedAt: nowIso(),
            durationMs: Date.now() - imgStart,
            summary: 'No accessible image payload supplied; proceeded with text intake.',
          };
          emitStep(step);
          emitStatus('image_intelligence', 'skipped');
        }
        return { kind: 'ok' as const, result };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Vision error';
        const step: AgentTraceStep = {
          agentId: 'image_intelligence',
          agentName: 'Image Intelligence Agent',
          role: 'Vision Feature Extraction',
          status: 'failed',
          startedAt: imgStartIso,
          completedAt: nowIso(),
          durationMs: Date.now() - imgStart,
          summary: 'Vision inspection failed; gracefully continued with text analysis.',
          error: msg,
        };
        emitStep(step);
        emitStatus('image_intelligence', 'failed');
        emitTimeline(
          'failed',
          'Image Intelligence encountered an error; continuing with text attributes.',
          'image_intelligence',
          msg
        );
        return { kind: 'err' as const, err };
      }
    })(),
    (async () => {
      try {
        const result = await runDescriptionAnalystAgent({
          itemName: input.report.itemName,
          category: input.report.category,
          description: input.report.description,
          color: input.report.color,
          brand: input.report.brand,
          visibleFeatures: input.report.visibleFeatures,
          location: input.report.location,
          dateTime: input.report.dateTime,
        });
        const step: AgentTraceStep = {
          agentId: 'description_analyst',
          agentName: 'Description Analyst Agent',
          role: 'Text Standardization & Attribute Extraction',
          status: 'completed',
          startedAt: descStartIso,
          completedAt: nowIso(),
          durationMs: Date.now() - descStart,
          summary: `Standardized to ${result.standardizedCategory} · ${result.standardizedColor} at ${result.standardizedLocation}.`,
          highlights: result.standardizedTerms.slice(0, 3),
        };
        emitStep(step);
        emitStatus('description_analyst', 'completed');
        emitTimeline(
          'completed',
          `Description Analyst extracted location (${result.standardizedLocation}) and time (${result.normalizedDate} ${result.normalizedTime}) attributes.`,
          'description_analyst',
          result.standardizedTerms.slice(0, 3).join(' · ')
        );
        return { kind: 'ok' as const, result };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Description error';
        const fallback: DescriptionAnalystOutput = {
          standardizedCategory: input.report.category || 'Other',
          standardizedColor: input.report.color || 'Unspecified',
          brand: input.report.brand || 'Unspecified',
          standardizedLocation: input.report.location,
          normalizedDate: input.report.dateTime.split(' ')[0] || input.report.dateTime,
          normalizedTime: input.report.dateTime.split(' ')[1] || 'Approx.',
          distinctiveAttributes: [],
          standardizedTerms: [input.report.itemName],
        };
        const step: AgentTraceStep = {
          agentId: 'description_analyst',
          agentName: 'Description Analyst Agent',
          role: 'Text Standardization & Attribute Extraction',
          status: 'failed',
          startedAt: descStartIso,
          completedAt: nowIso(),
          durationMs: Date.now() - descStart,
          summary: 'Text standardization encountered an API error; used structured raw fields.',
          error: msg,
        };
        emitStep(step);
        emitStatus('description_analyst', 'failed');
        emitTimeline(
          'failed',
          'Description Analyst failed; fell back to structured report fields.',
          'description_analyst',
          msg
        );
        return { kind: 'err' as const, err, fallback };
      }
    })(),
  ]);

  if (imgOutcome.kind === 'ok') {
    imageIntelligence = imgOutcome.result;
  }
  descriptionAnalysis = descOutcome.kind === 'ok' ? descOutcome.result : descOutcome.fallback;

  const imageContribution = imageIntelligence
    ? `Identified ${imageIntelligence.category} (${imageIntelligence.color}, ${imageIntelligence.brand}, ${imageIntelligence.shape}).`
    : 'No photo supplied; visual comparison derived from peer report attributes.';

  const descContribution = `Standardized "${descriptionAnalysis.standardizedCategory}" · ${descriptionAnalysis.standardizedColor} · ${descriptionAnalysis.standardizedLocation} (${descriptionAnalysis.normalizedDate} ${descriptionAnalysis.normalizedTime}).`;

  // 3. AGENT 3: MATCH DETECTIVE AGENT
  const matchStart = Date.now();
  const matchStartIso = nowIso();
  let detectiveMatches: Awaited<ReturnType<typeof runMatchDetectiveAgent>> = [];

  if (input.candidates.length === 0) {
    emitStep({
      agentId: 'match_detective',
      agentName: 'Match Detective Agent',
      role: 'Weighted Cross-Report Matching',
      status: 'skipped',
      startedAt: matchStartIso,
      completedAt: nowIso(),
      durationMs: Date.now() - matchStart,
      summary: 'No opposite-status campus reports available to compare yet.',
    });
    emitStatus('match_detective', 'skipped');
    emitTimeline(
      'info',
      'Match Detective found no opposite-status campus reports to compare yet.',
      'match_detective'
    );
  } else {
    emitStatus(
      'match_detective',
      'running',
      `Comparing against ${input.candidates.length} campus report(s)`
    );
    try {
      detectiveMatches = await runMatchDetectiveAgent({
        targetReport: input.report,
        imageIntelligence,
        descriptionAnalysis,
        candidates: input.candidates,
      });
      const step: AgentTraceStep = {
        agentId: 'match_detective',
        agentName: 'Match Detective Agent',
        role: 'Weighted Cross-Report Matching',
        status: 'completed',
        startedAt: matchStartIso,
        completedAt: nowIso(),
        durationMs: Date.now() - matchStart,
        summary:
          detectiveMatches.length > 0
            ? `Ranked top ${detectiveMatches.length} candidate(s); lead signal ${detectiveMatches[0].confidence}% (${detectiveMatches[0].matchPriority} priority).`
            : `Compared ${input.candidates.length} candidate(s); none met minimum ranking threshold.`,
        highlights:
          detectiveMatches[0]?.contradictions.length
            ? [`Flagged ${detectiveMatches[0].contradictions.length} contradiction(s)`]
            : detectiveMatches[0]?.matchingAttributes.slice(0, 3),
      };
      emitStep(step);
      emitStatus('match_detective', 'completed');
      emitTimeline(
        'completed',
        detectiveMatches.length > 0
          ? `Match Detective found ${detectiveMatches.length} candidate match(es) (lead: ${detectiveMatches[0].confidence}%).`
          : `Match Detective evaluated ${input.candidates.length} report(s); no candidates met threshold.`,
        'match_detective',
        detectiveMatches[0]?.matchingAttributes.slice(0, 3).join(' · ')
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Matching error';
      emitStep({
        agentId: 'match_detective',
        agentName: 'Match Detective Agent',
        role: 'Weighted Cross-Report Matching',
        status: 'failed',
        startedAt: matchStartIso,
        completedAt: nowIso(),
        durationMs: Date.now() - matchStart,
        summary: 'Match Detective failed to score candidates.',
        error: msg,
      });
      emitStatus('match_detective', 'failed');
      emitTimeline('failed', 'Match Detective failed during candidate scoring.', 'match_detective', msg);
    }
  }

  // Persist newly submitted lost owner secret on server vault for blind reverse-matching & verification
  if (input.report.type === 'lost' && input.privateDetails?.trim()) {
    const { registerPrivateSecret } = await import('./ownershipVerificationAgent');
    registerPrivateSecret(input.report.id, input.privateDetails);
  }

  // 4. AGENT 4: OWNERSHIP VERIFICATION AGENT -> 5. AGENT 5: RECOVERY COORDINATOR
  const verStart = Date.now();
  const verStartIso = nowIso();
  const stagedMatches: Array<{
    match: Awaited<ReturnType<typeof runMatchDetectiveAgent>>[number];
    lostReport: PublicReportPayload;
    foundReport: PublicReportPayload;
    questions: string[];
  }> = [];

  if (detectiveMatches.length === 0) {
    emitStep({
      agentId: 'ownership_verification',
      agentName: 'Ownership Verification Agent',
      role: 'Blind Challenge Question Design',
      status: 'skipped',
      startedAt: verStartIso,
      completedAt: nowIso(),
      durationMs: Date.now() - verStart,
      summary: 'Skipped question generation because no plausible match pair was ranked.',
    });
    emitStatus('ownership_verification', 'skipped');
  } else {
    emitStatus(
      'ownership_verification',
      'running',
      `Generating blind verification questions for ${detectiveMatches.length} match(es)`
    );

    try {
      const preparedQuestions = await Promise.all(
        detectiveMatches.map(async (m) => {
          const candidate = input.candidates.find((c) => c.id === m.candidateId);
          if (!candidate) return null;
          const lostReport = input.report.type === 'lost' ? input.report : candidate;
          const foundReport = input.report.type === 'found' ? input.report : candidate;

          const lostPrivateDetails =
            input.report.type === 'lost'
              ? input.privateDetails
              : input.candidatePrivateDetailsMap?.[lostReport.id];

          const qOut = await generateVerificationQuestions({
            lostReport,
            foundReport,
            privateDetails: lostPrivateDetails,
          });

          return {
            match: m,
            lostReport,
            foundReport,
            questions: qOut.questions,
          };
        })
      );

      for (const item of preparedQuestions) {
        if (item) stagedMatches.push(item);
      }

      const qCount = stagedMatches[0]?.questions.length || 2;
      emitStep({
        agentId: 'ownership_verification',
        agentName: 'Ownership Verification Agent',
        role: 'Blind Challenge Question Design',
        status: 'completed',
        startedAt: verStartIso,
        completedAt: nowIso(),
        durationMs: Date.now() - verStart,
        summary: `Prepared ${qCount} blind ownership questions for ${stagedMatches.length} ranked match(es).`,
        highlights: stagedMatches[0]?.questions.map((_, i) => `Question ${i + 1} locked`),
      });
      emitStatus('ownership_verification', 'completed');
      emitTimeline(
        'completed',
        `Ownership Verification generated ${qCount} blind security questions without exposing protected secrets.`,
        'ownership_verification'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verification design error';
      emitStep({
        agentId: 'ownership_verification',
        agentName: 'Ownership Verification Agent',
        role: 'Blind Challenge Question Design',
        status: 'failed',
        startedAt: verStartIso,
        completedAt: nowIso(),
        durationMs: Date.now() - verStart,
        summary: 'Verification question generation encountered an error.',
        error: msg,
      });
      emitStatus('ownership_verification', 'failed');
      emitTimeline(
        'failed',
        'Ownership Verification failed to generate challenge questions.',
        'ownership_verification',
        msg
      );
    }
  }

  // 5. AGENT 5: RECOVERY COORDINATOR
  const recStart = Date.now();
  const recStartIso = nowIso();
  const enrichedMatches: OrchestrationIntakeResult['matches'] = [];
  let recoverySummary: RecoveryCoordinatorOutput | null = null;

  if (stagedMatches.length > 0) {
    emitStatus('recovery_coordinator', 'running', 'Preparing owner alerts & safe handover route');
    const coordinated = await Promise.all(
      stagedMatches.map(async ({ match: m, lostReport, foundReport, questions }) => {
        const recOut = await runRecoveryCoordinatorAgent({
          stage: 'match_detected',
          itemName: lostReport.itemName,
          foundLocation: foundReport.location,
          confidence: m.confidence,
        });

        const priorityLabel =
          m.matchPriority === 'high'
            ? 'High priority match'
            : m.matchPriority === 'possible'
            ? 'Possible match'
            : 'Low priority, keep searching';

        const agentContributions: AgentContributions = {
          imageIntelligence: imageContribution.slice(0, 220),
          descriptionAnalyst: descContribution.slice(0, 220),
          matchDetective: `Weighted score ${m.confidence}% (${priorityLabel}; Cat ${m.weightsBreakdown.categoryScore}, Vis ${m.weightsBreakdown.visualSimilarityScore}, Loc ${m.weightsBreakdown.locationProximityScore}).`.slice(
            0,
            220
          ),
          ownershipVerification: `Generated ${questions.length} blind ownership challenge questions without exposing secrets.`.slice(
            0,
            220
          ),
          recoveryCoordinator: `Prepared owner alert & safe handover route at ${recOut.handoverLocation}.`.slice(
            0,
            220
          ),
        };

        return {
          ...m,
          verificationQuestions: questions,
          handoverLocation: recOut.handoverLocation,
          recoveryInstructions: recOut.handoverInstructions,
          notificationTitle: recOut.notificationTitle,
          notificationMessage: recOut.notificationMessage,
          agentAnalysis: `${m.explanation}${
            m.contradictions.length > 0 ? ` Conflicts noted: ${m.contradictions.join('; ')}.` : ''
          }`,
          agentContributions,
        };
      })
    );

    enrichedMatches.push(...coordinated);
    const top = enrichedMatches[0];
    recoverySummary = {
      nextStatus: 'pending',
      handoverLocation: top.handoverLocation,
      handoverInstructions: top.recoveryInstructions,
      notificationTitle: top.notificationTitle,
      notificationMessage: top.notificationMessage,
      activityLogEntry: `Coordinated top ${enrichedMatches.length} match(es) (${top.confidence}% lead signal) and queued owner notifications.`,
    };
    emitStep({
      agentId: 'recovery_coordinator',
      agentName: 'Recovery Coordinator',
      role: 'Workflow, Notification & Handover Routing',
      status: 'completed',
      startedAt: recStartIso,
      completedAt: nowIso(),
      durationMs: Date.now() - recStart,
      summary: `Notified owner and prepared safe handover route at ${top.handoverLocation}.`,
    });
    emitStatus('recovery_coordinator', 'completed');
    emitTimeline(
      'completed',
      `Recovery Coordinator notified the owner and staged handover at ${top.handoverLocation}.`,
      'recovery_coordinator'
    );
  } else {
    emitStatus('recovery_coordinator', 'running', 'Indexing report into campus watch');
    emitStep({
      agentId: 'recovery_coordinator',
      agentName: 'Recovery Coordinator',
      role: 'Workflow, Notification & Handover Routing',
      status: 'completed',
      startedAt: recStartIso,
      completedAt: nowIso(),
      durationMs: Date.now() - recStart,
      summary: 'Indexed report into active campus watch; notifications armed for future arrivals.',
    });
    emitStatus('recovery_coordinator', 'completed');
    emitTimeline(
      'completed',
      'Recovery Coordinator indexed the report into active campus watch.',
      'recovery_coordinator'
    );
  }

  return {
    runId,
    trigger: input.trigger,
    steps,
    imageIntelligence,
    descriptionAnalysis,
    matches: enrichedMatches,
    recoverySummary,
    timelineEvents,
  };
}

export async function orchestrateVerification(input: {
  lostReportId: string;
  itemName: string;
  foundLocation: string;
  questions: string[];
  answers: string[];
  ownerPrivateDetails?: string;
  foundPublicFeatures?: string;
  matchConfidence?: number;
  onProgress?: (event: OrchestrationProgressEvent) => void;
}): Promise<OrchestrationVerificationResult> {
  const runId = makeRunId();
  const createdAt = nowIso();
  const steps: AgentTraceStep[] = [];
  const timelineEvents: OrchestrationTimelineEvent[] = [];

  const emitTimeline = (
    status: OrchestrationTimelineEvent['status'],
    message: string,
    agentId?: AgentId,
    detail?: string
  ) => {
    const evt: OrchestrationTimelineEvent = {
      id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: nowIso(),
      agentId,
      status,
      message,
      detail,
    };
    timelineEvents.push(evt);
    input.onProgress?.({ type: 'timeline', event: evt });
  };

  const emitStatus = (agentId: AgentId, status: AgentExecutionStatus, task?: string) => {
    input.onProgress?.({ type: 'agent_status', agentId, status, task });
  };

  const emitStep = (step: AgentTraceStep) => {
    steps.push(step);
    input.onProgress?.({ type: 'step', step });
  };

  input.onProgress?.({
    type: 'init',
    runId,
    trigger: 'ownership_verification',
    itemName: input.itemName,
    createdAt,
  });

  emitTimeline(
    'info',
    `Ownership verification answers submitted for "${input.itemName}".`
  );

  const baselineSteps: AgentTraceStep[] = [
    {
      agentId: 'image_intelligence',
      agentName: 'Image Intelligence Agent',
      role: 'Vision Feature Extraction',
      status: 'completed',
      startedAt: createdAt,
      completedAt: createdAt,
      durationMs: 0,
      summary: 'Completed during report intake.',
    },
    {
      agentId: 'description_analyst',
      agentName: 'Description Analyst Agent',
      role: 'Text Standardization & Attribute Extraction',
      status: 'completed',
      startedAt: createdAt,
      completedAt: createdAt,
      durationMs: 0,
      summary: 'Completed during report intake.',
    },
    {
      agentId: 'match_detective',
      agentName: 'Match Detective Agent',
      role: 'Weighted Cross-Report Matching',
      status: 'completed',
      startedAt: createdAt,
      completedAt: createdAt,
      durationMs: 0,
      summary: `Supplied ${input.matchConfidence ?? 0}% ranking signal (never used as ownership proof).`,
    },
  ];
  for (const s of baselineSteps) {
    emitStep(s);
    emitStatus(s.agentId, 'completed');
  }

  // AGENT 4: OWNERSHIP VERIFICATION AGENT
  emitStatus('ownership_verification', 'running', 'Comparing answers against protected vault');
  const verStart = Date.now();
  const verStartIso = nowIso();
  const evaluation = await evaluateOwnershipAnswers({
    lostReportId: input.lostReportId,
    itemName: input.itemName,
    questions: input.questions,
    answers: input.answers,
    ownerPrivateDetails: input.ownerPrivateDetails,
    foundPublicFeatures: input.foundPublicFeatures,
    matchConfidence: input.matchConfidence,
  });

  emitStep({
    agentId: 'ownership_verification',
    agentName: 'Ownership Verification Agent',
    role: 'Protected Answer Comparison',
    status: 'completed',
    startedAt: verStartIso,
    completedAt: nowIso(),
    durationMs: Date.now() - verStart,
    summary: evaluation.passed
      ? `Ownership answers verified (${evaluation.score}%). Queued for human administrator handover approval.`
      : evaluation.requiresHumanAdminReview
      ? `Score ${evaluation.score}% — flagged for human administrator review without disclosing answers.`
      : `Verification failed (${evaluation.score}%) — protected owner secrets withheld.`,
  });
  emitStatus('ownership_verification', 'completed');
  emitTimeline(
    evaluation.passed ? 'completed' : 'failed',
    evaluation.passed
      ? `Ownership Verification confirmed claimant answers (${evaluation.score}% vault match).`
      : `Ownership Verification declined claim (${evaluation.score}% match) without exposing private details.`,
    'ownership_verification'
  );

  // AGENT 5: RECOVERY COORDINATOR
  emitStatus('recovery_coordinator', 'running', 'Updating handover workflow & notifications');
  const recStart = Date.now();
  const recStartIso = nowIso();
  const recoveryPlan = await runRecoveryCoordinatorAgent({
    stage: evaluation.passed ? 'verification_passed' : 'verification_failed',
    itemName: input.itemName,
    foundLocation: input.foundLocation,
    confidence: input.matchConfidence,
    targetStatus: evaluation.passed ? 'verified' : 'pending',
  });

  if (evaluation.passed) {
    recoveryPlan.nextStatus = 'verified';
  }

  emitStep({
    agentId: 'recovery_coordinator',
    agentName: 'Recovery Coordinator',
    role: 'Workflow, Notification & Handover Routing',
    status: 'completed',
    startedAt: recStartIso,
    completedAt: nowIso(),
    durationMs: Date.now() - recStart,
    summary: evaluation.passed
      ? `Advanced status to verified; awaiting human approval before handover at ${recoveryPlan.handoverLocation}.`
      : 'Kept match in pending verification and logged claimant attempt.',
  });
  emitStatus('recovery_coordinator', 'completed');
  emitTimeline(
    'completed',
    evaluation.passed
      ? `Recovery Coordinator routed verified claim for human approval before desk pickup.`
      : `Recovery Coordinator logged failed attempt and notified claimant.`,
    'recovery_coordinator'
  );

  return {
    runId,
    trigger: 'ownership_verification',
    steps,
    evaluation,
    recoveryPlan,
    timelineEvents,
  };
}
