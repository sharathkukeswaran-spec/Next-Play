create extension if not exists "pgcrypto";

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  status text not null default 'todo'
    constraint tasks_status_check check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority text not null default 'normal'
    constraint tasks_priority_check check (priority in ('low', 'normal', 'high')),
  due_date date,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

create policy "Guests can read their own tasks"
  on public.tasks for select
  using (auth.uid() = user_id);

create policy "Guests can create their own tasks"
  on public.tasks for insert
  with check (auth.uid() = user_id);

create policy "Guests can update their own tasks"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Guests can delete their own tasks"
  on public.tasks for delete
  using (auth.uid() = user_id);
