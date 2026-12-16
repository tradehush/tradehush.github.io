create schema if not exists tradehush_private;

create table tradehush_private.intro_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  shown_at timestamptz not null default now()
);

alter table tradehush_private.intro_seen enable row level security;

create function public.claim_tradehush_intro()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or not public.has_access() then
    return false;
  end if;

  insert into tradehush_private.intro_seen (user_id)
  select u.id from auth.users as u
  join public.profiles as p on p.id = u.id
  where u.id = account_id
    and u.created_at >= timestamptz '2026-12-16 11:17:59+00'
  on conflict (user_id) do nothing;
  return found;
end;
$$;

revoke all on function public.claim_tradehush_intro() from public, anon, authenticated;
grant execute on function public.claim_tradehush_intro() to authenticated;
