import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  getPerson,
  addPersonFile,
  setPersonPhoto,
  deleteCriminalRecord,
  deleteVehicle,
  getFamily,
  type PersonFileRow,
  type PersonRow,
  type CriminalRecordRow,
  type VehicleRow,
} from "@/lib/people.functions";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { RecordChangeHistory } from "@/components/record-change-history";
import { RecordSearchControls } from "@/components/record-search-controls";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { IdentificationExpiry, PersonIdentificationAlerts } from "@/components/identification-expiry";
import { identificationExpiryLabel } from "@/lib/identification";
import { PersonForm } from "@/components/person-form";
import { PersonPhoto } from "@/components/person-photo";
import { IdentificationPictures } from "@/components/identification-pictures";
import { searchIdentificationDocuments } from "@/lib/identification-search";
import { FileViewer } from "@/components/file-viewer";
import { FileRemovalControls } from "@/components/file-removal-controls";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";
import { listCourts } from "@/lib/courts.functions";
import { listRecordChanges } from "@/lib/record-access.functions";
import { searchCriminalRecords, searchVehicles, type VehicleOwnership } from "@/lib/record-search";
import { daysSincePlateExpired, isPlateExpired } from "@/lib/plate-status";
import { collectDeletedVehicles } from "@/lib/vehicle-timeline";
import { ExpiryStatusNotice } from "@/components/expiry-status";
import { ActiveSummary } from "@/components/active-summary";
import { generateProfileSummary } from "@/lib/ai.functions";
import { formatProfilePhone } from "@/lib/phone-entry";

export const Route = createFileRoute("/_authenticated/people_/$id")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["person", params.id],
      queryFn: () => getPerson({ data: { id: params.id } }),
    });
    await context.queryClient.ensureQueryData({
      queryKey: ["person", params.id, "family"],
      queryFn: () => getFamily({ data: { id: params.id } }),
    });
  },
  errorComponent: () => (
    <div className="page-shell">
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not load this record. It may have been deleted.
      </p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="page-shell">
      <p className="text-sm text-muted-foreground">This record does not exist.</p>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Person Details — People Registry" },
      { name: "description", content: "Personal information and attached documents." },
      { property: "og:title", content: "Person Details — People Registry" },
      { property: "og:description", content: "Personal information and attached documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PersonDetailPage,
});

function formatBytes(bytes: number | null): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type PersonDetail = PersonRow & { updated_at: string };

function PersonDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchPerson = useServerFn(getPerson);
  const savePhoto = useServerFn(setPersonPhoto);
  const removeRecord = useServerFn(deleteCriminalRecord);
  const removeVeh = useServerFn(deleteVehicle);
  const recordFile = useServerFn(addPersonFile);
  const summarize = useServerFn(generateProfileSummary);

  const fetchFamily = useServerFn(getFamily);
  const { data: family } = useSuspenseQuery({
    queryKey: ["person", id, "family"],
    queryFn: () => fetchFamily({ data: { id } }),
  });
  const { data } = useSuspenseQuery({
    queryKey: ["person", id],
    queryFn: () => fetchPerson({ data: { id } }),
  });

  const person = data.person as PersonDetail;
  const files = data.files as PersonFileRow[];
  const records = data.records as CriminalRecordRow[];
  const vehicles = data.vehicles as VehicleRow[];

  const fetchChanges = useServerFn(listRecordChanges);
  const { data: vehicleChanges } = useSuspenseQuery({
    queryKey: ["record-changes", id, undefined],
    queryFn: () => fetchChanges({ data: { personId: id } }),
  });
  // Saved vehicles plus previous (deleted) ones reconstructed from audit history.
  const deletedVehicles = collectDeletedVehicles(id, vehicles, vehicleChanges ?? []);
  const allVehicles: (VehicleRow & { deleted: boolean })[] = [
    ...vehicles.map((v) => ({ ...v, deleted: false as const })),
    ...deletedVehicles.map((v) => ({ ...v, deleted: true as const })),
  ];

  const fetchCourts = useServerFn(listCourts);
  const { data: courts } = useSuspenseQuery({ queryKey: ["courts"], queryFn: () => fetchCourts() });
  const courtNames = [...new Set([...courts.map((c) => c.name), ...records.map((r) => r.jurisdiction ?? ""), ...vehicles.map((v) => v.jurisdiction ?? ""), ...deletedVehicles.map((v) => v.jurisdiction ?? "")].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const [recordSearchQ, setRecordSearchQ] = useState("");
  const [recordSubmitted, setRecordSubmitted] = useState({ court: "", q: "" });
  const recordSearched = Boolean(recordSubmitted.court || recordSubmitted.q.trim());
  const shownRecords = recordSearched
    ? searchCriminalRecords(records, recordSubmitted.court, recordSubmitted.q)
    : records;
  const [vehicleSearchCourt, setVehicleSearchCourt] = useState("");
  const [vehicleSearchQ, setVehicleSearchQ] = useState("");
  const [vehicleOwnership, setVehicleOwnership] = useState<VehicleOwnership>("");
  const [vehicleSubmitted, setVehicleSubmitted] = useState({ court: "", q: "", ownership: "" as VehicleOwnership });
  const vehicleSearched = Boolean(vehicleSubmitted.court || vehicleSubmitted.ownership || vehicleSubmitted.q.trim());
  const shownVehicles: (VehicleRow & { deleted: boolean })[] = vehicleSearched
    ? searchVehicles(allVehicles, vehicleSubmitted.court, vehicleSubmitted.q, vehicleSubmitted.ownership)
    : allVehicles.filter((v) => !v.deleted);
  const [recordOpen, setRecordOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CriminalRecordRow | null>(null);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleRow | null>(null);
  const { canDelete } = useRecordPermissions();

  const [editOpen, setEditOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewingFile, setViewingFile] = useState<PersonFileRow | null>(null);
  const [viewingPhoto, setViewingPhoto] = useState(false);
  const [docSearch, setDocSearch] = useState("");
  const shownFiles = searchIdentificationDocuments(files, docSearch, person);

  // AI summary state: selected record/vehicle ids, generation status, output.
  const [selectedRecordIds, setSelectedRecordIds] = useState<Set<string>>(new Set());
  const [selectedVehicleIds, setSelectedVehicleIds] = useState<Set<string>>(new Set());
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRecordIds(new Set(records.map((r) => r.id)));
  }, [records]);
  useEffect(() => {
    setSelectedVehicleIds(new Set(vehicles.map((v) => v.id)));
  }, [vehicles]);

  function toggleId(setter: React.Dispatch<React.SetStateAction<Set<string>>>, idValue: string) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(idValue)) next.delete(idValue);
      else next.add(idValue);
      return next;
    });
  }

  async function handleGenerateSummary() {
    setSummaryBusy(true);
    setSummaryError(null);
    setSummaryText(null);
    try {
      const { summary } = await summarize({
        data: {
          person_id: id,
          record_ids: records.filter((r) => selectedRecordIds.has(r.id)).map((r) => r.id),
          vehicle_ids: vehicles.filter((v) => selectedVehicleIds.has(v.id)).map((v) => v.id),
        },
      });
      setSummaryText(summary);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "Could not generate the summary");
    } finally {
      setSummaryBusy(false);
    }
  }

  async function handleUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const path = `${id}/${crypto.randomUUID()}-${file.name.replace(/[/\\]/g, "_")}`;
        const { error: uploadError } = await supabase.storage
          .from("person-files")
          .upload(path, file);
        if (uploadError) throw uploadError;
        await recordFile({
          data: {
            person_id: id,
            file_name: file.name,
            file_path: path,
            mime_type: file.type || "",
            file_size: file.size,
          },
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["person", id] });
      toast.success("File(s) uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(file: PersonFileRow) {
    const { data: signed } = await supabase.storage
      .from("person-files")
      .createSignedUrl(file.file_path, 300);
    if (signed?.signedUrl) window.open(signed.signedUrl, "_blank");
  }

  async function handlePhotoUpload(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = `${id}/photo-${crypto.randomUUID()}-${file.name.replace(/[/\\]/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from("person-files")
        .upload(path, file);
      if (uploadError) throw uploadError;
      await savePhoto({ data: { id, photo_path: path } });
      await queryClient.invalidateQueries({ queryKey: ["person", id] });
      await queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success("Photo updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  const rows: Array<[string, string | null]> = [
    ["First name", person.first_name],
    ["Middle name", person.middle_name],
    ["Last name", person.last_name],
    ["Gender", person.gender],
    ["Date of birth", person.date_of_birth],
    ["Date of death", person.date_of_death],
    ["ID Number (NIRA)", person.national_id],
    ["Driver License Number", person.driver_license_number],
    ["Phone", formatProfilePhone(person.phone)],
    ["Email", person.email],
    ["House number", person.house_number],
    ["Apartment number", person.apartment_number],
    ["Street address", person.address],
    ["City", person.city],
    ["State", person.state],
    ["Zip code", person.zip_code],
    ["Country", person.country],
    ["Notes", person.notes],
  ];

  async function handleDeleteRecord(r: CriminalRecordRow) {
    if (!window.confirm(`Remove record "${r.offense}"?`)) return;
    try {
      await removeRecord({ data: { id: r.id } });
      await queryClient.invalidateQueries({ queryKey: ["person", id] });
      toast.success("Record removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove");
    }
  }

  async function handleDeleteVehicle(v: VehicleRow) {
    if (!window.confirm(`Remove vehicle "${[v.year, v.make, v.model].filter(Boolean).join(" ")}"?`)) return;
    try {
      await removeVeh({ data: { id: v.id } });
      await queryClient.invalidateQueries({ queryKey: ["person", id] });
      toast.success("Vehicle removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove");
    }
  }


  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <div className="page-shell">
      <button
        onClick={() => navigate({ to: "/people" })}
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Back to registry
      </button>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" className="p-0" disabled={!person.photo_path} aria-label={`View ${person.full_name} photo`} onClick={() => setViewingPhoto(true)}>
            <PersonPhoto path={person.photo_path} name={person.full_name} wantedLevel={person.wanted_level} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{person.full_name}</h1>
            {person.wanted_level != null && <p className={`wanted-label text-sm font-semibold ${wantedClass(person.wanted_level)}`}>{wantedLabel(person.wanted_level)}</p>}
            <p className="text-sm text-muted-foreground">
              Added {new Date(person.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <label className="cursor-pointer rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary">
            {uploading ? "Uploading…" : "Set photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={(e) => handlePhotoUpload(e.target.files)}
            />
          </label>
          <Button onClick={() => setEditOpen(true)}>Edit details</Button>
        </div>
      </div>

      <ActiveSummary person={person} vehicles={vehicles} records={records} />
      <div className="mt-4"><PersonIdentificationAlerts person={person} /></div>
      <dl className="mt-8 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {rows.map(([label, value]) => {
          const isNira = label === "ID Number (NIRA)";
          const isLicense = label === "Driver License Number";
          const isIdentification = isNira || isLicense;
          const identificationIssued = isNira ? person.national_id_issued_date : person.driver_license_issued_date;
          const identificationExpiry = isNira ? person.national_id_expiry_date : person.driver_license_expiry_date;
          const overdue = isIdentification ? identificationExpiryLabel(identificationExpiry) : null;
          return (
            <div
              key={label}
              className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr] sm:gap-4 sm:px-5"
            >
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:pt-0.5">
                {label}
              </dt>
              <dd className={isIdentification ? "flex flex-wrap items-baseline gap-x-3 text-sm" : "whitespace-pre-wrap text-sm"}>
                {value ? (
                  isIdentification ? (
                    <>
                      <span className={`font-semibold text-base ${overdue ? "text-destructive" : "text-foreground"}`}>{value}</span>
                      {(identificationIssued || identificationExpiry) && (
                        <span className="ml-auto mr-24 flex flex-wrap items-baseline gap-x-4">
                          {identificationIssued && (
                            <span className="font-semibold text-foreground">Issued {identificationIssued}</span>
                          )}
                          {identificationExpiry && (
                            <span className={`font-semibold ${overdue ? "text-destructive" : "text-foreground"}`}>
                              Expires {identificationExpiry}
                            </span>
                          )}
                          {overdue && <span className="font-semibold text-destructive">{overdue}</span>}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className={overdue ? "font-semibold text-destructive" : undefined}>{value}</span>
                      {overdue && <span className="ml-2 font-semibold text-destructive">· {overdue}</span>}
                    </>
                  )
                ) : (
                  <span className="text-muted-foreground">Not set</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      {[
        { title: "Somali National Identification Number", numberLabel: "ID Number (NIRA)", number: person.national_id, issued: person.national_id_issued_date, expiry: person.national_id_expiry_date, type: "National ID card" },
        { title: "Driver's license", numberLabel: "Driver License Number", number: person.driver_license_number, issued: person.driver_license_issued_date, expiry: person.driver_license_expiry_date, type: "Driver's license" },
      ].map((identification) => (
        <section key={identification.type} className="mt-8 border-b border-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{identification.title}</h2>
            <Button variant="outline" onClick={() => setEditOpen(true)}>Edit / upload</Button>
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div><dt className="field-label">{identification.numberLabel}</dt><dd className="break-all text-sm">{identification.number || "Not set"}</dd></div>
            <div><dt className="field-label">Issued date:</dt><dd className="text-sm">{identification.issued || "Not set"}</dd></div>
            <div><dt className="field-label">Expire date:</dt><dd className={identificationExpiryLabel(identification.expiry) ? "text-sm font-semibold text-destructive" : "text-sm"}>{identification.expiry || "Not set"}</dd><IdentificationExpiry date={identification.expiry} /></div>
          </dl>
          <IdentificationPictures key={`${id}-${identification.type}`} files={[]} savedFiles={files.filter((file) => file.document_type === identification.type)} documentType={identification.type} profile={person} />
        </section>
      ))}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Vehicle information</h2>
        <Button onClick={() => { setEditingVehicle(null); setVehicleOpen(true); }}>+ Add vehicle</Button>
      </div>
      {allVehicles.length > 0 && (
        <RecordSearchControls
          courts={courtNames}
          court={vehicleSearchCourt}
          onCourtChange={(c) => {
            setVehicleSearchCourt(c);
            setVehicleSearchQ("");
            setVehicleOwnership("");
            setVehicleSubmitted({ court: c, q: "", ownership: "" });
          }}
          query={vehicleSearchQ}
          onQueryChange={setVehicleSearchQ}
          ownership={vehicleOwnership}
          onOwnershipChange={(o) => {
            setVehicleOwnership(o);
            setVehicleSearchQ("");
            setVehicleSubmitted({ court: "", q: "", ownership: o });
          }}
          onSubmit={() => setVehicleSubmitted({ court: vehicleSearchCourt, q: vehicleSearchQ, ownership: vehicleOwnership })}
          queryLabel="Plate / registration number, color, make, model, year or case number"
          queryPlaceholder="Search plate / registration, color, make, model or year…"
          idPrefix="vehicle"
          showCourtSelector={false}
        />
      )}
      {vehicleSearched && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {shownVehicles.length > 0
            ? `${shownVehicles.length} of ${allVehicles.length} vehicle${allVehicles.length === 1 ? "" : "s"} shown for “${vehicleSubmitted.q.trim() || vehicleSubmitted.court || (vehicleSubmitted.ownership === "current" ? "Current Vehicle" : "Previous Vehicle")}”.`
            : `No vehicles found for “${vehicleSubmitted.q.trim() || vehicleSubmitted.court || (vehicleSubmitted.ownership === "current" ? "Current Vehicle" : "Previous Vehicle")}”.`}
        </p>
      )}
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {shownVehicles.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {vehicleSearched ? "No vehicles match this search." : "No vehicles added."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {shownVehicles.map((v) => {
              const plateExpired = isPlateExpired(v.plate_expiry_date);
              const expiredDays = daysSincePlateExpired(v.plate_expiry_date);
              return (
              <li key={v.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">
                    {[v.year, v.make, v.model].filter(Boolean).join(" ") || "Vehicle"}
                    {v.color ? (
                      <span className="ml-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        {v.color}
                      </span>
                    ) : null}
                    {v.deleted ? (
                      <span className="ml-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        Previous vehicle
                      </span>
                    ) : null}
                    {plateExpired ? (
                      <span className="ml-2 rounded-md bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground">
                        Plate expired · {expiredDays} day{expiredDays === 1 ? "" : "s"} since
                      </span>
                    ) : null}
                  </p>
                  <p className={plateExpired ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>
                    {[
                      v.case_number && `Case ${v.case_number}`,
                      v.plate_number && `Plate ${v.plate_number}`,
                      v.plate_renew_date && `Plate Renew Date: ${v.plate_renew_date}`,
                      v.plate_expiry_date && `Expiring Date: ${v.plate_expiry_date}`,
                      v.jurisdiction,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="mt-2 space-y-1">
                    <ExpiryStatusNotice label="Plate" date={v.plate_expiry_date} />
                    {!v.deleted && <>
                      <ExpiryStatusNotice label="NIRA" date={person.national_id_expiry_date} />
                      <ExpiryStatusNotice label="Driver License" date={person.driver_license_expiry_date} />
                    </>}
                  </div>
                </div>
                {!v.deleted && (
                  <>
                    <Button variant="outline" onClick={() => { setEditingVehicle(v); setVehicleOpen(true); }}>Edit</Button>
                    {canDelete && <Button variant="destructive" onClick={() => handleDeleteVehicle(v)}>Remove</Button>}
                  </>
                )}
              </li>
              );
            })}
          </ul>
        )}
      </div>


      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Family</h2>
        <div className="flex gap-2">
          <Link
            to="/people/$id/family"
            params={{ id }}
            className="rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary"
          >
            View family tree
          </Link>
          <Button onClick={() => setEditOpen(true)}>+ Link family</Button>
        </div>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {family.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No family members linked.</p>
        ) : (
          <ul className="divide-y divide-border">
            {family.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="w-20 rounded-md bg-secondary px-2 py-0.5 text-center text-xs font-medium capitalize text-secondary-foreground">
                  {f.relationship}
                </span>
                <Link to="/people/$id" params={{ id: f.person.id }} className="font-medium hover:underline">
                  {f.person.full_name}
                </Link>
                {f.person.date_of_birth && (
                  <span className="text-xs text-muted-foreground">b. {f.person.date_of_birth}</span>
                )}
                {f.marriage_date && <span className="text-xs text-muted-foreground">Married {f.marriage_date}</span>}
                {f.divorce_date && <span className="text-xs text-muted-foreground">Divorced {f.divorce_date}</span>}
                <Button variant="outline" onClick={() => setEditOpen(true)}>Edit relationship</Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Criminal records</h2>
        <Button onClick={() => { setEditingRecord(null); setRecordOpen(true); }}>+ Add criminal record</Button>
      </div>
      {records.length > 0 && (
        <RecordSearchControls
          courts={courtNames}
          court=""
          query={recordSearchQ}
          onQueryChange={setRecordSearchQ}
          onSubmit={() => setRecordSubmitted({ court: "", q: recordSearchQ })}
          showCourtSelector={false}
          queryLabel="Case number, offense or case status"
          queryPlaceholder="Case number, offense, open, under investigation, pending or closed…"
        />
      )}
      {recordSearched && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {shownRecords.length > 0
            ? `${shownRecords.length} of ${records.length} record${records.length === 1 ? "" : "s"} shown for “${recordSubmitted.q.trim() || recordSubmitted.court}”.`
            : `No records found for “${recordSubmitted.q.trim() || recordSubmitted.court}”.`}
        </p>
      )}
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {shownRecords.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {recordSearched ? "No records match this search." : "No criminal records."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {shownRecords.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <Link
                  to="/cases/$id"
                  params={{ id: r.id }}
                  className="min-w-0 flex-1 text-sm"
                >
                  <p className="font-semibold">
                    {r.offense}
                    {r.status ? (
                      <span className={`ml-2 ${caseStatusBadgeClass(r.status)}`}>
                        {r.status}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[r.offense_date, r.case_number && `Case ${r.case_number}`, r.jurisdiction]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {r.sentence && <p className="mt-1">Sentence Date (Jail Time): {r.sentence}</p>}
                  {r.notes && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{r.notes}</p>}
                  <p className="mt-1 font-medium text-primary">Open case →</p>
                </Link>
                <Button variant="outline" onClick={() => { setEditingRecord(r); setRecordOpen(true); }}>Edit</Button>
                {canDelete && <Button variant="destructive" onClick={() => handleDeleteRecord(r)}>Remove</Button>}
              </li>
            ))}
          </ul>
        )}
      </div>


      <div className="mt-8 rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold tracking-tight">AI profile summary</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick the criminal records and vehicle details to include, then generate a factual
          summary based only on the saved registry data.
        </p>

        {records.length === 0 && vehicles.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Add at least one criminal record or vehicle first.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {records.length > 0 && (
              <div>
                <p className="field-label">Criminal records to include</p>
                <ul className="mt-1 space-y-1">
                  {records.map((r) => (
                    <li key={r.id} className="flex items-start gap-2 text-sm">
                      <input
                        id={`ai-rec-${r.id}`}
                        type="checkbox"
                        className="mt-0.5"
                        checked={selectedRecordIds.has(r.id)}
                        onChange={() => toggleId(setSelectedRecordIds, r.id)}
                      />
                      <label htmlFor={`ai-rec-${r.id}`} className="min-w-0 cursor-pointer">
                        <span className="font-medium">{r.offense}</span>
                        {r.offense_date ? <span className="text-muted-foreground"> · {r.offense_date}</span> : null}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {vehicles.length > 0 && (
              <div>
                <p className="field-label">Vehicle details to include</p>
                <ul className="mt-1 space-y-1">
                  {vehicles.map((v) => (
                    <li key={v.id} className="flex items-start gap-2 text-sm">
                      <input
                        id={`ai-veh-${v.id}`}
                        type="checkbox"
                        className="mt-0.5"
                        checked={selectedVehicleIds.has(v.id)}
                        onChange={() => toggleId(setSelectedVehicleIds, v.id)}
                      />
                      <label htmlFor={`ai-veh-${v.id}`} className="min-w-0 cursor-pointer">
                        <span className="font-medium">
                          {[v.year, v.make, v.model].filter(Boolean).join(" ") || "Vehicle"}
                        </span>
                        {v.plate_number ? <span className="text-muted-foreground"> · {v.plate_number}</span> : null}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <Button onClick={handleGenerateSummary} disabled={summaryBusy || (records.length === 0 && vehicles.length === 0)}>
            {summaryBusy ? "Generating…" : "Generate AI summary"}
          </Button>
          {summaryText && (
            <Button
              variant="ghost"
              onClick={() => {
                setSummaryText(null);
                setSummaryError(null);
              }}
            >
              Clear
            </Button>
          )}
        </div>

        {summaryError && (
          <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {summaryError}
          </p>
        )}
        {summaryText && (
          <div className="mt-4 whitespace-pre-wrap rounded-lg border border-border bg-background p-4 text-sm leading-relaxed">
            {summaryText}
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Documents</h2>
        <label className="cursor-pointer rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          {uploading ? "Uploading…" : "+ Upload files"}
          <input
            type="file"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => handleUpload(e.target.files)}
          />
        </label>
      </div>

      {files.length > 0 && (
        <input
          className="field-input mt-4 max-w-sm"
          placeholder="Search type, identification number or file…"
          aria-label="Search documents"
          value={docSearch}
          onChange={(e) => setDocSearch(e.target.value)}
        />
      )}
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {files.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No documents attached yet.
          </p>
        ) : shownFiles.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No documents match "{docSearch}".</p>
        ) : (
          <ul className="divide-y divide-border">
            {shownFiles.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Button variant="secondary" aria-label={`View ${file.file_name}`} className="h-9 w-9 shrink-0 p-0 text-xs font-bold" onClick={() => setViewingFile(file)}>
                  {file.file_name.split(".").pop()?.slice(0, 3).toUpperCase() || "FILE"}
                </Button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {file.document_type && (
                      <span className="mr-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        {file.document_type}
                      </span>
                    )}
                    {file.replaced_at && <span className="mr-2 text-xs text-muted-foreground">Old image</span>}
                    {file.case_status && (
                      <span className={`mr-2 ${caseStatusBadgeClass(file.case_status)}`}>
                        {file.case_status}
                      </span>
                    )}
                    <Button variant="ghost" className="max-w-full justify-start p-0 text-left" onClick={() => setViewingFile(file)}>
                      {file.file_name}
                    </Button>
                  </p>
                  <p className={identificationExpiryLabel(file.expiry_date) ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                    {file.document_date ? `Dated ${file.document_date} · ` : ""}
                    {file.expiry_date
                      ? `${file.expiry_date < new Date().toISOString().slice(0, 10) ? "Expired" : "Expires"} ${file.expiry_date} · `
                      : ""}
                    {formatBytes(file.file_size)}
                    {file.created_at ? ` · ${new Date(file.created_at).toLocaleDateString()}` : ""}
                  </p>
                  <IdentificationExpiry date={file.expiry_date} />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => handleDownload(file)}>
                    Download
                  </Button>
                  <Link to="/documents/$id" params={{ id: file.id }} className="self-center text-sm text-primary hover:underline">Details</Link>
                  <FileRemovalControls personId={id} fileId={file.id} fileName={file.file_name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PersonForm open={editOpen} person={person} onClose={() => setEditOpen(false)} />
      {viewingFile && <FileViewer path={viewingFile.file_path} name={viewingFile.file_name} mimeType={viewingFile.mime_type} onClose={() => setViewingFile(null)} />}
      {viewingPhoto && person.photo_path && <FileViewer path={person.photo_path} name={`${person.full_name} photo`} mimeType="image/jpeg" onClose={() => setViewingPhoto(false)} />}
      <RecordChangeHistory personId={id} />
      <RecordEditForm personId={id} record={editingRecord} open={recordOpen} onClose={() => setRecordOpen(false)} />
      <VehicleEditForm personId={id} vehicle={editingVehicle} open={vehicleOpen} onClose={() => setVehicleOpen(false)} />
        </div>
      </main>
    </div>
  );
}
