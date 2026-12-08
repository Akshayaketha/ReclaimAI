import fs from 'fs';
import path from 'path';
import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient';
import {
  assertNonEmptyString,
  assertStringArray,
  clampScore,
  OwnershipVerificationEvalOutput,
  OwnershipVerificationQuestionsOutput,
  PublicReportPayload,
} from './types';

// Server-side private verification secrets for seeded demo items (never exposed to finder client UI)
export const DEMO_PRIVATE_SECRETS: Record<string, string> = {
  'demo-lost-headphones':
    'There is a small matte silver sticker of a crescent moon inside the right earcup hinge, and the custom Bluetooth pairing name is "Maya-WH1000".',
  'demo-lost-sleeve':
    'Inside the front zip pocket there is a green lab access keycard for Engineering Hall Room 312 and a Muji 0.38 black gel pen.',
  'demo-lost-wallet':
    'Contains a Northgate University Student ID ending in 4821, a faded Metro transit pass, and a folded receipt from Bean & Mortar Coffee.',
  'demo-lost-calculator':
    'Initials "A.R." are scratched faintly on the back battery cover, and the last equation saved in Y1 is sin(2*x) + 0.5*cos(x).',
  'demo-lost-bottle':
    'Bottom base has a small dent near the rim and a clear vinyl sticker of a mountain ridge on the lower back.',
  'demo-lost-keys':
    'Brass room key has "B-214" stamped on the bow and a small round campus bike-locker tag numbered 088.',
  'demo-lost-earbuds':
    'Charging case lid interior has tiny blue ink smudge near the pairing hinge and silicone tips are size Small.',
};

const VAULT_FILE = '/tmp/reclaim_private_vault.json';
const serverPrivateVault = new Map<string, string>();

try {
  if (fs.existsSync(VAULT_FILE)) {
    const raw = JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8')) as Record<string, string>;
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string' && v.trim()) serverPrivateVault.set(k, v.trim());
    }
  }
} catch {
  // ignore corrupted temp vault
}

export function registerPrivateSecret(reportId: string, privateDetails?: string): void {
  if (!reportId || typeof privateDetails !== 'string') return;
  const trimmed = privateDetails.trim().slice(0, 1000);
  if (trimmed.length < 3) return;
  serverPrivateVault.set(reportId, trimmed);
  try {
    const obj = Object.fromEntries(serverPrivateVault.entries());
    fs.mkdirSync(path.dirname(VAULT_FILE), { recursive: true });
    fs.writeFileSync(VAULT_FILE, JSON.stringify(obj), 'utf8');
  } catch {
    // non-fatal temp persistence failure
  }
}

export function resolvePrivateSecret(reportId: string, inlineSecret?: string): string {
  if (inlineSecret && inlineSecret.trim()) return inlineSecret.trim();
  if (serverPrivateVault.has(reportId)) return serverPrivateVault.get(reportId)!;
  return DEMO_PRIVATE_SECRETS[reportId] || '';
}

function validateQuestionsOutput(raw: unknown): OwnershipVerificationQuestionsOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Ownership Verification Agent question output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const questions = assertStringArray(obj.questions, 'questions', 3, 240);
  if (questions.length < 2) {
    throw new Error('Ownership Verification Agent must generate at least 2 questions.');
  }
  return {
    questions,
    focusAreas: assertStringArray(obj.focusAreas, 'focusAreas', 4, 80),
  };
}

function validateEvalOutput(raw: unknown): OwnershipVerificationEvalOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Ownership Verification Agent evaluation output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const score = clampScore(obj.score, 'score');
  // Never approve ownership if score < 70 or if Gemini says passed=false
  const modelPassed = typeof obj.passed === 'boolean' ? obj.passed : false;
  const passed = modelPassed && score >= 70;
  const requiresHumanAdminReview =
    !passed && score >= 50
      ? true
      : typeof obj.requiresHumanAdminReview === 'boolean'
      ? obj.requiresHumanAdminReview
      : false;

  return {
    passed,
    score,
    feedback: assertNonEmptyString(obj.feedback, 'feedback', 700),
    requiresHumanAdminReview,
  };
}

