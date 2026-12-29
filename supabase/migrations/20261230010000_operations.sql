-- Private credentials and membership, with an RLS protected realtime signal.
create table queueiq_private.members(
 tenant uuid references auth.users on delete cascade,
 member uuid references auth.users on delete cascade,
 access text not null check(access in ('operator','viewer')),
 primary key(tenant,member),check(tenant<>member));
create index membership_by_user on queueiq_private.members(member);
create table queueiq_private.cameras(
 id uuid primary key default gen_random_uuid(),tenant uuid not null references auth.users on delete cascade,
 site text not null check(length(site) between 1 and 48),
 label text not null check(length(label) between 1 and 48),
 capacity int not null check(capacity between 1 and 500),
 digest bytea,unique(tenant,site,label));
create table public.queueiq_signals(
 camera uuid primary key references queueiq_private.cameras on delete cascade,
 tenant uuid not null,observed timestamptz not null default now(),
 waiting int not null check(waiting between 0 and 1000),
 serving int not null check(serving between 0 and 1000),
 origin text not null check(origin in ('edge','manual','browser')));
create index signals_tenant on public.queueiq_signals(tenant);
create table queueiq_private.hours(
 camera uuid references queueiq_private.cameras on delete cascade,
 bucket timestamptz not null,n int not null,total bigint not null,peak int not null,breaches int not null,
 primary key(camera,bucket));
alter table queueiq_private.members enable row level security;
alter table queueiq_private.cameras enable row level security;
alter table queueiq_private.hours enable row level security;
alter table public.queueiq_signals enable row level security;
revoke all on queueiq_private.members,queueiq_private.cameras,queueiq_private.hours,public.queueiq_signals from public,anon,authenticated;
grant select on public.queueiq_signals to authenticated;
create function queueiq_private.teams() returns setof uuid language sql stable security definer set search_path='' as $$
 select auth.uid() union all select tenant from queueiq_private.members where member=auth.uid()
$$;
revoke all on function queueiq_private.teams from public;
grant execute on function queueiq_private.teams to authenticated;
create policy read_team on public.queueiq_signals for select to authenticated using(tenant in (select queueiq_private.teams()));
alter publication supabase_realtime add table public.queueiq_signals;

create function queueiq_private.control(action text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); org uuid:=coalesce((args->>'team')::uuid,uid);
 cam uuid:=(args->>'camera')::uuid; who uuid:=(args->>'member')::uuid;
 c queueiq_private.cameras; role_name text; secret uuid; w int; s int; ts timestamptz:=now();
begin
 if action='edge' then
  select * into c from queueiq_private.cameras where id=cam and digest=sha256(convert_to(args->>'key','UTF8')) for update;
  if not found then raise exception 'Invalid camera credentials';end if;
  org:=c.tenant;
 else
  if uid is null then raise exception 'Sign in required';end if;
  if action='teams' then return (select jsonb_agg(x) from queueiq_private.teams() x);end if;
  if uid=org then role_name:='owner';else
   select access into role_name from queueiq_private.members where tenant=org and member=uid;
  end if;
  if role_name is null then raise exception 'Access denied';end if;
  if action='read' then
   return jsonb_build_object('role',role_name,
   'members',case when role_name='owner' then coalesce((select jsonb_agg(jsonb_build_object('id',member,'role',access)) from queueiq_private.members where tenant=org),'[]') else '[]'::jsonb end,
   'cameras',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'site',a.site,'label',a.label,'capacity',a.capacity,
    'waiting',b.waiting,'serving',b.serving,'observed',b.observed,'origin',b.origin,'paired',a.digest is not null,
    'hours',coalesce((select jsonb_agg(jsonb_build_array(h.bucket,h.n,h.total,h.peak,h.breaches) order by h.bucket)
     from queueiq_private.hours h where h.camera=a.id and h.bucket>=date_trunc('hour',ts)-interval '167 hours'),'[]')) order by a.site,a.label)
    from queueiq_private.cameras a left join public.queueiq_signals b on b.camera=a.id where a.tenant=org),'[]'));
  end if;
  if role_name='viewer' or (role_name='operator' and action not in ('manual','browser')) then raise exception 'Access denied';end if;
  if action in ('add','grant') then perform pg_advisory_xact_lock(hashtext(org::text));end if;
  if action='grant' then
   if (select count(*) from queueiq_private.members where tenant=org)>=25 then raise exception 'Team limit reached';end if;
   insert into queueiq_private.members values(org,who,args->>'role') on conflict(tenant,member) do update set access=excluded.access;
  elsif action='revoke' then delete from queueiq_private.members where tenant=org and member=who;
  elsif action='add' then
   if (select count(*) from queueiq_private.cameras where tenant=org)>=12 then raise exception 'Camera limit reached';end if;
   insert into queueiq_private.cameras(tenant,site,label,capacity) values(org,btrim(args->>'site'),btrim(args->>'label'),(args->>'capacity')::int) returning id into cam;
   return to_jsonb(cam);
  else
   select * into c from queueiq_private.cameras where id=cam and tenant=org for update;
   if not found then raise exception 'Unknown camera';end if;
   if action='edit' then update queueiq_private.cameras set site=btrim(args->>'site'),label=btrim(args->>'label'),capacity=(args->>'capacity')::int where id=cam;
   elsif action='remove' then delete from queueiq_private.cameras where id=cam;
   elsif action='rotate' then
    secret:=gen_random_uuid();
    update queueiq_private.cameras set digest=sha256(convert_to(secret::text,'UTF8')) where id=cam;
    return to_jsonb(secret);
   elsif action='disconnect' then update queueiq_private.cameras set digest=null where id=cam;
   elsif action not in ('manual','browser') then raise exception 'Unknown operation';
   end if;
  end if;
 end if;
 if action in ('edge','manual','browser') then
  if exists(select from public.queueiq_signals where camera=cam and observed>ts-interval '5 seconds') then raise exception 'Wait five seconds between samples';end if;
  w:=(args->>'waiting')::int;s:=(args->>'serving')::int;
  insert into public.queueiq_signals values(cam,org,ts,w,s,action)
   on conflict(camera) do update set waiting=w,serving=s,observed=ts,origin=action;
  insert into queueiq_private.hours as h values(cam,date_trunc('hour',ts),1,w,w,(w>=c.capacity)::int)
   on conflict(camera,bucket) do update set n=h.n+1,total=h.total+w,peak=greatest(h.peak,w),breaches=h.breaches+excluded.breaches;
  delete from queueiq_private.hours where camera=cam and bucket<date_trunc('hour',ts)-interval '167 hours';
 end if;
 return 'true'::jsonb;
end $$;
revoke all on function queueiq_private.control from public;
grant execute on function queueiq_private.control to anon,authenticated;
create function public.queueiq_ops(action text,args jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$
 select queueiq_private.control(action,args)
$$;
revoke all on function public.queueiq_ops from public;
grant execute on function public.queueiq_ops to anon,authenticated;
