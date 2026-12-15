# Deploying to AWS (plan, not yet deployed)

The browser does all listening and recognition, so the cloud is small: static files, one API, one database.

| Piece | AWS service | Notes |
| --- | --- | --- |
| Web app + model files | S3 + CloudFront | `npm run build` → upload `web/dist`. The microphone needs HTTPS, so CloudFront with an ACM certificate from day one. |
| API | App Runner (or Elastic Beanstalk) | Image from `infra/api.Dockerfile`, pushed to ECR. Check WebSocket support for SignalR; if not available, SignalR falls back to Server-Sent Events / long polling automatically. |
| Database | RDS for PostgreSQL (db.t4g.micro, free tier) | Migrations run on startup (`Database:MigrateOnStartup`). Private subnet; only the API can reach it. |
| Secrets | Secrets Manager / App Runner env vars | `ConnectionStrings__Default`. Never in the repo. |

## Routing

Either set `VITE_API_URL` to the API's address at build time (as the Render setup does), or give CloudFront
two origins: S3 for `/*`, and the API for `/api/*`, `/hubs/*` and `/health`, so the browser talks to one origin.

## Things to change before real users

- Use a SignalR backplane (Redis / ElastiCache) or Azure SignalR-style service if the API runs on more than one instance.
- Set `Retention:Days` to what users agree to.
- Turn on RDS automated backups and encryption at rest (default on new instances).

## Cost

Within the free tier for a demo: S3 + CloudFront pennies, RDS micro free for 12 months, App Runner about
$5 a month at the smallest size when idle.
