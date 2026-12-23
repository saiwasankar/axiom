# AXIOM • Implementation plan

1. Build a responsive Next.js shell, first-run setup, quick capture and editable dashboard. Use typed activity records and a shared date engine. Start with an empty, persistent device workspace. Enable authenticated Supabase workspaces when configured. Implement tasks, habits, workouts, meals, hydration, sleep, journal and study.
2. Project the same records onto a calendar, charts and a goal tree. Count distinct activities by local calendar day, respect rest days and holidays, and recalculate when records change. Isolate finance from global results, assistant and dashboard totals.
3. Add a server-only assistant with validated, reviewable proposals. Provide local command parsing and nutrition estimates when offline or unconfigured.
4. Add backup, restore, notifications and install support. Keep actual multiplayer disabled during the private trial. Test domain logic, two-user database permissions, production build and key browser flows.

## Proposed PostgreSQL schema

- auth.users owns profiles (user_id PK, preferences jsonb, updated_at) including timezone, dashboard layout, schedules, reminder options and targets.
- records (user_id, id UUID composite PK, kind, day date, payload jsonb, updated_at). Index by owner, kind and day. The typed payload stores time, title, optional recurrence, linked IDs and measurements. Kinds include goals with parent and deadline, tasks, habits, completions, exceptions, workouts with exercise sets, measurements, water, food, sessions, subjects, academic items, sleep, events and reflections. Carry a local activity day and UTC audit timestamps. Calendar views derive from these rows. Soft delete and revision history support retrieval.
- finance_records follows the same owner key for transactions, subscriptions, budgets and savings. Keep progress photos in private owner-prefixed storage.
- Future group, membership and challenge tables keep invitations and opted-in scores separate from private data. Deny access by default. Apply row-level security to every user table.

## Proposed structure

- app/ Next.js routes, metadata, styles, API
- components/ reusable UI, dashboard, capture forms, feature views
- lib/ schemas, calculations, dates, data access, assistant logic
- supabase/ migrations and access tests
- tests/ deterministic unit and browser checks
- public/ artwork and install assets
