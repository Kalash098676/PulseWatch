// An error that is safe to show to the user, with an HTTP status code.
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields; // optional: { email: 'Enter a valid email' }
  }
}
