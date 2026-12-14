# Student Management System

Frontend-only MCA college project built with React, TypeScript and Vite.

## Requirements
- Node.js 18+ and npm (only for development/build)
- Python Flask backend hosted separately for production API requests

## Install and run locally
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
```
The production static site is generated in `dist/`. The build includes `dist/index.html` and bundled assets. There is no Node production server.

## Flask integration
The frontend makes requests only through `src/lib/api.ts`:
- `GET /api/students`
- `POST /api/students`

All URLs are relative. Configure Flask (or your reverse proxy/load balancer) to serve the static `dist/` files and route `/api/*` requests to the Flask application. The Flask API should return JSON and the response shapes described in the project brief.

## Demo mode
In-memory sample data is enabled only when `window.location.hostname` contains `lovable`. A visible Demo mode badge appears in that case. On every other hostname, the app always calls the real API and does not fall back to sample data.

## Notes
- No database, authentication, server functions, Supabase, or cloud services are included in this frontend.
- Sample records are only for the hostname-gated preview mode.
- Admin can delete students and view their passwords (stored in plain text for this college project).
