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

- Keep court-case search filtering in a browser-safe pure helper with tests so court selection and result scoping stay consistent.
- Enforce saved-record deletion through database restrictions and server-side role checks; shared permission controls hide unavailable actions so direct calls cannot bypass the UI.
- Capture record changes with database triggers into immutable history, including actor and before/after values, so every write path is audited without relying on the browser.
- Use shared record and vehicle dialogs for both additions and edits on detail pages so each section writes and refreshes the same saved records.
- Validate vehicle plate dates in a browser-safe shared schema and persist nullable date columns; retain deprecated insurance data rather than converting free text into dates.
- Keep identification dates in a shared browser-safe validation schema and expiry display; derive expiry from the issued date with a shared browser-safe helper (NIRA +10 years, driver license +3 years) and a database trigger for every saved write; reuse staff-only person-files uploads with explicit document types so ID card and license files stay protected.
- List identification files in a shared browser component and mount the shared viewer only on click, so pending object URLs and saved signed URLs are created on demand; keep separate upload queues per identification type to avoid mixing documents. Use replaced_at on person_files, a serialized replacement trigger and a partial unique index for current identification images; preserve archived file dates as read-only and reuse the shared searchable history on forms and profile pages so replacement never loses old files.
- Filter identification history and profile document lists through the shared browser-safe identification-search helper with explicit profile/type boundaries and tests; this prevents blank searches and ambiguous filenames from exposing or mixing archived identification images.
- Use the shared signed-file viewer and removal-request controls for uploaded files; database functions atomically review requests and retain decisions, with reviewer role checks both server-side and in the database.
- Derive vehicle expiry with a shared browser-safe calendar-year helper for read-only form previews and a database trigger for every saved write; this keeps direct writes consistent with forms and existing audit triggers.
- Reuse record/vehicle action controls across search, court, case and profile surfaces; load the saved record before editing to avoid overwriting omitted fields.
- Update family relationships in place using the viewing person's relationship direction and retain saved marriage/divorce dates, so editing never requires deletion.
- Build case-page vehicle timelines from saved vehicles, immutable audit snapshots (including deleted vehicles), and matching case statuses in a tested browser-safe helper; never infer a case link without a matching saved case number or present current status as historical status.
- Assign case numbers atomically in a database trigger using a noncycling global sequence; keep inputs read-only and retain original numbers separately so concurrent writes, edits and deletions cannot cause identifier reuse.

- Store wanted marking as a nullable validated level on each person; null preserves unmarked existing records.
- Use the shared PersonPhoto and wanted helpers for profile imagery across form, registry, detail and family tree so saved levels render consistently.
- Public person detail pages read only explicitly selected fields from the approved public directory views, scoped by the selected person, so opening search results never exposes staff-only records.
- Records are staff-only: pages under `src/routes/_authenticated/` require a signed-in account with an approved staff role, and database policies on all app tables (people, criminal_records, family_relationships, vehicles, case_status_history, person_files, courts) and the person-files storage bucket allow only staff via `is_staff(auth.uid())`. Do not reintroduce open (anon) policies on those tables.
- Public exception (user-approved): the `/explore` page lets signed-out visitors browse a limited, read-only directory through the `public_directory_people`, `public_directory_cases` and `public_directory_vehicles` views (names, city, photo, wanted level, case offense/status/court/plate only — no IDs, addresses, contacts, family links, notes or documents) and read profile-photo files via the "Public read profile photos" storage policy. Keep those views narrow; never widen them to full table rows or non-photo files. All writes stay staff-only.

- Stage existing personal-profile, photo and document-metadata edits in approval requests; database guards prohibit direct writes, reviewer RPCs apply changes atomically with stale-value checks, and the role-checked approvals page combines edits/removals with retained reasons and decisions.

- Use shared identification expiry helpers and alerts for current records on registry, profile and forms; archived images show overdue days but never renewal prompts.
