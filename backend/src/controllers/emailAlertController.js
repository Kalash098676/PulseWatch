import { User } from '../models/User.js';
import {
  CODE_LIFETIME,
  createCode,
  hashCode,
  MAX_CODE_ATTEMPTS,
} from '../services/emailAlerts.js';
import { emailAvailable, sendEmail } from '../services/email.js';
import { HttpError } from '../utils/httpError.js';

export function getEmailAlerts(req, res) {
  res.json({ available: emailAvailable, enabled: req.user.emailAlerts, email: req.user.email });
}

// Step 1: prove that the address belongs to this user, or the app could be
// used to send emails to strangers.
export async function requestCode(req, res) {
  if (!emailAvailable) throw new HttpError(503, 'Email alerts are not set up on this server.');

  const code = createCode();
  await User.updateOne(
    { _id: req.user._id },
    {
      emailCode: {
        hash: hashCode(req.user.id, code),
        expiresAt: new Date(Date.now() + CODE_LIFETIME),
        attempts: 0,
      },
    },
  );
  try {
    await sendEmail({
      to: req.user.email,
      subject: 'Your PulseWatch code',
      text: `Your code is ${code}. It works for 15 minutes.\n\nIf you did not ask for it, ignore this email.`,
    });
  } catch (err) {
    console.error(`Code email was not sent: ${err.message}`);
    throw new HttpError(502, 'The email could not be sent. Please try again later.');
  }
  res.json({ message: 'Code sent. Please check your inbox.' });
}

// Step 2: the right code turns the emails on.
export async function confirmCode(req, res) {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  // Counted in the same step as it is read, so parallel guesses cannot skip the limit.
  const user = await User.findOneAndUpdate(
    {
      _id: req.user._id,
      'emailCode.expiresAt': { $gt: new Date() },
      'emailCode.attempts': { $lt: MAX_CODE_ATTEMPTS },
    },
    { $inc: { 'emailCode.attempts': 1 } },
  ).select('+emailCode');
  if (!user) {
    throw new HttpError(400, 'This code no longer works. Please ask for a new one.');
  }
  if (user.emailCode.hash !== hashCode(user.id, code)) {
    throw new HttpError(400, 'This code is not correct.');
  }

  await User.updateOne({ _id: user._id }, { emailAlerts: true, $unset: { emailCode: 1 } });
  res.json({ enabled: true });
}

export async function turnOff(req, res) {
  await User.updateOne({ _id: req.user._id }, { emailAlerts: false, $unset: { emailCode: 1 } });
  res.json({ enabled: false });
}
