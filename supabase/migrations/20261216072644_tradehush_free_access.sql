-- Existing clients use "pro" to enable the full journal and its tools.
-- During the free period, it follows the normal signed-in access rules.
create or replace function public.is_pro()
returns boolean
language sql stable security definer
set search_path to public
as $$
  select public.has_access()
$$;

create or replace function public.my_access()
returns json
language plpgsql stable security definer
set search_path to public
as $$
declare
  member public.memberships;
  allowed boolean;
begin
  if auth.uid() is null then
    return json_build_object('signed_in', false);
  end if;
  select * into member from public.memberships where user_id = auth.uid();
  allowed := public.has_access();
  return json_build_object(
    'signed_in', true,
    'is_admin', public.is_admin(),
    'has_access', allowed,
    'pro', allowed,
    'expires_at', null::timestamptz,
    'blocked', coalesce(member.blocked, false),
    'had_access', member.user_id is not null,
    'trial', false,
    'founder', coalesce(member.founder, false)
  );
end
$$;
