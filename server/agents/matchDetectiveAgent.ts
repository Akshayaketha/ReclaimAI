import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient';
import {
  assertNonEmptyString,
  assertStringArray,
  clampScore,
  classifyMatchPriority,
  DescriptionAnalystOutput,
  ImageIntelligenceOutput,
  MatchDetectiveCandidate,
  MatchWeightsBreakdown,
  PublicReportPayload,
} from './types';

// Initial weighted matching algorithm constants (sum = 1.00)
export const MATCH_WEIGHTS = {
  category: 0.2,
  visualSimilarity: 0.25,
  colorAttributes: 0.15,
  descriptionSimilarity: 0.2,
  locationProximity: 0.1,
  timeProximity: 0.1,
} as const;

export function computeWeightedScore(b: MatchWeightsBreakdown): number {
  const raw =
    b.categoryScore * MATCH_WEIGHTS.category +
    b.visualSimilarityScore * MATCH_WEIGHTS.visualSimilarity +
    b.colorAttributesScore * MATCH_WEIGHTS.colorAttributes +
    b.descriptionSimilarityScore * MATCH_WEIGHTS.descriptionSimilarity +
    b.locationProximityScore * MATCH_WEIGHTS.locationProximity +
    b.timeProximityScore * MATCH_WEIGHTS.timeProximity;

  // Never claim an exact match based on category alone:
  // If non-category dimensions average below 35, cap total confidence at 38.
  const nonCategoryAvg =
    (b.visualSimilarityScore +
      b.colorAttributesScore +
      b.descriptionSimilarityScore +
      b.locationProximityScore +
      b.timeProximityScore) /
    5;

  const bounded = nonCategoryAvg < 35 ? Math.min(38, raw) : raw;
  return Math.max(0, Math.min(100, Math.round(bounded)));
}

function validateMatchDetectiveOutput(
  raw: unknown,
  validCandidateIds: Set<string>
): MatchDetectiveCandidate[] {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Match Detective Agent output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.candidates)) {
    throw new Error('Match Detective Agent "candidates" must be an array.');
  }

  const results: MatchDetectiveCandidate[] = [];
  for (const item of obj.candidates) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const candidateId = assertNonEmptyString(c.candidateId, 'candidateId', 128);
    if (!validCandidateIds.has(candidateId)) continue;

    const wbRaw = (c.weightsBreakdown || {}) as Record<string, unknown>;
    const weightsBreakdown: MatchWeightsBreakdown = {
      categoryScore: clampScore(wbRaw.categoryScore, 'categoryScore'),
      visualSimilarityScore: clampScore(wbRaw.visualSimilarityScore, 'visualSimilarityScore'),
      colorAttributesScore: clampScore(wbRaw.colorAttributesScore, 'colorAttributesScore'),
      descriptionSimilarityScore: clampScore(
        wbRaw.descriptionSimilarityScore,
        'descriptionSimilarityScore'
      ),
      locationProximityScore: clampScore(wbRaw.locationProximityScore, 'locationProximityScore'),
      timeProximityScore: clampScore(wbRaw.timeProximityScore, 'timeProximityScore'),
    };

    const confidence = computeWeightedScore(weightsBreakdown);
    const matchPriority = classifyMatchPriority(confidence);

    results.push({
      candidateId,
      confidence,
      matchPriority,
      weightsBreakdown,
      matchingAttributes: assertStringArray(c.matchingAttributes, 'matchingAttributes', 8, 90),
      contradictions: assertStringArray(c.contradictions, 'contradictions', 6, 140),
      explanation: assertNonEmptyString(c.explanation, 'explanation', 900),
      rankingNotice:
        'Ranking signal only — a high score never establishes ownership. Blind verification and human approval required.',
    });
  }

  // Rank top 3 plausible candidates (include low-priority >= 30 so users can see "Low priority, keep searching" when borderline)
  return results
    .filter((r) => r.confidence >= 30)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
}

