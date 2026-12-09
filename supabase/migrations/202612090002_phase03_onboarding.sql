begin;

create table public.student_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_name text not null default '' check (char_length(preferred_name) <= 80),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'te')),
  avatar_storage_path text check (
    avatar_storage_path is null or (
      char_length(avatar_storage_path) <= 255
      and avatar_storage_path ~ '^[0-9a-fA-F-]+/[0-9a-fA-F-]+\.(jpg|png|webp)$'
    )
  ),
  institution_name text not null default '' check (char_length(institution_name) <= 160),
  degree text not null default '' check (char_length(degree) <= 100),
  department text not null default '' check (char_length(department) <= 120),
  academic_year text not null default '' check (char_length(academic_year) <= 40),
  semester text not null default '' check (char_length(semester) <= 40),
  section text not null default '' check (char_length(section) <= 30),
  timezone text not null default 'UTC' check (char_length(trim(timezone)) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.daily_routines (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  wake_up_time time not null,
  bedtime time not null,
  college_start_time time not null,
  college_end_time time not null,
  breakfast_time time,
  lunch_time time,
  dinner_time time,
  after_college_rest_minutes integer not null default 30 check (after_college_rest_minutes between 0 and 360),
  working_days smallint[] not null check (
    cardinality(working_days) >= 1
    and working_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  ),
  day_specific_overrides jsonb not null default '{}'::jsonb check (jsonb_typeof(day_specific_overrides) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.commute_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  travel_method text not null check (
    travel_method in ('college_bus', 'public_bus', 'train', 'car', 'walking', 'other', 'none')
  ),
  morning_departure time,
  morning_arrival time,
  evening_departure time,
  evening_arrival time,
  learning_preferences text[] not null default '{}'::text[] check (
    learning_preferences <@ array[
      'audio_lessons',
      'short_notes',
      'flashcards',
      'quick_quizzes',
      'rest_relaxation',
      'no_learning'
    ]::text[]
    and (
      not ('no_learning' = any(learning_preferences))
      or cardinality(learning_preferences) = 1
    )
  ),
  day_specific_overrides jsonb not null default '{}'::jsonb check (jsonb_typeof(day_specific_overrides) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint commute_timings_required_when_active check (
    travel_method = 'none'
    or (
      morning_departure is not null
      and morning_arrival is not null
      and evening_departure is not null
      and evening_arrival is not null
    )
  )
);

create table public.study_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  daily_study_target_minutes integer not null check (daily_study_target_minutes between 15 and 720),
  session_duration_minutes integer not null check (session_duration_minutes between 10 and 180),
  break_duration_minutes integer not null check (break_duration_minutes between 5 and 60),
  preferred_study_time text not null check (
    preferred_study_time in ('early_morning', 'morning', 'afternoon', 'evening', 'night', 'flexible')
  ),
  learning_methods text[] not null check (
    cardinality(learning_methods) >= 1
    and learning_methods <@ array[
      'reading_notes',
      'audio_learning',
      'video_learning',
      'practice_questions',
      'flashcards',
      'written_revision'
    ]::text[]
  ),
  academic_priorities text[] not null check (
    cardinality(academic_priorities) >= 1
    and academic_priorities <@ array[
      'daily_revision',
      'upcoming_exams',
      'assignments',
      'backlog_clearance',
      'skill_building',
      'balanced'
    ]::text[]
  ),
  weekend_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(weekend_preferences) = 'object'),
  energy_based_planning_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (
    category in (
      'morning_greeting',
      'daily_timetable',
      'travel_learning',
      'meal_reminder',
      'hydration_reminder',
      'assignment_deadline',
      'exam_reminder',
      'evening_study',
      'rest_reminder',
      'goodnight_message',
      'personalized_letters'
    )
  ),
  enabled boolean not null default false,
  preferred_time time,
  applicable_days smallint[] not null default array[1, 2, 3, 4, 5, 6, 7]::smallint[] check (
    applicable_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  ),
  scheduling_preference text not null default 'standard' check (
    scheduling_preference in ('standard', 'before_event', 'gentle_window', 'exam_countdown')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category)
);

create index notification_preferences_user_idx
  on public.notification_preferences (user_id);

create table public.notification_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  globally_enabled boolean not null default true,
  quiet_hours_enabled boolean not null default true,
  quiet_hours_start time not null default '22:30',
  quiet_hours_end time not null default '06:00',
  timezone text not null default 'UTC' check (char_length(trim(timezone)) between 1 and 64),
  frequency_preferences text not null default 'balanced' check (
    frequency_preferences in ('minimal', 'balanced', 'frequent')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.onboarding_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_step smallint not null default 1 check (current_step between 1 and 8),
  completed_steps smallint[] not null default '{}'::smallint[] check (
    completed_steps <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  ),
  timetable_setup_preference text check (
    timetable_setup_preference is null
    or timetable_setup_preference in ('image_upload', 'manual_entry', 'setup_later')
  ),
  has_timetable_image boolean not null default false,
  status text not null default 'not_started' check (
    status in ('not_started', 'in_progress', 'completed')
  ),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Enable RLS and lock down grants across all Phase 03 tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'student_profiles',
    'daily_routines',
    'commute_preferences',
    'study_preferences',
    'notification_preferences',
    'notification_settings',
    'onboarding_progress'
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

create trigger update_student_profiles_timestamp
  before update on public.student_profiles
  for each row execute function public.touch_profile();

create trigger update_daily_routines_timestamp
  before update on public.daily_routines
  for each row execute function public.touch_profile();

create trigger update_commute_preferences_timestamp
  before update on public.commute_preferences
  for each row execute function public.touch_profile();

create trigger update_study_preferences_timestamp
  before update on public.study_preferences
  for each row execute function public.touch_profile();

create trigger update_notification_preferences_timestamp
  before update on public.notification_preferences
  for each row execute function public.touch_profile();

create trigger update_notification_settings_timestamp
  before update on public.notification_settings
  for each row execute function public.touch_profile();

create trigger update_onboarding_progress_timestamp
  before update on public.onboarding_progress
  for each row execute function public.touch_profile();

-- Private storage bucket for optional student profile photographs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy "Read own avatar object"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Insert own avatar object"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Update own avatar object"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Delete own avatar object"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Atomic completion function: verifies all 7 onboarding areas exist and are valid before marking profile complete
create or replace function public.complete_student_onboarding()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sp public.student_profiles%rowtype;
  v_dr public.daily_routines%rowtype;
  v_cp public.commute_preferences%rowtype;
  v_st public.study_preferences%rowtype;
  v_ns public.notification_settings%rowtype;
  v_op public.onboarding_progress%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_sp from public.student_profiles where user_id = v_uid;
  if not found
     or char_length(trim(v_sp.preferred_name)) = 0
     or char_length(trim(v_sp.institution_name)) = 0
     or char_length(trim(v_sp.degree)) = 0
     or char_length(trim(v_sp.department)) = 0
     or char_length(trim(v_sp.academic_year)) = 0
     or char_length(trim(v_sp.semester)) = 0 then
    raise exception 'Personal and academic information must be saved before finishing setup';
  end if;

  select * into v_dr from public.daily_routines where user_id = v_uid;
  if not found or cardinality(v_dr.working_days) = 0 then
    raise exception 'Daily routine must be saved before finishing setup';
  end if;

  select * into v_cp from public.commute_preferences where user_id = v_uid;
  if not found then
    raise exception 'Travel routine must be saved before finishing setup';
  end if;

  select * into v_st from public.study_preferences where user_id = v_uid;
  if not found then
    raise exception 'Study preferences must be saved before finishing setup';
  end if;

  select * into v_ns from public.notification_settings where user_id = v_uid;
  if not found then
    raise exception 'Notification settings must be saved before finishing setup';
  end if;

  select * into v_op from public.onboarding_progress where user_id = v_uid;
  if not found or v_op.timetable_setup_preference is null then
    raise exception 'Timetable setup preference must be saved before finishing setup';
  end if;

  update public.onboarding_progress
  set current_step = 8,
      completed_steps = array[1, 2, 3, 4, 5, 6, 7]::smallint[],
      status = 'completed',
      completed_at = coalesce(completed_at, now())
  where user_id = v_uid;

  update public.profiles
  set onboarding_completed = true
  where id = v_uid;

  return true;
end;
$$;

revoke all on function public.complete_student_onboarding() from public;
grant execute on function public.complete_student_onboarding() to authenticated;

commit;
