import { HttpError } from '../utils/httpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found.'));
}

// Every error in the app ends up here. Express recognises an error handler by
// its four parameters, so `next` must stay even though it is unused.
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, fields: err.fields });
  }

  // Errors raised by express.json(): bad JSON or a body that is too large.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }

  // Unexpected: log the details for us, hide them from the user.
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side.' });
}
