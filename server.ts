import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ensureFreshSync,
  getSyncDataPayload,
  getSyncStatusPayload,
  REFRESH_INTERVAL_MS,
  syncFromSharePoint,
} from './shared/sharepointSync.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/sync/data', async (_req: Request, res: Response) => {
    await ensureFreshSync(REFRESH_INTERVAL_MS);
    res.setHeader('Cache-Control', 'no-store');
    res.json(getSyncDataPayload());
  });

  app.get('/api/sync/status', async (_req: Request, res: Response) => {
    await ensureFreshSync(REFRESH_INTERVAL_MS);
    res.setHeader('Cache-Control', 'no-store');
    res.json(getSyncStatusPayload());
  });

  app.post('/api/sync/refresh', async (_req: Request, res: Response) => {
    const result = await syncFromSharePoint();
    const ok = result.syncError === null;
    res.setHeader('Cache-Control', 'no-store');
    res.status(ok ? 200 : 502).json({
      ok,
      ...getSyncDataPayload(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QC Investigations Dashboard server listening on port ${PORT}`);
    syncFromSharePoint().catch((err) => {
      console.error('Initial SharePoint sync error:', err);
    });
    setInterval(() => {
      syncFromSharePoint().catch((err) => {
        console.error('Scheduled SharePoint sync error:', err);
      });
    }, REFRESH_INTERVAL_MS);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
