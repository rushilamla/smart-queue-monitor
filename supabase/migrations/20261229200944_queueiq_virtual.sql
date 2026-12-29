-- Only the RPC is exposed. Don't grant clients table access or return visitor keys.
create schema queueiq_private;
revoke all on schema queueiq_private from public;
grant usage on schema queueiq_private to anon,authenticated;
create table queueiq_private.desks(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 60),
 minutes int not null check(minutes between 1 and 60),
 accepting boolean not null default true,
 issued int not null default 0,
 created timestamptz not null default now()
);
create index desks_by_owner on queueiq_private.desks(owner_id,created desc);
create table queueiq_private.tickets(
 desk uuid not null references queueiq_private.desks(id) on delete cascade,
 number int not null, visitor uuid not null,
 state text not null default 'waiting' check(state in ('waiting','called','done','cancelled','skipped')),
 joined timestamptz not null default now(), called timestamptz,
 primary key(desk,number)
);
create unique index one_called on queueiq_private.tickets(desk) where state='called';
create unique index one_live on queueiq_private.tickets(desk,visitor) where state in ('waiting','called');
create index ticket_lookup on queueiq_private.tickets(desk,visitor,number desc);
alter table queueiq_private.desks enable row level security;
alter table queueiq_private.tickets enable row level security;
revoke all on all tables in schema queueiq_private from public,anon,authenticated;

create function queueiq_private.queue_action(op text, q uuid, guest uuid, label text, mins int, expected int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 d queueiq_private.desks;
 mine queueiq_private.tickets;
 current_no int;
 line int[];
 staff boolean;
 uid uuid := auth.uid();
begin
 if op in ('list','create') then
   if uid is null then raise exception 'Sign in to manage queues';end if;
   if op='list' then
     return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'accepting',accepting) order by created desc)
       from queueiq_private.desks where owner_id=uid),'[]'::jsonb);
   end if;
   perform pg_advisory_xact_lock(hashtext(uid::text));
   if (select count(*) from queueiq_private.desks where owner_id=uid)>=10 then raise exception 'Limit of ten queues reached';end if;
   insert into queueiq_private.desks(owner_id,title,minutes) values(uid,btrim(label),mins) returning * into d;
   return jsonb_build_object('id',d.id);
 end if;
 if op='status' then
   select * into d from queueiq_private.desks where id=q;
 else
   select * into d from queueiq_private.desks where id=q for update;
 end if;
 if d.id is null then raise exception 'Queue unavailable';end if;
 staff:=coalesce(uid=d.owner_id,false);
 if op in ('pause','open','next','done','skip','delete') then
   if not staff then raise exception 'Owner only';end if;
   if op='delete' then
     if d.accepting or exists(select 1 from queueiq_private.tickets where desk=q and state in ('waiting','called')) then raise exception 'Pause joining and clear active tickets first';end if;
     delete from queueiq_private.desks where id=q;
     return '{}'::jsonb;
   elsif op in ('pause','open') then
     update queueiq_private.desks set accepting=(op='open') where id=q returning * into d;
   elsif op='next' then
     if exists(select 1 from queueiq_private.tickets where desk=q and state='called') or
        expected is distinct from (select min(number) from queueiq_private.tickets where desk=q and state='waiting') then
       raise exception 'Line changed. Refresh and retry';end if;
     update queueiq_private.tickets set state='called',called=now() where desk=q and number=expected and state='waiting';
   else
     update queueiq_private.tickets set state=case when op='done' then 'done' else 'skipped' end
       where desk=q and state='called' and number=expected;
     if not found then raise exception 'Ticket already changed';end if;
   end if;
 elsif op in ('join','cancel') then
   if guest is null then raise exception 'Visitor key required';end if;
   if op='cancel' then
     update queueiq_private.tickets set state='cancelled' where desk=q and visitor=guest and number=expected and state='waiting';
     if not found then raise exception 'Ticket already changed';end if;
   elsif not exists(select 1 from queueiq_private.tickets where desk=q and visitor=guest and state in ('waiting','called')) then
     if not d.accepting then raise exception 'Joining is paused';end if;
     if (select count(*) from queueiq_private.tickets where desk=q and state='waiting')>=100 then raise exception 'Queue is full';end if;
     if d.issued>=5000 then raise exception 'Desk limit reached. Start a new queue';end if;
     update queueiq_private.desks set issued=issued+1 where id=q returning * into d;
     insert into queueiq_private.tickets(desk,number,visitor) values(q,d.issued,guest);
   end if;
 elsif op is distinct from 'status' then raise exception 'Unknown action';
 end if;
 select * into mine from queueiq_private.tickets where desk=q and visitor=guest order by number desc limit 1;
 select max(number) filter(where state='called'),coalesce(array_agg(number order by number) filter(where state='waiting'),'{}'::int[])
 into current_no,line from queueiq_private.tickets where desk=q and state in ('waiting','called');
 return jsonb_build_object('id',q,'title',d.title,'minutes',d.minutes,'accepting',d.accepting,
   'current',current_no,'waiting',cardinality(line),'number',mine.number,'state',mine.state,
   'ahead',case when mine.state='waiting' then array_position(line,mine.number)-1 else null end,
   'line',case when staff then line end);
end $$;
revoke all on function queueiq_private.queue_action from public;
grant execute on function queueiq_private.queue_action to anon,authenticated;
create function public.queueiq_line(op text,q uuid default null,guest uuid default null,label text default null,mins int default null,expected int default null)
returns jsonb language sql security invoker set search_path='' as $$
 select queueiq_private.queue_action(op,q,guest,label,mins,expected)
$$;
revoke all on function public.queueiq_line from public;
grant execute on function public.queueiq_line to anon,authenticated;