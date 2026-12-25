-- Only the public projection is published. Never put user ids or retry tokens here.
create table public.lanterns (
  id bigint generated always as identity primary key,
  color smallint not null check (color between 0 and 5),
  wish text check (char_length(wish) between 1 and 18),
  created_at timestamptz not null default now()
);
alter table public.lanterns enable row level security;
revoke all on public.lanterns from public, anon, authenticated;
grant select on public.lanterns to anon, authenticated;
create policy lantern_read on public.lanterns for select to anon, authenticated using (true);

create schema lotus_private;
revoke all on schema lotus_private from public, anon, authenticated;
grant usage on schema lotus_private to authenticated;
create table lotus_private.owners (
  lantern_id bigint primary key references public.lanterns(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  request_id text not null,
  private_wish text check (char_length(private_wish) between 1 and 18),
  unique(owner_id, request_id)
);
create index lantern_owner_list on lotus_private.owners(owner_id, lantern_id);
alter table lotus_private.owners enable row level security;
revoke all on lotus_private.owners from public, anon, authenticated;
grant select(lantern_id, private_wish) on lotus_private.owners to authenticated;
create policy own_only on lotus_private.owners for select to authenticated
  using (owner_id = (select auth.uid()));

create function public.my_lanterns(p_after bigint default 0)
returns table(id bigint, private_wish text) language sql stable security invoker
set search_path = '' as $$
  select o.lantern_id, o.private_wish from lotus_private.owners o
  where o.lantern_id > p_after order by o.lantern_id limit 500
$$;
revoke all on function public.my_lanterns(bigint) from public, anon, authenticated;
grant execute on function public.my_lanterns(bigint) to authenticated;

create function lotus_private.light(p_color integer, p_wish text, p_share boolean, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  msg text := nullif(btrim(p_wish), '');
  posted text;
  hidden text;
  old_note text;
  item public.lanterns%rowtype;
  replay boolean;
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_color is null or p_color not between 0 and 5 or p_share is null
     or p_token is null or p_token !~ '^[0-9a-f]{32}$'
     or char_length(p_wish) > 18 or p_wish ~ U&'[[:cntrl:]\202A-\202E\2066-\2069]' then
    raise exception 'invalid lantern' using errcode='22023';
  end if;
  if p_share then posted := msg; else hidden := msg; end if;

  -- Keep the incremental cursor safe: committed ids must be visible in order.
  perform pg_advisory_xact_lock(32712, 1001);
  select l.* into item from lotus_private.owners o
    join public.lanterns l on l.id=o.lantern_id
    where o.owner_id=actor and o.request_id=p_token;
  replay := found;
  if replay then
    select private_wish into old_note from lotus_private.owners where lantern_id=item.id;
    if item.color<>p_color or item.wish is distinct from posted or old_note is distinct from hidden then
      raise exception 'different payload' using errcode='PT409';
    end if;
  else
    if exists(select 1 from lotus_private.owners o join public.lanterns l on l.id=o.lantern_id
              where o.owner_id=actor and l.created_at > clock_timestamp()-interval '3 seconds') then
      raise exception 'slow down' using errcode='PT429';
    end if;
    insert into public.lanterns(color,wish,created_at)
      values (p_color,posted,clock_timestamp()) returning * into item;
    insert into lotus_private.owners(lantern_id,owner_id,request_id,private_wish)
      values(item.id,actor,p_token,hidden);
  end if;
  return jsonb_build_object('id',item.id,'color',item.color,'wish',item.wish,'replay',replay);
end $$;
revoke all on function lotus_private.light(integer,text,boolean,text) from public, anon, authenticated;
grant execute on function lotus_private.light(integer,text,boolean,text) to authenticated;

create function public.light_lantern(p_color integer, p_wish text, p_share boolean, p_token text)
returns jsonb language sql security invoker set search_path = '' as $$
  select lotus_private.light(p_color,p_wish,p_share,p_token)
$$;
revoke all on function public.light_lantern(integer,text,boolean,text) from public, anon, authenticated;
grant execute on function public.light_lantern(integer,text,boolean,text) to authenticated;

alter publication supabase_realtime add table public.lanterns;
