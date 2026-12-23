import { Router } from 'express';
import { badgeError, getBadge } from '../controllers/badgeController.js';
import { rateLimit } from '../middleware/rateLimit.js';

export const badgeRoutes = Router();

badgeRoutes.use(rateLimit({ windowMs: 60 * 1000, max: 60, message: 'too many requests' }));
badgeRoutes.get('/:slug.svg', getBadge);
badgeRoutes.get('/:slug/:monitorId.svg', getBadge);
badgeRoutes.use(badgeError);
