import {
  AgentContributions,
  AgentExecutionStatus,
  AgentId,
  AgentTraceStep,
  CampusReport,
  MatchPriority,
  MatchStatus,
  MatchWeightsBreakdown,
  OrchestrationTimelineEvent,
} from '../types';

export interface AnalyzedItemResult {
  suggestedName: string;
  category: string;
  color: string;
  brand: string;
  visibleFeatures: string;
  summary: string;
}

export interface OrchestratedMatchCandidate {
  candidateId: string;
  confidence: number;
  matchPriority: MatchPriority;
  weightsBreakdown: MatchWeightsBreakdown;
  matchingAttributes: string[];
  contradictions: string[];
  explanation: string;
  rankingNotice: string;
  verificationQuestions: string[];
  handoverLocation: string;
  recoveryInstructions: string;
  notificationTitle: string;
  notificationMessage: string;
  agentAnalysis: string;
  agentContributions: AgentContributions;
}

export interface OrchestrationIntakeResponse {
  runId: string;
  trigger: 'report_intake' | 'manual_scan';
  steps: AgentTraceStep[];
  matches: OrchestratedMatchCandidate[];
  recoverySummary: {
    nextStatus: MatchStatus;
    handoverLocation: string;
    handoverInstructions: string;
    notificationTitle: string;
    notificationMessage: string;
    activityLogEntry: string;
  } | null;
  timelineEvents?: OrchestrationTimelineEvent[];
}

export interface OrchestrationVerificationResponse {
  runId: string;
  trigger: 'ownership_verification';
  steps: AgentTraceStep[];
  evaluation: {
    passed: boolean;
    score: number;
    feedback: string;
    requiresHumanAdminReview: boolean;
  };
  recoveryPlan: {
    nextStatus: MatchStatus;
    handoverLocation: string;
    handoverInstructions: string;
    notificationTitle: string;
    notificationMessage: string;
    activityLogEntry: string;
  };
  timelineEvents?: OrchestrationTimelineEvent[];
}

export type OrchestrationStreamEvent<TComplete> =
  | { type: 'init'; runId: string; trigger: string; itemName: string; createdAt: string }
  | { type: 'agent_status'; agentId: AgentId; status: AgentExecutionStatus; task?: string }
  | { type: 'step'; step: AgentTraceStep }
  | { type: 'timeline'; event: OrchestrationTimelineEvent }
  | { type: 'complete'; result: TComplete }
  | { type: 'error'; error: string };

export interface OrchestrationHandoverResponse {
  recoveryPlan: {
    nextStatus: MatchStatus;
    handoverLocation: string;
    handoverInstructions: string;
    notificationTitle: string;
    notificationMessage: string;
    activityLogEntry: string;
  };
}

export interface AuthStatusResponse {
  firebaseConfigured: boolean;
  demoModeAvailable: boolean;
  demoEmail: string;
}

export interface DemoSessionResponse {
  token: string;
  expiresAt: number;
  profile: {
    uid: string;
    email: string;
    fullName: string;
    institution: string;
    studentId?: string;
    isDemo: boolean;
  };
}

let apiAuthTokenProvider: (() => Promise<string | null>) | null = null;

export function setApiAuthTokenProvider(provider: (() => Promise<string | null>) | null): void {
  apiAuthTokenProvider = provider;
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiAuthTokenProvider) {
    const token = await apiAuthTokenProvider();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await buildAuthHeaders();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data as T;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const response = await fetch('/api/auth/status');
  if (!response.ok) {
    return { firebaseConfigured: false, demoModeAvailable: true, demoEmail: 'akshaya@northgate.edu' };
  }
  return (await response.json()) as AuthStatusResponse;
}

export async function createDemoSession(
  payload: { mode: 'quick' } | { mode: 'credentials'; email: string; password: string }
): Promise<DemoSessionResponse> {
  const response = await fetch('/api/auth/demo-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Demo sign-in failed.');
  }
  return data as DemoSessionResponse;
}

