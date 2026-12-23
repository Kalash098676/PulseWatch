import { Alert } from '../models/Alert.js';
import { sendAlertEmail } from './emailAlerts.js';

// Everything the public demo creates is deleted again after one hour.
export const DEMO_LIFETIME = 60 * 60 * 1000;

export async function createAlert(monitor, type, message, extra = {}) {
  const alert = await Alert.create({
    user: monitor.user,
    monitor: monitor._id,
    type,
    message,
    expiresAt: monitor.isDemo ? new Date(Date.now() + DEMO_LIFETIME) : undefined,
    ...extra,
  });
  sendAlertEmail(monitor, type, message);
  return alert;
}
