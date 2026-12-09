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

  app.use(
    cors({
      origin: env.clientUrl,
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
