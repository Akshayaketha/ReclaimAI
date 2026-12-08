import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient';
import { assertNonEmptyString, RecoveryCoordinatorOutput } from './types';

function validateRecoveryOutput(
  raw: unknown,
  allowedStatuses: ReadonlyArray<RecoveryCoordinatorOutput['nextStatus']>
): RecoveryCoordinatorOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Recovery Coordinator Agent output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const rawStatus = assertNonEmptyString(
    obj.nextStatus,
    'nextStatus',
    32
  ) as RecoveryCoordinatorOutput['nextStatus'];
  const nextStatus = allowedStatuses.includes(rawStatus) ? rawStatus : allowedStatuses[0];

  return {
    nextStatus,
    handoverLocation: assertNonEmptyString(obj.handoverLocation, 'handoverLocation', 200),
    handoverInstructions: assertNonEmptyString(
      obj.handoverInstructions,
      'handoverInstructions',
      700
    ),
    notificationTitle: assertNonEmptyString(obj.notificationTitle, 'notificationTitle', 140),
    notificationMessage: assertNonEmptyString(
      obj.notificationMessage,
      'notificationMessage',
      500
    ),
    activityLogEntry: assertNonEmptyString(obj.activityLogEntry, 'activityLogEntry', 450),
  };
}

export async function runRecoveryCoordinatorAgent(input: {
  stage: 'match_detected' | 'verification_passed' | 'verification_failed' | 'handover_confirmed' | 'admin_override';
  itemName: string;
  foundLocation: string;
  confidence?: number;
  targetStatus?: RecoveryCoordinatorOutput['nextStatus'];
  handoverLocationOverride?: string;
}): Promise<RecoveryCoordinatorOutput> {
  const allowedStatuses: RecoveryCoordinatorOutput['nextStatus'][] =
    input.stage === 'match_detected'
      ? ['pending']
      : input.stage === 'verification_passed'
      ? ['awaiting_handover', 'verified']
      : input.stage === 'verification_failed'
      ? ['pending']
      : input.stage === 'handover_confirmed'
      ? ['recovered']
      : [input.targetStatus || 'verified'];

  const parsed = await generateStructuredJson({
    agentLabel: 'Recovery Coordinator Agent',
    contents: `You are AGENT 5: RECOVERY COORDINATOR for RECLAIM AI.
Coordinate the campus recovery workflow, safe handover instructions, owner notification, and audit activity log.

CONTEXT:
- Stage: ${input.stage}
- Item Name: ${input.itemName}
- Found Location: ${input.foundLocation}
- Match Confidence: ${input.confidence ?? 'N/A'}%
- Handover Location Override: ${input.handoverLocationOverride || 'Choose nearest staffed campus security or library welcome desk'}
- Allowed nextStatus values: ${JSON.stringify(allowedStatuses)}

RULES:
1. Choose a safe, staffed campus handoverLocation (never a private dorm room or unmonitored parking lot).
2. Write clear handoverInstructions requiring campus photo ID and verification confirmation at the desk.
3. Write concise notificationTitle & notificationMessage for the owner, and a factual activityLogEntry.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        nextStatus: { type: Type.STRING },
        handoverLocation: { type: Type.STRING },
        handoverInstructions: { type: Type.STRING },
        notificationTitle: { type: Type.STRING },
        notificationMessage: { type: Type.STRING },
        activityLogEntry: { type: Type.STRING },
      },
      required: [
        'nextStatus',
        'handoverLocation',
        'handoverInstructions',
        'notificationTitle',
        'notificationMessage',
        'activityLogEntry',
      ],
    },
  });

  return validateRecoveryOutput(parsed, allowedStatuses);
}
