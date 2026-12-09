import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { assessmentsRouter } from './routes/assessments.js';
import { attemptsRouter } from './routes/attempts.js';
import { notesRouter } from './routes/notes.js';
import { messagesRouter } from './routes/messages.js';
import { educatorRouter } from './routes/educator.js';

export function createApp() {
  const app = express();

  const allowedOrigins = new Set(
    [
      ...env.clientUrl.split(',').map((u) => u.trim()),
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : '',
      'http://localhost:5173',
    ].filter(Boolean)
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          origin.endsWith('.vercel.app')
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'edupulse-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/assessments', assessmentsRouter);
  app.use('/api/attempts', attemptsRouter);
  app.use('/api/notes', notesRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/educator', educatorRouter);

  app.use(
    (
      err: Error & { status?: number },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('[API Error]', err);
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Internal server error',
      });
    }
  );

  return app;
}
