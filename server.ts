import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  changeAdminPasswordServer,
  clearSessionCookie,
  extractSessionToken,
  loginAdminWithPassword,
  logoutAdminSession,
  requireAdminMiddleware,
  setSessionCookie,
  validateSessionToken
} from './src/server/adminAuthService.ts';
import {
  appendPendingAiRecordsServer,
  getAdminDatabaseSnapshot,
  getApprovedPublicSnapshot,
  saveAdminDatabaseSnapshot
} from './src/server/busDbStore.ts';
import type { PendingAiRecord } from './src/types/database.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const PORT = parseInt(process.env.PORT || '3000', 10);

  app.use(express.json({ limit: '25mb' }));

  // Health check endpoints
  app.get('/healthz', (_req, res) => {
    res.status(200).send('OK');
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'LankaBus Go Database & Smart Merge API',
      timestamp: new Date().toISOString()
    });
  });

  app.get('/api/maps/config', (_req, res) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({
      success: true,
      apiKey
    });
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ENDPOINTS (Server-side scrypt + session tokens)
  // =========================================================================
  app.get('/api/admin/session', (req, res) => {
    const token = extractSessionToken(req);
    const session = validateSessionToken(token);
    res.json({
      authenticated: Boolean(session),
      expiresAt: session?.expiresAt ?? null
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = String(req.body?.password || '');
    const result = loginAdminWithPassword(password);
    if (!result.success || !result.token) {
      res.status(401).json({ success: false, error: result.error || 'Invalid admin password.' });
      return;
    }
    setSessionCookie(res, req, result.token);
    res.json({
      success: true,
      token: result.token,
      expiresAt: result.expiresAt
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    logoutAdminSession(req);
    clearSessionCookie(res, req);
    res.json({ success: true });
  });

  app.post('/api/admin/change-password', requireAdminMiddleware, (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const result = changeAdminPasswordServer(currentPassword, newPassword);
    if (!result.success) {
      res.status(400).json({ success: false, error: result.error });
      return;
    }
    res.json({ success: true });
  });

  // =========================================================================
  // PUBLIC APPROVED DATABASE SNAPSHOT (No pending records or raw docs)
  // =========================================================================
  app.get('/api/database/approved', async (_req, res) => {
    try {
      const snapshot = await getApprovedPublicSnapshot();
      res.json({ success: true, ...snapshot });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to read approved database.' });
    }
  });

  // =========================================================================
  // ADMIN-ONLY DATABASE & AI EXTRACTION ENDPOINTS
  // =========================================================================
  app.get('/api/admin/database', requireAdminMiddleware, async (_req, res) => {
    try {
      const snapshot = await getAdminDatabaseSnapshot();
      res.json({ success: true, ...snapshot });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to read admin database.' });
    }
  });

  app.put('/api/admin/database', requireAdminMiddleware, async (req, res) => {
    try {
      const { routes, stops, deletedRouteIds, pendingAiRecords, documents, smartMergeLogs } =
        req.body || {};
      if (!Array.isArray(routes) || !Array.isArray(stops)) {
        res.status(400).json({ success: false, error: 'Missing routes or stops array payload.' });
        return;
      }
      const saved = await saveAdminDatabaseSnapshot({
        routes,
        stops,
        deletedRouteIds: Array.isArray(deletedRouteIds) ? deletedRouteIds : [],
        pendingAiRecords: Array.isArray(pendingAiRecords) ? pendingAiRecords : undefined,
        documents: Array.isArray(documents) ? documents : undefined,
        smartMergeLogs: Array.isArray(smartMergeLogs) ? smartMergeLogs : undefined
      });
      res.json({ success: true, updatedAt: saved.updatedAt });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save database.' });
    }
  });

  // Protected AI Document & Plain Text Extraction Endpoint (supports single & multi-record)
  app.post('/api/smart-entry/extract', requireAdminMiddleware, async (req, res) => {
    try {
      const { fileName, mimeType, base64Data, fileBase64, rawText, sourceName, queuePending } =
        req.body || {};
      const payloadBase64 = base64Data || fileBase64;
      const hasText = typeof rawText === 'string' && rawText.trim().length > 0;
      const hasFile = Boolean(fileName && payloadBase64);

      if (!hasText && !hasFile) {
        res.status(400).json({
          success: false,
          error: 'Provide either a document file (fileName + base64) or rawText to extract.'
        });
        return;
      }

      const { extractBusDocumentsWithAI } = await import('./src/server/documentExtractor.ts');
      const { records, rawTranscript } = await extractBusDocumentsWithAI({
        fileName: fileName ? String(fileName) : undefined,
        mimeType: mimeType ? String(mimeType) : 'application/octet-stream',
        base64Data: payloadBase64 ? String(payloadBase64) : undefined,
        rawText: hasText ? String(rawText) : undefined,
        sourceName: sourceName ? String(sourceName) : undefined
      });

      const ext = fileName ? String(fileName).split('.').pop()?.toUpperCase() || 'TXT' : 'PASTE';
      const sourceType: PendingAiRecord['sourceType'] =
        hasText && !hasFile
          ? 'PASTE'
          : ext === 'PDF'
          ? 'PDF'
          : ext === 'DOC'
          ? 'DOC'
          : ext === 'DOCX'
          ? 'DOCX'
          : ext === 'JPG' || ext === 'JPEG' || ext === 'PNG'
          ? 'IMAGE'
          : 'TXT';

      const nowIso = new Date().toISOString();
      const pendingBatch: PendingAiRecord[] = records.map((extraction, idx) => ({
        id: `PENDING_AI_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        status: 'PENDING_REVIEW',
        sourceType,
        sourceName: String(sourceName || fileName || 'Pasted Bus Schedule Text'),
        extractedAt: nowIso,
        extraction
      }));

      if (queuePending !== false) {
        await appendPendingAiRecordsServer(pendingBatch);
      }

      res.json({
        success: true,
        records,
        pendingRecords: pendingBatch,
        data: records[0],
        extraction: records[0],
        rawTranscript
      });
    } catch (err: any) {
      const message = err?.message || 'Document extraction failed.';
      console.error('Smart Entry Extraction Error:', err);
      const status =
        typeof err?.status === 'number' && err.status >= 400 && err.status < 600
          ? err.status
          : 500;
      res.status(status).json({ success: false, error: message });
    }
  });

  // Protected AI Database Filter & Formatter Endpoint
  app.post('/api/admin/database-formatter', requireAdminMiddleware, async (req, res) => {
    try {
      const { rawText, mode, nextLbgId, existingRoutesSummary } = req.body || {};
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        res.status(400).json({
          success: false,
          error: 'Please paste raw bus service text to filter or format.'
        });
        return;
      }

      const safeMode = mode === 'filter' ? 'filter' : 'format';
      const { runAiDatabaseFilterFormatter } = await import(
        './src/server/databaseFilterFormatter.ts'
      );
      const result = await runAiDatabaseFilterFormatter({
        rawText,
        mode: safeMode,
        nextLbgId: typeof nextLbgId === 'string' ? nextLbgId : undefined,
        existingRoutesSummary: Array.isArray(existingRoutesSummary)
          ? existingRoutesSummary
          : undefined
      });

      res.json({ success: true, ...result });
    } catch (err: any) {
      const message = err?.message || 'AI Database Filter & Formatter failed.';
      console.error('Database Filter & Formatter Error:', err);
      const status =
        typeof err?.status === 'number' && err.status >= 400 && err.status < 600
          ? err.status
          : 500;
      res.status(status).json({ success: false, error: message });
    }
  });

  // =========================================================================
  // DYNAMIC HOMEPAGE ADVERTISEMENT ENDPOINTS & UPLOADED MEDIA SERVING
  // =========================================================================
  app.get('/media/ads/:fileName', async (req, res) => {
    try {
      const { resolveSafeAdMediaPath } = await import('./src/server/adStore.ts');
      const resolved = resolveSafeAdMediaPath(String(req.params.fileName || ''));
      if (!resolved) {
        res.status(404).send('Not found');
        return;
      }
      res.setHeader('Content-Type', resolved.contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(resolved.filePath);
    } catch {
      res.status(500).send('Failed to serve advertisement image.');
    }
  });

  app.get('/api/ads/active', async (_req, res) => {
    try {
      const { getActivePublicAdvertisements } = await import('./src/server/adStore.ts');
      const result = await getActivePublicAdvertisements();
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load active advertisements.' });
    }
  });

  app.get('/api/admin/ads', requireAdminMiddleware, async (_req, res) => {
    try {
      const { getAllAdminAdvertisements } = await import('./src/server/adStore.ts');
      const result = await getAllAdminAdvertisements();
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load advertisements.' });
    }
  });

  app.post('/api/admin/ads/upload', requireAdminMiddleware, async (req, res) => {
    try {
      const { fileName, base64Data, mobileBase64Data, width, height } = req.body || {};
      const { saveUploadedAdImage } = await import('./src/server/adStore.ts');
      const image = await saveUploadedAdImage({
        fileName: String(fileName || 'ad-banner.jpg'),
        base64Data: String(base64Data || ''),
        mobileBase64Data: mobileBase64Data ? String(mobileBase64Data) : undefined,
        width: Number(width),
        height: Number(height)
      });
      res.json({ success: true, image });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({ success: false, error: err?.message || 'Image upload failed.' });
    }
  });

  app.post('/api/admin/ads', requireAdminMiddleware, async (req, res) => {
    try {
      const { upsertAdvertisementServer } = await import('./src/server/adStore.ts');
      const result = await upsertAdvertisementServer(req.body || {});
      res.json({ success: true, ...result });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({ success: false, error: err?.message || 'Failed to create advertisement.' });
    }
  });

  app.put('/api/admin/ads/:id', requireAdminMiddleware, async (req, res) => {
    try {
      const { upsertAdvertisementServer } = await import('./src/server/adStore.ts');
      const result = await upsertAdvertisementServer({
        ...(req.body || {}),
        id: String(req.params.id || req.body?.id || '')
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({ success: false, error: err?.message || 'Failed to update advertisement.' });
    }
  });

  app.delete('/api/admin/ads/:id', requireAdminMiddleware, async (req, res) => {
    try {
      const { deleteAdvertisementServer } = await import('./src/server/adStore.ts');
      const result = await deleteAdvertisementServer(String(req.params.id || ''));
      res.json({ success: true, ...result });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({ success: false, error: err?.message || 'Failed to delete advertisement.' });
    }
  });

  // =========================================================================
  // FEATURE 3: ADMIN FEATURE BACKGROUND IMAGES & MEDIA SERVING
  // =========================================================================
  app.get('/media/backgrounds/:fileName', async (req, res) => {
    try {
      const { resolveSafeFeatureBgMediaPath } = await import(
        './src/server/featureBackgroundStore.ts'
      );
      const resolved = resolveSafeFeatureBgMediaPath(String(req.params.fileName || ''));
      if (!resolved) {
        res.status(404).send('Not found');
        return;
      }
      res.setHeader('Content-Type', resolved.contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(resolved.filePath);
    } catch {
      res.status(500).send('Failed to serve background image.');
    }
  });

  app.get('/api/feature-backgrounds', async (_req, res) => {
    try {
      const { getPublicFeatureBackgrounds } = await import(
        './src/server/featureBackgroundStore.ts'
      );
      const result = await getPublicFeatureBackgrounds();
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Failed to load feature backgrounds.'
      });
    }
  });

  app.get('/api/admin/feature-backgrounds', requireAdminMiddleware, async (_req, res) => {
    try {
      const { getAdminFeatureBackgrounds } = await import(
        './src/server/featureBackgroundStore.ts'
      );
      const result = await getAdminFeatureBackgrounds();
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Failed to load admin feature backgrounds.'
      });
    }
  });

  app.post('/api/admin/feature-backgrounds/upload', requireAdminMiddleware, async (req, res) => {
    try {
      const { fileName, base64Data, mobileBase64Data, width, height } = req.body || {};
      const { saveUploadedFeatureBgImage } = await import(
        './src/server/featureBackgroundStore.ts'
      );
      const image = await saveUploadedFeatureBgImage({
        fileName: String(fileName || 'feature-bg.jpg'),
        base64Data: String(base64Data || ''),
        mobileBase64Data: mobileBase64Data ? String(mobileBase64Data) : undefined,
        width: Number(width),
        height: Number(height)
      });
      res.json({ success: true, image });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({ success: false, error: err?.message || 'Background upload failed.' });
    }
  });

  app.put('/api/admin/feature-backgrounds/:featureId', requireAdminMiddleware, async (req, res) => {
    try {
      const { upsertFeatureBackgroundServer } = await import(
        './src/server/featureBackgroundStore.ts'
      );
      const result = await upsertFeatureBackgroundServer(
        String(req.params.featureId || ''),
        req.body || {}
      );
      res.json({ success: true, ...result });
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      res.status(status).json({
        success: false,
        error: err?.message || 'Failed to save feature background.'
      });
    }
  });

  app.delete(
    '/api/admin/feature-backgrounds/:featureId',
    requireAdminMiddleware,
    async (req, res) => {
      try {
        const { deleteFeatureBackgroundServer } = await import(
          './src/server/featureBackgroundStore.ts'
        );
        const result = await deleteFeatureBackgroundServer(String(req.params.featureId || ''));
        res.json({ success: true, ...result });
      } catch (err: any) {
        const status = typeof err?.status === 'number' ? err.status : 500;
        res.status(status).json({
          success: false,
          error: err?.message || 'Failed to delete feature background.'
        });
      }
    }
  );

  // =========================================================================
  // FEATURE 2: ADMIN BUG MONITOR PERSISTENCE ENDPOINTS
  // =========================================================================
  app.get('/api/admin/bugs', requireAdminMiddleware, async (_req, res) => {
    try {
      const { getStoredBugReportsServer } = await import('./src/server/bugMonitorStore.ts');
      const result = await getStoredBugReportsServer();
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Failed to read bug monitor reports.'
      });
    }
  });

  app.put('/api/admin/bugs', requireAdminMiddleware, async (req, res) => {
    try {
      const rawBugs = req.body?.bugs;
      if (!Array.isArray(rawBugs)) {
        res.status(400).json({ success: false, error: 'Missing bugs array payload.' });
        return;
      }
      const { saveStoredBugReportsServer } = await import('./src/server/bugMonitorStore.ts');
      const result = await saveStoredBugReportsServer(rawBugs);
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Failed to save bug monitor reports.'
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true as const },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LankaBus Go full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
