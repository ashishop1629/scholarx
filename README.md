# ScholarX

**Study smarter. Stay consistent. Move forward.**

ScholarX is a student productivity and academic management platform designed for CBSE & state board students (Classes 11–12), JEE aspirants, and NEET aspirants. Its core USP is the **Backlog Recovery + Consistency Engine** — helping students catch up from missed study days without overwhelming schedules or punishing streak resets.

## Tech Stack

- **Web App:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Vite
- **Backend / Database:** Supabase (PostgreSQL, Authentication, Row Level Security)
- **Shared Core (Android-ready):** `src/shared/` contains pure TypeScript models, validators, date helpers, repository contracts, and all 5 academic engines — zero DOM dependencies so a future **React Native + Expo** Android app can import them directly.

## Implemented Features (Phase 1 + Phase 2)

- **Authentication & Security:** Email/password signup & login, Google OAuth wiring, forgot/reset password, password updates, protected routes, strict RLS schema, per-user data isolation, JSON data export, and account deletion.
- **Main Dashboard:** Personalized greeting, KPIs, **"What should I study next?"** recommendation engine, today's tasks, syllabus progress, backlog status, upcoming revisions, recent focus sessions, weekly activity chart, and quick-start focus button.
- **Syllabus Manager:** Board & class selection, custom subjects & chapters, optional starter templates (CBSE Class 12 PCM / PCB — user-triggered only), chapter statuses (`Not Started`, `Learning`, `Practice Pending`, `Revision Due`, `Completed`), 4-pillar progress (`Lectures`, `Notes`, `Practice`, `Revision`), prerequisites, and topic checklists.
- **Smart Study Planner:** Daily & weekly views, full task CRUD, status tracking (`Pending`, `In Progress`, `Completed`, `Missed`, `Rescheduled`), preserved original task history, manual rescheduling, and backlog routing.
- **Backlog Recovery Centre (Core USP):** Subject-wise & high-priority backlog breakdown, daily capacity guardrail, automatic splitting of large sessions (> 60m), prerequisite awareness, pause/resume recovery toggle, calm multi-day pacing, and one-click Apply to Planner.
- **Focus Room & Tracking:** Countdown & stopwatch modes, accurate pause-excluded elapsed time, persistent active timer across pages, session notes, subject-wise focus chart, and full session history.
- **Consistency Centre:** Non-punishing active study day tracking, weekly rhythm progress bar, 12-week activity calendar heatmap, and recent active days timeline.
- **Revision Centre:** Custom revision intervals, revision queue, mark `Understood` or `Needs Practice`, auto-schedule next round, and reschedule missed revisions.
- **Analytics & Performance:** Real-data Recharts visualizations for 14-day study time, planned vs completed tasks, subject distribution, chapter status breakdown, and student-entered test scores & accuracy tracking.
- **Profile & Settings:** Academic profile, daily available study hours, 3-state theme (System / Light / Dark), notifications, backend status, password management, data export, and account deletion.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Connecting Supabase (Cloud Sync, Google OAuth, Cross-Device)

1. Create a Supabase project at https://supabase.com.
2. Open the **SQL Editor** and run `supabase/migrations/001_initial_schema.sql` (creates all 10 tables, foreign keys, indexes, checks, triggers, account deletion RPC, and strict RLS policies).
3. Copy `.env.example` to `.env` and fill in your public keys:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

> **Note:** Never place your Supabase `service_role` key in frontend code.

When `.env` is not configured, ScholarX runs transparently in **Local Preview Mode** (badged in the UI) using browser `localStorage` with the exact same `AuthService` and `ScholarXRepository` contracts and zero fake sample data.

## Future Roadmap

- **Phase 3:** AI Study Assistant, smart revision suggestions, flashcards, notes & PDF Library (Supabase Storage).
- **Android App:** React Native + Expo client importing `src/shared/` directly. See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).
