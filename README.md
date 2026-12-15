<div align="center">

# ✨ PostCraft AI

### **Create. Design. Format. Grow.**

*An all-in-one, AI-powered LinkedIn content creation workspace built for creators, developers, cybersecurity professionals, founders, freelancers, and teams.*

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Features](#-core-platform-modules) • [Tech Stack](#-technology-stack) • [Architecture](#-monorepo-architecture) • [Quick Start](#-quick-start) • [API Docs](#-api-endpoints-v1) • [Roadmap](#-development-roadmap)

</div>

---

## 🎯 Overview

**PostCraft AI** unifies the entire LinkedIn content lifecycle into one calm, Canva-inspired creative SaaS workspace:

- **Write faster without fabrication** — structured hooks, narratives, takeaways, CTAs, and hashtags tailored to your voice.
- **Format cleanly** — Unicode bold/italic/monospace formatting with character counters, accessibility notices, and live preview.
- **Design branded visuals & carousels** — multi-slide editable carousels and AI-generated social graphics.
- **Organize & plan calmly** — folders, tags, favorites, quality scoring, brand profiles, and a calendar-based planner.
- **Credit-accounted & privacy-first** — server-side credit ledger, strict per-user ownership isolation, and zero LinkedIn scraping.

---

## 🧩 Core Platform Modules

| Module | Route / Endpoint | Purpose | Status |
| :--- | :--- | :--- | :--- |
| **Public Website** | `/`, `/features`, `/templates`, `/pricing`, `/about`, `/contact`, `/privacy`, `/terms` | Marketing site, plans, templates preview, and legal pages | ✅ Implemented |
| **Authentication** | `/login`, `/register`, `/forgot-password`, `/reset-password` | Email/password JWT + HttpOnly cookie auth & password reset | ✅ Implemented |
| **Dashboard & Settings** | `/dashboard`, `/settings` | Dynamic stats, credits, recent projects, profile & account deletion | ✅ Implemented |
| **AI Post Writer** | `/writer` | Structured AI generation, rewrites, hooks, CTAs & post versions | 🚧 Phase 3 |
| **LinkedIn Text Formatter** | `/formatter` | Unicode styling, lists, counters, plain-text fallback & preview | 🚧 Phase 4 |
| **AI Image Studio** | `/image-studio` | Multi-style image generation, variations & Cloudinary/S3 storage | 🚧 Phase 5 |
| **Carousel Maker** | `/carousel-maker` | Canva-inspired editable multi-slide canvas & PDF/PNG export | 🚧 Phase 6 |
| **Library, Planner, Analyzer & Brand** | `/library`, `/planner`, `/analyzer`, `/brand-studio`, `/studio-templates` | Content organization, calendar, rubric scoring & brand voice | 🚧 Phase 7 |
| **Billing, Usage & Admin** | `/billing`, `/usage` | Razorpay/Stripe subscriptions, credit ledger & admin controls | 🚧 Phase 8 |

---

## 🎨 Brand & Design System

PostCraft AI uses a clean white creative workspace accented with soft shadows and a Canva-inspired palette defined in [`packages/shared/src/constants.ts`](packages/shared/src/constants.ts):

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Primary Purple** | `#7657E8` | Primary actions, active navigation, brand focus rings |
| **Lavender** | `#A78BFA` | Soft highlights, gradient stops, subtle borders |
| **Coral** | `#FF6B8A` | Creative accents, alerts, destructive warnings |
| **Yellow** | `#FFB84D` | Pricing/badge highlights, planner accents |
| **Mint** | `#29C7AC` | Success states, positive credit deltas, live indicators |
| **Background** | `#F8F7FC` | App canvas background |
| **Ink Text** | `#24213A` | Primary readable typography |

Reusable UI primitives live in [`apps/web/src/components/ui/`](apps/web/src/components/ui/): `Button`, `Card`, `Input`, `Textarea`, `Label`, `Badge`, `Dialog`, `DropdownMenu`, `Tabs`, `Tooltip`, `ToastProvider`, `Skeleton`, `EmptyState`, and `Logo`.

---

## 🛠 Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, React Hook Form, Zod |
| **Backend** | NestJS 10, TypeScript, REST API (`/api/v1`), Swagger (`/api/docs`), Passport JWT, bcryptjs, Helmet, Throttler |
| **Database & Queue** | PostgreSQL 16, Prisma ORM 6, Redis 7, BullMQ |
| **Shared** | `@postcraft/shared` workspace package (Zod schemas, TypeScript DTO contracts, plan & brand constants) |
| **Infrastructure** | Docker Compose (local Postgres & Redis), Vercel (frontend), Render (backend) |

---

## 🏗 Monorepo Architecture

```text
PostCraft-AI/
├── apps/
│   ├── api/                         # NestJS REST API & Prisma ORM
│   │   ├── prisma/
│   │   │   ├── migrations/          # Versioned PostgreSQL migrations
│   │   │   ├── schema.prisma        # 20-model relational schema
│   │   │   └── seed.ts              # Seeds plans (FREE..CREATOR) & starter templates
│   │   ├── src/
│   │   │   ├── auth/                # Register, Login, Logout, JWT Guard, Password Reset
│   │   │   ├── common/              # Exception filter, Transform interceptor, Roles guard
│   │   │   ├── health/              # DB & API health check endpoint
│   │   │   ├── prisma/              # Global PrismaService
│   │   │   ├── users/               # Dynamic dashboard overview, profile & account deletion
│   │   │   ├── app.module.ts
│   │   │   └── main.ts              # Security middleware, CORS, Swagger (/api/docs)
│   │   └── test/
│   └── web/                         # Next.js App Router Frontend
│       └── src/
│           ├── app/
│           │   ├── (dashboard)/     # Protected workspace routes & sidebar shell
│           │   ├── login|register|forgot-password|reset-password/
│           │   ├── features|templates|pricing|about|contact|privacy|terms/
│           │   └── page.tsx         # Public landing page
│           ├── components/          # Design system UI, marketing & dashboard components
│           └── lib/                 # API client & validation tests
├── packages/
│   └── shared/                      # Shared Zod schemas, API types & plan constants
├── docker-compose.yml               # PostgreSQL 16 (5433) + Redis 7 (6380)
├── .env.example                     # Environment variables template
└── package.json                     # npm workspaces & monorepo scripts
```

---

## 🗄 Database Schema Highlights

Defined in [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma) using UUID primary keys, relational foreign keys, indexes, and cascade/restrict policies:

- **Identity & Access**: `User`, `UserProfile`, `AuditLog`, `Notification`
- **Plans & Billing**: `Plan`, `Subscription`, `Payment`, `UsageLog` (transactional credit ledger with `idempotencyKey`)
- **AI & Content Creation**: `AIGeneration`, `Post`, `PostVersion`, `Image`, `Carousel`, `CarouselSlide`
- **Organization & Strategy**: `ContentFolder`, `ContentTag`, `ContentTagLink`, `CalendarEntry`, `BrandProfile`, `Template`

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `>= 20.0.0` (verified on `v24.15.0`)
- **npm** `>= 10.0.0` (verified on `11.12.1`)
- **Docker Desktop** (for local PostgreSQL & Redis)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

> **Note:** Never commit `.env` or expose server-side secrets (`JWT_SECRET`, `DATABASE_URL`, AI API keys, payment secrets) in frontend code.

### 3. Start PostgreSQL & Redis

`docker-compose.yml` maps PostgreSQL to host port `5433` and Redis to `6380` by default to avoid collisions with existing local services on `5432`/`6379`:

```bash
npm run db:up
```

### 4. Generate Prisma Client, Migrate & Seed

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Run Frontend & Backend

```bash
npm run dev
```

- **Web Application**: `http://localhost:3000`
- **Backend REST API**: `http://localhost:4000/api/v1`
- **Swagger OpenAPI Docs**: `http://localhost:4000/api/docs`

---

## 📜 Monorepo Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run Next.js (`:3000`) and NestJS (`:4000`) concurrently |
| `npm run dev:web` | Run only the Next.js frontend |
| `npm run dev:api` | Run only the NestJS API in watch mode |
| `npm run build` | Build `@postcraft/shared`, `@postcraft/api`, and `@postcraft/web` |
| `npm run typecheck` | Run strict `tsc --noEmit` across all 3 workspaces |
| `npm run lint` | Run linting checks across frontend and backend |
| `npm test` | Run NestJS Jest unit tests and frontend validation tests |
| `npm run db:up` | Start PostgreSQL and Redis Docker containers |
| `npm run db:down` | Stop Docker containers |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run Prisma schema migrations |
| `npm run db:seed` | Seed subscription plans (`FREE`, `STARTER`, `PRO`, `CREATOR`) & templates |

---

## 🔌 API Endpoints (`/api/v1`)

Interactive API documentation is served at **`/api/docs`**.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | API & PostgreSQL connectivity health check |
| `POST` | `/api/v1/auth/register` | Public | Register user, assign `FREE` plan & grant 25 welcome credits |
| `POST` | `/api/v1/auth/login` | Public | Authenticate and set `HttpOnly` JWT cookie + token |
| `POST` | `/api/v1/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/v1/auth/me` | JWT | Return current authenticated user summary |
| `POST` | `/api/v1/auth/forgot-password` | Public | Issue password reset token (30-min expiry) |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password with valid token |
| `GET` | `/api/v1/auth/google` | Public | Google OAuth entry point (requires Google OAuth env keys) |
| `GET` | `/api/v1/users/dashboard` | JWT | Dynamic dashboard counts, projects, templates & credit activity |
| `GET` | `/api/v1/users/profile` | JWT | Fetch authenticated user profile |
| `PATCH` | `/api/v1/users/profile` | JWT | Update user profile details |
| `DELETE` | `/api/v1/users/account` | JWT | Permanently delete user account & owned data |

---

## 🔐 Environment Variables Reference

See [`.env.example`](.env.example) for the complete template:

- **Core**: `NODE_ENV`, `FRONTEND_URL`, `API_PORT`, `NEXT_PUBLIC_API_URL`
- **Database & Redis**: `POSTGRES_PORT`, `DATABASE_URL`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- **Auth & Crypto**: `JWT_SECRET`, `JWT_EXPIRES_IN`, `AUTH_SECRET`, `ENCRYPTION_KEY`
- **Google OAuth** *(optional)*: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- **AI Providers** *(Phase 3+)*: `AI_TEXT_PROVIDER`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `AI_IMAGE_PROVIDER`
- **Storage** *(Phase 5+)*: `STORAGE_PROVIDER`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `AWS_S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- **Payments** *(Phase 8+)*: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`

---

## 🛡 Security Practices

- Passwords hashed with **bcryptjs** (12 salt rounds).
- Session tokens issued in **HttpOnly**, `SameSite=Lax` cookies (and `Secure` in production) plus Bearer JWT support.
- Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) to reject unexpected payload fields.
- **Helmet** security headers, restricted CORS origins, and per-route **Throttler** rate limiting.
- Transactional credit accounting & audit logging (`AuditLog`) for sensitive auth and account events.

