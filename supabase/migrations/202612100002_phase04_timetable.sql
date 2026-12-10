begin;

create table public.timetable_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  academic_year text not null default '' check (char_length(academic_year) <= 40),
  semester text not null default '' check (char_length(semester) <= 40),
  title text not null check (char_length(trim(title)) between 1 and 120),
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  effective_from date,
  effective_until date,
  source_type text not null check (source_type in ('manual', 'image')),
  source_image_path text check (source_image_path is null or char_length(source_image_path) <= 255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_until is null or effective_from is null or effective_until >= effective_from)
);

create unique index timetable_versions_one_active_idx
  on public.timetable_versions (user_id)
  where status = 'active';

create index timetable_versions_user_idx
  on public.timetable_versions (user_id, updated_at desc);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  subject_code text not null default '' check (char_length(subject_code) <= 30),
  faculty_name text not null default '' check (char_length(faculty_name) <= 100),
  color text not null default 'lavender' check (color in ('lavender', 'sage', 'blush', 'sunshine')),
  academic_year text not null default '' check (char_length(academic_year) <= 40),
  semester text not null default '' check (char_length(semester) <= 40),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index subjects_unique_active_idx
  on public.subjects (user_id, lower(trim(name)), lower(trim(subject_code)), academic_year, semester)
  where archived_at is null;

create table public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  timetable_version_id uuid not null references public.timetable_versions(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  weekday smallint not null check (weekday between 1 and 7),
  period_number integer check (period_number is null or period_number >= 1),
  start_time time not null,
  end_time time not null,
  faculty_name text not null default '' check (char_length(faculty_name) <= 100),
  room text not null default '' check (char_length(room) <= 60),
  session_type text not null check (
    session_type in ('lecture', 'laboratory', 'tutorial', 'seminar', 'break', 'free', 'other')
  ),
  notes text not null default '' check (char_length(notes) <= 500),
  verification_status text not null default 'confirmed' check (
    verification_status in ('ocr_extracted', 'needs_review', 'confirmed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index timetable_entries_version_day_idx
  on public.timetable_entries (timetable_version_id, weekday, start_time);

create table public.timetable_extraction_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  timetable_version_id uuid references public.timetable_versions(id) on delete set null,
  image_path text not null check (char_length(image_path) between 1 and 255),
  processing_status text not null check (
    processing_status in ('uploaded', 'running', 'completed', 'failed', 'cancelled', 'timed_out')
  ),
  ocr_provider text not null default 'tesseract.js-worker',
  extracted_text text not null default '',
  structured_result jsonb,
  error_details text not null default '',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index timetable_extraction_jobs_user_idx
  on public.timetable_extraction_jobs (user_id, created_at desc);

create table public.timetable_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  timetable_version_id uuid not null references public.timetable_versions(id) on delete cascade,
  exception_date date not null,
  exception_type text not null check (exception_type in ('holiday', 'cancellation', 'replacement')),
  affected_entry_id uuid references public.timetable_entries(id) on delete cascade,
  replacement_details jsonb,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index timetable_exceptions_version_date_idx
  on public.timetable_exceptions (timetable_version_id, exception_date);

-- Ownership integrity triggers to prevent cross-account FK references
create function public.verify_timetable_entry_ownership()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.timetable_versions
    where id = new.timetable_version_id and user_id = new.user_id
  ) then
    raise exception 'Timetable version does not belong to user';
  end if;
  if new.subject_id is not null and not exists (
    select 1 from public.subjects
    where id = new.subject_id and user_id = new.user_id
  ) then
    raise exception 'Subject does not belong to user';
  end if;
  return new;
end;
$$;

create trigger check_timetable_entry_ownership
  before insert or update on public.timetable_entries
  for each row execute function public.verify_timetable_entry_ownership();

create function public.verify_timetable_exception_ownership()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.timetable_versions
    where id = new.timetable_version_id and user_id = new.user_id
  ) then
    raise exception 'Timetable version does not belong to user';
  end if;
  if new.affected_entry_id is not null and not exists (
    select 1 from public.timetable_entries
    where id = new.affected_entry_id
      and timetable_version_id = new.timetable_version_id
      and user_id = new.user_id
  ) then
    raise exception 'Affected entry does not belong to timetable version';
  end if;
  return new;
end;
$$;

create trigger check_timetable_exception_ownership
  before insert or update on public.timetable_exceptions
  for each row execute function public.verify_timetable_exception_ownership();

-- Enable RLS and lock down grants
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'timetable_versions',
    'subjects',
    'timetable_entries',
    'timetable_extraction_jobs',
    'timetable_exceptions'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on public.%I from anon, authenticated', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format(
      'create policy "Select own rows" on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl
    );
    execute format(
      'create policy "Insert own rows" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl
    );
    execute format(
      'create policy "Update own rows" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl
    );
    execute format(
      'create policy "Delete own rows" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl
    );
  end loop;
end $$;

create trigger update_timetable_versions_timestamp
  before update on public.timetable_versions
  for each row execute function public.touch_profile();

create trigger update_subjects_timestamp
  before update on public.subjects
  for each row execute function public.touch_profile();

create trigger update_timetable_entries_timestamp
  before update on public.timetable_entries
  for each row execute function public.touch_profile();

create trigger update_timetable_exceptions_timestamp
  before update on public.timetable_exceptions
  for each row execute function public.touch_profile();

-- Private storage bucket for uploaded timetable photographs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'timetables',
  'timetables',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy "Read own timetable image"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'timetables'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Insert own timetable image"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'timetables'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Update own timetable image"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'timetables'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'timetables'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Delete own timetable image"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'timetables'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Atomic timetable activation RPC
create or replace function public.activate_timetable_version(
  p_version_id uuid,
  p_effective_from date default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.timetable_versions
    where id = p_version_id and user_id = v_uid
  ) then
    raise exception 'Timetable version not found';
  end if;

  select count(*) into v_count
  from public.timetable_entries
  where timetable_version_id = p_version_id and user_id = v_uid;

  if v_count = 0 then
    raise exception 'Timetable version must contain at least one session before activation';
  end if;

  update public.timetable_versions
  set status = 'archived',
      effective_until = coalesce(effective_until, current_date)
  where user_id = v_uid
    and status = 'active'
    and id <> p_version_id;

  update public.timetable_versions
  set status = 'active',
      effective_from = coalesce(p_effective_from, effective_from, current_date),
      effective_until = null
  where id = p_version_id and user_id = v_uid;

  return true;
end;
$$;

revoke all on function public.activate_timetable_version(uuid, date) from public;
grant execute on function public.activate_timetable_version(uuid, date) to authenticated;

commit;