export async function runMatchDetectiveAgent(input: {
  targetReport: PublicReportPayload;
  imageIntelligence: ImageIntelligenceOutput | null;
  descriptionAnalysis: DescriptionAnalystOutput;
  candidates: PublicReportPayload[];
}): Promise<MatchDetectiveCandidate[]> {
  if (input.candidates.length === 0) return [];

  const trimmedCandidates = input.candidates.slice(0, 15);
  const validIds = new Set(trimmedCandidates.map((c) => c.id));

  const parsed = await generateStructuredJson({
    agentLabel: 'Match Detective Agent',
    contents: `You are AGENT 3: MATCH DETECTIVE AGENT for RECLAIM AI.
Compare the newly analyzed ${input.targetReport.type.toUpperCase()} report against candidate ${
      input.targetReport.type === 'lost' ? 'FOUND' : 'LOST'
    } reports using the weighted scoring rubric and rank the top 3 potential matches.

TARGET REPORT:
${JSON.stringify({
  id: input.targetReport.id,
  type: input.targetReport.type,
  itemName: input.targetReport.itemName,
  category: input.targetReport.category,
  color: input.targetReport.color || '',
  brand: input.targetReport.brand || '',
  description: input.targetReport.description,
  visibleFeatures: input.targetReport.visibleFeatures || '',
  location: input.targetReport.location,
  dateTime: input.targetReport.dateTime,
})}

TARGET IMAGE INTELLIGENCE (Agent 1):
${input.imageIntelligence ? JSON.stringify(input.imageIntelligence) : 'No image uploaded'}

TARGET STANDARDIZED DESCRIPTION (Agent 2):
${JSON.stringify(input.descriptionAnalysis)}

CANDIDATE REPORTS:
${JSON.stringify(
  trimmedCandidates.map((c) => ({
    id: c.id,
    type: c.type,
    itemName: c.itemName,
    category: c.category,
    color: c.color || '',
    brand: c.brand || '',
    description: c.description,
    visibleFeatures: c.visibleFeatures || '',
    location: c.location,
    dateTime: c.dateTime,
  })),
  null,
  2
)}

SCORING RUBRIC (0-100 per dimension; server computes weighted sum: Category 20%, Visual 25%, Color & Attributes 15%, Description 20%, Location 10%, Time 10%):
- Threshold interpretation: 80-100 = High priority match, 60-79 = Possible match, Below 60 = Low priority, keep searching.
- NEVER claim an exact match based on category alone.
- Always list concrete matched attributes in "matchingAttributes" AND any unmatched or conflicting attributes (e.g. color difference, building distance, brand ambiguity, timestamp discrepancy) in "contradictions".
- Return up to 3 top-ranked candidates. Exclude completely unrelated items (e.g., water bottle vs laptop).`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        candidates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              candidateId: { type: Type.STRING },
              weightsBreakdown: {
                type: Type.OBJECT,
                properties: {
                  categoryScore: { type: Type.INTEGER },
                  visualSimilarityScore: { type: Type.INTEGER },
                  colorAttributesScore: { type: Type.INTEGER },
                  descriptionSimilarityScore: { type: Type.INTEGER },
                  locationProximityScore: { type: Type.INTEGER },
                  timeProximityScore: { type: Type.INTEGER },
                },
                required: [
                  'categoryScore',
                  'visualSimilarityScore',
                  'colorAttributesScore',
                  'descriptionSimilarityScore',
                  'locationProximityScore',
                  'timeProximityScore',
                ],
              },
              matchingAttributes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              contradictions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              explanation: { type: Type.STRING },
            },
            required: [
              'candidateId',
              'weightsBreakdown',
              'matchingAttributes',
              'contradictions',
              'explanation',
            ],
          },
        },
      },
      required: ['candidates'],
    },
  });

  return validateMatchDetectiveOutput(parsed, validIds);
}
