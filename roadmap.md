# Roadmap
- [x] Open the visitor experience: Home and Welcome link to public records, wanted notices, renewals and identity verification without staff login; public home counts use approved views. Six signed-out landing pages checked, six age tests passed, build OK. Confidential records and anonymous administrative writes remain protected; unrestricted access was not enabled.
- [x] Add home Documents and People’s ages shortcuts and staff registry ages. Both shortcuts verified signed out to preserve staff sign-in; signed-in age column verified, four age-calculation tests passed and build OK.
- [x] Add police warnings: staff-only table with auto PW-YYYYMMDD-XXXXXX numbers, issue form and section on the person view, search category and person-card warning lists. Schema and scope tests added.
- [x] Expand plate lookup with linked person information, explicit wanted level, tickets and criminal history. Signed-in saved plate returned its owner and OPEN case; 12 tests passed, no errors or mobile overflow. Existing expiry notices shown; separate police warning records are not currently stored.
 - [x] Add Police reports and Tickets search categories; remove the unrelated Search ticket register. Verified signed-in category selection, matching-only tickets and empty report results; 12 tests passed and build OK.
 
- [x] Support repeated tickets per person and 1–20 saved, printable violations per ticket; preserved ticket search, payments and role guards. Verified 20-item cap/removal, saved ticket-number search/reload, another ticket for the same person and complete PDF printing; 31 tests passed, verification tickets removed.

- [x] Add a Courts-linked fines collection page using guarded payments and outstanding balances, plus staff-managed reusable ticket templates and one-click dashboard ticket prefilling. Verified saved template/reload, prefilled ticket creation, partial/full payments and saved balances; 31 tests passed, temporary records removed.
- [x] Limit Search ticket processing to assignment and review; keep ticket closure and payments on court pages only. Verified Search cannot edit disposition or record payments, assignment/date save survives reload; court ledger payments and history verified, no browser errors.

- [x] Add 36-month ticket removal notices, one-time admin/manager restoration and permanent removal 24 months after restoration on Courts Dashboard, Cases and Public page, preserving privacy and audits. Verified all three notices, restore/reload/profile linkage, permanent deletion with no second restore, signed-out privacy, rollback calendar-boundary/payment checks and 24 passing tests; temporary records removed.

- [x] Add role-restricted ticket processing on Courts Dashboard and Search: officer assignment, due dates and recorded payment tracking linked to tickets. Verified dashboard assignment/date and Search partial/full payments, saved paid status/reload/profile linkage; 20 tests and rollback-only role/payment guard checks passed, no browser errors; temporary records removed.

- [x] Add linked ticket register, person/date/status/officer filters on Courts Dashboard, payment-status/officer updates and daily 36-month issued-ticket retention with immutable audit history. Verified signed-in creation/filter/update/reload/profile linkage, rollback-only retention boundary and audit checks, 13 tests passed; temporary tickets removed.

- [x] Add active/deceased/unknown status for all people with saved form entry, registry/profile displays and dashboard filtering for people and linked cases. Unconfirmed records default to unknown. Signed-in status save/reload, case filtering, scanned search and restored original status verified; 79 tests passed, no browser errors, build OK.

- [x] Add dedicated person identification form with NIRA/license numbers, issued dates, derived expiry, scan-to-fill and staff-only saving. Signed-in scan/save/reload/search returned the saved person; license save retained NIRA; original test values restored, mobile verified, 85 tests passed and build OK.

- [x] Add camera/photo scanning for NIRA and driver licenses to dashboard search with number review and no scan storage. Signed-in photo OCR returned a saved case; wrong identification type returned no results; camera preview/cancellation and mobile fit verified, no runtime errors, 68 tests passed and build OK.

- [x] Add State Name (Banadir) then City Name selectors with the 17 Banadir districts and All options on Courts Dashboard; selecting a location immediately shows only its cases. 23 court-search tests passed; signed-in Banadir (4 results), Karaan (1 result), city-All and state-All reset verified, city disabled until state picked, no browser errors, build OK.

- [x] Restyle Courts Dashboard as an inline search engine; preserve existing matching, adding, editing and deletion restrictions. 77 tests passed; signed-in saved-name search returned two cases with existing edit actions, all four add menu options visible, Add court opened, mobile had no overflow, build OK.

