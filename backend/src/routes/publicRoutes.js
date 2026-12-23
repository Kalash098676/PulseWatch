import { Router } from 'express';
import {
  changeDemo,
  deployDemo,
  getDemo,
  getStatusPage,
  instantCheck,
  reportProblem,
} from '../controllers/publicController.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { serveDemoTarget } from '../services/demo.js';

const MINUTE = 60 * 1000;
const instantLimiter = rateLimit({
  windowMs: MINUTE,
  max: 5,
  message: 'You can run 5 instant checks per minute. Please wait a moment.',
});
const reportLimiter = rateLimit({
  windowMs: 10 * MINUTE,
  max: 3,
  message: 'You have already sent several reports. Please try again later.',
});
const demoLimiter = rateLimit({
  windowMs: MINUTE,
  max: 20,
  message: 'Too many actions. Please wait a moment.',
});

export const publicRoutes = Router();

publicRoutes.post('/instant-check', instantLimiter, instantCheck);
publicRoutes.get('/status/:slug', getStatusPage);
publicRoutes.post('/status/:slug/reports', reportLimiter, reportProblem);
publicRoutes.get('/demo', getDemo);
publicRoutes.post('/demo/action', demoLimiter, changeDemo);
publicRoutes.post('/demo/deploy', demoLimiter, deployDemo);
publicRoutes.get('/demo/target', serveDemoTarget);
