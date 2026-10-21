import { useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  createPerson,
  updatePerson,
  updateOfficialPerson,
  setPersonPhoto,
  getPerson,
  addCriminalRecord,
  updateCriminalRecord,
  deleteCriminalRecord,
  addVehicle,
  updateVehicle,
  deleteVehicle,
  addPersonFile,
  getFamily,
  addRelationship,
  updateRelationship,
  deleteRelationship,
  listPeopleOptions,
  RELATION_VALUES,
  type Relation,
  type PersonRow,
  type CriminalRecordRow,
  type VehicleRow,
} from "@/lib/people.functions";
import { Modal, Button } from "@/components/ui-bits";
import { caseStatusSelectClass } from "@/lib/utils";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { wantedClass } from "@/lib/wanted";
import { PERSON_STATUSES, personStatus, personStatusLabel, personStatusSchema, type PersonStatus } from "@/lib/person-status";
import { IdentificationExpiry } from "@/components/identification-expiry";
import { identificationFieldsSchema, identificationExpiryLabel, identificationExpiryFromIssued, type IdentificationType } from "@/lib/identification";
import { plateExpiryFromRenewal } from "@/lib/vehicle-input";
import { IdentificationPictures, type SavedIdentificationPicture } from "@/components/identification-pictures";
import { validateIdentificationUploads } from "@/lib/identification-upload";
import { PhoneEntry } from "@/components/phone-entry";
import { splitPhoneEntry, serializePhoneEntry, type PhoneEntryValue } from "@/lib/phone-entry";
import { canEditOfficialDetails, canBrowsePeopleWithoutLookup, personRefreshKeys } from "@/lib/editing-location";

const emptyValues = {
  first_name: "",
  middle_name: "",
  last_name: "",
  date_of_birth: "",
  date_of_death: "",
  gender: "",
  national_id: "",
  national_id_issued_date: "",
  national_id_expiry_date: "",
  driver_license_number: "",
  driver_license_issued_date: "",
  driver_license_expiry_date: "",
  phone: "",
  email: "",
  house_number: "",
  apartment_number: "",
  address: "",
  city: "",
  state: "",
  zip_code: "",
  country: "",
  notes: "",
  marital_status: "",
  military_status: "",
};
type FieldName = keyof typeof emptyValues;

type Field = { key: FieldName; label: string; type?: string; wide?: boolean };
type Section = { title: string; fields: Field[] };

const sections: Section[] = [
  {
    title: "Personal details",
    fields: [
      { key: "first_name", label: "First name *" },
      { key: "middle_name", label: "Middle name" },
      { key: "last_name", label: "Last name" },
      { key: "gender", label: "Gender" },
      { key: "date_of_birth", label: "Date of birth", type: "date" },
      { key: "date_of_death", label: "Date of death", type: "date" },
    ],
  },
  {
    title: "Identification",
    fields: [],
  },
  {
    title: "Contact",
    fields: [
      { key: "phone", label: "Phone number" },
      { key: "email", label: "Email", type: "email" },
    ],
  },
  {
    title: "Address",
    fields: [
      { key: "house_number", label: "House number" },
      { key: "apartment_number", label: "Apartment number" },
      { key: "address", label: "Street address", wide: true },
      { key: "city", label: "City" },
      { key: "state", label: "State" },
      { key: "zip_code", label: "Zip code" },
      { key: "country", label: "Country" },
    ],
  },
];

const emptyRecord = {
  offense: "",
  offense_date: "",
  case_number: "",
  jurisdiction: "",
  status: "",
  sentence: "",
  notes: "",
};
type RecordFields = typeof emptyRecord;
type RecordEntry = RecordFields & { key: string; id?: string; file: File | null };

const CASE_STATUSES = ["PENDING", "OPEN", "CLOSED"];

const recordFields: { key: keyof RecordFields; label: string; type?: string; wide?: boolean }[] = [
  { key: "offense", label: "Offense" },
  { key: "offense_date", label: "Offense date", type: "date" },
  { key: "case_number", label: "Case number" },
  { key: "jurisdiction", label: "Court Names" },
  { key: "sentence", label: "Sentence Date (Jail Time)" },
  { key: "notes", label: "Notes", wide: true },
];

let recordKeyCounter = 0;
const nextRecordKey = () => `rec-${++recordKeyCounter}`;

const isBlankRecord = (r: RecordEntry) =>
  recordFields.every((f) => r[f.key].trim() === "");

const emptyVehicle = {
  make: "",
  model: "",
  year: "",
  color: "",
  plate_number: "",
  registration_number: "",
  plate_renew_date: "",
  plate_expiry_date: "",
};
type VehicleFields = typeof emptyVehicle;
type VehicleEntry = VehicleFields & { key: string; id?: string };

