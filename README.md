# Notes App

Minimal React (Vite) + Express + SQLite notes application with JWT authentication.

## Requirements

- Node.js 22+ (uses built-in `node:sqlite`)

## Setup

```bash
cp .env.example .env
npm install
npm run build
```

## Run

```bash
npm start
```

The server listens on `http://localhost:3000` (configurable via `PORT`).

## Environment Variables

- `PORT` - HTTP port (default: `3000`)
- `JWT_SECRET` - Secret key for signing JWTs (required)
- `DB_PATH` - SQLite database file path (default: `./data/notes.db`)
