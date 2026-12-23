-- SEEDS: banco inicial (Supabase/Postgres). Ainda não executado nem testado.

create table public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  event_host_id uuid references public.churches (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  -- nasce inativo: cadastro feito por fora não enxerga nada
  status text not null default 'Inativo' check (status in ('Ativo', 'Inativo'))
);

create table public.church_users (
  user_id uuid not null references public.profiles (id) on delete cascade,
  church_id uuid not null references public.churches (id) on delete cascade,
  primary key (user_id, church_id)
);

create table public.seeds (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches (id) on delete cascade,
  name text not null,
  birth_date date,
  sex text,
  entry_method text,
  guardian1 text,
  phone1 text,
  guardian2 text,
  phone2 text,
  has_allergy boolean not null default false,
  allergy_details text,
  has_medication boolean not null default false,
  medication_details text,
  notes text,
  photo_path text,
  status text not null default 'Ativo',
  created_at timestamptz not null default now()
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches (id) on delete cascade,
  name text not null,
  date_of_birth date,
  role text not null default 'Membro',
  sex text,
  phone text,
  entry_date text, -- AAAA-MM
  photo_path text,
  ebm_status text not null default 'Não feito' check (ebm_status in ('Não feito', 'Em progresso', 'Completo')),
  te_status text not null default 'Não feito' check (te_status in ('Não feito', 'Em progresso', 'Completo')),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  church_id uuid references public.churches (id) on delete cascade, -- vazio = evento geral
  title text not null,
  date date not null,
  time time not null,
  category text not null check (category in ('Culto', 'Hangout', 'Show de Talentos', 'Reunião', 'Camp', 'Connection', 'Outro')),
  location text,
  description text,
  created_at timestamptz not null default now()
);

create table public.attendances (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  type text not null check (type in ('seed', 'team', 'visitor')),
  seed_id uuid references public.seeds (id) on delete cascade,
  team_member_id uuid references public.team_members (id) on delete cascade,
  visitor_name text,
  present boolean not null default false,
  is_participant boolean not null default false,
  talent_details text,
  check (
    (type = 'seed' and seed_id is not null and team_member_id is null) or
    (type = 'team' and team_member_id is not null and seed_id is null) or
    (type = 'visitor' and visitor_name is not null and seed_id is null and team_member_id is null)
  ),
  unique (event_id, seed_id),
  unique (event_id, team_member_id)
);

create index on public.seeds (church_id);
create index on public.team_members (church_id);
create index on public.events (church_id, date);
create index on public.church_users (church_id);

-- Funções usadas nas permissões
create function public.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'Ativo');
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'Ativo' and role = 'admin');
$$;

-- Acesso à igreja do usuário e às igrejas que fazem evento nela (host)
create function public.can_access_church(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() or (public.is_active() and exists (
    select 1
    from public.churches c
    join public.church_users cu on cu.church_id in (c.id, c.event_host_id)
    where c.id = target and cu.user_id = auth.uid()
  ));
$$;

create function public.can_access_event(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
    where e.id = target
      and ((e.church_id is null and public.is_active()) or public.can_access_church(e.church_id))
  );
$$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.churches enable row level security;
alter table public.profiles enable row level security;
alter table public.church_users enable row level security;
alter table public.seeds enable row level security;
alter table public.team_members enable row level security;
alter table public.events enable row level security;
alter table public.attendances enable row level security;

create policy churches_read on public.churches for select to authenticated using (public.is_active());
create policy churches_admin on public.churches for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_admin on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy church_users_read on public.church_users for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy church_users_admin on public.church_users for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy seeds_read on public.seeds for select to authenticated using (public.can_access_church(church_id));
create policy seeds_insert on public.seeds for insert to authenticated with check (public.can_access_church(church_id));
create policy seeds_update on public.seeds for update to authenticated using (public.can_access_church(church_id)) with check (public.can_access_church(church_id));
create policy seeds_delete on public.seeds for delete to authenticated using (public.is_admin());

create policy team_all on public.team_members for all to authenticated
  using (public.can_access_church(church_id)) with check (public.can_access_church(church_id));

create policy events_read on public.events for select to authenticated
  using ((church_id is null and public.is_active()) or public.can_access_church(church_id));
create policy events_write on public.events for all to authenticated
  using (public.is_admin() or (church_id is not null and category not in ('Camp', 'Connection') and public.can_access_church(church_id)))
  with check (public.is_admin() or (church_id is not null and category not in ('Camp', 'Connection') and public.can_access_church(church_id)));

-- Em evento geral, cada usuário só vê a presença das pessoas das suas igrejas.
-- Nomes de visitantes em evento geral ficam visíveis a todos os usuários ativos.
create policy attendances_all on public.attendances for all to authenticated
  using (
    public.can_access_event(event_id)
    and (seed_id is null or exists (select 1 from public.seeds s where s.id = seed_id))
    and (team_member_id is null or exists (select 1 from public.team_members t where t.id = team_member_id))
  )
  with check (
    public.can_access_event(event_id)
    and (seed_id is null or exists (select 1 from public.seeds s where s.id = seed_id))
    and (team_member_id is null or exists (select 1 from public.team_members t where t.id = team_member_id))
  );

-- Fotos: bucket privado, arquivos em <id da igreja>/<arquivo>
insert into storage.buckets (id, name, public) values ('photos', 'photos', false);

create policy photos_all on storage.objects for all to authenticated
  using (bucket_id = 'photos' and public.can_access_church(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'photos' and public.can_access_church(((storage.foldername(name))[1])::uuid));
