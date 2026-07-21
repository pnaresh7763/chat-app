# Deployment Guide

## Architecture (production)

```
                    ┌──────────────┐
 Users ──HTTPS──▶  │ Load Balancer│
                    └──────┬───────┘
               ┌───────────┼───────────┐
               ▼           ▼           ▼
          Frontend     API/Socket   API/Socket
           (Nginx)      Node #1      Node #N
                           │           │
                     ┌─────┴───────────┴─────┐
                     ▼                       ▼
                MongoDB                    Redis
              (primary+replica)        (presence+adapter)
                     │
                Cloudinary CDN
```

## Option A — Docker Compose (single host)

1. Provision a VM (2+ vCPU, 4GB+ RAM).
2. Install Docker Engine + Compose plugin.
3. Clone the repo and configure secrets:

```bash
cp backend/.env.example backend/.env
# Set strong JWT secrets, Cloudinary, SMTP, CLIENT_URL=https://your.domain
```

4. Point DNS A record to the host.
5. (Recommended) Put Caddy/Traefik/Nginx in front for TLS, or use a cloud LB.
6. Launch:

```bash
docker compose up --build -d
docker compose logs -f backend
```

7. Verify:

```bash
curl https://your.domain/api/v1/health
```

### Compose hardening tips

- Do not expose Postgres/Redis publicly; remove host port mappings in production.
- Mount secrets via Docker secrets or a vault — never commit `.env`.
- Enable automated DB backups (`pg_dump` cron or managed snapshots).
- Set `NODE_ENV=production`.

## Option B — Managed cloud (recommended for 100k+)

### Data plane

1. **MongoDB** — Atlas / DocumentDB / self-hosted  
   - Use replica set in production for resilience  
   - Automated backups + point-in-time recovery where available
2. **Redis** — ElastiCache / Redis Cloud  
   - Used for Socket.IO adapter + online presence
3. **Object storage** — Cloudinary (already integrated) or S3-compatible

### Compute

1. Build & push images to ECR/GHCR:

```bash
docker build -t ghcr.io/org/chat-backend:latest ./backend
docker build -t ghcr.io/org/chat-frontend:latest ./frontend
docker push ghcr.io/org/chat-backend:latest
docker push ghcr.io/org/chat-frontend:latest
```

2. Deploy backend as a **stateless** service (Kubernetes Deployment / ECS / Railway):
   - Replicas ≥ 2
   - Sticky sessions **not required** when Redis adapter is enabled
   - Health check: `GET /api/v1/health`
3. Deploy frontend as static assets (Nginx, CloudFront, Vercel, Netlify) proxying `/api` and `/socket.io` to the API.

### Frontend env (build-time)

```bash
VITE_API_URL=https://api.your.domain/api/v1
VITE_SOCKET_URL=https://api.your.domain
```

### Backend env (runtime)

```bash
NODE_ENV=production
PORT=5000
CLIENT_URL=https://your.domain
DATABASE_URL=mongodb://...
REDIS_URL=redis://...
JWT_ACCESS_SECRET=<32+ chars>
JWT_REFRESH_SECRET=<32+ chars>
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
SMTP_HOST=...
SMTP_USER=...
SMTP_PASS=...
```

## Database schema sync

On each deploy (MongoDB uses `db push`, not SQL migrations):

```bash
npx prisma db push
```

The backend Docker image runs this automatically on boot.

## TLS / CORS

- Terminate TLS at the load balancer or reverse proxy.
- Set `CLIENT_URL` exactly to the SPA origin (CORS + Socket.IO).
- Enable HSTS at the edge.

## Observability

- Ship JSON logs (already structured) to CloudWatch / Loki / Datadog.
- Monitor: API latency, Socket connections, Redis memory, DB connections, error rate.
- Alert on health-check failures and spike in 5xx / auth failures.

## Scaling checklist

- [ ] Redis adapter enabled and healthy
- [ ] MongoDB indexes created via Prisma schema
- [ ] CDN for SPA + Cloudinary for media
- [ ] Rate limits tuned per edge IP
- [ ] Horizontal pod autoscaling on CPU / active sockets
- [ ] Message list uses cursor/offset pagination (implemented)
- [ ] Avoid N+1 hot paths under load; consider denormalizing last-message on chat row for very large lists

## Rollback

1. Redeploy previous image tags.
2. Prisma migrations are forward-only — keep migrations backward-compatible (expand/contract).
3. Keep DB snapshots before major schema changes.

## Local smoke test after deploy

1. Register two users.
2. Start a private chat; confirm realtime delivery.
3. Upload an image; confirm preview + persistence.
4. Toggle offline/online; confirm last seen.
5. Create a group; add/remove members as admin.
