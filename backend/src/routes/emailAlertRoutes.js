import { Router } from 'express';
import {
  confirmCode,
  getEmailAlerts,
  requestCode,
  turnOff,
} from '../controllers/emailAlertController.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';

const codeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'You have asked for several codes. Please try again in an hour.',
});

export const emailAlertRoutes = Router();

emailAlertRoutes.use(requireAuth);
emailAlertRoutes.get('/', getEmailAlerts);
emailAlertRoutes.post('/code', codeLimiter, requestCode);
emailAlertRoutes.post('/confirm', confirmCode);
emailAlertRoutes.delete('/', turnOff);
