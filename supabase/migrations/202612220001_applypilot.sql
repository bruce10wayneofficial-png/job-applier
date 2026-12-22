begin;
create table public.pilot_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 slot smallint not null unique check(slot in (1,2))
);
create table public.pilot_workspaces (
 user_id uuid primary key references public.pilot_members(user_id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check(jsonb_typeof(payload->'jobs')='array'),
 updated_at timestamptz not null default now()
);
create table public.pilot_applications (
 user_id uuid references public.pilot_workspaces(user_id) on delete cascade,
 vacancy_id text not null,
 stage text not null check(stage in ('Draft','In review','Applied','Interview','Offer','Rejected')),
 snapshot jsonb not null,
 updated_at timestamptz not null default now(),
 primary key(user_id,vacancy_id)
);
create table public.pilot_ai_usage (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete set null,
 period date not null, created_at timestamptz not null default now(),
 task text not null, model text not null,
 input_tokens integer, output_tokens integer,
 micro_eur bigint not null check(micro_eur>=0),
 settled boolean not null default false
);
create index pilot_usage_period on public.pilot_ai_usage(period);
alter table public.pilot_members enable row level security;
alter table public.pilot_workspaces enable row level security;
alter table public.pilot_applications enable row level security;
alter table public.pilot_ai_usage enable row level security;
revoke all on public.pilot_members,public.pilot_workspaces,public.pilot_applications,public.pilot_ai_usage from public,anon,authenticated;
grant select on public.pilot_members,public.pilot_workspaces,public.pilot_applications,public.pilot_ai_usage to authenticated;
grant select on public.pilot_ai_usage to service_role;
create policy pilot_member_read on public.pilot_members for select to authenticated using(user_id=(select auth.uid()));
create policy pilot_workspace_read on public.pilot_workspaces for select to authenticated using(user_id=(select auth.uid()));
create policy pilot_application_read on public.pilot_applications for select to authenticated using(user_id=(select auth.uid()));
create policy pilot_usage_read on public.pilot_ai_usage for select to authenticated using(user_id=(select auth.uid()) and exists(select from public.pilot_members));

-- Writes derive the owner from the caller. A stale browser must reload before saving.
create function public.pilot_save(expected bigint, body jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); current_rev bigint;
begin
 if not exists(select from public.pilot_members where user_id=uid for update) then raise exception 'not a member'; end if;
 select revision into current_rev from public.pilot_workspaces where user_id=uid;
 if expected is distinct from coalesce(current_rev,0) then raise exception 'stale revision' using errcode='P0002'; end if;
 if body is null then
   delete from public.pilot_workspaces where user_id=uid;
   return 0;
 end if;
 if jsonb_typeof(body->'jobs') is distinct from 'array' or jsonb_typeof(body->'profile') is distinct from 'object' then raise exception 'invalid workspace';end if;
 insert into public.pilot_workspaces(user_id,payload,revision) values(uid,body,expected+1)
 on conflict (user_id) do update set payload=excluded.payload,revision=excluded.revision,updated_at=now();
 delete from public.pilot_applications a where a.user_id=uid and not exists(
 select from jsonb_array_elements(body->'jobs') j where j->>'id'=a.vacancy_id and coalesce(j->>'stage','')<>'');
 insert into public.pilot_applications(user_id,vacancy_id,stage,snapshot)
 select uid,j->>'id',j->>'stage',j from jsonb_array_elements(body->'jobs') j where coalesce(j->>'stage','')<>''
 on conflict(user_id,vacancy_id) do update set snapshot=excluded.snapshot,stage=excluded.stage,updated_at=now()
 where public.pilot_applications.snapshot is distinct from excluded.snapshot;
 return expected+1;
end $$;
revoke all on function public.pilot_save(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.pilot_save(bigint,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pilot-documents','pilot-documents',false,4000000,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain']);
create policy pilot_files_read on storage.objects for select to authenticated using(
 bucket_id='pilot-documents' and split_part(name,'/',1)=(select auth.uid())::text and exists(select from public.pilot_members));
create policy pilot_files_add on storage.objects for insert to authenticated with check(
 bucket_id='pilot-documents' and split_part(name,'/',1)=(select auth.uid())::text and exists(select from public.pilot_members));
create policy pilot_files_remove on storage.objects for delete to authenticated using(
 bucket_id='pilot-documents' and split_part(name,'/',1)=(select auth.uid())::text and exists(select from public.pilot_members));

-- One lock for the combined monthly budget across serverless instances.
create function public.pilot_reserve(owner_id uuid,operation text,engine text,amount bigint,cap bigint,request_cap integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare m date:=date_trunc('month',now() at time zone 'UTC')::date; rid uuid;
begin
 perform pg_advisory_xact_lock(726277412);
 if not exists(select from public.pilot_members where user_id=owner_id) or amount<=0 or cap is null or request_cap is null then raise exception 'invalid reservation';end if;
 if (select count(*)>=request_cap or coalesce(sum(micro_eur),0)+amount>cap from public.pilot_ai_usage where period=m)
 then return null; end if;
 insert into public.pilot_ai_usage(user_id,period,task,model,micro_eur) values(owner_id,m,operation,engine,amount) returning id into rid;
 return rid;
end $$;
create function public.pilot_settle(rid uuid,n_in integer,n_out integer,amount bigint)
returns void language sql security definer set search_path='' as $$
 update public.pilot_ai_usage set input_tokens=n_in,output_tokens=n_out,micro_eur=amount,settled=true
 where id=rid and not settled and n_in>=0 and n_out>=0 and amount>=0;
$$;
create function public.pilot_totals() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('requests',count(*),'micro',coalesce(sum(micro_eur),0),'tokens',coalesce(sum(input_tokens::bigint+output_tokens),0),'pending',count(*) filter(where not settled))
 from public.pilot_ai_usage where period=date_trunc('month',now() at time zone 'UTC')::date;
$$;
revoke all on function public.pilot_reserve(uuid,text,text,bigint,bigint,integer),public.pilot_settle(uuid,integer,integer,bigint),public.pilot_totals() from public,anon,authenticated;
grant execute on function public.pilot_reserve(uuid,text,text,bigint,bigint,integer),public.pilot_settle(uuid,integer,integer,bigint),public.pilot_totals() to service_role;
commit;