export async function uploadItemImage(dataUrl: string): Promise<string> {
  const res = await postJson<{ imageUrl: string }>('/api/uploads', { dataUrl });
  return res.imageUrl;
}

export async function analyzeItemWithAI(payload: {
  imageDataUrl?: string;
  imageUrl?: string;
  itemName?: string;
  description?: string;
  location?: string;
  dateTime?: string;
}): Promise<AnalyzedItemResult> {
  return postJson<AnalyzedItemResult>('/api/ai/analyze-item', payload);
}

export async function orchestrateIntakePipeline(payload: {
  trigger: 'report_intake' | 'manual_scan';
  report: CampusReport;
  imageDataUrl?: string;
  candidates: CampusReport[];
  privateDetails?: string;
  candidatePrivateDetailsMap?: Record<string, string>;
}): Promise<OrchestrationIntakeResponse> {
  return postJson<OrchestrationIntakeResponse>('/api/ai/orchestrate-intake', payload);
}

async function postNdjsonStream<TComplete>(
  url: string,
  body: unknown,
  onProgress?: (event: OrchestrationStreamEvent<TComplete>) => void
): Promise<TComplete> {
  const headers = await buildAuthHeaders();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Streaming request failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: TComplete | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const evt = JSON.parse(trimmed) as OrchestrationStreamEvent<TComplete>;
      onProgress?.(evt);
      if (evt.type === 'error') {
        throw new Error(evt.error);
      }
      if (evt.type === 'complete') {
        finalResult = evt.result;
      }
    }
  }

  if (buffer.trim()) {
    const evt = JSON.parse(buffer.trim()) as OrchestrationStreamEvent<TComplete>;
    onProgress?.(evt);
    if (evt.type === 'error') {
      throw new Error(evt.error);
    }
    if (evt.type === 'complete') {
      finalResult = evt.result;
    }
  }

  if (!finalResult) {
    throw new Error('Orchestration stream ended before returning a result.');
  }
  return finalResult;
}

export async function orchestrateIntakeStream(
  payload: {
    trigger: 'report_intake' | 'manual_scan';
    report: CampusReport;
    imageDataUrl?: string;
    candidates: CampusReport[];
    privateDetails?: string;
    candidatePrivateDetailsMap?: Record<string, string>;
  },
  onProgress?: (event: OrchestrationStreamEvent<OrchestrationIntakeResponse>) => void
): Promise<OrchestrationIntakeResponse> {
  return postNdjsonStream<OrchestrationIntakeResponse>(
    '/api/ai/orchestrate-intake/stream',
    payload,
    onProgress
  );
}

export async function orchestrateVerificationPipeline(payload: {
  lostReportId: string;
  itemName: string;
  foundLocation: string;
  questions: string[];
  answers: string[];
  ownerPrivateDetails?: string;
  foundPublicFeatures?: string;
  matchConfidence?: number;
}): Promise<OrchestrationVerificationResponse> {
  return postJson<OrchestrationVerificationResponse>('/api/ai/orchestrate-verification', payload);
}

export async function orchestrateVerificationStream(
  payload: {
    lostReportId: string;
    itemName: string;
    foundLocation: string;
    questions: string[];
    answers: string[];
    ownerPrivateDetails?: string;
    foundPublicFeatures?: string;
    matchConfidence?: number;
  },
  onProgress?: (event: OrchestrationStreamEvent<OrchestrationVerificationResponse>) => void
): Promise<OrchestrationVerificationResponse> {
  return postNdjsonStream<OrchestrationVerificationResponse>(
    '/api/ai/orchestrate-verification/stream',
    payload,
    onProgress
  );
}

export async function orchestrateHandoverUpdate(payload: {
  stage: 'handover_confirmed' | 'admin_override';
  itemName: string;
  foundLocation: string;
  targetStatus?: MatchStatus;
  handoverLocationOverride?: string;
}): Promise<OrchestrationHandoverResponse> {
  return postJson<OrchestrationHandoverResponse>('/api/ai/orchestrate-handover', payload);
}