- [x] Keep completed-profile deletion off Courts Dashboard and available only on Registry for admins/managers; 25 tests passed, signed-in temporary saved-profile deletion verified after reload and temporary record removed; no browser errors.
- [x] Combine Dashboard controls into one Search everything button; search names, DOB and saved case/plate/ID/license/court identifiers; retain all four add actions. 77 tests passed; signed-in saved-name results, add dialogs and mobile fit verified, no browser errors, build OK.

- [x] Enable direct court/person additions and staff person browsing on Courts Dashboard; shared person editor now exposes and saves existing vehicles/criminal records, official details, family and uploads. 65 tests passed; signed-in official save/reload/read-back verified and original value restored; direct court/person/case actions checked, no runtime errors, build OK. Security, validation and automatic identifiers/expiry remain protected.

- [x] Require full-detail NIRA/license person lookup before Add court, Add criminal record and Find person; combine case, registration/plate, ID, license and court-prefix/number search on Courts Dashboard. 50 tests passed; signed-in mismatches blocked and all three matching-person continuations verified; saved number search and mobile form checked, no runtime errors and build OK. Existing court prefixes and saved plate/registration fields are reused; no separate court-number field exists.

- [x] Require full name, DOB and one selected NIRA/license/plate-registration identifier in Add record/vehicle person selection. Match all details exactly, require saved middle name, hide results until Search. 24 tests passed; saved matching person selected and Continue opened the record form on Courts Dashboard; mismatched ID blocked continuation; build OK.

- [x] Add same-page person editing across staff search/results and restrict existing criminal, marriage and military editors to Courts Dashboard; initial entries remain available, official fields excluded from ordinary updates. 74 tests passed; same-page name/status save and read-back verified, test values restored, case-page controls removed and build OK. Public pages remain read-only.

- [x] Expand all profiles’ old-vehicle search by plate/registration, color, make, model and year; 47 search/history tests passed, signed-in saved old vehicle matched by plate and make, unmatched search empty, no browser errors. Saved deleted example has no color/model/year; those fields verified by helper tests.

- [x] Replace all seven existing profiles' phone numbers with last-digit variations of the Somalia example; saved audit entries retained, nine phone tests passed and signed-in profile/list verified with unique +252 061 5232320–6 numbers. Sample numbers are not guaranteed unused; no messages sent.

- [x] Add country code and area code/number phone entry with Somalia auto-selection; seven tests passed, +252 and manual +1 saved/read back after reload, missing code blocks saving, mobile contact checked, original phone restored, no runtime errors and build OK. Untouched legacy numbers remain unchanged.

- [x] Expand profile criminal-record search to case number, offense, open, under investigation, pending and closed cases; 34 tests passed, saved closed-case/number/offense matches and other-status empty results verified with Enter/Search, mobile layout checked, no runtime errors and build OK. Under investigation search matches saved values if present; existing editors still offer PENDING/OPEN/CLOSED only.

- [x] Prepare privacy-limited renewal receipt and optional printing behind authoritative completion; 32 tests passed, valid public submission shows no false success or receipt, build OK. Successful receipt display/printing remains unverified until the completion service is connected.
- [ ] Send successful renewal SMS/email to the verified person's saved contacts — blocked: email sender domain not configured, linked Twilio account has no sending phone numbers, and authoritative completion service is missing. App Twilio credential path verified with HTTP 200; no messages sent.

- [x] Add selection review and explicit confirmation between Next and payment-code entry; 28 tests passed, four-step page and unverified locks checked in browser, build OK. Full verified-profile completion remains blocked by external verification, payment-code and renewal services.

- [x] Limit renewal eligibility to the inclusive 60-day upcoming-expiry window using a shared tested helper; show the requested up-to-date message only after verified dates establish nothing is due. 25 tests passed and public unavailable flow checked; real verified-profile outcomes remain blocked by the missing verification service.

- [x] Add separate identity verification and existing-plate renewal forms with required ID type/number, DOB and phone, client/server validation and fail-closed submission; 15 tests passed and desktop/mobile unavailable submissions verified without false success or private-record access.
- [ ] Connect authorized verification and renewal service — waiting on service name, integration documentation and credentials. Show success only on official confirmation; never simulate.
- [x] Reorder renewal steps: verify person, select eligible renewals, Next, confirmation code; 19 tests passed and desktop/mobile identity submission verified to leave selections locked without official verification. Successful verification and renewal remain unverified pending external services.
- [ ] Connect external payment confirmation verification, combined USD plate $30/license $25/NIRA $9 payments, renewal documents and person/item-bound single-use code redemption — waiting on the code issuer's verification service and authorized renewal service. No card checkout requested; payment alone cannot approve official renewals.

