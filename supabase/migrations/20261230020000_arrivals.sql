-- Ticket-specific opt in and short-lived physical presence proof.
alter table queueiq_private.desks
 add column sensor uuid references queueiq_private.cameras(id) on delete set null,
 add column arrival_code uuid, add column code_until timestamptz;
create index desk_sensor on queueiq_private.desks(sensor);
alter table queueiq_private.tickets
 add column present_until timestamptz, add column subscription jsonb,
 add column subscribed_at timestamptz;

create function queueiq_private.arrival(op text,desk_id uuid,visitor_id uuid,details jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d queueiq_private.desks; t queueiq_private.tickets; cam uuid; w int; overlap int; digital int;
begin
 select * into d from queueiq_private.desks where id=desk_id for update;
 if not found then raise exception 'Queue unavailable';end if;
 if op in ('subscribe','unsubscribe','checkin','away','mine') then
  select * into t from queueiq_private.tickets where desk=d.id and visitor=visitor_id and state='waiting';
  if not found then raise exception 'No waiting ticket';end if;
  if op='subscribe' then
   if jsonb_typeof(details) is distinct from 'object' or pg_column_size(details)>4096 or
    coalesce(details->>'endpoint','') !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' or
    coalesce(details#>>'{keys,p256dh}','') !~ '^[A-Za-z0-9_-]{87}$' or
    coalesce(details#>>'{keys,auth}','') !~ '^[A-Za-z0-9_-]{22}$'
    then raise exception 'Unsupported push subscription';end if;
   update queueiq_private.tickets set subscription=details,subscribed_at=now() where desk=d.id and number=t.number;
  elsif op='unsubscribe' then
   update queueiq_private.tickets set subscription=null where desk=d.id and number=t.number;
  elsif op='checkin' then
   if d.sensor is null or d.code_until is null or d.code_until<=now() or d.arrival_code is null or d.arrival_code is distinct from (details->>'code')::uuid then raise exception 'Scan the current on-site code';end if;
   update queueiq_private.tickets set present_until=now()+interval '10 minutes' where desk=d.id and number=t.number;
  elsif op='away' then
   update queueiq_private.tickets set present_until=null where desk=d.id and number=t.number;
  end if;
  return (select jsonb_build_object('present',coalesce(present_until>now(),false),'push',subscription is not null and subscribed_at>now()-interval '24 hours') from queueiq_private.tickets where desk=d.id and number=t.number);
 end if;
 if auth.uid() is distinct from d.owner_id then raise exception 'Owner only';end if;
 if op='pair' then
  cam:=(details->>'camera')::uuid;
  if cam is not null and not exists(select from queueiq_private.cameras where id=cam and tenant=d.owner_id) then raise exception 'Unknown camera';end if;
  update queueiq_private.desks set sensor=cam,arrival_code=null,code_until=null where id=d.id;
  update queueiq_private.tickets set present_until=null where desk=d.id and state='waiting';
  d.sensor:=cam;d.arrival_code:=null;
 elsif op is distinct from 'summary' then raise exception 'Unknown action';end if;
 if d.sensor is not null and (d.code_until is null or d.code_until<=now() or d.arrival_code is null) then
  update queueiq_private.desks set arrival_code=gen_random_uuid(),code_until=now()+interval '2 minutes' where id=d.id returning * into d;
 end if;
 select waiting into w from public.queueiq_signals where camera=d.sensor and observed>now()-interval '65 seconds';
 select count(*),count(*) filter(where present_until>now()) into digital,overlap from queueiq_private.tickets where desk=d.id and state='waiting';
 return jsonb_build_object('camera',d.sensor,'code',d.arrival_code,'physical',w,'digital',digital,'present',overlap,'total',case when w is not null then w+digital-least(w,overlap) end);
end $$;
revoke all on function queueiq_private.arrival from public;
grant execute on function queueiq_private.arrival to anon,authenticated;
create function public.queueiq_presence(op text,desk_id uuid,visitor_id uuid default null,details jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if op='dispatch' then raise exception 'Internal only';end if;
 return queueiq_private.arrival(op,desk_id,visitor_id,details);
end $$;
revoke all on function public.queueiq_presence from public;
grant execute on function public.queueiq_presence to anon,authenticated;
create function public.queueiq_dispatch(owner uuid,desk_id uuid,ticket int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare sub jsonb;
begin
 if not exists(select from queueiq_private.desks where id=desk_id and owner_id=owner) then return null;end if;
 update queueiq_private.tickets set subscribed_at=null where desk=desk_id and number=ticket and state='called' and called>now()-interval '2 minutes' and subscribed_at>now()-interval '24 hours' returning subscription into sub;
 update queueiq_private.tickets set subscription=null where desk=desk_id and number=ticket and state='called';
 return sub;
end $$;
revoke all on function public.queueiq_dispatch from public,anon,authenticated;
grant execute on function public.queueiq_dispatch to service_role;
create function queueiq_private.clear_ticket() returns trigger language plpgsql set search_path='' as $$
begin
 if new.state not in ('waiting','called') then new.subscription:=null;new.present_until:=null;end if;
 return new;
end $$;
create trigger purge_ticket before update of state on queueiq_private.tickets for each row execute function queueiq_private.clear_ticket();
