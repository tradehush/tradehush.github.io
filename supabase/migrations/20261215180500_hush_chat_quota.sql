create table if not exists public.hush_chat_quota (
  day date not null,
  scope text not null,
  calls integer not null check (calls >= 0),
  primary key (day, scope)
);

alter table public.hush_chat_quota enable row level security;
revoke all on table public.hush_chat_quota from public, anon, authenticated;

create or replace function public.hush_take_chat_quota(account uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'UTC')::date;
  total integer;
  personal integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(214702251, 22);
  select calls into total from public.hush_chat_quota where day = today and scope = 'all';
  select calls into personal from public.hush_chat_quota where day = today and scope = account::text;
  if coalesce(total, 0) >= 90 or coalesce(personal, 0) >= 12 then
    return false;
  end if;
  insert into public.hush_chat_quota (day, scope, calls)
  values (today, 'all', 1), (today, account::text, 1)
  on conflict (day, scope) do update set calls = public.hush_chat_quota.calls + 1;
  delete from public.hush_chat_quota where day < today - 2;
  return true;
end;
$$;
revoke all on function public.hush_take_chat_quota(uuid) from public, anon, authenticated;
grant execute on function public.hush_take_chat_quota(uuid) to service_role;
