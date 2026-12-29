# ScholarX Architecture & Expo Android Readiness

ScholarX is structured so the **business logic, domain models, engines, and backend contracts** are decoupled from the web DOM and ready to be shared with a dedicated **React Native + Expo** Android application.

## Layer Separation

```
src/
├── shared/                  # 100% pure TypeScript — zero DOM/window imports
│   ├── types.ts             # All 10 database entity models + DTOs
│   ├── constants.ts         # Boards, classes, exam goals, optional templates
│   ├── dateUtils.ts         # Timezone-safe YYYY-MM-DD & duration formatters
│   ├── validation.ts        # Form & domain validators
│   ├── repository.ts        # AuthService & ScholarXRepository interfaces
│   └── engines/
│       ├── syllabusEngine.ts
│       ├── backlogEngine.ts
│       ├── recommendationEngine.ts
│       ├── consistencyEngine.ts
│       └── analyticsEngine.ts
├── lib/                     # Platform adapters (Web / Supabase)
│   ├── supabase.ts
│   ├── supabaseRepository.ts
│   ├── localRepository.ts
│   └── backend.ts
├── context/                 # React state providers (AppContext, ThemeContext)
├── components/              # Reusable UI & layout primitives
└── pages/                   # Responsive web screens
```

## Database Schema (PostgreSQL + RLS)

Defined in `supabase/migrations/001_initial_schema.sql`:

1. `profiles` — student identity, board, class, exam goal, daily study budget
2. `user_preferences` — theme, backlog pause/cap, focus duration, weekly target, notifications
3. `subjects` — custom user subjects
4. `chapters` — 4-pillar progress, status, priority, exam weightage, prerequisites
5. `topics` — granular topic checklists under chapters
6. `study_tasks` — planner tasks preserving `original_date`, `reschedule_count`, `in_backlog`, `backlog_recovered`
7. `focus_sessions` — actual elapsed focus time excluding pauses
8. `revision_tasks` — flexible interval queue with confidence tracking
9. `study_activity` — daily aggregated consistency calendar metrics
10. `test_results` — student-entered scores and accuracy metrics

All 10 tables enforce strict Row Level Security (`auth.uid() = user_id` / `auth.uid() = id`), preventing any student from reading or mutating another student's data.

## Sharing Core Logic with React Native + Expo

When starting the Android app (e.g. in a monorepo with `apps/web`, `apps/mobile`, and `packages/shared`):

1. Move `src/shared/` into `packages/shared/`.
2. In `apps/mobile`, create a Supabase client configured with `@react-native-async-storage/async-storage` for session persistence.
3. Reuse `supabaseRepository` patterns, all 5 engines, `types.ts`, `validation.ts`, and `dateUtils.ts` unchanged.
4. Build native Android screens (React Navigation + Expo notifications + foreground focus timer service) on top of the exact same backend tables and RLS policies.
