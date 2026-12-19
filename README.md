# NextPlay Task Board

A polished Supabase-backed Kanban board for the Next Play Games software development assessment.

## Features

- Four-column Kanban board with drag-and-drop status changes
- Anonymous guest sessions with per-user task isolation
- Create, edit, delete, search, and priority-filter tasks
- Priority markers, due-date indicators, and board summary stats
- Loading, demo, and error states
- Responsive desktop and mobile layouts

## Supabase setup

1. Create a project at https://supabase.com.
2. Enable Anonymous sign-ins under Authentication > Providers.
3. Run the contents of `supabase.sql` in the Supabase SQL Editor.
4. Copy `.env.example` to `.env.local`.
5. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
6. Restart the development server.

Only the public anon key belongs in the frontend. Never commit a Supabase service-role key.

## Run locally

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
```
