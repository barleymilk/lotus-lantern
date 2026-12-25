-- Only the count and completion date are part of the public sky.
alter table public.lanterns
  add column lights integer not null default 0 check (lights >= 0),
  add column fulfilled_at timestamptz;

create table lotus_private.wish_lights (
  actor uuid not null references auth.users(id) on delete cascade,
  lantern_id bigint not null references public.lanterns(id) on delete cascade,
  primary key (actor, lantern_id)
);
revoke all on lotus_private.wish_lights from public, anon, authenticated;

create function lotus_private.wish_action(p_id bigint, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  item public.lanterns%rowtype;
  own boolean;
begin
  if viewer is null then raise insufficient_privilege; end if;
  select * into strict item from public.lanterns where id=p_id for update;
  own := exists(select 1 from lotus_private.owners where lantern_id=p_id and owner_id=viewer);
  if p_action='support' and not own and item.fulfilled_at is null then
    insert into lotus_private.wish_lights values(viewer,p_id) on conflict do nothing;
    if found then
      update public.lanterns set lights=lights+1 where id=p_id returning * into item;
    end if;
  elsif p_action='fulfill' and own then
    if item.fulfilled_at is null then
      update public.lanterns set fulfilled_at=clock_timestamp() where id=p_id returning * into item;
    end if;
  else
    raise insufficient_privilege;
  end if;
  return jsonb_build_object('id',item.id,'lights',item.lights,'fulfilled_at',item.fulfilled_at);
end $$;

create function public.wish_action(p_id bigint, p_action text)
returns jsonb language sql security invoker set search_path = '' as $$
  select lotus_private.wish_action(p_id,p_action)
$$;
revoke all on function lotus_private.wish_action(bigint,text), public.wish_action(bigint,text) from public, anon, authenticated;
grant execute on function lotus_private.wish_action(bigint,text), public.wish_action(bigint,text) to authenticated;

-- A report is a private moderation request. It never grants deletion rights.
create table lotus_private.wish_reports (
  lantern_id bigint not null references public.lanterns(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','abuse','privacy','other')),
  reported_at timestamptz not null default now(),
  primary key (lantern_id, reporter)
);
alter table lotus_private.wish_reports enable row level security;
alter table lotus_private.wish_lights enable row level security;
revoke all on lotus_private.wish_reports from public, anon, authenticated;

create function lotus_private.moderate_wish(p_id bigint, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  own boolean;
begin
  if viewer is null then raise insufficient_privilege; end if;
  perform 1 from public.lanterns where id=p_id for update;
  if not found then raise exception 'missing lantern' using errcode='PT404'; end if;
  own := exists(select 1 from lotus_private.owners where lantern_id=p_id and owner_id=viewer);
  if p_action='delete' and own then
    delete from public.lanterns where id=p_id;
  elsif p_action in ('spam','abuse','privacy','other') and not own then
    insert into lotus_private.wish_reports(lantern_id,reporter,reason)
      values(p_id,viewer,p_action) on conflict do nothing;
  else
    raise insufficient_privilege;
  end if;
  return jsonb_build_object('id',p_id);
end $$;
create function public.moderate_wish(p_id bigint,p_action text)
returns jsonb language sql security invoker set search_path = '' as $$
  select lotus_private.moderate_wish(p_id,p_action)
$$;
revoke all on function lotus_private.moderate_wish(bigint,text),public.moderate_wish(bigint,text) from public,anon,authenticated;
grant execute on function lotus_private.moderate_wish(bigint,text),public.moderate_wish(bigint,text) to authenticated;