- [x] Show both NIRA and Driver License numbers, issued dates and expiry dates on every staff profile, including missing-value sections; saved profile verified visually, 18 expiry tests passed and build OK.
- [x] Vehicle-only make/model/registration search with matching owner links and plate/NIRA/license expiry countdowns; 39 tests passed, signed-in Toyota search returned only 4 matching vehicles, saved expired/7-day countdowns and owner navigation verified, desktop/mobile checked and build OK.
- [ ] Recipient-specific 30-day renewal notices by email, SMS and approved WhatsApp templates — blocked: no email sender domain configured, linked Twilio account has no sending phone number, and WhatsApp remains unconnected. No automatic sends or schedule enabled.

- [x] Move Vehicle information directly below Driver License / Identification in shared profile details and entry forms; signed-in saved profile and new-person form order verified, screenshots checked, no runtime errors and build OK.

- [x] Hide old identification images until a matching type or number search; separate NIRA/license results and scope each history to its profile on forms and document lists. Saved profile, edit form and global type/number search checked; 26 related tests passed.
- [x] Add per-person NIRA and driver license renewal alerts starting 30 days before expiry. Both 15-day form countdowns verified without saving changes; registry alert column checked; 30 related tests passed. Saved current dates are not within the warning window.
- [ ] Upload the user's new NIRA and driver-license images and verify replacement plus retained dates — waiting on the two images from the user.

- [x] Replace current identification images on new upload; retain separate searchable NIRA/license histories with saved expiry dates and days overdue, including older profiles. Signed-in upload/replacement/reload/history search/old preview verified; temporary files removed; database retention/read-only history checks and 18 unit tests passed.

- [x] Limit each profile to one NIRA image and one driver license image across all upload/edit paths; legacy files preserved, signed-in profile controls checked, 18 unit tests and rollback-only database duplicate/reclassification checks passed.

- [x] Removed the approval workflow at user request: profile/photo/document edits apply directly, file deletion is a direct admin/manager action, Approvals page and nav link deleted, database guards dropped (request tables retained as historical log). Typecheck clean, 85 tests passed.

- [x] Hide NIRA and Driver License pictures until clicked across all existing and future profiles and identification uploads; signed-in click/open/close verified and all 85 tests passed.

- [x] Make uploaded images/documents clickable for viewing and add staff deletion requests with admin/manager approval; saved picture preview and upload/request/reload/approval/deletion verified in the signed-in UI, rollback-only database approval/rejection checks passed, and 16 related tests passed.

- [x] Separate multiple NIRA and Driver License uploads and show the selected type's pending and saved pictures; switching, save, reload and loaded pictures verified; temporary test profiles removed; 85 tests passed.

- [x] Add identification issued/expiry dates, red expired-day warnings and dedicated ID card/driver license uploads; saved dates/files verified after reload, image opened, edits retained uploads, temporary records/files removed, 40 related tests passed.

- [x] Calculate one-year plate expiry automatically in all vehicle forms and saved records; existing records checked (none have renewal dates yet), saved leap-day expiry verified after reload and original dates restored; 28 tests passed.

- [x] Replace vehicle Insurance inputs with Plate Renew Date and Expiring Date; dates saved and displayed after reload, temporary values restored, legacy insurance retained; 38 targeted tests passed.

- [x] Enable court add/edit, direct criminal-record and vehicle editing from search/case lists, and saved marriage editing; retain admin/manager deletion. Saved court, vehicle, case and marriage edits verified after reload; 59 tests passed and temporary changes removed/restored.

- [x] Include vehicle audit history in case timelines: additions, edits, deletions, changed values, actor and last-updated dates; saved edits and deleted vehicles verified in the case page, 16 timeline/history tests passed.

- [x] Show each person's vehicles chronologically on the case page with linked case status, court, case number and profile link; saved vehicle display and profile navigation verified, five timeline tests passed.

- [x] Assign all existing and new cases unique YYYY-MM-#### numbers; database assertions passed, creation/reload/edit display verified, original numbers retained and temporary case removed

