import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { authRoutes } from './routes/authRoutes.js';
import { badgeRoutes } from './routes/badgeRoutes.js';
import { emailAlertRoutes } from './routes/emailAlertRoutes.js';
import { ownerRoutes } from './routes/ownerRoutes.js';
import { publicRoutes } from './routes/publicRoutes.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.trustProxy);
app.use(cors({ origin: env.clientOrigins }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/badge', badgeRoutes);
app.use('/api/email-alerts', emailAlertRoutes);
app.use('/api', publicRoutes);
app.use('/api', ownerRoutes);

app.use(notFound);
app.use(errorHandler);
