begin;

create table public.daily_focus_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  completed boolean not null default false,
  is_travel_task boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index daily_focus_tasks_user_idx
  on public.daily_focus_tasks (user_id, created_at desc);

alter table public.daily_focus_tasks enable row level security;
revoke all on public.daily_focus_tasks from anon, authenticated;
grant select, insert, update, delete on public.daily_focus_tasks to authenticated;

create policy "Select own focus tasks"
  on public.daily_focus_tasks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Insert own focus tasks"
  on public.daily_focus_tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own focus tasks"
  on public.daily_focus_tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Delete own focus tasks"
  on public.daily_focus_tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger update_daily_focus_tasks_timestamp
  before update on public.daily_focus_tasks
  for each row execute function public.touch_profile();

commit;
