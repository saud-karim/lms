# حصّة — Architecture

SaaS LMS for Egyptian ثانوية عامة teachers. One teacher (or a center) = one **tenant** ("academy").
Students and parents belong to a tenant through memberships. Shaped after the large LMS platforms
(Canvas, Moodle, Teachable/Thinkific): tenant → courses → chapters (modules) → lessons (content items),
with enrollment, assessment, live classes, attendance, billing and messaging as separate domains.

## Requirements (v1)

Functional
- Roles per tenant: `OWNER` (the teacher), `ASSISTANT`, `STUDENT`, `PARENT` (linked to one or more students).
- Teacher: courses/chapters/lessons, students & groups at centers, attendance, live classes with
  recordings attached to courses, exams with a question bank, payments/access codes/payouts, messages.
- Student: enrolled courses, lesson player with view limits, exams, homework, wallet, ranking.
- Parent: weekly report per child, dues and payments, messages with the teacher.

Non-functional (assumptions, revisit with real data)
- Up to ~1,000 tenants, ~3,000 students per large tenant, exam peaks of ~2,000 concurrent attempts.
- Arabic RTL UI, phone-first. Video hosting/streaming and payments are external providers behind ports.

## High-level design — modular monolith

```
apps/web  (React + Vite, RTL)  ──HTTP/JSON──▶  apps/api (NestJS)  ──Prisma──▶  PostgreSQL
                │                                     │
                └── imports types/schemas ──▶ packages/contracts (zod, browser-safe)
                                                      │
                               ports ▶ video provider, payment provider, Meet, SMS/WhatsApp (adapters, v1 = fakes)
```

A modular monolith until independent scaling or ownership justifies a split. Each domain is a NestJS
module with its own controller(s), services and Prisma access; other domains call it only through its
exported service (never its tables directly). Reporting is a read-side domain that queries across
domains for dashboards.

## Domains (bounded contexts)

| Domain | Owns | Notes |
|---|---|---|
| identity | User, credentials, JWT sessions, devices | Phone + password, demo login in dev |
| tenancy | Tenant, Membership(role), branding, plan | Every request is scoped to one tenant |
| catalog | Course, Chapter, Lesson, publish state, price | Lesson types: VIDEO, PDF, EXAM, LIVE_RECORDING |
| enrollment | Enrollment, LessonProgress, view limits | Source: PURCHASE, CODE, MANUAL |
| assessment | QuestionBank, Question, Exam, Attempt, Answer | Auto-grading for MCQ |
| live | LiveSession, Recording | Recording PROCESSING → READY → attached as Lesson |
| attendance | Center, Group, GroupMember, AttendanceRecord | QR/code scan per session |
| billing | Payment, WalletTransaction, AccessCodeBatch/AccessCode, Payout | Money in piastres (integer) |
| communication | Conversation, Message, Announcement, Notification | |
| reporting | read models only | teacher dashboard, student home, parent weekly |

## Cross-cutting rules
- **Tenant isolation:** every tenant-owned row has `tenantId`; services always filter by the
  tenant from the authenticated context. No endpoint accepts `tenantId` from the client body.
- **Money** is stored as integer piastres (`amountPiastres`), shown as جنيه in the UI.
- **Auth:** short-lived access JWT (15 min) + refresh token (httpOnly cookie). Role guard per route.
- **Validation:** request bodies validated with zod schemas from `packages/contracts`.
- **Time:** stored UTC, displayed Africa/Cairo.

## Repository layout

```
apps/
  api/   NestJS — src/domains/<domain>/{*.module.ts, controllers, services, contracts}; prisma/
  web/   React — src/app (shell, router), src/domains/<domain>/{pages,components,api}, src/shared/ui
packages/
  contracts/  zod schemas + TS types shared by api and web (browser-safe, no server deps)
demo/         static HTML design prototypes (proposal-c2.html is the chosen design)
docs/         architecture and decisions
```

## Revisit as the system grows
- Move video processing, notifications and exam grading spikes to a worker app + queue.
- Read replicas / materialized views for reporting.
- Split a domain into a service only when its scaling or ownership demands it.