export async function generateVerificationQuestions(input: {
  lostReport: PublicReportPayload;
  foundReport: PublicReportPayload;
  privateDetails?: string;
}): Promise<OwnershipVerificationQuestionsOutput> {
  const secretContext = resolvePrivateSecret(input.lostReport.id, input.privateDetails);

  const parsed = await generateStructuredJson({
    agentLabel: 'Ownership Verification Agent (Questions)',
    contents: `You are AGENT 4: OWNERSHIP VERIFICATION AGENT for RECLAIM AI.
Generate 2 to 3 concise, specific ownership verification questions for a claimant.

LOST REPORT (public context):
${JSON.stringify({
  itemName: input.lostReport.itemName,
  category: input.lostReport.category,
  description: input.lostReport.description,
  location: input.lostReport.location,
})}

FOUND REPORT (public context):
${JSON.stringify({
  itemName: input.foundReport.itemName,
  visibleFeatures: input.foundReport.visibleFeatures || '',
  location: input.foundReport.location,
})}

CONFIDENTIAL OWNER SECRET (FOR QUESTION DESIGN ONLY — NEVER INCLUDE OR HINT AT THE ANSWER):
${secretContext || 'No confidential note provided; ask about non-public internal contents, serial numbers, or personal markings.'}

CRITICAL RULES:
- Generate 2 or 3 questions.
- NEVER reveal, quote, or hint at the expected answer inside any question.
- Good example: "What small sticker or mark is inside the earcup hinge?"
- Bad example (forbidden): "Is there a silver crescent moon sticker inside the hinge?"`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        questions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        focusAreas: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['questions', 'focusAreas'],
    },
  });

  return validateQuestionsOutput(parsed);
}

export async function evaluateOwnershipAnswers(input: {
  lostReportId: string;
  itemName: string;
  questions: string[];
  answers: string[];
  ownerPrivateDetails?: string;
  foundPublicFeatures?: string;
  matchConfidence?: number;
}): Promise<OwnershipVerificationEvalOutput> {
  const secretReference = resolvePrivateSecret(input.lostReportId, input.ownerPrivateDetails);

  // Never approve ownership based only on AI match score!
  if (!secretReference) {
    return {
      passed: false,
      score: 0,
      requiresHumanAdminReview: true,
      feedback:
        'No private owner secret baseline is on file for automated comparison. Your answers have been queued for human administrator review.',
    };
  }

  const qaPairs = input.questions.map((q, idx) => ({
    question: q,
    claimantAnswer: (input.answers[idx] || '').trim(),
  }));

  const parsed = await generateStructuredJson({
    agentLabel: 'Ownership Verification Agent (Evaluation)',
    contents: `You are AGENT 4: OWNERSHIP VERIFICATION AGENT for RECLAIM AI.
Verify whether the claimant's answers prove ownership of "${input.itemName}".

PROTECTED ORIGINAL OWNER INFORMATION (CONFIDENTIAL — NEVER DISCLOSE IN FEEDBACK):
${secretReference}

PUBLICLY VISIBLE FEATURES (for context; answering ONLY public features is NOT enough):
${input.foundPublicFeatures || 'None'}

CLAIMANT QUESTION & ANSWER PAIRS:
${JSON.stringify(qaPairs, null, 2)}

STRICT VERIFICATION POLICY:
1. NEVER approve ownership based on the AI match confidence score (${input.matchConfidence ?? 'unknown'}%)—evaluate ONLY the claimant's factual answers against the Protected Original Owner Information.
2. NEVER reveal, quote, or hint at the Protected Original Owner Information in your feedback, especially when verification fails.
3. Score >= 70 with accurate recall of private details -> passed = true, requiresHumanAdminReview = false.
4. Borderline partial recall (score 50-69) -> passed = false, requiresHumanAdminReview = true.
5. Incorrect or blank answers (score < 50) -> passed = false, requiresHumanAdminReview = false.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        passed: { type: Type.BOOLEAN },
        score: { type: Type.INTEGER },
        feedback: { type: Type.STRING },
        requiresHumanAdminReview: { type: Type.BOOLEAN },
      },
      required: ['passed', 'score', 'feedback', 'requiresHumanAdminReview'],
    },
  });

  return validateEvalOutput(parsed);
}
