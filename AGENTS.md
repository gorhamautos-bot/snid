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

- Store wanted marking as a nullable validated level on each person; null preserves unmarked existing records.
- Use the shared PersonPhoto and wanted helpers for profile imagery across form, registry, detail and family tree so saved levels render consistently.
- Records are staff-only: pages under `src/routes/_authenticated/` require a signed-in account with an approved staff role, and database policies on all app tables (people, criminal_records, family_relationships, vehicles, case_status_history, person_files, courts) and the person-files storage bucket allow only staff via `is_staff(auth.uid())`. Do not reintroduce open (anon) policies.
