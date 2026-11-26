# @hessa/api — حصّة API

NestJS 10 + Prisma 5 + PostgreSQL. Base path `/api/v1`. Routes and request/response shapes come from
`@hessa/contracts` (`packages/contracts/src/routes.ts`). Design: `docs/architecture.md`.

## Setup

1. Build the contracts once: `pnpm --filter @hessa/contracts build`, then `pnpm install` at the repo root.
2. Copy `.env.example` to `.env` and fill it in:
   - `DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/hessa"` (create the `hessa` database first)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (long random strings; required when `NODE_ENV=production`)
   - `WEB_ORIGIN=http://localhost:5173` (comma-separated for several origins), `PORT=3000`
3. Apply migrations: `pnpm --filter @hessa/api prisma:migrate` (`prisma migrate deploy`)
4. Seed the demo academy: `pnpm --filter @hessa/api db:seed`
5. Run: `pnpm --filter @hessa/api dev` (watch mode), or `build` then `start`.

Demo logins (password `demo123`): teacher `01000000001`, student مريم `01000000002`, parent خالد `01000000003`.
`POST /api/v1/auth/demo {"role":"teacher"|"student"|"parent"}` logs in without a password (404 when `NODE_ENV=production`).
Unused demo access codes: `DEMO1001` … `DEMO1005`.

## Scripts

| Script | What it does |
|---|---|
| `dev` / `build` / `start` | `nest start --watch` / `prisma generate && nest build` / `node dist/main.js` |
| `typecheck` | `prisma generate && tsc --noEmit` (src, test, prisma/seed) |
| `test` | jest unit tests (domain rules + services over an in-memory Prisma fake; no DB needed) |
| `prisma:generate` / `prisma:migrate` / `db:seed` | client generation / `migrate deploy` / `tsx prisma/seed.ts` |

To change the schema later: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>` against a dev DB.

## Layout

```
src/
  main.ts, app.module.ts          global prefix, CORS (credentials), cookie-parser, ApiError filter, guards
  shared/                          PrismaService, Clock, JWT + Roles guards, @CurrentUser, @ZBody/@ZQuery (zod), errors, Cairo time
  domains/<domain>/                one Nest module per bounded context, exporting only its service
    identity/   users/ (UsersModule: User + credentials), auth (login/demo/refresh/logout/me), POST /students onboarding
    tenancy/    Tenant, Membership(role), ParentLink
    catalog/    Course, Chapter, Lesson
    enrollment/ Enrollment, LessonProgress
    assessment/ Question bank, Exam, Attempt (domain/grading.ts: auto-grading, answer-key projection)
    live/       LiveSession, Recording (domain/recording-processing.ts: time-derived PROCESSING → READY, 20s)
    attendance/ Center, Group, GroupMember, AttendanceRecord
    billing/    Payment, Wallet, CodeBatch/AccessCode, Due; read/ = CourseRevenueReader port used by catalog
    communication/ Conversation, Message, Announcement, Notification (service only; no routes in contracts yet)
    reporting/  read models: dashboards + GET /students (domain/student-status.ts)
prisma/  schema.prisma, migrations/, seed.ts, seed-data.ts
test/    *.spec.ts, fake-prisma.ts, harness.ts
```

Module dependency direction (no cycles): users ← tenancy ← attendance; enrollment, billing-read ← catalog ←
{assessment, live, billing} ← reporting; identity sits on top (users, tenancy, attendance).

## Rules worth knowing

- **Tenant isolation:** `tenantId` comes only from the access token (`req.user`), never from body/query. Every
  query filters by it; cross-tenant ids answer 404.
- **Auth:** access JWT (15 min, `Authorization: Bearer`) + refresh token in the httpOnly cookie `hessa_rt`
  (path `/api/v1/auth`, 30 days). Refresh rotates the token; only an HMAC-SHA256 of it is stored. Reusing a
  rotated token revokes all the user's sessions. Passwords use bcrypt (`bcryptjs`, pure JS).
- **Roles:** `@Roles('T')` = OWNER|ASSISTANT, `'S'` = STUDENT, `'P'` = PARENT.
- **Money:** integer piastres everywhere.
- **Errors:** every non-2xx body is `ApiError {code, message, details?}`; validation failures are `400 VALIDATION_ERROR`
  with zod's flattened issues in `details`.
- **Exams:** students never receive `correctIndex` before submitting; attempts end at `min(start + duration, closesAt)`
  and submissions after `endsAt` are `409 ATTEMPT_EXPIRED`. Exams close 24h after `opensAt`.
- **Student status:** AT_RISK (avg < 60% or attendance < 70%) → LATE_PAYMENT (an overdue due) → FOLLOW_UP (≥ 2
  missed closed exams) → REGULAR.
- New students created via `POST /students` get their phone number as the initial password (no password-change route yet).
