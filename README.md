# NextPlay Task Board

A polished, full-stack Kanban task board built for the Next Play Games software development assessment. The app lets a guest create and manage tasks across To Do, In Progress, In Review, and Done columns, while Supabase stores tasks securely and keeps each guest user's board private.

## AI-assisted development

I used AI as a development assistant to accelerate scaffolding, suggest implementation patterns, draft the Supabase schema and documentation, and troubleshoot build issues. I reviewed, tested, and adjusted the implementation, including the board interactions, RLS setup, and configuration. AI supported the development process, but it did not replace my own technical decisions or responsibility for the final product.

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
