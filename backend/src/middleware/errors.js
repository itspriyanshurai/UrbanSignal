export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  if (err?.name === 'MulterError' || err?.message?.startsWith('Only JPEG')) return res.status(400).json({ success: false, message: err.message || 'Upload rejected. Maximum image size is 5 MB.' });
  if (err?.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Validation failed.', errors: Object.values(err.errors).map(e => e.message) });
  if (err?.code === 11000) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  const status = err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message: status >= 500 ? 'An unexpected server error occurred.' : err.message });
}
