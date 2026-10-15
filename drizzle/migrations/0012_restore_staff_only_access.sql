-- Lock the registry back down to approved staff only.
-- Drop the open (public) rules and replace them with staff-only rules.

-- people
drop policy if exists "Public full access" on public.people;
create policy "Staff full access" on public.people
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.people to authenticated;
grant all on public.people to service_role;
revoke all on public.people from anon;

-- criminal_records
drop policy if exists "Public full access" on public.criminal_records;
create policy "Staff full access" on public.criminal_records
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.criminal_records to authenticated;
grant all on public.criminal_records to service_role;
revoke all on public.criminal_records from anon;

-- family_relationships
drop policy if exists "Public full access" on public.family_relationships;
create policy "Staff full access" on public.family_relationships
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.family_relationships to authenticated;
grant all on public.family_relationships to service_role;
revoke all on public.family_relationships from anon;

-- vehicles
drop policy if exists "Public full access" on public.vehicles;
create policy "Staff full access" on public.vehicles
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.vehicles to authenticated;
grant all on public.vehicles to service_role;
revoke all on public.vehicles from anon;

-- case_status_history
drop policy if exists "Public full access" on public.case_status_history;
create policy "Staff full access" on public.case_status_history
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.case_status_history to authenticated;
grant all on public.case_status_history to service_role;
revoke all on public.case_status_history from anon;

-- person_files
drop policy if exists "Public full access" on public.person_files;
create policy "Staff full access" on public.person_files
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.person_files to authenticated;
grant all on public.person_files to service_role;
revoke all on public.person_files from anon;

-- courts
drop policy if exists "Public full access" on public.courts;
create policy "Staff full access" on public.courts
  for all to authenticated
  using (public.is_staff(auth.uid()))
  with check (public.is_staff(auth.uid()));
grant select, insert, update, delete on public.courts to authenticated;
grant all on public.courts to service_role;
revoke all on public.courts from anon;

-- person-files storage bucket: staff only
 drop policy if exists "Public manage person files" on storage.objects;
create policy "Staff manage person files" on storage.objects
  for all to authenticated
  using (bucket_id = 'person-files' and public.is_staff(auth.uid()))
  with check (bucket_id = 'person-files' and public.is_staff(auth.uid()));