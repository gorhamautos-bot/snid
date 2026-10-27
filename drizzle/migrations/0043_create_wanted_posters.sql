-- Wanted persons posters: staff-managed notices with a narrow public view.
-- Only published, publicly enabled posters are visible to signed-out visitors;
-- cancelled or disabled posters disappear from public search immediately.

create table public.wanted_posters (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id),
  poster_number text not null unique,
  category text not null default 'Wanted person',
  issuing_department text not null default 'Somali Police Force',
  summary text not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled')),
  is_public boolean not null default true,
  published_at timestamp with time zone,
  last_verified_at timestamp with time zone,
  created_by uuid references public.profiles(id),
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

grant select, insert, update, delete on public.wanted_posters to authenticated;
grant all on public.wanted_posters to service_role;

alter table public.wanted_posters enable row level security;

create policy "Staff can read wanted posters"
  on public.wanted_posters for select to authenticated
  using (public.is_staff(auth.uid()));

create policy "Staff can create wanted posters"
  on public.wanted_posters for insert to authenticated
  with check (public.is_staff(auth.uid()));

create policy "Staff can update wanted posters"
  on public.wanted_posters for update to authenticated
  using (public.is_staff(auth.uid()));

create policy "Admins and managers can delete wanted posters"
  on public.wanted_posters for delete to authenticated
  using (public.can_delete_records(auth.uid()));

-- Automatic poster numbers: WP-YYYYMMDD-###### from a noncycling sequence.
create sequence public.wanted_poster_number_seq as bigint start with 1 no cycle;

create or replace function public.assign_wanted_poster_number()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.poster_number is null or new.poster_number = '' then
    new.poster_number := 'WP-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('public.wanted_poster_number_seq')::text, 6, '0');
  end if;
  return new;
end $$;

create trigger assign_wanted_poster_number
  before insert on public.wanted_posters
  for each row execute function public.assign_wanted_poster_number();

create trigger set_wanted_posters_updated_at
  before update on public.wanted_posters
  for each row execute function public.set_updated_at();

-- Public view: published and publicly enabled posters only, with narrow
-- person fields (no IDs, addresses or contacts) plus case numbers, offenses,
-- case statuses and plates so visitors can search by them.
create or replace view public.public_wanted_posters as
  select wp.id, wp.poster_number, wp.category, wp.issuing_department, wp.summary,
         wp.published_at, wp.last_verified_at,
         p.id as person_id, p.full_name, p.first_name, p.middle_name, p.last_name,
         p.photo_path, p.wanted_level, p.city,
         extract(year from p.date_of_birth)::integer as birth_year,
         (select array_agg(cr.case_number) filter (where cr.case_number is not null)
            from public.criminal_records cr where cr.person_id = p.id) as case_numbers,
         (select array_agg(cr.offense) filter (where cr.offense is not null)
            from public.criminal_records cr where cr.person_id = p.id) as offenses,
         (select array_agg(distinct cr.status) filter (where cr.status is not null)
            from public.criminal_records cr where cr.person_id = p.id) as case_statuses,
         (select array_agg(v.plate_number) filter (where v.plate_number is not null)
            from public.vehicles v where v.person_id = p.id) as plate_numbers
  from public.wanted_posters wp
  join public.people p on p.id = wp.person_id
  where wp.status = 'published' and wp.is_public;

grant select on public.public_wanted_posters to anon, authenticated;