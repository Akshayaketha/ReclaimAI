import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { runImageIntelligenceAgent } from './server/agents/imageIntelligenceAgent';
import { runDescriptionAnalystAgent } from './server/agents/descriptionAnalystAgent';
import {
  orchestrateReportIntake,
  orchestrateVerification,
} from './server/agents/orchestrator';
import { runRecoveryCoordinatorAgent } from './server/agents/recoveryCoordinatorAgent';
import { PublicReportPayload } from './server/agents/types';
import {
  DEMO_JUDGE_PROFILE,
  issueDemoSessionToken,
  requireAuth,
  verifyDemoCredentials,
} from './server/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Temporary local store for user-uploaded item photos so Firestore stays free of large base64 blobs
const UPLOAD_DIR = '/tmp/reclaim_uploads';
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
const uploadMemoryStore = new Map<string, { mimeType: string; buffer: Buffer }>();

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'reclaim-ai', agents: 5 });
  });

  // Authentication config status (public metadata, zero secrets)
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    let firebaseConfigured = false;
    try {
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
          apiKey?: string;
          projectId?: string;
        };
        firebaseConfigured = Boolean(
          cfg.apiKey && cfg.projectId && cfg.projectId !== 'remixed-project-id'
        );
      }
    } catch {
      firebaseConfigured = false;
    }
    res.json({
      firebaseConfigured,
      demoModeAvailable: true,
      demoEmail: DEMO_JUDGE_PROFILE.email,
    });
  });

  // Demo Mode session issuer (for judges & local evaluation)
  app.post('/api/auth/demo-session', (req: Request, res: Response) => {
    const { mode, email, password } = req.body as {
      mode?: 'quick' | 'credentials';
      email?: string;
      password?: string;
    };

    if (mode !== 'quick') {
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      if (!verifyDemoCredentials(email, password)) {
        res.status(401).json({ error: 'Invalid demo credentials.' });
        return;
      }
    }

    const { token, expiresAt } = issueDemoSessionToken();
    res.json({
      token,
      expiresAt,
      profile: DEMO_JUDGE_PROFILE,
    });
  });

  // Upload image and return compact URL
  app.post('/api/uploads', requireAuth, (req: Request, res: Response) => {
    try {
      const { dataUrl } = req.body as { dataUrl?: string };
      if (!dataUrl || typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image dataUrl.' });
        return;
      }
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Please upload JPG, PNG, or WebP.' });
        return;
      }
      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 3 * 1024 * 1024) {
        res.status(400).json({ error: 'Image exceeds 3MB limit.' });
        return;
      }

      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const id = `${crypto.randomBytes(10).toString('hex')}.${ext}`;
      uploadMemoryStore.set(id, { mimeType, buffer });
      fs.writeFileSync(path.join(UPLOAD_DIR, id), buffer);

      res.json({ imageUrl: `/api/uploads/${id}` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to store uploaded image.' });
    }
  });

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(req.params.filename || '');
    if (!/^[a-f0-9]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const cached = uploadMemoryStore.get(filename);
    if (cached) {
      res.setHeader('Content-Type', cached.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }
    const uploadRoot = path.resolve(UPLOAD_DIR);
    const filePath = path.resolve(uploadRoot, filename);
    if (filePath.startsWith(uploadRoot + path.sep) && fs.existsSync(filePath)) {
      res.sendFile(filePath);
      return;
    }
    res.status(404).send('Not found');
  });

  // Agent 1 + Agent 2 Intake Preview Assistant
  app.post('/api/ai/analyze-item', requireAuth, async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, imageUrl, itemName, description, location, dateTime } = req.body as {
        imageDataUrl?: string;
        imageUrl?: string;
        itemName?: string;
        description?: string;
        location?: string;
        dateTime?: string;
      };

      const safeImageUrl =
        typeof imageUrl === 'string' &&
        (imageUrl.startsWith('/api/uploads/') || imageUrl.startsWith('/src/assets/images/'))
          ? imageUrl
          : undefined;

      const imageResult =
        imageDataUrl || safeImageUrl
          ? await runImageIntelligenceAgent({
              imageDataUrl,
              imageUrl: safeImageUrl,
              contextHint: typeof itemName === 'string' ? itemName.slice(0, 120) : undefined,
            })
          : null;

      let descResult = null;
      if ((itemName && itemName.trim()) || (description && description.trim())) {
        descResult = await runDescriptionAnalystAgent({
          itemName: itemName?.trim() || imageResult?.shape || 'Campus Item',
          category: imageResult?.category,
          description: description?.trim() || itemName?.trim() || 'Item uploaded for visual analysis',
          color: imageResult?.color,
          brand: imageResult?.brand,
          visibleFeatures: imageResult?.distinctiveCharacteristics.join(', '),
          location: location || 'Campus Commons',
          dateTime: dateTime || new Date().toISOString().slice(0, 16),
        });
      }

      res.json({
        suggestedName:
          itemName?.trim() ||
          (imageResult
            ? `${imageResult.color} ${imageResult.brand !== 'Unidentified' ? imageResult.brand + ' ' : ''}${imageResult.shape}`.trim()
            : ''),
        category: imageResult?.category || descResult?.standardizedCategory || 'Other',
        color: imageResult?.color || descResult?.standardizedColor || '',
        brand:
          imageResult?.brand && imageResult.brand !== 'Unidentified'
            ? imageResult.brand
            : descResult?.brand || '',
        visibleFeatures:
          imageResult?.distinctiveCharacteristics.join(', ') ||
          descResult?.distinctiveAttributes.join(', ') ||
          '',
        summary:
          imageResult?.confidenceNote ||
          descResult?.standardizedTerms.join(', ') ||
          '',
        imageIntelligence: imageResult,
        descriptionAnalysis: descResult,
      });
    } catch (err) {
      console.error('Analyze item error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'AI analysis failed.' });
    }
  });

  // Central Orchestrator: 5-Agent Intake & Weighted Matching Pipeline
  app.post('/api/ai/orchestrate-intake', requireAuth, async (req: Request, res: Response) => {
    try {
      const {
        trigger,
        report,
        imageDataUrl,
        candidates,
        privateDetails,
        candidatePrivateDetailsMap,
      } = req.body as {
        trigger?: 'report_intake' | 'manual_scan';
        report: PublicReportPayload;
        imageDataUrl?: string;
        candidates: PublicReportPayload[];
        privateDetails?: string;
        candidatePrivateDetailsMap?: Record<string, string>;
      };

      if (
        !report ||
        typeof report !== 'object' ||
        typeof report.id !== 'string' ||
        typeof report.itemName !== 'string' ||
        (report.type !== 'lost' && report.type !== 'found') ||
        !Array.isArray(candidates) ||
        candidates.length > 60
      ) {
        res.status(400).json({ error: 'Valid report object and candidates array (max 60) are required.' });
        return;
      }

      const result = await orchestrateReportIntake({
        trigger: trigger === 'manual_scan' ? 'manual_scan' : 'report_intake',
        report,
        imageDataUrl: typeof imageDataUrl === 'string' ? imageDataUrl : undefined,
        candidates,
        privateDetails: typeof privateDetails === 'string' ? privateDetails.slice(0, 1000) : undefined,
        candidatePrivateDetailsMap,
      });

      res.json(result);
    } catch (err) {
      console.error('Orchestrate intake error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Multi-agent intake orchestration failed.',
      });
    }
  });

  // Streaming NDJSON endpoint for real-time Agent Activity Center updates
  app.post('/api/ai/orchestrate-intake/stream', requireAuth, async (req: Request, res: Response) => {
    const {
      trigger,
      report,
      imageDataUrl,
      candidates,
      privateDetails,
      candidatePrivateDetailsMap,
    } = req.body as {
      trigger?: 'report_intake' | 'manual_scan';
      report: PublicReportPayload;
      imageDataUrl?: string;
      candidates: PublicReportPayload[];
      privateDetails?: string;
      candidatePrivateDetailsMap?: Record<string, string>;
    };

    if (
      !report ||
      typeof report !== 'object' ||
      typeof report.id !== 'string' ||
      typeof report.itemName !== 'string' ||
      (report.type !== 'lost' && report.type !== 'found') ||
      !Array.isArray(candidates) ||
      candidates.length > 60
    ) {
      res.status(400).json({ error: 'Valid report object and candidates array (max 60) are required.' });
      return;
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeLine = (payload: unknown) => {
      if (!res.writableEnded) {
        res.write(`${JSON.stringify(payload)}\n`);
      }
    };

    try {
      const result = await orchestrateReportIntake({
        trigger: trigger || 'report_intake',
        report,
        imageDataUrl,
        candidates,
        privateDetails,
        candidatePrivateDetailsMap,
        onProgress: (event) => writeLine(event),
      });
      writeLine({ type: 'complete', result });
    } catch (err) {
      console.error('Stream intake error:', err);
      writeLine({
        type: 'error',
        error: err instanceof Error ? err.message : 'Multi-agent intake orchestration failed.',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Central Orchestrator: Ownership Verification + Recovery Routing
  app.post('/api/ai/orchestrate-verification', requireAuth, async (req: Request, res: Response) => {
    try {
      const {
        lostReportId,
        itemName,
        foundLocation,
        questions,
        answers,
        ownerPrivateDetails,
        foundPublicFeatures,
        matchConfidence,
      } = req.body as {
        lostReportId: string;
        itemName: string;
        foundLocation: string;
        questions: string[];
        answers: string[];
        ownerPrivateDetails?: string;
        foundPublicFeatures?: string;
        matchConfidence?: number;
      };

      if (
        typeof lostReportId !== 'string' ||
        !lostReportId.trim() ||
        typeof itemName !== 'string' ||
        !itemName.trim() ||
        !Array.isArray(questions) ||
        !Array.isArray(answers) ||
        questions.length === 0 ||
        questions.length > 5 ||
        answers.length > 5
      ) {
        res.status(400).json({ error: 'Valid lostReportId, itemName, questions (1-5), and answers are required.' });
        return;
      }

      const result = await orchestrateVerification({
        lostReportId: lostReportId.trim(),
        itemName: itemName.trim().slice(0, 120),
        foundLocation: typeof foundLocation === 'string' && foundLocation.trim() ? foundLocation.trim().slice(0, 140) : 'Campus Desk',
        questions: questions.map((q) => String(q).slice(0, 240)),
        answers: answers.map((a) => String(a).slice(0, 400)),
        ownerPrivateDetails: typeof ownerPrivateDetails === 'string' ? ownerPrivateDetails.slice(0, 1000) : undefined,
        foundPublicFeatures: typeof foundPublicFeatures === 'string' ? foundPublicFeatures.slice(0, 600) : undefined,
        matchConfidence: typeof matchConfidence === 'number' ? matchConfidence : undefined,
      });

      res.json(result);
    } catch (err) {
      console.error('Orchestrate verification error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Verification orchestration failed.',
      });
    }
  });

  app.post('/api/ai/orchestrate-verification/stream', requireAuth, async (req: Request, res: Response) => {
    const {
      lostReportId,
      itemName,
      foundLocation,
      questions,
      answers,
      ownerPrivateDetails,
      foundPublicFeatures,
      matchConfidence,
    } = req.body as {
      lostReportId: string;
      itemName: string;
      foundLocation: string;
      questions: string[];
      answers: string[];
      ownerPrivateDetails?: string;
      foundPublicFeatures?: string;
      matchConfidence?: number;
    };

    if (
      typeof lostReportId !== 'string' ||
      !lostReportId.trim() ||
      typeof itemName !== 'string' ||
      !itemName.trim() ||
      !Array.isArray(questions) ||
      !Array.isArray(answers) ||
      questions.length === 0 ||
      questions.length > 5 ||
      answers.length > 5
    ) {
      res.status(400).json({ error: 'Valid lostReportId, itemName, questions (1-5), and answers are required.' });
      return;
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeLine = (payload: unknown) => {
      if (!res.writableEnded) {
        res.write(`${JSON.stringify(payload)}\n`);
      }
    };

    try {
      const result = await orchestrateVerification({
        lostReportId,
        itemName,
        foundLocation: foundLocation || 'Campus Desk',
        questions,
        answers,
        ownerPrivateDetails,
        foundPublicFeatures,
        matchConfidence,
        onProgress: (event) => writeLine(event),
      });
      writeLine({ type: 'complete', result });
    } catch (err) {
      console.error('Stream verification error:', err);
      writeLine({
        type: 'error',
        error: err instanceof Error ? err.message : 'Verification orchestration failed.',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Agent 5: Recovery Coordinator Handover / Status Update
  app.post('/api/ai/orchestrate-handover', requireAuth, async (req: Request, res: Response) => {
    try {
      const { stage, itemName, foundLocation, targetStatus, handoverLocationOverride } = req.body as {
        stage: 'handover_confirmed' | 'admin_override';
        itemName: string;
        foundLocation: string;
        targetStatus?: 'pending' | 'verified' | 'awaiting_handover' | 'recovered';
        handoverLocationOverride?: string;
      };

      if (
        (stage === 'admin_override' || targetStatus === 'awaiting_handover') &&
        !req.authUser?.isAdmin
      ) {
        res.status(403).json({ error: 'Administrator permission required for handover approval overrides.' });
        return;
      }

      const recoveryPlan = await runRecoveryCoordinatorAgent({
        stage: stage || 'handover_confirmed',
        itemName: itemName || 'Campus Item',
        foundLocation: foundLocation || 'Campus Security Desk',
        targetStatus,
        handoverLocationOverride,
      });

      res.json({ recoveryPlan });
    } catch (err) {
      console.error('Orchestrate handover error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Recovery coordination failed.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RECLAIM AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
