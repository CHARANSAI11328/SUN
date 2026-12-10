-- Phase 05: Additive assignment & deadline columns on daily_focus_tasks
begin;

alter table public.daily_focus_tasks
  add column if not exists description text not null default '',
  add column if not exists subject_name text not null default '',
  add column if not exists due_date date,
  add column if not exists status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed')),
  add column if not exists completed_at timestamptz;

commit;
