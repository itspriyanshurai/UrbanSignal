import app from '../backend/src/app.js';

// Vercel routes /api and /api/* to this Express Function. The rewrite
// preserves the original request path so existing /api/* routes continue
// to match inside Express.
export default app;
