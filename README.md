# AXIOM

A single-person Next.js dashboard for everyday logs, scheduling and long-term goals. Device mode stores records in this browser. Cloud mode requires a verified email and stores each account’s records in Supabase.

## Start locally

Use a standard Node.js 24 installation and pnpm 11.25.0. On macOS, use the standalone Node runtime if an embedded desktop runtime rejects native SWC or Lightning CSS modules.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open [AXIOM](http://127.0.0.1:3000). Choose **Continue on this device** for a local workspace. Cloud accounts use an email code. Type a goal, dictate it, or select an example. **Make a simple plan** creates a local draft. **Suggest tasks with AI** sends the text to your configured assistant. Edit the target, deadline, daily action and frequency before choosing **Save plan**. In December, the planner defaults to next year. Return through **Goals → New goal**.

- In **Tasks**, type one task per line. **Weekly** lets you select days and reuse a task from the previous week. Each scheduled day has its own checkoff. **Monthly** and **Yearly** add daily tasks from the selected date through the end of that period.
- Tap **Water intake** for 250 ml or **Books** for one page. Use the settings icon to edit the water goal, and the library icon to switch books or see 12 weeks of reading history. Both cards offer undo.
- Open the mountain button next to Search to choose Alpine lake, Northern lights, Ink & marigold or Original dark. This preference stays in the current browser. Select any day in the Daily progress card to open that date.
- Use **Quick add** to log an activity. High priority tasks appear in Top priorities. Use the dashboard date control to review or backfill a day. Today returns to the current date.
- Search with ⌘K or Ctrl+K. Search excludes financial records.
- Create a goal and choose the quantity to track. Click its title to review pace, add a milestone, log manual progress or inspect the records behind the number. **All years** includes upcoming goals, such as 2027 goals created in 2026.
- Use **Calendar** to schedule activities. Drag a recurring event to move one occurrence. Editing its underlying record changes the series. A planned workout or study event can be logged from its tracker.
- In **Diet & Nutrition**, describe a meal or search the local catalogue. The estimate is a draft. Review foods, portions, macros and time before confirming. Local estimates recognize a limited vocabulary and omit unknown ingredients.
- Use **Finance** to set a PIN, manage budgets and export CSV. Name a budget Overall or match a transaction category. Subscriptions are forecasts, separate from posted expenses. Set the display currency before logging transactions. Changing it does not convert existing amounts.
- **Settings** exports a full JSON backup and restores validated backups after confirmation. Deleted records can be restored in groups. A backup contains financial data, deleted records and photos. Keep it private.

## Authenticated Supabase mode

1. Create a dedicated Supabase project with email authentication and **Confirm email** enabled. In Authentication → Email Templates, include the numeric code `{{ .Token }}` in **Confirm signup** and **Magic Link**. Configure outbound SMTP for your users. In its SQL editor apply [001_workspace.sql](supabase/migrations/001_workspace.sql), then [002_photos.sql](supabase/migrations/002_photos.sql), once each. The second migration requires Supabase Storage.
2. Copy [.env.example](.env.example) to `.env.local`. Set both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project URL and client publishable or anon key. Never use a service-role key in this project.
3. Add your local and deployment origins in Auth URL configuration. Restart the application, create your account and complete email verification. For a private trial, close public signups after account creation and restrict deployment access.
4. Authenticated accounts have separate cloud workspaces. Existing device data stays in its original browser. Restore a previously exported JSON backup through Settings to import it.

The tables have owner-scoped row-level security. The save function runs with caller privileges and raises an error on a stale revision. Reload before editing in a second tab. Photos up to 3 MB are stored in the private progress-photos bucket in immutable per-user paths. Edits create database history. Soft deletion, history and superseded photos are retained for recovery. Permanent removal requires purging historical rows and media in the project. The finance PIN locks the interface. It does not encrypt data or replace account security. Device mode is for a trusted browser profile.

## Optional assistant

Cloud AI requires authenticated Supabase mode. Set the server-only `GEMINI_API_KEY` to use Gemini. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. In Vercel, add the key as a production Secret. Alternatively, set `AI_API_KEY` and set `AI_BASE_URL` to a trusted OpenAI-compatible API root and `AI_MODEL` to a model supporting chat completions with JSON output. The example defaults are in [.env.example](.env.example). Never prefix provider credentials with NEXT_PUBLIC. Use provider-side spending limits before enabling access.

**Dictate** listens until you stop it or pause for about ten seconds. In signed-in workspaces, Cloud AI sends the recording to the configured Gemini or OpenAI-compatible service for transcription. For a compatible provider, set `AI_TRANSCRIPTION_MODEL` if it uses a different model than `gpt-4o-transcribe`. Select Browser to skip the AXIOM audio upload. Browser speech recognition supplies a live preview and fallback where supported and may process audio remotely. Review the text before submitting. The local planner accepts up to eight short goals, one per line.

### Daily planning

On the Today dashboard, open **Plan my day**, type or dictate, then preview and edit the schedule. Fixed events and locked times stay in place. **Undo plan** is available for the last approval while this dashboard stays open, provided the affected records have not changed. The morning briefing uses the workspace time zone and a per-account browser marker, also synced at the next save.

- **Settings → Planning, personalization & reminders** sets planning hours, meal breaks, travel and quiet hours. Save preferences after editing or clearing learned patterns. Notifications require an open app and browser permission.
- **Calendar → Weekly timetable** accepts manual entries and AI extraction from images or PDFs up to 3 MB. PDFs require Gemini. Preview sends the selected file to the configured provider. Confirm the extracted dates, holidays and times. Select a date to change a single class.
- **Diet & Nutrition** calculates portions locally. AI meal selection shares food preferences and remaining totals. Prices are indicative Indian rupee estimates. Ingredient filters cannot verify allergens or preparation methods.
- **Manage LeetCode → Practice history & spaced revision** tracks self-rated attempts separately from solves. Manual logs and opt-in GitHub solution imports rely on your confirmation that the repository contains accepted work. They do not check private judge results.
- **Evening review** sends summary counts only when you request an AI reflection. Journal text and spending are excluded. Scheduled tasks are separate from completed tracker logs.

Daily AI planning sends the transcript, calendar and task titles, goals and opt-in activity patterns. Disable AI planning for local English rules. Voice transcription has its own provider selector. If a signed-in tab goes offline, leave it open until saving finishes after reconnecting. Pending changes are in memory only.

### Optional Notion import

**Import from Notion** accepts Markdown and text exports in both modes. To enable direct page import for the owner of this single-person deployment, create a read-only [Notion connection](https://developers.notion.com/guides/notion-api/quick-start), share the goals page with it, and set two server variables in Vercel or .env.local.

- `NOTION_API_KEY` holds the internal connection secret.
- `NOTION_USER_ID` holds the owner's **Supabase Auth user UUID**. Other signed-in users cannot use this connection.

Restart or redeploy after changing the environment. Choose **Import from Notion → Read page** to load up to 6,000 characters from [Notion’s page Markdown endpoint](https://developers.notion.com/reference/retrieve-page-markdown). Review the text before requesting a plan. Import is a snapshot. AXIOM does not write to Notion or keep pages synced.

### Assistant data

Local mode parses basic water, study, workout and known food entries, generates a weekday study draft and summarizes logged data. The assistant chat cloud toggle is off initially. Online requests send the typed message, selected progress totals and relevant task, habit and goal titles to the configured provider. The dashboard insight action sends totals only. No financial records, journal text or photos are included automatically. Avoid typing sensitive information into prompts. Proposals open editable forms and require manual save. The server route cannot write to the workspace.

The food catalogue uses rounded estimates and simple portion models based on [USDA FoodData Central](https://fdc.nal.usda.gov/) and [Amul High Protein Paneer](https://shop.amul.com/en/product/amul-high-protein-paneer-400-g-or-pack-of-24). The paneer example uses the high-protein product with carbohydrate estimated by energy difference. A roti is modeled as 30 g of whole wheat flour without oil. Use packaging or your own recipe when available. Model estimates are marked unverified.

## Progress rules

- Local date keys keep historical entries on their original calendar day. Audit timestamps use UTC. Weeks start Monday. The three-month view includes the selected calendar month and two preceding months. Yearly covers January through December of the selected year.
- Daily progress shows completed tasks and habits over scheduled occurrences. Water and nutrition targets appear separately when logged. Period and analytics scores combine due tasks, habit occurrences and configured daily nutrition or hydration targets with recorded measurements. A blank means no applicable data. A scheduled, unchecked item counts as incomplete. Heatmaps count days with recorded activity.
- Automatic goal progress counts each matching record once within the goal dates, up to the selected day. Manual goals include descendant manual updates. Milestone goals count completed direct children. Training volume sums sets × repetitions × kilograms for each exercise.
- Required weekly pace is remaining quantity divided by remaining calendar weeks. Schedule status and projections use available days, excluding holidays and, for fitness, rest days. Projections extrapolate observed pace. No automatic catch-up workouts or nutrition targets are scheduled.
- Leaderboard is a private self-view. Its normalized metrics are active days divided by elapsed days and the arithmetic mean of annual goal completion. Multiplayer, invitations and sharing are disabled. The reserved social tables have no user grants or access policies.

## Build, test and deploy

```sh
pnpm check
pnpm test
pnpm build
# Isolated browser tests use a local server with mocked Supabase requests
NEXT_PUBLIC_SUPABASE_URL=https://axiom-test.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=mock-test-key pnpm dev --hostname 127.0.0.1
# In a second terminal with Google Chrome installed
pnpm e2e
```

The unit suite uses PGlite, an embedded PostgreSQL engine, with test auth and storage schemas and two simulated users. It checks the actual migrations, owner isolation, anonymous denial, revision conflicts, photo paths, calculation rules and assistant request validation. Browser tests use isolated Chrome profiles against a test server at 127.0.0.1 on port 3000, configurable via TEST_URL. Do not aim tests at an account with personal data.

For Vercel, import this directory as a Next.js project. Use Node.js 24, the checked-in pnpm lockfile, the default install command and `pnpm build`. Set environment variables in the intended deployment environments, apply the migrations, configure Auth redirect URLs and redeploy after changing public values. Supabase configuration is required for cloud sign-in. This release does not retain unsaved cloud edits across reloads.

Production includes an install manifest, icons and an artwork-only service worker. Use the browser installation menu over HTTPS or localhost. Network access is needed to load the app. Browser reminders run while the app is open with notification permission. Focus and rest timers retain their state in the current tab.

## Code map

- [Implementation plan](PLAN.md) and [original artwork prompts](docs/artwork.md)
- [Application and persistence orchestration](app/page.tsx), [server assistant](app/api/assistant/route.ts)
- [Feature components](components/), [UI primitives](components/ui/index.tsx), [styles](app/globals.css), [planner themes](app/planner.css)
- [Schemas](lib/model.ts), [calendar utilities](lib/dates.ts), [progress calculations](lib/engine.ts), [storage](lib/storage.ts)
- [SQL migrations](supabase/migrations/) and [tests](tests/)

[Desktop preview](docs/desktop.png) · [Mobile preview](docs/mobile.png)
