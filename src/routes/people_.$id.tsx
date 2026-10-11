import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { listCourts } from "@/lib/courts.functions";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  getPerson,
  addPersonFile,
  deletePersonFile,
  setPersonPhoto,
  addCriminalRecord,
  deleteCriminalRecord,
  deleteVehicle,
  getFamily,
  type PersonFileRow,
  type PersonRow,
  type CriminalRecordRow,
  type VehicleRow,
} from "@/lib/people.functions";
import { PersonForm } from "@/components/person-form";
import { AppHeader } from "@/components/app-header";
import { Button, Modal } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";
import { generateProfileSummary } from "@/lib/ai.functions";

export const Route = createFileRoute("/people_/$id")({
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
  const removeFile = useServerFn(deletePersonFile);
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
  const [recordOpen, setRecordOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removingFileId, setRemovingFileId] = useState<string | null>(null);
  const [docSearch, setDocSearch] = useState("");
  const docNeedle = docSearch.trim().toLowerCase();
  const shownFiles = docNeedle
    ? files.filter((f) =>
      [f.file_name, f.document_type ?? "", f.case_status ?? ""].some((t) => t.toLowerCase().includes(docNeedle)),
      )
    : files;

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

  async function handleDeleteFile(file: PersonFileRow) {
    if (!window.confirm(`Remove "${file.file_name}"?`)) return;
    setRemovingFileId(file.id);
    try {
      await removeFile({ data: { id: file.id } });
      await queryClient.invalidateQueries({ queryKey: ["person", id] });
      toast.success("File removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove the file");
    } finally {
      setRemovingFileId(null);
    }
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
    ["Phone", person.phone],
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
          {person.photo_path ? (
            <PhotoThumb path={person.photo_path} />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-xl font-bold text-secondary-foreground">
              {person.full_name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{person.full_name}</h1>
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

      <dl className="mt-8 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_1fr] sm:gap-4 sm:px-5"
          >
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:pt-0.5">
              {label}
            </dt>
            <dd className="whitespace-pre-wrap text-sm">
              {value ? value : <span className="text-muted-foreground">Not set</span>}
            </dd>
          </div>
        ))}
      </dl>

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
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Criminal history</h2>
        <Button onClick={() => setRecordOpen(true)}>+ Add record</Button>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {records.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No criminal records.</p>
        ) : (
          <ul className="divide-y divide-border">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 text-sm">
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
                </div>
                <Button variant="destructive" onClick={() => handleDeleteRecord(r)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Vehicle information</h2>
        <Button onClick={() => setEditOpen(true)}>+ Add vehicle</Button>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
        {vehicles.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No vehicles added. Use “Edit details” to add one.</p>
        ) : (
          <ul className="divide-y divide-border">
            {vehicles.map((v) => (
              <li key={v.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">
                    {[v.year, v.make, v.model].filter(Boolean).join(" ") || "Vehicle"}
                    {v.color ? (
                      <span className="ml-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        {v.color}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      v.plate_number && `Plate ${v.plate_number}`,
                      v.insurance && `Insurance: ${v.insurance}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button variant="destructive" onClick={() => handleDeleteVehicle(v)}>
                  Remove
                </Button>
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
          placeholder="Search documents by name or type…"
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
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-xs font-bold text-secondary-foreground">
                  {file.file_name.split(".").pop()?.slice(0, 3).toUpperCase() || "FILE"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {file.document_type && (
                      <span className="mr-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        {file.document_type}
                      </span>
                    )}
                    {file.case_status && (
                      <span className={`mr-2 ${caseStatusBadgeClass(file.case_status)}`}>
                        {file.case_status}
                      </span>
                    )}
                    <Link to="/documents/$id" params={{ id: file.id }} className="hover:underline">
                      {file.file_name}
                    </Link>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {file.document_date ? `Dated ${file.document_date} · ` : ""}
                    {file.expiry_date
                      ? `${file.expiry_date < new Date().toISOString().slice(0, 10) ? "Expired" : "Expires"} ${file.expiry_date} · `
                      : ""}
                    {formatBytes(file.file_size)}
                    {file.created_at ? ` · ${new Date(file.created_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => handleDownload(file)}>
                    Download
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={removingFileId === file.id}
                    onClick={() => handleDeleteFile(file)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <PersonForm open={editOpen} person={person} onClose={() => setEditOpen(false)} />
      <RecordForm personId={id} open={recordOpen} onClose={() => setRecordOpen(false)} />
        </div>
      </main>
    </div>
  );
}

function PhotoThumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.storage
      .from("person-files")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (active && data?.signedUrl) setUrl(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [path]);

  if (!url) {
    return (
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-sm text-muted-foreground">
        …
      </span>
    );
  }
  return <img src={url} alt="Person photo" className="h-16 w-16 rounded-2xl object-cover" />;
}

const emptyRecord = {
  offense: "",
  offense_date: "",
  case_number: "",
  jurisdiction: "",
  status: "",
  sentence: "",
  notes: "",
};

function RecordForm({
  personId,
  open,
  onClose,
}: {
  personId: string;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(addCriminalRecord);
  const [v, setV] = useState(emptyRecord);
  const [busy, setBusy] = useState(false);
  const { data: courts = [] } = useQuery({ queryKey: ["courts"], queryFn: () => listCourts() });
  useEffect(() => {
    if (open) setV(emptyRecord);
  }, [open]);
  const set = (k: keyof typeof emptyRecord, val: string) => setV((x) => ({ ...x, [k]: val }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await save({ data: { person_id: personId, ...v } });
      await queryClient.invalidateQueries({ queryKey: ["person", personId] });
      toast.success("Record added");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Add criminal record" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="cr-offense">Offense *</label>
          <input id="cr-offense" required className="field-input" value={v.offense} onChange={(e) => set("offense", e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="cr-date">Date</label>
            <input id="cr-date" type="date" className="field-input" value={v.offense_date} onChange={(e) => set("offense_date", e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="cr-case">Case number</label>
            <input id="cr-case" className="field-input" placeholder={courts.find((c) => c.name === v.jurisdiction)?.case_prefix} value={v.case_number} onChange={(e) => set("case_number", e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="cr-jur">Court Names</label>
            <select id="cr-jur" className="field-input" value={v.jurisdiction} onChange={(e) => set("jurisdiction", e.target.value)}>
              <option value="">—</option>
              {courts.map((c) => (
                <option key={c.id} value={c.name}>{c.name} — {c.jurisdiction}</option>
              ))}
            </select>
            {courts.length === 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                No courts yet — add them on the <Link to="/courts" className="underline">Courts</Link> page.
              </p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="cr-status">Status</label>
            <select id="cr-status" className="field-input" value={v.status} onChange={(e) => set("status", e.target.value)}>
              <option value="">—</option>
              <option>Charged</option>
              <option>Pending</option>
              <option>Convicted</option>
              <option>Acquitted</option>
              <option>Dismissed</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="cr-sentence">Sentence Date (Jail Time)</label>
          <input id="cr-sentence" className="field-input" value={v.sentence} onChange={(e) => set("sentence", e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="cr-notes">Notes</label>
          <textarea id="cr-notes" className="field-input min-h-20" value={v.notes} onChange={(e) => set("notes", e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Add record"}</Button>
        </div>
      </form>
    </Modal>
  );
}
