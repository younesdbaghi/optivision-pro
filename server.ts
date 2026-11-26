import express from 'express';
import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { env } from './server/src/config/env';
import { connectDatabase } from './server/src/config/db';
import { ensureSeeded } from './server/src/seed/seedData';
import authRoutes from './server/src/routes/authRoutes';
import superAdminRoutes from './server/src/routes/superAdminRoutes';
import dashboardRoutes from './server/src/routes/dashboardRoutes';
import catalogRoutes from './server/src/routes/catalogRoutes';
import crmRoutes from './server/src/routes/crmRoutes';
import salesOrdersRoutes from './server/src/routes/salesOrdersRoutes';
import financeAdminRoutes from './server/src/routes/financeAdminRoutes';

async function startServer() {
  await connectDatabase();
  await ensureSeeded();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Rate limit login attempts to prevent brute force
  const loginLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.' },
  });
  app.use('/api/auth/login', loginLimiter);

  // Serve uploaded files and generated product images
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  app.use(
    '/src/assets/images',
    express.static(path.resolve(process.cwd(), 'src/assets/images'))
  );

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'OPTIVISION PRO API' });
  });

  // REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/superadmin', superAdminRoutes);
  app.use('/api', dashboardRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api', crmRoutes);
  app.use('/api', salesOrdersRoutes);
  app.use('/api', financeAdminRoutes);

  // Centralized API Error Handler
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Une erreur interne est survenue',
    });
  });

  if (env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[OPTIVISION PRO] Server listening on http://localhost:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Fatal Boot Error]', err);
  process.exit(1);
});