---

## 🗺 Development Roadmap

- [x] **Phase 1**: Monorepo initialization, Next.js + NestJS + Prisma + PostgreSQL + Redis, Canva-inspired design system, public website, email/password auth, dynamic dashboard & settings.
- [ ] **Phase 2 Completion**: Live Google OAuth callback & transactional email delivery for password resets.
- [ ] **Phase 3**: AI Post Writer (`AIWriterModule`, `PostsModule`), provider abstraction (Gemini/OpenAI), credit deduction/refunds & version history.
- [ ] **Phase 4**: LinkedIn Text Formatter (Unicode styles, counters, accessibility guidance & live preview).
- [ ] **Phase 5**: AI Image Studio (`ImageStudioModule`, BullMQ background jobs, Cloudinary/S3 asset persistence).
- [ ] **Phase 6**: Carousel Maker (structured multi-slide editor, drag-and-drop reorder, undo/redo, PDF/PNG export).
- [ ] **Phase 7**: Content Library, Content Planner, Post Analyzer, Brand Studio & Workspace Templates.
- [ ] **Phase 8**: Subscriptions, Razorpay/Stripe webhook-verified billing, Usage Ledger & Admin Panel.
- [ ] **Phase 9**: Full E2E test suite, security hardening, performance optimization & Vercel/Render deployment.

---

<div align="center">

Built with precision for creators who value clarity and authenticity.

**PostCraft AI** — *Create. Design. Format. Grow.*

</div>
