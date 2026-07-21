# ChatApp — Real-Time Chat Application

Production-ready WhatsApp-inspired chat platform with JWT auth, one-to-one & group messaging, media uploads, voice notes, and Socket.IO real-time delivery.

## Tech Stack

| Layer | Stack |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Redux Toolkit, React Router, Socket.IO Client |
| Backend | Node.js, Express, TypeScript, Socket.IO, Prisma, JWT, bcrypt, Multer, Cloudinary |
| Data | MongoDB (replica set), Redis (optional — presence + Socket.IO adapter) |
| Ops | Docker, Docker Compose, Nginx |

## Features

- **Auth:** register, login, JWT access + refresh rotation, forgot/reset password, logout
- **User:** profile edit, password change, avatar upload, online/last seen, block, search
- **1:1 & groups:** typing, delivered/seen, reactions, reply, forward, edit, delete for me/everyone
- **Media:** image/video/pdf/audio, drag-and-drop, preview, voice messages
- **Realtime:** online users, reconnect, connection status, browser + sound notifications
- **UI:** WhatsApp-inspired layout, dark/light mode, responsive, infinite scroll, skeletons
- **Security:** Helmet, CORS, rate limits, Zod validation, Prisma, XSS escaping

## Monorepo Structure

```
chat-application/
├── backend/          # Express API + Socket.IO
├── frontend/         # React SPA
├── docker-compose.yml
├── DEPLOYMENT.md
└── README.md
```

---

## Step-by-step setup (local)

### Step 0 — Prerequisites

Install:

- [Node.js 20+](https://nodejs.org/)
- [MongoDB Community](https://www.mongodb.com/try/download/community) (Windows service is fine)
- Git
- Redis (optional)

> **Important:** Prisma + MongoDB needs a **replica set**.  
> If you see *"Prisma needs to perform transactions, which requires your MongoDB server to be run as a replica set"*, enable a single-node replica set (`rs0`) and use:
>
> `DATABASE_URL=mongodb://127.0.0.1:27017/chat_app?replicaSet=rs0`

### Step 1 — Clone the repo

```bash
git clone <YOUR_REPO_URL>
cd chat-application
```

### Step 2 — Backend setup

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

```env
DATABASE_URL=mongodb://127.0.0.1:27017/chat_app?replicaSet=rs0
JWT_ACCESS_SECRET=change-me-access-secret-min-32-chars-long!!
JWT_REFRESH_SECRET=change-me-refresh-secret-min-32-chars-long!
CLIENT_URL=http://localhost:5173
```

Leave `CLOUDINARY_*` empty to store files in local `uploads/` folder.

Then:

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Backend runs at: `http://localhost:5000`  
Health check: `http://localhost:5000/api/v1/health`

### Step 3 — Frontend setup

Open a **new terminal**:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

App opens at: `http://localhost:5173`

### Step 4 — How to chat (test)

1. Register user A (e.g. Naresh)
2. Open Incognito / another browser → register user B (e.g. Yash)
3. User A → **New chat** icon → search Yash → open chat
4. Send text / image / PDF / voice

---

## Docker Compose (full stack)

```bash
cp backend/.env.example backend/.env
# set JWT secrets + DATABASE_URL for compose (see docker-compose.yml)
docker compose up --build
```

Open `http://localhost`

---

## Environment variables

See `backend/.env.example` and `frontend/.env.example`.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | MongoDB connection (include `replicaSet=rs0`) |
| `JWT_ACCESS_SECRET` | Yes | ≥32 characters |
| `JWT_REFRESH_SECRET` | Yes | ≥32 characters |
| `CLIENT_URL` | Yes | Frontend origin (CORS / Socket.IO) |
| `REDIS_URL` | No | Presence + Socket adapter; in-memory fallback if missing |
| `CLOUDINARY_*` | No | Media CDN; local `uploads/` if empty |
| `SMTP_*` | No | Password-reset emails |

---

## Useful scripts

From repo root:

```bash
npm run dev:backend
npm run dev:frontend
npm run build
npm run docker:up
npm run docker:down
```

Backend only:

```bash
cd backend
npm run prisma:generate
npm run prisma:push
npm run prisma:studio
```

---

## REST API (summary)

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login |
| POST | `/api/v1/auth/refresh` | Refresh tokens |
| GET/PATCH | `/api/v1/users/me` | Profile |
| GET | `/api/v1/users/search` | Search users |
| GET/POST | `/api/v1/chats` | List / create chats |
| GET/POST | `/api/v1/messages` | List / send messages |
| POST | `/api/v1/uploads` | Media upload |

Full list + Socket events → see sections below / `DEPLOYMENT.md`.

## Socket.IO Events

| Event | Direction | Purpose |
| --- | --- | --- |
| `connection` / `disconnect` | client ↔ server | Auth + presence |
| `join_chat` / `leave_chat` | client → server | Room membership |
| `send_message` | client → server | Realtime send |
| `receive_message` | server → client | New message |
| `typing` / `stop_typing` | bidirectional | Typing indicator |
| `message_seen` / `message_delivered` | bidirectional | Receipts |
| `online_users` | server → client | Presence list |

## Scalability notes

- Redis adapter for multi-instance Socket.IO
- MongoDB indexes on chat/message timelines
- Pagination on chats, messages, users
- Rate limiting + JWT refresh rotation
- Details: [DEPLOYMENT.md](./DEPLOYMENT.md)

## License

MIT
