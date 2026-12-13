<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Use tested browser-safe, person-scoped search helpers: statuses match saved status exactly; vehicle searches include saved/deleted vehicles by plate/registration, color, make, model and year.
- Preserve database/server deletion role guards and hide unavailable actions. Whole-profile controls use the Registry-only location helper; linked-record scope stays unchanged.
- Audit immutable writes with actor and before/after values.
- Reuse inline person dialogs; gate official editors to Courts Dashboard. Ordinary updates exclude official fields; separate staff-validated functions save them.
- Validate vehicle plate dates in a browser-safe shared schema and persist nullable date columns; retain deprecated insurance data rather than converting free text into dates.
- Keep identification dates in a shared browser-safe validation schema and expiry display; derive expiry from the issued date with a shared browser-safe helper (NIRA +10 years, driver license +3 years) and a database trigger for every saved write; reuse staff-only person-files uploads with explicit document types so ID card and license files stay protected.
- List identification files in a shared browser component; mount the shared viewer only on click so pending object URLs and saved signed URLs are created on demand; keep separate upload queues per identification type to avoid mixing documents. Use replaced_at on person_files, a serialized replacement trigger and a partial unique index for current identification images; preserve archived file dates as read-only and reuse the shared searchable history on forms and profile pages so replacement never loses old files.
- Filter identification history and profile document lists through the shared browser-safe identification-search helper with explicit profile/type boundaries and tests, so blank searches and ambiguous filenames never expose archived identification images.
- Use shared signed-file viewing and role-checked removal; no approval queues.
- Derive vehicle expiry via one browser-safe calendar-year helper and database trigger; keep forms/writes consistent.
- Saved editors load full rows. Dashboard uses inline unified search and shared person/record editors; person lookup browses there, requires full name, DOB and an identifier elsewhere. Search court prefixes/IDs and registration as saved plates.
- Update family relationships in place using the viewing person's relationship direction and retain saved marriage/divorce dates, so editing never requires deletion.
- Build case-page vehicle timelines from saved vehicles, immutable audit snapshots (including deleted vehicles), and matching case statuses in a tested browser-safe helper; never infer a case link without a matching saved case number or present current status as historical status.
- Assign case numbers atomically in a database trigger using a noncycling global sequence; keep inputs read-only and retain original numbers separately so concurrent writes, edits and deletions cannot cause identifier reuse.

- Store validated nullable wanted levels; null preserves unmarked records. Reuse PersonPhoto and wanted helpers across forms, registry, detail and family trees for consistent imagery.
- Public person detail pages read only explicitly selected fields from the approved public directory views, scoped by the selected person, so opening search results never exposes staff-only records.
- Records are staff-only: pages under `src/routes/_authenticated/` require a signed-in account with an approved staff role, and database policies on all app tables (people, criminal_records, family_relationships, vehicles, case_status_history, person_files, courts) and the person-files storage bucket allow only staff via `is_staff(auth.uid())`. Do not reintroduce open (anon) policies on those tables.
- Public exception (user-approved): the `/explore` page lets signed-out visitors browse a limited, read-only directory through the `public_directory_people`, `public_directory_cases` and `public_directory_vehicles` views (names, city, photo, wanted level, case offense/status/court/plate only — no IDs, addresses, contacts, family links, notes or documents) and read profile-photo files via the "Public read profile photos" storage policy. Keep those views narrow; never widen them to full table rows or non-photo files. All writes stay staff-only.

- Keep guarded ticket payments, retention and audits; JSON violations synchronize searchable summaries and legacy first-offense fields via a trigger.

- Derive current plate/ID countdowns with shared browser-safe expiry helpers; archived images show overdue days, not renewal prompts.
- Separate identity, renewal and code functions; test gates and project masked receipts only from confirmed payment and renewal, failing closed otherwise.
- Share phone helpers.
- Lazy-load browser OCR; never store scans. Use staff-validated type-scoped ID saves/matches; retain court filters.

- Share tested browser-safe person-status and search-category helpers so manual/scanned filters, URL scopes and returned results agree; case status and public views stay unchanged.
- Staff search loads explicitly selected person details and nested tickets/cases/warnings only for matched people or vehicle owners, so plate lookups show person-scoped history without unrelated profiles.
- Police warnings live in the staff-only police_warnings table with auto PW-YYYYMMDD-XXXXXX numbers; record them through the shared incident form (ticket/report/warning kinds) and keep them in the warnings search scope and person-card lists.
- Team hierarchy lives in org_assignments (validated by trigger: employees need a supervisor, supervisors a manager, managers/admins neither; no self or circular reporting) and access_restrictions (immutable, deny-overrides). All writes go through the security definer functions assign_team_member, apply_access_restriction and revoke_access_restriction; can_delete_records already applies delete restrictions. The _authenticated gate blocks suspended users and restricted pages; keep new privileged checks behind can_manage_user.

- Home/Welcome visitors use public views and links; staff tools stay protected.
