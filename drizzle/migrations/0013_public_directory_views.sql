-- Public read-only directory: signed-out visitors can browse names, profile
-- photos, wanted levels, city, cases and vehicles. Sensitive details (national
-- ID, address, contact info, family links, notes, documents) stay staff-only.

create or replace view public.public_directory_people as
  select id, full_name, first_name, middle_name, last_name, photo_path, wanted_level, city
  from public.people;

create or replace view public.public_directory_cases as
  select cr.id, cr.person_id, p.full_name as person_name, p.wanted_level,
         cr.offense, cr.offense_date, cr.case_number, cr.jurisdiction, cr.status
  from public.criminal_records cr
  join public.people p on p.id = cr.person_id;

create or replace view public.public_directory_vehicles as
  select v.id, v.person_id, p.full_name as person_name, p.photo_path, p.wanted_level,
         v.plate_number, v.make, v.model, v.year, v.color
  from public.vehicles v
  join public.people p on p.id = v.person_id;

grant usage on schema public to anon;
grant select on public.public_directory_people to anon, authenticated;
grant select on public.public_directory_cases to anon, authenticated;
grant select on public.public_directory_vehicles to anon, authenticated;

-- Signed-out visitors may view profile photos (and only profile photos) via
-- signed URLs; documents and all other files remain staff-only.
create policy "Public read profile photos" on storage.objects
  for select to anon
  using (bucket_id = 'person-files' and name ~ '^[^/]+/photo-');
