import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import { pool } from './db';
import { errorHandler } from './middleware/error-handler';
import { apiLimiter, authLimiter } from './middleware/rate-limit';
import { ordersRouter } from './routes/orders';
import { productsRouter } from './routes/products';
import { authRouter } from './routes/auth';
import { usersRouter } from './routes/users';

export const createApp = () => {
  const app = express();

  // На Render перед сервером один прокси: req.ip берём из X-Forwarded-For, а не IP прокси
  app.set('trust proxy', 1);

  // Защитные заголовки (nosniff, без X-Powered-By и др.). API читают с другого домена
  // (frontend на Vercel), поэтому разрешаем ответы для чужих источников
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigins }));

  // Проверка живости сервера и подключения к БД (пригодится для Docker healthcheck).
  // Объявлена до лимитов: healthcheck не должен получать 429
  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'db_unavailable' });
    }
  });

  app.post(['/api/auth/login', '/api/auth/register'], authLimiter);
  app.use('/api', apiLimiter);

  app.use(express.json());

  app.use('/api/auth', authRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/users', usersRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use(errorHandler);

  return app;
};
