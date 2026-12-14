import { STATUS_CODES } from 'node:http';

export function notFound(req, res) {
  res.status(404).json({ message: 'Route not found' });
}

export function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status : 500;
  if (status >= 500) console.error(req.method, req.path, err.name, status);

  const message = err.type === 'entity.parse.failed'
    ? 'Invalid JSON body'
    : STATUS_CODES[status] ?? 'Request failed';
  res.status(status).json({ message });
}
