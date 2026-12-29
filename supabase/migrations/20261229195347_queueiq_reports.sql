create table public.queueiq_reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 title text not null check (char_length(btrim(title)) between 1 and 80),
 source text not null check(source in ('Clinic','Simulation','Animation','Webcam','Video')),
 summary jsonb not null check (jsonb_typeof(summary)='object' and octet_length(summary::text)<=4096)
);
create index queueiq_owner_date on public.queueiq_reports(owner_id,created_at desc);
alter table public.queueiq_reports enable row level security;
revoke all on public.queueiq_reports from public,anon,authenticated;
grant select,delete on public.queueiq_reports to authenticated;
grant insert(id,title,source,summary) on public.queueiq_reports to authenticated;
create policy queueiq_read on public.queueiq_reports for select to authenticated using (owner_id=(select auth.uid()));
create policy queueiq_add on public.queueiq_reports for insert to authenticated with check (owner_id=(select auth.uid()));
create policy queueiq_remove on public.queueiq_reports for delete to authenticated using (owner_id=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('queueiq-reports','queueiq-reports',false,1048576,array['text/csv']);
-- An explicit guard keeps unrelated permissive policies from opening this namespace.
create policy queueiq_file_guard on storage.objects as restrictive for all to public
 using (bucket_id is distinct from 'queueiq-reports' or
 (select auth.uid())::text=(storage.foldername(name))[1])
 with check (bucket_id is distinct from 'queueiq-reports' or
 (select auth.uid())::text=(storage.foldername(name))[1]);
create policy queueiq_file_add on storage.objects for insert to authenticated
 with check (bucket_id='queueiq-reports' and name like (select auth.uid())::text || '/%.csv'
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.csv$');
create policy queueiq_file_read on storage.objects for select to authenticated
 using (bucket_id='queueiq-reports' and (select auth.uid())::text=(storage.foldername(name))[1]);
create policy queueiq_file_remove on storage.objects for delete to authenticated
 using (bucket_id='queueiq-reports' and (select auth.uid())::text=(storage.foldername(name))[1]);