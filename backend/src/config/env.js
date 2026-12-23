import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { parseOrigins } from '../utils/origins.js';

// Every setting is read here once, so a missing value stops the server at
// startup with a clear message instead of failing later during a request.
function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env and set it.`);
  }
  return value;
}

const port = Number(process.env.PORT) || 5000;
// The websites that may use this API.
const clientOrigins = parseOrigins(process.env.CLIENT_ORIGIN || 'http://localhost:5173');

const venvPython = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python';
const defaultPython = fileURLToPath(
  new URL(`../../../ml/.venv/${venvPython}`, import.meta.url),
);

export const env = {
  port,
  // The one internal address that checks may reach: our own demo endpoint.
  demoTargetUrl: `http://127.0.0.1:${port}/api/demo/target`,
  pythonPath: process.env.PYTHON_PATH || defaultPython,
  // Number of reverse proxies in front of the app, so req.ip is the real visitor.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  mongoUri: required('MONGO_URI'),
  clientOrigins,
  // Used for links in emails: the public website if there is one.
  siteUrl: clientOrigins.find((origin) => origin.startsWith('https://')) ?? clientOrigins[0],
  // Set by Render itself. Used to keep a free service awake.
  publicUrl: process.env.RENDER_EXTERNAL_URL,
  emailApiKey: process.env.BREVO_API_KEY,
  emailFrom: process.env.EMAIL_FROM,
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
};

if (env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.');
}
