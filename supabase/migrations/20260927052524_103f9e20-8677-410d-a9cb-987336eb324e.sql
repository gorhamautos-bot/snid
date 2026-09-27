create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can view own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;

create or replace function public.claim_first_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role)
    values (auth.uid(), 'admin')
    on conflict do nothing;
  end if;
end $$;
grant execute on function public.claim_first_admin() to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users can view own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Admins can view all profiles" on public.profiles for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Users can insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "Users can update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table public.people (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  gender text,
  date_of_birth date,
  national_id text,
  address text,
  notes text,
  photo_path text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index people_full_name_idx on public.people (full_name);
create index people_email_idx on public.people (lower(email));
create index people_phone_idx on public.people (phone);
create index people_national_id_idx on public.people (national_id);
create index people_created_keyset_idx on public.people (created_at desc, id desc);
grant select, insert, update, delete on public.people to authenticated;
grant all on public.people to service_role;
alter table public.people enable row level security;
create policy "Signed-in users can view people" on public.people for select to authenticated using (true);
create policy "Signed-in users can add people" on public.people for insert to authenticated with check (true);
create policy "Signed-in users can edit people" on public.people for update to authenticated using (true) with check (true);
create policy "Signed-in users can remove people" on public.people for delete to authenticated using (true);

create table public.person_files (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  mime_type text,
  file_size bigint,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index person_files_person_idx on public.person_files (person_id);
grant select, insert, update, delete on public.person_files to authenticated;
grant all on public.person_files to service_role;
alter table public.person_files enable row level security;
create policy "Signed-in users can view files" on public.person_files for select to authenticated using (true);
create policy "Signed-in users can add files" on public.person_files for insert to authenticated with check (true);
create policy "Signed-in users can remove files" on public.person_files for delete to authenticated using (true);

create policy "Signed-in users can read files" on storage.objects for select to authenticated using (bucket_id = 'person-files');
create policy "Signed-in users can upload files" on storage.objects for insert to authenticated with check (bucket_id = 'person-files');
create policy "Signed-in users can remove files" on storage.objects for delete to authenticated using (bucket_id = 'person-files');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger set_people_updated_at before update on public.people
for each row execute function public.set_updated_at();