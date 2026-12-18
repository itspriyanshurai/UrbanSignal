# UrbanSignal

### Real-Time Urban Intelligence & Community Safety Platform

UrbanSignal is a community-powered urban incident reporting and intelligence platform. It helps residents report local incidents, explore reported events, monitor updates and access city-level insights. Moderators and administrators can review reports and manage platform activity.

> UrbanSignal is an independent redevelopment based on the CityPulse concept shared by the original project author. See [NOTICE.md](NOTICE.md) for attribution. Preserve the original author's contribution and applicable license requirements.

## Project status

**Current development release: 1.0.0**

UrbanSignal is a Dockerized full-stack application with a React frontend, Express backend and MongoDB database. Core application workflows have been tested locally.

## Key features

### Citizen experience
- User registration and login.
- Incident reporting and submission.
- Incident feed with category and status information.
- Incident map and location-based visualization.
- Image uploads for incident reports.
- Live updates through Socket.IO.
- Personal report history through My Reports.
- Notification Center with unread notifications and read-status controls.

### Moderation and administration
- Role-based access for citizens, moderators and administrators.
- Incident moderation and status management.
- Administrative dashboard.
- User management and account controls.
- Audit log for administrative activity.
- CSV export functionality.

### Urban intelligence and analytics
- Incident Intelligence dashboard.
- AI-assisted incident classification and severity recommendations.
- Moderator assignment interface.
- City-level analytics and reporting.
- Incident queue and intelligence performance views.

*AI-assisted recommendations should be reviewed by authorized people. They are not substitutes for official emergency assessments.*

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Real-time communication | Socket.IO |
| Validation | Zod |
| Visualization | Recharts, Leaflet |
| File uploads | Multer |
| Containerization | Docker, Docker Compose |
| CI | GitHub Actions |

## Architecture

```text
Citizens / Moderators / Admins
              |
              v
      React + TypeScript
              |
       REST API / Socket.IO
              |
              v
       Node.js + Express
          /       \
         v         v
      MongoDB    Uploads
```

## Run locally with Docker

### Prerequisites
- Docker Desktop with Docker Compose.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/itspriyanshurai/UrbanSignal-.git
cd UrbanSignal-
```

### 2. Configure environment variables

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Set a unique, strong `JWT_SECRET` in your local `.env` file. Configure any other required variables according to your environment.

Never commit `.env` or publish actual credentials.

### 3. Start the application

```bash
docker compose up --build -d
```

### 4. Access the application

| Service | Local address |
|---|---|
| Web application | http://localhost:5173 |
| Backend API | http://localhost:5000 |
| API health check | http://localhost:5000/api/health |

To view service logs:

```bash
docker compose logs -f
```

To stop the application without deleting persistent database volumes:

```bash
docker compose down
```

## Repository structure

```text
UrbanSignal-/
├── .github/
│   └── workflows/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── components/
│       │   ├── lib/
│       │   └── pages/
│       └── Dockerfile
├── backend/
│   ├── scripts/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── Dockerfile
├── docs/
├── docker-compose.yml
├── .env.example
├── .gitignore
├── NOTICE.md
└── README.md
```

## Security considerations

- Keep secrets and credentials in environment variables.
- Do not commit `.env` files, private keys or database credentials.
- Use role-based authorization for privileged operations.
- Treat community-submitted reports as unverified until reviewed.
- Configure HTTPS and production database access controls before public deployment.
- Review file upload validation and API security before production use.

## Testing and CI

The repository includes backend tests, frontend tests and a GitHub Actions workflow.

Run the available tests using the scripts defined in the respective `package.json` files. Successful local builds do not by themselves establish production readiness; CI results should be verified separately.

## Vercel deployment

UrbanSignal is configured for deployment as a single Vercel-hosted application:

- **Frontend:** React + Vite static build served by Vercel.
- **API:** Express routes exposed through a Vercel Function under `/api/*`.
- **Database:** MongoDB Atlas (managed database; configured separately from Vercel).
- **Incident photos:** Vercel Blob, using browser-to-Blob uploads so image bytes do not pass through the API Function.
- **Updates:** the production client refreshes query data periodically; the local Docker setup continues to use Socket.IO.

The Vercel project requires the following server-side environment variables:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string for the `urbansignal` database |
| `JWT_SECRET` | Strong random secret used to sign authentication tokens |
| `BLOB_READ_WRITE_TOKEN` | Created by the connected Vercel Blob store |

Optional AI and email-provider variables are documented in `.env.example`. Add credentials through Vercel project environment settings; never commit them to the repository.

The deployment source is currently maintained on the `vercel-deployment` branch while the original `main` branch remains unchanged. A successful frontend build does not, by itself, mean database-backed workflows are production-ready: Atlas network access, credentials, authentication, image uploads and report flows must all be verified against the deployed environment.

## Project attribution

UrbanSignal builds on a shared CityPulse concept. See [NOTICE.md](NOTICE.md) for the original project attribution and applicable reuse requirements.

## Developer

**Priyanshu Rai**

B.Sc. Computer Science — Cloud Computing

GitHub: [@itspriyanshurai](https://github.com/itspriyanshurai)

---

UrbanSignal — Making urban incidents more visible, organized and actionable.