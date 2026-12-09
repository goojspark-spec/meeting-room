create extension if not exists btree_gist with schema extensions;

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  team text not null check (
    team in ('양산구매팀', '개발구매팀', '개발품질팀', '양상품질팀')
  ),
  name text not null check (length(trim(name)) > 0),
  start_time time without time zone not null,
  end_time time without time zone not null,
  purpose text not null check (length(trim(purpose)) > 0),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  during tsrange generated always as (
    tsrange(date + start_time, date + end_time, '[)')
  ) stored,
  constraint reservations_end_after_start check (end_time > start_time),
  constraint reservations_no_overlap exclude using gist (
    date with =,
    during with &&
  )
);

alter table public.reservations enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reservations'
  ) then
    alter publication supabase_realtime add table public.reservations;
  end if;
end
$$;

create policy "Authenticated members can read reservations"
  on public.reservations for select
  to authenticated
  using (true);

create policy "Authenticated members can create their own reservations"
  on public.reservations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Members can cancel their own reservations"
  on public.reservations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.reservations from anon, authenticated, public;
grant select, insert, delete on public.reservations to authenticated;
