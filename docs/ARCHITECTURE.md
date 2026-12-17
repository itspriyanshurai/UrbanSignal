# Architecture overview

```text
React + TypeScript (Vite)
  ├── TanStack Query (server state)
  ├── React Router (navigation)
  ├── Leaflet (map)
  └── Socket.IO client (live invalidation)
             │ REST / WebSocket
             ▼
Node.js + Express API
  ├── Zod request validation
  ├── JWT authentication + role authorization
  ├── Incident and auth routes
  ├── Multer upload handling
  └── Socket.IO event server
             │ Mongoose
             ▼
          MongoDB
```

## Data integrity notes
- Coordinates are stored as GeoJSON-compatible `[longitude, latitude]` pairs.
- User-supplied reports default to `status=reported` and `verification=community`.
- Public registration cannot choose privileged roles.
- List endpoints clamp page size and support filtering.
- Real-world verification requires a future authority/source record and immutable moderation audit trail.
