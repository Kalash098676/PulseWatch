import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';
import { createSlug } from '../utils/slug.js';
import { validateLogin, validateSignup } from '../utils/validateAuth.js';

const BCRYPT_ROUNDS = 12;

// Compared against when the email is unknown, so both kinds of failed login
// take the same time and do not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', BCRYPT_ROUNDS);

function createSession(user) {
  const token = jwt.sign({}, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn,
  });
  return { token, user: user.toPublic() };
}

export async function signup(req, res) {
  const { name, email, password } = validateSignup(req.body);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const user = await User.create({ name, email, passwordHash, slug: createSlug(name) });
    res.status(201).json(createSession(user));
  } catch (err) {
    // 11000 is MongoDB's duplicate key error, raised by the unique email index.
    if (err.code === 11000 && err.keyPattern?.email) {
      const message = 'An account with this email already exists.';
      throw new HttpError(409, message, { email: message });
    }
    throw err;
  }
}

export async function login(req, res) {
  const { email, password } = validateLogin(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordMatches) {
    throw new HttpError(401, 'Incorrect email or password.');
  }
  res.json(createSession(user));
}

export function me(req, res) {
  res.json({ user: req.user.toPublic() });
}
