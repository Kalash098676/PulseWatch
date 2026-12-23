import { Router } from 'express';
import { login, me, signup } from '../controllers/authController.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';

// Slows down password guessing and mass account creation.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});

export const authRoutes = Router();

authRoutes.post('/signup', authLimiter, signup);
authRoutes.post('/login', authLimiter, login);
authRoutes.get('/me', requireAuth, me);
