export type AppView =
  | 'landing'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'dashboard'
  | 'lost-items'
  | 'found-items'
  | 'report-lost'
  | 'report-found'
  | 'matching'
  | 'verification'
  | 'recovery'
  | 'activity'
  | 'history'
  | 'notifications'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  institution: string;
  studentId?: string;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'success' | 'info' | 'warning' | 'error';
}

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export type ItemCategory =
  | 'Electronics'
  | 'Bags & Sleeves'
  | 'Wallets & IDs'
  | 'Keys & Access'
  | 'Drinkware'
  | 'Books & Notes'
  | 'Accessories'
  | 'Other';

export type ReportType = 'lost' | 'found';
export type ReportStatus = 'open' | 'matched' | 'verified' | 'recovered';
export type MatchStatus = 'pending' | 'verified' | 'awaiting_handover' | 'rejected' | 'recovered';
export type MatchPriority = 'high' | 'possible' | 'low';

export interface AgentContributions {
  imageIntelligence: string;
  descriptionAnalyst: string;
  matchDetective: string;
  ownershipVerification: string;
  recoveryCoordinator: string;
}

export type AgentId =
  | 'image_intelligence'
  | 'description_analyst'
  | 'match_detective'
  | 'ownership_verification'
  | 'recovery_coordinator';

export type AgentExecutionStatus = 'idle' | 'running' | 'completed' | 'skipped' | 'failed';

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

export interface OrchestrationRun {
  runId: string;
  trigger: 'report_intake' | 'manual_scan' | 'ownership_verification' | 'handover_update';
  itemName: string;
  createdAt: string;
  steps: AgentTraceStep[];
  timelineEvents?: OrchestrationTimelineEvent[];
}

export interface MatchWeightsBreakdown {
  categoryScore: number;
  visualSimilarityScore: number;
  colorAttributesScore: number;
  descriptionSimilarityScore: number;
  locationProximityScore: number;
  timeProximityScore: number;
}

export interface CampusReport {
  id: string;
  type: ReportType;
  itemName: string;
  category: ItemCategory | string;
  imageUrl?: string;
  description: string;
  color?: string;
  brand?: string;
  visibleFeatures?: string;
  location: string;
  dateTime: string;
  status: ReportStatus;
  visibility: 'campus';
  reporterId: string;
  reporterLabel: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MatchRecord {
  id: string;
  lostReportId: string;
  foundReportId: string;
  ownerId: string;
  finderId: string;
  confidence: number;
  matchPriority?: MatchPriority;
  weightsBreakdown?: MatchWeightsBreakdown;
  matchingAttributes: string[];
  contradictions?: string[];
  aiExplanation: string;
  agentAnalysis: string;
  agentContributions?: AgentContributions;
  verificationQuestions: string[];
  status: MatchStatus;
  requiresAdminReview?: boolean;
  verificationFeedback?: string;
  handoverLocation: string;
  recoveryInstructions: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationAttempt {
  id: string;
  matchId: string;
  claimantId: string;
  answers: string[];
  passed: boolean;
  score: number;
  requiresHumanAdminReview?: boolean;
  feedback: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'match' | 'verified' | 'recovery' | 'system';
  relatedMatchId?: string;
  read: boolean;
  createdAt: string;
}

export interface AgentLogItem {
  id: string;
  userId: string;
  agentId?: AgentId | string;
  status?: 'completed' | 'skipped' | 'failed';
  action: string;
  summary: string;
  confidence?: number;
  durationMs?: number;
  createdAt: string;
}

export interface NewReportInput {
  type: ReportType;
  itemName: string;
  category: string;
  imageDataUrl?: string;
  imageUrl?: string;
  description: string;
  color: string;
  brand: string;
  visibleFeatures: string;
  location: string;
  dateTime: string;
  privateDetails?: string;
}
