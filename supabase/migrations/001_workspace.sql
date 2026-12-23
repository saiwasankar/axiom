create table public.profiles(
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 preferences jsonb not null, revision integer not null default 0, updated_at timestamptz not null default now()
);
create table public.records(
 user_id uuid default auth.uid() references auth.users on delete cascade,
 id uuid, payload jsonb not null, kind text generated always as (payload->>'kind') stored,
 day date not null, updated_at timestamptz not null default now(),primary key(user_id,id),
 check (kind not in ('money','subscription','saving','budget')),check (id=(payload->>'id')::uuid)
);
create table public.finance_records(
 user_id uuid default auth.uid() references auth.users on delete cascade,
 id uuid, payload jsonb not null, kind text generated always as (payload->>'kind') stored,
 day date not null, updated_at timestamptz not null default now(),primary key(user_id,id),
 check (kind in ('money','subscription','saving','budget')),check (id=(payload->>'id')::uuid)
);
create index on public.records(user_id,kind,day);
create index on public.finance_records(user_id,kind,day);
create table public.history(user_id uuid references auth.users on delete cascade, item_id uuid, previous jsonb not null, archived_at timestamptz default now());
create function public.archive_record() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.history(user_id,item_id,previous) values (old.user_id,old.id,old.payload);
 return coalesce(new,old);
end $$;
create trigger record_archive before update or delete on public.records for each row execute function public.archive_record();
create trigger finance_archive before update or delete on public.finance_records for each row execute function public.archive_record();
do $$ declare t text;begin
 foreach t in array array['profiles','records','finance_records','history'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy own on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant insert,update,delete on public.profiles,public.records,public.finance_records to authenticated;
create function public.save_workspace(expected integer,settings jsonb,items jsonb,finances jsonb,removed uuid[])
returns void language plpgsql security invoker set search_path='' as $$
begin
 insert into public.profiles(preferences) values(settings) on conflict do nothing;
 update public.profiles set preferences=settings,revision=revision+1,updated_at=now() where user_id=auth.uid() and revision=expected;
 if not found then raise exception 'Workspace changed. Reload before continuing.';end if;
 delete from public.records where id=any(removed);
 delete from public.finance_records where id=any(removed);
 insert into public.records(id,day,payload) select (v->>'id')::uuid,(v->>'day')::date,v from jsonb_array_elements(items) v
 on conflict(user_id,id) do update set day=excluded.day,payload=excluded.payload,updated_at=now();
 insert into public.finance_records(id,day,payload) select (v->>'id')::uuid,(v->>'day')::date,v from jsonb_array_elements(finances) v
 on conflict(user_id,id) do update set day=excluded.day,payload=excluded.payload,updated_at=now();
end $$;
revoke all on function public.save_workspace from public,anon;
grant execute on function public.save_workspace to authenticated;
create table public.friend_groups(id uuid primary key, owner_id uuid references auth.users on delete cascade, name text not null);
create table public.memberships(group_id uuid references public.friend_groups on delete cascade,user_id uuid references auth.users on delete cascade,opted_in boolean default false,primary key(group_id,user_id));
create table public.challenges(id uuid primary key, group_id uuid references public.friend_groups on delete cascade, name text,starts date,ends date);
alter table public.friend_groups enable row level security;
alter table public.memberships enable row level security;
alter table public.challenges enable row level security;
revoke all on public.friend_groups,public.memberships,public.challenges from public,anon,authenticated;
