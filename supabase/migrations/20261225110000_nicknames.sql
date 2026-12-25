alter table public.lanterns drop constraint lanterns_wish_check,
  add constraint lanterns_wish_check check (char_length(wish) between 1 and 30);
alter table lotus_private.owners drop constraint owners_private_wish_check,
  add constraint owners_private_wish_check check (char_length(private_wish) between 1 and 30);
alter table public.lanterns add column nickname text;

-- Keep the four-argument RPC available to older clients.
create function lotus_private.light(p_color integer, p_wish text, p_share boolean, p_token text, p_nickname text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  msg text := nullif(btrim(p_wish), '');
  nick text := nullif(btrim(p_nickname), '');
  posted text;
  hidden text;
  old_note text;
  item public.lanterns%rowtype;
  replay boolean;
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_color is null or p_color not between 0 and 5 or p_share is null
     or p_token is null or p_token !~ '^[0-9a-f]{32}$'
     or char_length(nick)>10 or nick ~ U&'[[:cntrl:]\202A-\202E\2066-\2069]'
     or regexp_replace(lower(nick),'[[:space:]]+','','g') ~ '(https?://|www[.]|시발|씨발|개새끼|병신|좆같|죽어라)'
     or char_length(p_wish) > 30 or p_wish ~ U&'[[:cntrl:]\202A-\202E\2066-\2069]' then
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
    if item.nickname is distinct from nick or item.color<>p_color or item.wish is distinct from posted or old_note is distinct from hidden then
      raise exception 'different payload' using errcode='PT409';
    end if;
  else
    if exists(select 1 from lotus_private.owners o join public.lanterns l on l.id=o.lantern_id
              where o.owner_id=actor and l.created_at > clock_timestamp()-interval '3 seconds') then
      raise exception 'slow down' using errcode='PT429';
    end if;
    insert into public.lanterns(color,wish,nickname,created_at)
      values (p_color,posted,nick,clock_timestamp()) returning * into item;
    insert into lotus_private.owners(lantern_id,owner_id,request_id,private_wish)
      values(item.id,actor,p_token,hidden);
  end if;
  return jsonb_build_object('id',item.id,'color',item.color,'wish',item.wish,'nickname',item.nickname,'replay',replay);
end $$;
revoke all on function lotus_private.light(integer,text,boolean,text,text) from public, anon, authenticated;
grant execute on function lotus_private.light(integer,text,boolean,text,text) to authenticated;

create function public.light_lantern(p_color integer, p_wish text, p_share boolean, p_token text, p_nickname text)
returns jsonb language sql security invoker set search_path = '' as $$
  select lotus_private.light(p_color,p_wish,p_share,p_token,p_nickname)
$$;
revoke all on function public.light_lantern(integer,text,boolean,text,text) from public, anon, authenticated;
grant execute on function public.light_lantern(integer,text,boolean,text,text) to authenticated;

create or replace function lotus_private.light(p_color integer, p_wish text, p_share boolean, p_token text)
returns jsonb language sql security invoker set search_path = '' as $$
  select lotus_private.light(p_color,p_wish,p_share,p_token,null) - 'nickname'
$$;
