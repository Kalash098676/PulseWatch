import { Alert } from '../models/Alert.js';

// Everything the public demo creates is deleted again after one hour.
export const DEMO_LIFETIME = 60 * 60 * 1000;

export function createAlert(monitor, type, message, extra = {}) {
  return Alert.create({
    user: monitor.user,
    monitor: monitor._id,
    type,
    message,
    expiresAt: monitor.isDemo ? new Date(Date.now() + DEMO_LIFETIME) : undefined,
    ...extra,
  });
}
