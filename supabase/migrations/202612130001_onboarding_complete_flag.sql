begin;

create or replace function public.complete_light_onboarding()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sp public.student_profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_sp from public.student_profiles where user_id = v_uid;
  if not found or char_length(trim(v_sp.preferred_name)) = 0 then
    raise exception 'Preferred name must be saved before completing onboarding';
  end if;

  insert into public.onboarding_progress (
    user_id,
    current_step,
    status,
    completed_at
  )
  values (
    v_uid,
    8,
    'completed',
    now()
  )
  on conflict (user_id) do update
  set current_step = 8,
      status = 'completed',
      completed_at = coalesce(public.onboarding_progress.completed_at, now());

  update public.profiles
  set onboarding_completed = true
  where id = v_uid;

  return true;
end;
$$;

revoke all on function public.complete_light_onboarding() from public;
grant execute on function public.complete_light_onboarding() to authenticated;

commit;
