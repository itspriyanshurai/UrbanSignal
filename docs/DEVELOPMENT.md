# Development guide

## Local development
1. Install Node.js 22 LTS and Docker Desktop (or install MongoDB locally).
2. From the repository root, copy `.env.example` to `.env`.
3. Generate a private secret: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` and place it in `JWT_SECRET` in `.env`.
4. Start MongoDB: `docker compose up -d mongo`.
5. Install all workspace dependencies: `npm install`.
6. Start API and web app: `npm run dev`.
7. In a second terminal, seed demo reports: `npm run seed --workspace backend`.
8. Visit `http://localhost:5173`.

## Demo account
The seed script creates `demo@urbansignal.local` with password `DemoPass!2026`. This account is for local demonstration only. Do not use it in a public deployment. The seed user is a citizen; it is not a moderator account.

## API testing
- Health: `GET http://localhost:5000/api/health`
- Public reports: `GET http://localhost:5000/api/incidents`
- Create a citizen account: `POST /api/auth/register`
- Login: `POST /api/auth/login`
- Create a report: `POST /api/incidents` using a Bearer token and multipart form data.

## Current limitations to address before production
- Local uploads need file-signature inspection, malware scanning and object storage (e.g. S3).
- Moderation actions need immutable audit records and an official-source identity model.
- Real-time event delivery currently broadcasts updates; city-specific room routing needs to be wired into incident city subscriptions.
- Geospatial indexes are defined, but proximity-search endpoints are not yet implemented.
- Rate limits, CORS, HTTPS, secrets, backups and monitoring must be configured for production.
- AI-generated classifications must remain advisory and require human review.
