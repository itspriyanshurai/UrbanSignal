# UrbanSignal

**Real-Time Urban Intelligence & Community Safety Platform**

UrbanSignal is a community-powered incident reporting and public information platform. Residents can report local incidents, explore a live feed and map, and follow updates. Moderators and authorized responders can review reports and publish status changes.

> This repository is an independent redevelopment based on the CityPulse concept shared by the original project author. See [NOTICE.md](NOTICE.md) for attribution. Do not remove or misrepresent the original author's contribution.

## Current release: 0.1.0 foundation

Implemented in this release:
- React + TypeScript + Vite dashboard and responsive incident feed
- Express REST API with MongoDB/Mongoose
- Registration/login with bcrypt password hashing and JWT authentication
- Role-aware incident creation and moderation status changes
- Incident search, category/status filters and pagination
- Socket.IO broadcast when an incident is created or its status changes
- Local image upload with size/type checks
- Seed script for clearly labelled demonstration incidents
- Docker Compose for local MongoDB and API/web development foundations

Planned for subsequent releases: geospatial proximity queries, user subscriptions and notification preferences, incident clustering, official source verification workflows, S3 storage, richer analytics, end-to-end tests and AWS deployment.

## Requirements
- Node.js 20.19+ or 22.12+
- npm 10+
- MongoDB 7+ (or Docker)

## Quick start

1. Copy `.env.example` to `.env` and set a unique `JWT_SECRET`.
2. Start MongoDB with `docker compose up -d mongo` (or use a local MongoDB service).
3. Install dependencies from the repository root:

   ```bash
   npm install
   ```

4. Start the API and web app:

   ```bash
   npm run dev
   ```

5. In a second terminal, seed sample incidents with `npm run seed --workspace backend`.
6. Open http://localhost:5173. API health: http://localhost:5000/api/health.

### Seed demonstration data

With MongoDB running and the root `.env` configured:

```bash
npm run seed --workspace backend
```

The seed script creates synthetic, non-identifying incident records. It does not create a real emergency feed.

## Environment variables

See `.env.example`. Never commit `.env`, access tokens, database credentials or real personal information. The Vite app has sensible local API defaults; see `apps/web/.env.example` if you need to override them.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Service and database status |
| POST | `/api/auth/register` | Public | Create a citizen account |
| POST | `/api/auth/login` | Public | Authenticate |
| GET | `/api/auth/me` | Authenticated | Current account |
| GET | `/api/incidents` | Public | Search/filter/paginate incidents |
| GET | `/api/incidents/:id` | Public | Incident details |
| POST | `/api/incidents` | Authenticated | Submit an incident |
| PATCH | `/api/incidents/:id/status` | Moderator/admin | Moderate an incident |

All public reports are labelled community-submitted until reviewed. The application must not present an unverified report as an official warning.

## Roles
- `citizen`: submit reports and view public incidents
- `moderator`: review reports and change moderation status
- `admin`: moderator permissions plus administrative access

Public registration always creates a `citizen`. Elevated accounts must be provisioned by an administrator; never expose a public role-escalation endpoint.

## Local moderator setup

Register a normal account first, then use the local operator command `npm run promote --workspace backend -- your-email@example.com moderator`. Use `admin` instead of `moderator` for the local admin role. This command requires direct database access and must not be exposed as a public endpoint.

## Attribution and project integrity
UrbanSignal is being developed from a shared CityPulse project/concept. Keep the original author attribution in `NOTICE.md`, preserve applicable license requirements, and describe your own work accurately in your portfolio. Check the original repository's license before reusing or redistributing any of its source files.
