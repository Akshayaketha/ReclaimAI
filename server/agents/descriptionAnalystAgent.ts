import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient';
import {
  assertNonEmptyString,
  assertStringArray,
  CANONICAL_CATEGORIES,
  DescriptionAnalystOutput,
} from './types';

export function validateDescriptionAnalystOutput(raw: unknown): DescriptionAnalystOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Description Analyst Agent output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const rawCategory = assertNonEmptyString(
    obj.standardizedCategory,
    'standardizedCategory',
    60
  );
  const standardizedCategory = (CANONICAL_CATEGORIES as readonly string[]).includes(rawCategory)
    ? rawCategory
    : 'Other';

  return {
    standardizedCategory,
    standardizedColor: assertNonEmptyString(obj.standardizedColor, 'standardizedColor', 80),
    brand:
      typeof obj.brand === 'string' && obj.brand.trim()
        ? obj.brand.trim().slice(0, 80)
        : 'Unspecified',
    standardizedLocation: assertNonEmptyString(
      obj.standardizedLocation,
      'standardizedLocation',
      140
    ),
    normalizedDate: assertNonEmptyString(obj.normalizedDate, 'normalizedDate', 40),
    normalizedTime: assertNonEmptyString(obj.normalizedTime, 'normalizedTime', 40),
    distinctiveAttributes: assertStringArray(
      obj.distinctiveAttributes,
      'distinctiveAttributes',
      8,
      120
    ),
    standardizedTerms: assertStringArray(obj.standardizedTerms, 'standardizedTerms', 8, 80),
  };
}

export async function runDescriptionAnalystAgent(input: {
  itemName: string;
  category?: string;
  description: string;
  color?: string;
  brand?: string;
  visibleFeatures?: string;
  location: string;
  dateTime: string;
}): Promise<DescriptionAnalystOutput> {
  const parsed = await generateStructuredJson({
    agentLabel: 'Description Analyst Agent',
    contents: `You are AGENT 2: DESCRIPTION ANALYST AGENT for RECLAIM AI.
Analyze the user's item report text and standardize terminology for accurate campus-wide matching.

REPORT DATA:
- Item Name: ${input.itemName}
- Selected Category: ${input.category || 'Unspecified'}
- Description: ${input.description}
- Color: ${input.color || 'Unspecified'}
- Brand: ${input.brand || 'Unspecified'}
- Visible Features: ${input.visibleFeatures || 'Unspecified'}
- Location: ${input.location}
- Date/Time: ${input.dateTime}

RULES:
1. Choose standardizedCategory strictly from: ${JSON.stringify(CANONICAL_CATEGORIES)}.
2. Standardize similar terms (e.g., "dark blue" / "midnight" -> "Navy Blue"; "laptop bag" / "macbook cover" -> "Laptop Sleeve"; "hydro flask" / "thermos" -> "Insulated Water Bottle"; "Main Lib 2F" -> "Main Library — 2nd Floor").
3. Extract normalizedDate (YYYY-MM-DD if determinable, else concise date) and normalizedTime (HH:MM 24h or approximate window).
4. Extract concrete distinctiveAttributes without inventing details not present in the input.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        standardizedCategory: { type: Type.STRING },
        standardizedColor: { type: Type.STRING },
        brand: { type: Type.STRING },
        standardizedLocation: { type: Type.STRING },
        normalizedDate: { type: Type.STRING },
        normalizedTime: { type: Type.STRING },
        distinctiveAttributes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        standardizedTerms: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'standardizedCategory',
        'standardizedColor',
        'brand',
        'standardizedLocation',
        'normalizedDate',
        'normalizedTime',
        'distinctiveAttributes',
        'standardizedTerms',
      ],
    },
  });

  return validateDescriptionAnalystOutput(parsed);
}