const vehicleFields: { key: keyof VehicleFields; label: string; type?: string; wide?: boolean }[] = [
  { key: "make", label: "Make" },
  { key: "model", label: "Model" },
  { key: "year", label: "Year" },
  { key: "color", label: "Color" },
  { key: "plate_number", label: "Plate number" },
  { key: "registration_number", label: "Registration number" },
  { key: "plate_renew_date", label: "Plate Renew Date:", type: "date" },
  { key: "plate_expiry_date", label: "Expiring Date:", type: "date" },
];

let vehicleKeyCounter = 0;
const nextVehicleKey = () => `veh-${++vehicleKeyCounter}`;

const isBlankVehicle = (v: VehicleEntry) =>
  vehicleFields.every((f) => v[f.key].trim() === "");

export const DOCUMENT_TYPES = [
  "Passport",
  "National ID card",
  "Driver's license",
  "Birth certificate",
  "Death certificate",
  "Marriage certificate",
  "Court document",
  "Police report",
  "Other",
];

type FamilyEntry = { key: string; id?: string; relationship: Relation; related_person_id: string; name?: string; marriage_date?: string; divorce_date?: string };
type DocEntry = { key: string; type: string; date: string; expiry?: string; caseStatus: string; file: File | null };
let miscKey = 0;
const nextKey = (p: string) => `${p}-${++miscKey}`;
const relationLabel: Record<Relation, string> = {
  spouse: "Spouse",
  child: "Child",
  parent: "Parent",
  father: "Father",
  mother: "Mother",
  daughter: "Daughter",
  son: "Son",
  wife: "Wife",
  husband: "Husband",
};
const SPOUSE_RELATIONS: Relation[] = ["wife", "husband", "spouse"];

