import { toApiUrl } from '../utils/apiUrl.js';

export const API_URL = toApiUrl(import.meta.env.VITE_API_URL || 'http://localhost:5000');
const TOKEN_KEY = 'pulsewatch_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// AuthContext registers a function here that runs when a token stops working.
let onSessionExpired = () => {};
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status; // 0 means the server could not be reached
    this.fields = fields;
  }
}

// Single entry point for every API call: adds the token and JSON headers, and
// turns failed responses into errors that the pages can display.
export async function api(path, { method = 'GET', body } = {}) {
  const token = tokenStore.get();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token) onSessionExpired();
    throw new ApiError(data.error || 'Something went wrong.', response.status, data.fields);
  }
  return data;
}