- [x] Case page now shows the person's full criminal history (all records, count badge, links) and an "+ Add criminal record" button; add verified from the case page and QA test rows removed
- [x] Make new criminal-record and vehicle actions explicit; saved additions verified after reload and temporary entries removed
- [x] Allow court-only, person-only and case-number-only searches; each verified independently with saved cases and seven helper tests

- [x] Edit criminal records and vehicles directly from their sections; saved edits read back after reload
- [x] Enforce admin/manager-only deletion for all saved records and files
- [x] Retain and display attributed change history; criminal-record and vehicle changes verified with original values restored

- [x] Court selector required before searching cases by person name or case number; verified matching-only results with saved cases

- [x] Wanted section: Levels 1–5 with distinct picture colors (yellow/orange/red/maroon/purple); compact select at the top right of the person form; save, reload and clear verified

- [x] Remove login (routes public, anon DB access, auth pages deleted)
- [x] Verify detail page + criminal record add works without login
- [x] Profile picture: upload in add/edit person form, thumbnail in registry list
- [x] Nationality filter on the People list (later removed with the rest of nationality)
- [x] AI profile summary: select a person's criminal records + vehicles, generate factual source-grounded summary via Lovable AI Gateway (verified end-to-end)
- [x] Remove nationality everywhere: form section, list filter, detail row, saved values cleared
- [x] Family relationships (spouse/child/parent) in person form + family tree page
- [x] Documents section in form (type, date, file) shown on detail page
- [x] Case tracking page listing all criminal records
- [x] Case detail page: timeline of status changes, update form (status/date/sentence/notes) with history, linked supporting documents
- [x] Document detail page: change linked person, type, date, case
- [x] Family events page (births, marriages, deaths) + marriage date on spouse links
- [x] Case notes on the timeline; Close case page with reason (shown on timeline) + reopen
- [x] End-to-end case walkthrough verified (demo person "Ahmed Walkthrough", case MOG-2026-0412)
- [x] Document search on person detail page
- [x] Courts list (name, jurisdiction, case prefix); records must use a listed court and matching case prefix
- [x] Document expiry date; Cases page shows valid/expired court papers
- [x] Printable case summary
- [ ] Add real courts + replace Ahmed Walkthrough with real cases — waiting on real court list and case data from the user
- [x] Expiry alerts on Cases page (court documents expiring within 30 days or expired)

- [ ] Undo staff-login step: waiting on the user to revert from History
- [x] Identification type dropdown (NIRA / Driver License) with automatic expiry (NIRA 10 years, license 3 years), red expired-days warnings and per-type uploads; verified live and test data cleaned up.

## Case form for dashboard results
- [x] Build a case form on Courts Dashboard that saves a full case record (person, offense, court/state/city, status, dates) to criminal_records so dashboard results are not empty.

## Ticket numbers
- [x] Auto ticket numbers in YYYY-MM-#### style (like case numbers), searchable by ticket number to find the person
- [x] Add employee reporting hierarchy (Administrator → Manager → Supervisor → Employee) with validated assignments, delegated access restrictions (suspend/page/privilege/schedule, reason + dates required, immutable history), deny-overrides enforcement in the staff gate and deletion rights, and the Team Management & Access Control page. 11 helper tests and rollback-only database checks passed; 318 tests total, build OK.
- [x] Fix search cards listing removed/aged-out tickets as current: person-card ticket lists and the ticket search branch now apply the same retention filter as the profile page. Verified live — a plate search shows "Tickets · 0" for a person whose old ticket was removed; 21 ticket/search tests passed, build OK.

## Public Wanted Persons search
- [x] Public wanted-persons search (no login) by name/partial name, case number, poster ID; advanced filters (age range, city, category, date published, department, plate, case status); poster page with photo, public details, QR code, print/download/share, unique link, last-verified date; staff-only create/edit/publish with cancel/disable removing posters from public search immediately; Wanted link on every page. Verified end to end: create → publish → public search hit → poster page (QR/print/share) → cancel removes from public search and withdraws the poster URL → admin delete; 325 tests passed, build OK.
- [x] Team page: admin-only creation of new team members (staff login account + role), then assign into the hierarchy with the existing editor. Verified live: account created, appears in the tree, signs in successfully; weak passwords rejected with a clear message; test account removed.