export function PersonForm({
  open,
  person,
  onClose,
}: {
  open: boolean;
  person: Partial<PersonRow> | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const officialEditable = canEditOfficialDetails(pathname, !person?.id);
  const dashboardManagement = canBrowsePeopleWithoutLookup(pathname);
  const { canDelete } = useRecordPermissions();
  const queryClient = useQueryClient();
  const saveNew = useServerFn(createPerson);
  const saveExisting = useServerFn(updatePerson);
  const saveOfficial = useServerFn(updateOfficialPerson);
  const savePhoto = useServerFn(setPersonPhoto);
  const loadPerson = useServerFn(getPerson);
  const addRecordFn = useServerFn(addCriminalRecord);
  const updateRecordFn = useServerFn(updateCriminalRecord);
  const deleteRecordFn = useServerFn(deleteCriminalRecord);
  const addVehicleFn = useServerFn(addVehicle);
  const updateVehicleFn = useServerFn(updateVehicle);
  const deleteVehicleFn = useServerFn(deleteVehicle);
  const [values, setValues] = useState(emptyValues);
  const [status, setStatus] = useState<PersonStatus>("unknown");
  const [phoneEntry, setPhoneEntry] = useState<PhoneEntryValue>({ countryCode: "", number: "" });
  const [phoneEdited, setPhoneEdited] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [wantedLevel, setWantedLevel] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [records, setRecords] = useState<RecordEntry[]>([]);
  const [vehicles, setVehicles] = useState<VehicleEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [family, setFamily] = useState<FamilyEntry[]>([]);
  const [docs, setDocs] = useState<DocEntry[]>([]);
  const [idFiles, setIdFiles] = useState<File[]>([]);
  const [licenseFiles, setLicenseFiles] = useState<File[]>([]);
  const [idType, setIdType] = useState<IdentificationType | "">("");
  const [savedIdentificationFiles, setSavedIdentificationFiles] = useState<SavedIdentificationPicture[]>([]);
  const [peopleOptions, setPeopleOptions] = useState<{ id: string; full_name: string; date_of_birth: string | null }[]>([]);
  const loadFamily = useServerFn(getFamily);
  const addRelFn = useServerFn(addRelationship);
  const updateRelFn = useServerFn(updateRelationship);
  const deleteRelFn = useServerFn(deleteRelationship);
  const loadOptions = useServerFn(listPeopleOptions);
  const addFileFn = useServerFn(addPersonFile);

  async function removeFamily(entry: FamilyEntry) {
    if (entry.id) {
      try {
        await deleteRelFn({ data: { id: entry.id } });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not remove link");
        return;
      }
      if (person?.id) await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
    }
    setFamily((fs) => fs.filter((f) => f.key !== entry.key));
  }

  async function saveFamily(personId: string) {
    for (const f of family) {
      if (!f.related_person_id) continue;
      const values = { person_id: personId, related_person_id: f.related_person_id, relationship: f.relationship, marriage_date: f.marriage_date ?? "", divorce_date: f.divorce_date ?? "" };
      if (f.id) await updateRelFn({ data: { id: f.id, values } });
      else await addRelFn({ data: { ...values, relationship: f.relationship as "father" | "mother" | "daughter" | "son" | "wife" | "husband" } });
    }
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["person", personId, "family"] }), queryClient.invalidateQueries({ queryKey: ["family-events"] }), queryClient.invalidateQueries({ queryKey: ["record-changes"] })]);
  }

  async function saveDocs(personId: string) {
    const identificationDocs: DocEntry[] = [];
    idFiles.forEach((file, index) => identificationDocs.push({ key: `id-card-${index}`, type: "National ID card", date: values.national_id_issued_date, expiry: values.national_id_expiry_date, caseStatus: "", file }));
    licenseFiles.forEach((file, index) => identificationDocs.push({ key: `driver-license-${index}`, type: "Driver's license", date: values.driver_license_issued_date, expiry: values.driver_license_expiry_date, caseStatus: "", file }));
    const uploads = [...docs, ...identificationDocs];
    validateIdentificationUploads(savedIdentificationFiles, uploads.filter((d) => d.file).map((d) => ({ document_type: d.type, mime_type: d.file?.type ?? "" })));
    for (const d of uploads) {
      if (!d.file) continue;
      const path = `${personId}/${crypto.randomUUID()}-${d.file.name.replace(/[/\\]/g, "_")}`;
      const { error } = await supabase.storage.from("person-files").upload(path, d.file);
      if (error) throw error;
      await addFileFn({
        data: {
          person_id: personId,
          file_name: d.file.name,
          file_path: path,
          mime_type: d.file.type || "",
          file_size: d.file.size,
          document_type: d.type,
          document_date: d.date,
          expiry_date: d.expiry ?? "",
          case_status: d.caseStatus,
        },
      });
    }
  }

  async function uploadPhoto(personId: string) {
    if (!photo) return;
    const path = `${personId}/photo-${crypto.randomUUID()}-${photo.name.replace(/[/\\]/g, "_")}`;
    const { error: uploadError } = await supabase.storage
      .from("person-files")
      .upload(path, photo);
    if (uploadError) throw uploadError;
    await savePhoto({ data: { id: personId, photo_path: path } });
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(Boolean(person?.id));
    setLoadError(false);
    const next = { ...emptyValues };
    const src = (person ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(next) as FieldName[]) {
      const v = src[k];
      if (typeof v === "string") next[k] = v;
    }
    if (!next.first_name && typeof src["full_name"] === "string") {
      next.first_name = src["full_name"] as string;
    }
    setValues(next);
    setStatus(personStatus(person?.person_status));
    setPhoneEntry(splitPhoneEntry(next.phone));
    setPhoneEdited(false);
    setPhoto(null);
    setWantedLevel(person?.wanted_level !== null && person?.wanted_level !== undefined && person.wanted_level >= 1 && person.wanted_level <= 5 ? (person.wanted_level as 1 | 2 | 3 | 4 | 5) : null);
    setRecords([]);
    setVehicles([]);
    setFamily([]);
    setDocs([]);
    setIdFiles([]);
    setLicenseFiles([]);
    setIdType(typeof src["driver_license_number"] === "string" && src["driver_license_number"] && !next.national_id ? "license" : next.national_id ? "nira" : "");
    setSavedIdentificationFiles([]);
    loadOptions().then(setPeopleOptions).catch(() => {});
    if (person?.id) {
      loadFamily({ data: { id: person.id } })
        .then((links) =>
          setFamily(
            links.map((l) => ({
              key: nextKey("fam"),
              id: l.id,
              relationship: l.relationship,
              related_person_id: l.person.id,
              name: l.person.full_name,
              marriage_date: l.marriage_date ?? "",
              divorce_date: l.divorce_date ?? "",
            })),
          ),
        )
        .catch(() => {});
      loadPerson({ data: { id: person.id } })
        .then((res) => {
          if (cancelled) return;
          setStatus(personStatus(res.person.person_status));
          setWantedLevel(res.person.wanted_level as 1 | 2 | 3 | 4 | 5 | null);
          setIdType(res.person.national_id ? "nira" : res.person.driver_license_number ? "license" : "");
          setPhoneEntry(splitPhoneEntry(res.person.phone ?? ""));
          setPhoneEdited(false);
          setValues((current) => {
            const loaded = { ...current };
            for (const k of Object.keys(emptyValues) as FieldName[]) {
              const value = res.person[k];
              loaded[k] = typeof value === "string" ? value : "";
            }
            return loaded;
          });
          setSavedIdentificationFiles(res.files.filter((file) => file.document_type === "National ID card" || file.document_type === "Driver's license"));
          setRecords(
            (res.records as CriminalRecordRow[]).map((r) => ({
              key: nextRecordKey(),
              id: r.id,
              offense: r.offense ?? "",
              offense_date: r.offense_date ?? "",
              case_number: r.case_number ?? "",
              jurisdiction: r.jurisdiction ?? "",
              status: r.status ?? "",
              sentence: r.sentence ?? "",
              notes: r.notes ?? "",
              file: null,
            })),
          );
          setVehicles(
            (res.vehicles as VehicleRow[]).map((v) => ({
              key: nextVehicleKey(),
              id: v.id,
              make: v.make ?? "",
              model: v.model ?? "",
              year: v.year ?? "",
              color: v.color ?? "",
              plate_number: v.plate_number ?? "",
              registration_number: v.registration_number ?? "",
              plate_renew_date: v.plate_renew_date ?? "",
              plate_expiry_date: v.plate_expiry_date ?? "",
            })),
          );
        })
        .catch(() => { if (!cancelled) setLoadError(true); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }
    return () => { cancelled = true; };
  }, [open, person, loadPerson, loadFamily, loadOptions]);

  const set = (field: FieldName, value: string) => setValues((v) => ({ ...v, [field]: value }));

  const setRecord = (key: string, field: keyof RecordFields, value: string) =>
    setRecords((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const addRecord = () => setRecords((rs) => [...rs, { key: nextRecordKey(), ...emptyRecord, file: null }]);

  async function removeRecord(entry: RecordEntry) {
    if (entry.id) {
      try {
        await deleteRecordFn({ data: { id: entry.id } });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not remove record");
        return;
      }
      if (person?.id) {
        await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
      }
    }
    setRecords((rs) => rs.filter((r) => r.key !== entry.key));
  }

  async function saveRecords(personId: string) {
    for (const r of records) {
      const payload = {
        offense: r.offense,
        offense_date: r.offense_date,
        case_number: r.case_number,
        jurisdiction: r.jurisdiction,
        status: r.status,
        sentence: r.sentence,
        notes: r.notes,
      };
      let recordId = r.id;
      if (r.id) {
        await updateRecordFn({ data: { id: r.id, ...payload } });
      } else if (!isBlankRecord(r)) {
        const created = await addRecordFn({ data: { person_id: personId, ...payload } });
        recordId = created.id;
      }
      if (r.file && recordId) {
        const path = `${personId}/${crypto.randomUUID()}-${r.file.name.replace(/[/\\]/g, "_")}`;
        const { error } = await supabase.storage.from("person-files").upload(path, r.file);
        if (error) throw error;
        await addFileFn({
          data: {
            person_id: personId,
            file_name: r.file.name,
            file_path: path,
            mime_type: r.file.type || "",
            file_size: r.file.size,
            document_type: "Court document",
            document_date: "",
            expiry_date: "",
            case_status: r.status,
            criminal_record_id: recordId,
          },
        });
      }
    }
  }

  const setVehicle = (key: string, field: keyof VehicleFields, value: string) =>
    setVehicles((vs) => vs.map((v) => (v.key === key ? { ...v, [field]: value, ...(field === "plate_renew_date" ? { plate_expiry_date: plateExpiryFromRenewal(value) ?? "" } : {}) } : v)));

  const addVehicleEntry = () =>
    setVehicles((vs) => [...vs, { key: nextVehicleKey(), ...emptyVehicle }]);

  async function removeVehicle(entry: VehicleEntry) {
    if (entry.id) {
      try {
        await deleteVehicleFn({ data: { id: entry.id } });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not remove vehicle");
        return;
      }
      if (person?.id) {
        await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
      }
    }
    setVehicles((vs) => vs.filter((v) => v.key !== entry.key));
  }

  async function saveVehicles(personId: string) {
    for (const v of vehicles) {
      const payload = {
        make: v.make,
        model: v.model,
        year: v.year,
        color: v.color,
        plate_number: v.plate_number,
        registration_number: v.registration_number,
        plate_renew_date: v.plate_renew_date,
        plate_expiry_date: v.plate_expiry_date,
      };
      if (v.id) {
        await updateVehicleFn({ data: { id: v.id, ...payload } });
      } else if (!isBlankVehicle(v)) {
        await addVehicleFn({ data: { person_id: personId, ...payload } });
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || loadError) return;
    setBusy(true);
    try {
      if (!idType) {
        toast.error("Select ID Number (NIRA) or Driver License");
        return;
      }
      identificationFieldsSchema.parse(values);
      const savedValues = { ...values, person_status: personStatusSchema.parse(status), phone: phoneEdited ? serializePhoneEntry(phoneEntry) : values.phone };
      validateIdentificationUploads(savedIdentificationFiles, [
        ...idFiles.map((file) => ({ document_type: "National ID card", mime_type: file.type })),
        ...licenseFiles.map((file) => ({ document_type: "Driver's license", mime_type: file.type })),
        ...docs.filter((d) => d.file).map((d) => ({ document_type: d.type, mime_type: d.file?.type ?? "" })),
      ]);
      if (person?.id) {
        let photoPath: string | undefined;
        if (photo) {
          photoPath = `${person.id}/photo-${crypto.randomUUID()}-${photo.name.replace(/[/\\]/g, "_")}`;
          const { error } = await supabase.storage.from("person-files").upload(photoPath, photo);
          if (error) throw error;
        }
        await saveExisting({ data: { id: person.id, ...savedValues, wanted_level: wantedLevel, ...(photoPath ? { photo_path: photoPath } : {}) } });
        if (officialEditable) {
          await saveOfficial({ data: { id: person.id, marital_status: values.marital_status, military_status: values.military_status } });
          await saveFamily(person.id);
        }
        if (dashboardManagement) {
          await saveRecords(person.id);
          await saveVehicles(person.id);
        }
        await saveDocs(person.id);
        await Promise.all(personRefreshKeys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
        toast.success("Changes saved");
        onClose();
      } else {
        const created = await saveNew({ data: { ...savedValues, wanted_level: wantedLevel } });
        await uploadPhoto(created.id);
        await saveRecords(created.id);
        await saveVehicles(created.id);
        await saveFamily(created.id);
        await saveDocs(created.id);
        await Promise.all(personRefreshKeys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
        toast.success("Person added");
        onClose();
        if (!dashboardManagement) navigate({ to: "/people/$id", params: { id: created.id } });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={person?.id ? "Edit person" : "Add person"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {loading && <p role="status" className="text-sm text-muted-foreground">Loading profile…</p>}
        {loadError && <p role="alert" className="text-sm text-destructive">Could not load the saved profile. Close and try again.</p>}
        <fieldset disabled={loading || loadError || busy} className="space-y-4">
        <div className="flex justify-end">
          <div className="flex items-center gap-2">
            <label className="field-label mb-0" htmlFor="pf-wanted-level">Wanted</label>
            <select id="pf-wanted-level" className={`field-input wanted-select h-8 w-40 py-0 text-xs ${wantedClass(wantedLevel)}`} value={wantedLevel ?? ""} onChange={(e) => {
              const value = e.target.value;
              const n = Number(value);
              setWantedLevel(n >= 1 && n <= 5 ? (n as 1 | 2 | 3 | 4 | 5) : null);
            }}>
              <option value="">Not wanted</option>
              <option value="1">Level 1 · Red (most wanted)</option>
              <option value="2">Level 2 · Orange</option>
              <option value="3">Level 3 · Yellow</option>
              <option value="4">Level 4 · Maroon</option>
              <option value="5">Level 5 · Purple (least wanted)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="pf-photo">
            Profile picture
          </label>
          <input
            id="pf-photo"
            type="file"
            accept="image/*"
            className="field-input file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
          {photo && (
            <p className="mt-1 text-xs text-muted-foreground">Selected: {photo.name}</p>
          )}
        </div>
        {sections.map((section) => (
          <Fragment key={section.title}>
          <fieldset className="space-y-4 rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {section.title}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {section.title === "Personal details" && <div>
                <label className="field-label" htmlFor="pf-person-status">Person status</label>
                <select id="pf-person-status" className="field-input" value={status} onChange={(e) => setStatus(personStatusSchema.parse(e.target.value))}>
                  {PERSON_STATUSES.map((value) => <option key={value} value={value}>{personStatusLabel(value)}</option>)}
                </select>
              </div>}
              {section.fields.map((f) => (
                <div key={f.key} className={f.wide || f.key === "phone" ? "sm:col-span-2" : undefined}>
                  {f.key !== "phone" && <label className="field-label" htmlFor={`pf-${f.key}`}>
                    {f.label}
                  </label>}
                  {f.key === "phone" ? (
                    <PhoneEntry value={phoneEntry} edited={phoneEdited} onChange={(entry) => { setPhoneEntry(entry); setPhoneEdited(true); }} />
                  ) : f.key === "gender" ? (
                    <select
                      id="pf-gender"
                      className="field-input"
                      value={values.gender}
                      onChange={(e) => set("gender", e.target.value)}
                    >
                      <option value="">—</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  ) : (
                    <input
                      id={`pf-${f.key}`}
                      type={f.type ?? "text"}
                      className={`field-input ${f.key.endsWith("expiry_date") && identificationExpiryLabel(values[f.key]) ? "text-destructive border-destructive" : ""}`}
                      required={f.key === "first_name"}
                      value={values[f.key]}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  )}
                  {f.key.endsWith("expiry_date") && <IdentificationExpiry date={values[f.key]} />}
                </div>
              ))}
              {section.title === "Identification" && (() => {
                if (idType === "") {
                  return (
                    <div className="sm:col-span-2">
                      <label className="field-label" htmlFor="pf-id-type">Identification type</label>
                      <select id="pf-id-type" className="field-input" required value={idType} onChange={(e) => setIdType(e.target.value as IdentificationType | "")}>
                        <option value="">— Select type —</option>
                        <option value="nira">ID Number (NIRA)</option>
                        <option value="license">Driver License</option>
                      </select>
                      <p className="mt-2 text-sm text-muted-foreground">Select ID Number (NIRA) or Driver License to enter its number, dates and upload.</p>
                    </div>
                  );
                }
                const isNira = idType === "nira";
                const idKeys = isNira
                  ? { number: "national_id" as FieldName, issued: "national_id_issued_date" as FieldName, expiry: "national_id_expiry_date" as FieldName, numberLabel: "ID Number (NIRA)", uploadLabel: "Upload ID card" }
                  : { number: "driver_license_number" as FieldName, issued: "driver_license_issued_date" as FieldName, expiry: "driver_license_expiry_date" as FieldName, numberLabel: "Driver License Number", uploadLabel: "Upload driver's license" };
                const selectedFiles = isNira ? idFiles : licenseFiles;
                const savedFiles = savedIdentificationFiles.filter((file) => (isNira ? file.document_type === "National ID card" : file.document_type === "Driver's license"));
                const derivedExpiry = identificationExpiryFromIssued(values[idKeys.issued], idType) ?? "";
                return (
                  <>
                    <div>
                      <label className="field-label" htmlFor="pf-id-type">Identification type</label>
                      <select id="pf-id-type" className="field-input" required value={idType} onChange={(e) => setIdType(e.target.value as IdentificationType | "")}>
                        <option value="">— Select type —</option>
                        <option value="nira">ID Number (NIRA)</option>
                        <option value="license">Driver License</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pf-id-number">{idKeys.numberLabel}</label>
                      <input id="pf-id-number" type="text" className="field-input" value={values[idKeys.number]} onChange={(e) => set(idKeys.number, e.target.value)} />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pf-id-issued">Issued date:</label>
                      <input id="pf-id-issued" type="date" className="field-input" value={values[idKeys.issued]} onChange={(e) => { set(idKeys.issued, e.target.value); set(idKeys.expiry, identificationExpiryFromIssued(e.target.value, idType) ?? ""); }} />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="pf-id-expiry">Expire date: {isNira ? "(10 years from issued)" : "(3 years from issued)"}</label>
                      <input id="pf-id-expiry" type="date" readOnly className={`field-input ${identificationExpiryLabel(derivedExpiry) ? "text-destructive border-destructive" : ""}`} value={derivedExpiry} onChange={() => {}} />
                      <IdentificationExpiry date={derivedExpiry} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="field-label" htmlFor="pf-id-upload">{idKeys.uploadLabel}</label>
                      <input key={idType} id="pf-id-upload" type="file" accept="image/*" disabled={busy} className="field-input" onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        try {
                          validateIdentificationUploads(savedFiles, files.map((file) => ({ document_type: isNira ? "National ID card" : "Driver's license", mime_type: file.type })));
                          if (isNira) setIdFiles(files);
                          else setLicenseFiles(files);
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Choose one image only");
                        }
                        e.target.value = "";
                      }} />
                      <IdentificationPictures key={`${person?.id ?? "new"}-${idType}`} files={selectedFiles} savedFiles={savedFiles} documentType={isNira ? "National ID card" : "Driver's license"} profile={{ id: person?.id, national_id: values.national_id, driver_license_number: values.driver_license_number }} />
                    </div>
                  </>
                );
              })()}
            </div>
          </fieldset>
          {section.title === "Identification" && (!person?.id || dashboardManagement) && (
        <fieldset className="space-y-4 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Vehicle information
          </legend>
          {vehicles.length === 0 && (
            <p className="text-sm text-muted-foreground">No vehicles added.</p>
          )}
          {vehicles.map((v, idx) => (
            <div key={v.key} className="space-y-4 rounded-md border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  Vehicle {idx + 1}
                  {!v.id && <span className="ml-2 text-xs text-muted-foreground">(new)</span>}
                </span>
                {(!v.id || canDelete) && <Button variant="outline" type="button" onClick={() => removeVehicle(v)}>
                  Remove
                </Button>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {vehicleFields.map((f) => (
                  <div key={f.key} className={f.wide ? "sm:col-span-2" : undefined}>
                    <label className="field-label" htmlFor={`pf-veh-${v.key}-${f.key}`}>
                      {f.label}
                    </label>
                    <input
                      id={`pf-veh-${v.key}-${f.key}`}
                      type={f.type ?? "text"}
                      className="field-input"
                      value={f.key === "plate_expiry_date" && v.plate_renew_date ? plateExpiryFromRenewal(v.plate_renew_date) ?? "" : v[f.key]}
                      readOnly={f.key === "plate_expiry_date"}
                      onChange={(e) => setVehicle(v.key, f.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Button variant="outline" type="button" onClick={addVehicleEntry}>
            + Add vehicle
          </Button>
        </fieldset>
          )}
          </Fragment>
        ))}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="field-label" htmlFor="pf-marital-status">Marriage status</label><input id="pf-marital-status" className="field-input" readOnly={!officialEditable} value={values.marital_status} onChange={(e) => set("marital_status", e.target.value)} /></div>
          <div><label className="field-label" htmlFor="pf-military-status">Military status</label><input id="pf-military-status" className="field-input" readOnly={!officialEditable} value={values.military_status} onChange={(e) => set("military_status", e.target.value)} /></div>
        </div>
        {(!person?.id || dashboardManagement) && <><fieldset className="space-y-4 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Criminal records
          </legend>
          {records.length === 0 && (
            <p className="text-sm text-muted-foreground">No criminal records added.</p>
          )}
          {records.map((r, idx) => (
            <div key={r.key} className="space-y-4 rounded-md border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  Record {idx + 1}
                  {!r.id && <span className="ml-2 text-xs text-muted-foreground">(new)</span>}
                </span>
                {(!r.id || canDelete) && <Button variant="outline" type="button" onClick={() => removeRecord(r)}>
                  Remove
                </Button>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {recordFields.map((f) => (
                  <div key={f.key} className={f.wide ? "sm:col-span-2" : undefined}>
                    <label className="field-label" htmlFor={`pf-rec-${r.key}-${f.key}`}>
                      {f.label}
                    </label>
                    <input
                      id={`pf-rec-${r.key}-${f.key}`}
                      type={f.type ?? "text"}
                      className="field-input"
                      readOnly={f.key === "case_number"}
                      placeholder={f.key === "case_number" ? "Assigned on save · YYYY-MM-####" : undefined}
                      value={r[f.key]}
                      onChange={(e) => setRecord(r.key, f.key, e.target.value)}
                    />
                  </div>
                ))}
                <div>
                  <label className="field-label" htmlFor={`pf-rec-${r.key}-status`}>
                    Case status
                  </label>
                  <select
                    id={`pf-rec-${r.key}-status`}
                    className={`field-input ${caseStatusSelectClass(r.status)}`}
                    value={r.status}
                    onChange={(e) => setRecord(r.key, "status", e.target.value)}
                  >
                    <option value="">—</option>
                    {r.status && !CASE_STATUSES.includes(r.status) && (
                      <option value={r.status}>{r.status}</option>
                    )}
                    {CASE_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor={`pf-rec-${r.key}-file`}>
                    Document
                  </label>
                  <input
                    id={`pf-rec-${r.key}-file`}
                    type="file"
                    className="field-input file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
                    onChange={(e) =>
                      setRecords((rs) =>
                        rs.map((x) => (x.key === r.key ? { ...x, file: e.target.files?.[0] ?? null } : x)),
                      )
                    }
                  />
                  {r.file && (
                    <p className="mt-1 text-xs text-muted-foreground">Selected: {r.file.name}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
          <Button variant="outline" type="button" onClick={addRecord}>
            + Add criminal record
          </Button>
        </fieldset>
        </>}
        {officialEditable && <>
        <fieldset className="space-y-4 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Family relationships
          </legend>
          {family.length === 0 && (
            <p className="text-sm text-muted-foreground">No family members linked.</p>
          )}
          {family.map((f) => (
            <div key={f.key} className="grid items-end gap-3 rounded-md border border-border p-3 sm:grid-cols-[140px_1fr_auto]">
              <div>
                <label className="field-label" htmlFor={`pf-fam-${f.key}-rel`}>Relationship</label>
                  <select
                    id={`pf-fam-${f.key}-rel`}
                    className="field-input"
                    value={f.relationship}
                    onChange={(e) =>
                      setFamily((fs) => fs.map((x) => (x.key === f.key ? { ...x, relationship: e.target.value as Relation } : x)))
                    }
                  >
                    {[...new Set([...RELATION_VALUES, f.relationship])].map((r) => (
                      <option key={r} value={r}>{relationLabel[r]}</option>
                    ))}
                  </select>
              </div>
              <div className="relative">
                <label className="field-label" htmlFor={`pf-fam-${f.key}-person`}>Person</label>
                {f.id ? (
                  <p className="py-2 text-sm font-medium">{f.name}</p>
                ) : (
                  <>
                    <input
                      id={`pf-fam-${f.key}-person`}
                      type="text"
                      className="field-input"
                      placeholder="Type a name to search…"
                      autoComplete="off"
                      value={f.name ?? ""}
                      onChange={(e) =>
                        setFamily((fs) =>
                          fs.map((x) =>
                            x.key === f.key ? { ...x, name: e.target.value, related_person_id: "" } : x,
                          ),
                        )
                      }
                    />
                    {!f.related_person_id && (f.name ?? "").trim() !== "" && (
                      <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-md border border-border bg-card shadow-md">
                        {peopleOptions
                          .filter(
                            (o) =>
                              o.id !== person?.id &&
                              o.full_name.toLowerCase().includes((f.name ?? "").trim().toLowerCase()),
                          )
                          .slice(0, 8)
                          .map((o) => (
                            <li key={o.id}>
                              <button
                                type="button"
                                className="block w-full px-3 py-2 text-left text-sm hover:bg-secondary"
                                onClick={() =>
                                  setFamily((fs) =>
                                    fs.map((x) =>
                                      x.key === f.key
                                        ? {
                                            ...x,
                                            related_person_id: o.id,
                                            name: o.full_name + (o.date_of_birth ? ` (${o.date_of_birth})` : ""),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                {o.full_name}
                                {o.date_of_birth ? ` (${o.date_of_birth})` : ""}
                              </button>
                            </li>
                          ))}
                        {peopleOptions.filter(
                          (o) =>
                            o.id !== person?.id &&
                            o.full_name.toLowerCase().includes((f.name ?? "").trim().toLowerCase()),
                        ).length === 0 && (
                          <li className="px-3 py-2 text-sm text-muted-foreground">No matching person</li>
                        )}
                      </ul>
                    )}
                  </>
                )}
              </div>
              {SPOUSE_RELATIONS.includes(f.relationship) && (
                <>
                  <div className="sm:col-span-3">
                    <label className="field-label" htmlFor={`pf-fam-${f.key}-married`}>Marriage date</label>
                    <input
                      id={`pf-fam-${f.key}-married`}
                      type="date"
                      className="field-input max-w-xs"
                      value={f.marriage_date ?? ""}
                      onChange={(e) =>
                        setFamily((fs) => fs.map((x) => (x.key === f.key ? { ...x, marriage_date: e.target.value } : x)))
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="field-label" htmlFor={`pf-fam-${f.key}-divorced`}>Divorce date</label>
                    <input
                      id={`pf-fam-${f.key}-divorced`}
                      type="date"
                      className="field-input max-w-xs"
                      value={f.divorce_date ?? ""}
                      onChange={(e) =>
                        setFamily((fs) => fs.map((x) => (x.key === f.key ? { ...x, divorce_date: e.target.value } : x)))
                      }
                    />
                  </div>
                </>
              )}
              {(!f.id || canDelete) && <Button variant="outline" type="button" onClick={() => removeFamily(f)}>
                Remove
              </Button>}
            </div>
          ))}
          <Button
            variant="outline"
            type="button"
            onClick={() =>
              setFamily((fs) => [...fs, { key: nextKey("fam"), relationship: "father", related_person_id: "" }])
            }
          >
            + Add family member
          </Button>
          <p className="text-xs text-muted-foreground">Family members must already be in the registry.</p>
        </fieldset>
        </>}
        <fieldset className="space-y-4 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Documents
          </legend>
          {docs.length === 0 && (
            <p className="text-sm text-muted-foreground">No new documents to upload.</p>
          )}
          {docs.map((d) => (
            <div key={d.key} className="grid items-end gap-3 rounded-md border border-border p-3 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor={`pf-doc-${d.key}-type`}>Document type</label>
                <select
                  id={`pf-doc-${d.key}-type`}
                  className="field-input"
                  value={d.type}
                  onChange={(e) => setDocs((ds) => ds.map((x) => (x.key === d.key ? { ...x, type: e.target.value } : x)))}
                >
                  <option value="">—</option>
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor={`pf-doc-${d.key}-date`}>Document date</label>
                <input
                  id={`pf-doc-${d.key}-date`}
                  type="date"
                  className="field-input"
                  value={d.date}
                  onChange={(e) => setDocs((ds) => ds.map((x) => (x.key === d.key ? { ...x, date: e.target.value } : x)))}
                />
              </div>
              <div>
                <label className="field-label" htmlFor={`pf-doc-${d.key}-expiry`}>Expiry date</label>
                <input
                  id={`pf-doc-${d.key}-expiry`}
                  type="date"
                  className="field-input"
                  value={d.expiry ?? ""}
                  onChange={(e) => setDocs((ds) => ds.map((x) => (x.key === d.key ? { ...x, expiry: e.target.value } : x)))}
                />
              </div>
              <div>
                <label className="field-label" htmlFor={`pf-doc-${d.key}-status`}>Case</label>
                <select
                  id={`pf-doc-${d.key}-status`}
                  className={`field-input ${caseStatusSelectClass(d.caseStatus)}`}
                  value={d.caseStatus}
                  onChange={(e) => setDocs((ds) => ds.map((x) => (x.key === d.key ? { ...x, caseStatus: e.target.value } : x)))}
                >
                  <option value="">—</option>
                  <option value="PENDING">PENDING</option>
                  <option value="OPEN">OPEN</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor={`pf-doc-${d.key}-file`}>File</label>
                <input
                  id={`pf-doc-${d.key}-file`}
                  type="file"
                  className="field-input file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
                  onChange={(e) =>
                    setDocs((ds) => ds.map((x) => (x.key === d.key ? { ...x, file: e.target.files?.[0] ?? null } : x)))
                  }
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button variant="outline" type="button" onClick={() => setDocs((ds) => ds.filter((x) => x.key !== d.key))}>
                  Remove
                </Button>
              </div>
            </div>
          ))}
          <Button
            variant="outline"
            type="button"
            onClick={() => setDocs((ds) => [...ds, { key: nextKey("doc"), type: "", date: "", expiry: "", caseStatus: "PENDING", file: null }])}
          >
            + Add document
          </Button>
        </fieldset>
        <div>
          <label className="field-label" htmlFor="pf-notes">
            Notes
          </label>
          <textarea
            id="pf-notes"
            className="field-input min-h-20"
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : person?.id ? "Save changes" : "Add person"}
          </Button>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
