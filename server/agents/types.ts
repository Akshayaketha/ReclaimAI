export type AgentId =
  | 'image_intelligence'
  | 'description_analyst'
  | 'match_detective'
  | 'ownership_verification'
  | 'recovery_coordinator';

export type AgentExecutionStatus = 'idle' | 'running' | 'completed' | 'skipped' | 'failed';
export type MatchPriority = 'high' | 'possible' | 'low';

export interface AgentTraceStep {
  agentId: AgentId;
  agentName: string;
  role: string;
  status: AgentExecutionStatus;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: string;
  highlights?: string[];
  error?: string;
}

export interface OrchestrationTimelineEvent {
  id: string;
  timestamp: string;
  agentId?: AgentId;
  status: 'info' | 'running' | 'completed' | 'skipped' | 'failed';
  message: string;
  detail?: string;
}

export interface AgentContributions {
  imageIntelligence: string;
  descriptionAnalyst: string;
  matchDetective: string;
  ownershipVerification: string;
  recoveryCoordinator: string;
}

export interface ImageIntelligenceOutput {
  category: string;
  color: string;
  brand: string;
  shape: string;
  distinctiveCharacteristics: string[];
  visibleText: string[];
  confidenceNote: string;
}

export interface DescriptionAnalystOutput {
  standardizedCategory: string;
  standardizedColor: string;
  brand: string;
  standardizedLocation: string;
  normalizedDate: string;
  normalizedTime: string;
  distinctiveAttributes: string[];
  standardizedTerms: string[];
}

export interface MatchWeightsBreakdown {
  categoryScore: number;
  visualSimilarityScore: number;
  colorAttributesScore: number;
  descriptionSimilarityScore: number;
  locationProximityScore: number;
  timeProximityScore: number;
}

export interface MatchDetectiveCandidate {
  candidateId: string;
  confidence: number;
  matchPriority: MatchPriority;
  weightsBreakdown: MatchWeightsBreakdown;
  matchingAttributes: string[];
  contradictions: string[];
  explanation: string;
  rankingNotice: string;
}

export interface OwnershipVerificationQuestionsOutput {
  questions: string[];
  focusAreas: string[];
}

export interface OwnershipVerificationEvalOutput {
  passed: boolean;
  score: number;
  feedback: string;
  requiresHumanAdminReview: boolean;
}

export interface RecoveryCoordinatorOutput {
  nextStatus: 'pending' | 'verified' | 'awaiting_handover' | 'recovered';
  handoverLocation: string;
  handoverInstructions: string;
  notificationTitle: string;
  notificationMessage: string;
  activityLogEntry: string;
}

export interface PublicReportPayload {
  id: string;
  type: 'lost' | 'found';
  itemName: string;
  category: string;
  imageUrl?: string;
  description: string;
  color?: string;
  brand?: string;
  visibleFeatures?: string;
  location: string;
  dateTime: string;
}

export interface OrchestrationIntakeResult {
  runId: string;
  trigger: 'report_intake' | 'manual_scan';
  steps: AgentTraceStep[];
  imageIntelligence: ImageIntelligenceOutput | null;
  descriptionAnalysis: DescriptionAnalystOutput | null;
  matches: Array<
    MatchDetectiveCandidate & {
      verificationQuestions: string[];
      handoverLocation: string;
      recoveryInstructions: string;
      notificationTitle: string;
      notificationMessage: string;
      agentAnalysis: string;
      agentContributions: AgentContributions;
    }
  >;
  recoverySummary: RecoveryCoordinatorOutput | null;
  timelineEvents: OrchestrationTimelineEvent[];
}

export interface OrchestrationVerificationResult {
  runId: string;
  trigger: 'ownership_verification';
  steps: AgentTraceStep[];
  evaluation: OwnershipVerificationEvalOutput;
  recoveryPlan: RecoveryCoordinatorOutput;
  timelineEvents: OrchestrationTimelineEvent[];
}

export const CANONICAL_CATEGORIES = [
  'Electronics',
  'Bags & Sleeves',
  'Wallets & IDs',
  'Keys & Access',
  'Drinkware',
  'Books & Notes',
  'Accessories',
  'Other',
] as const;

export function classifyMatchPriority(confidence: number): MatchPriority {
  if (confidence >= 80) return 'high';
  if (confidence >= 60) return 'possible';
  return 'low';
}

export function assertNonEmptyString(val: unknown, field: string, maxLen = 1000): string {
  if (typeof val !== 'string') {
    throw new Error(`Invalid AI JSON: "${field}" must be a string.`);
  }
  const trimmed = val.trim();
  if (!trimmed) {
    throw new Error(`Invalid AI JSON: "${field}" cannot be empty.`);
  }
  return trimmed.slice(0, maxLen);
}

export function assertStringArray(val: unknown, field: string, maxItems = 10, maxLen = 200): string[] {
  if (!Array.isArray(val)) {
    throw new Error(`Invalid AI JSON: "${field}" must be an array.`);
  }
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLen));
}

export function clampScore(val: unknown, field: string): number {
  if (typeof val !== 'number' || Number.isNaN(val)) {
    throw new Error(`Invalid AI JSON: "${field}" must be a number.`);
  }
  return Math.max(0, Math.min(100, Math.round(val)));
}
