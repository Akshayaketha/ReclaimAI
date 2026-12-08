import fs from 'fs';
import path from 'path';
import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient';
import {
  assertNonEmptyString,
  assertStringArray,
  CANONICAL_CATEGORIES,
  ImageIntelligenceOutput,
} from './types';

function resolveImageToInlinePart(
  imageDataUrl?: string,
  imageUrl?: string
): { mimeType: string; data: string } | null {
  if (imageDataUrl && typeof imageDataUrl === 'string') {
    const match = imageDataUrl.match(
      /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/
    );
    if (match) {
      return {
        mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
        data: match[2],
      };
    }
  }

  if (imageUrl && typeof imageUrl === 'string') {
    if (imageUrl.startsWith('/api/uploads/')) {
      const filename = path.basename(imageUrl);
      if (/^[a-f0-9]+\.(jpg|png|webp)$/.test(filename)) {
        const uploadsRoot = path.resolve('/tmp/reclaim_uploads');
        const uploadPath = path.resolve(uploadsRoot, filename);
        if (uploadPath.startsWith(uploadsRoot + path.sep) && fs.existsSync(uploadPath)) {
          const buf = fs.readFileSync(uploadPath);
          const ext = path.extname(filename).toLowerCase();
          const mimeType =
            ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          return { mimeType, data: buf.toString('base64') };
        }
      }
    } else if (imageUrl.startsWith('/src/assets/images/')) {
      const safeName = path.basename(imageUrl);
      if (/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(safeName)) {
        const assetsRoot = path.resolve(process.cwd(), 'src/assets/images');
        const assetPath = path.resolve(assetsRoot, safeName);
        if (assetPath.startsWith(assetsRoot + path.sep) && fs.existsSync(assetPath)) {
          const buf = fs.readFileSync(assetPath);
          const ext = path.extname(safeName).toLowerCase();
          const mimeType =
            ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          return { mimeType, data: buf.toString('base64') };
        }
      }
    }
  }

  return null;
}

export function validateImageIntelligenceOutput(raw: unknown): ImageIntelligenceOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Image Intelligence Agent output must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const rawCategory = assertNonEmptyString(obj.category, 'category', 60);
  const category = (CANONICAL_CATEGORIES as readonly string[]).includes(rawCategory)
    ? rawCategory
    : 'Other';

  return {
    category,
    color: assertNonEmptyString(obj.color, 'color', 80),
    brand: typeof obj.brand === 'string' && obj.brand.trim() ? obj.brand.trim().slice(0, 80) : 'Unidentified',
    shape: assertNonEmptyString(obj.shape, 'shape', 120),
    distinctiveCharacteristics: assertStringArray(
      obj.distinctiveCharacteristics,
      'distinctiveCharacteristics',
      8,
      140
    ),
    visibleText: assertStringArray(obj.visibleText, 'visibleText', 6, 100),
    confidenceNote: assertNonEmptyString(obj.confidenceNote, 'confidenceNote', 240),
  };
}

export async function runImageIntelligenceAgent(input: {
  imageDataUrl?: string;
  imageUrl?: string;
  contextHint?: string;
}): Promise<ImageIntelligenceOutput | null> {
  const inlineImage = resolveImageToInlinePart(input.imageDataUrl, input.imageUrl);
  if (!inlineImage) {
    return null;
  }

  const parsed = await generateStructuredJson({
    agentLabel: 'Image Intelligence Agent',
    contents: {
      parts: [
        { inlineData: inlineImage },
        {
          text: `You are AGENT 1: IMAGE INTELLIGENCE AGENT for RECLAIM AI (a campus lost & found platform).
Inspect the uploaded item image carefully.

STRICT ACCURACY RULES:
- Identify ONLY what is directly visible in the photograph.
- NEVER invent, guess, or fabricate visual features, logos, serial numbers, scratches, or brand names that cannot be clearly observed in the image.
- If the brand is not visibly readable or unmistakably recognizable, set brand to "Unidentified".
- Choose category strictly from: ${JSON.stringify(CANONICAL_CATEGORIES)}.
- Optional user context hint (use only to disambiguate object type, never invent unseen features): ${input.contextHint || 'None'}`,
        },
      ],
    },
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING },
        color: { type: Type.STRING },
        brand: { type: Type.STRING },
        shape: { type: Type.STRING },
        distinctiveCharacteristics: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        visibleText: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        confidenceNote: { type: Type.STRING },
      },
      required: [
        'category',
        'color',
        'brand',
        'shape',
        'distinctiveCharacteristics',
        'visibleText',
        'confidenceNote',
      ],
    },
  });

  return validateImageIntelligenceOutput(parsed);
}
