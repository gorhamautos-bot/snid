import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { countries } from "@/lib/countries";
import {
  createPerson,
  updatePerson,
  setPersonPhoto,
  getPerson,
  addCriminalRecord,
  updateCriminalRecord,
  deleteCriminalRecord,
  addVehicle,
  updateVehicle,
  deleteVehicle,
  type PersonRow,
  type CriminalRecordRow,
  type VehicleRow,
} from "@/lib/people.functions";
import { Modal, Button } from "@/components/ui-bits";

const emptyValues = {
  first_name: "",
  middle_name: "",
  last_name: "",
  date_of_birth: "",
  date_of_death: "",
  gender: "",
  nationality: "",
  national_id: "",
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
    title: "Nationality",
    fields: [{ key: "nationality", label: "Nationality" }],
  },
  {
    title: "Somali National Identification Number",
    fields: [
      { key: "national_id", label: "ID Number (NIRA)" },
    ],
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
type RecordEntry = RecordFields & { key: string; id?: string };

const recordFields: { key: keyof RecordFields; label: string; type?: string; wide?: boolean }[] = [
  { key: "offense", label: "Offense" },
  { key: "offense_date", label: "Offense date", type: "date" },
  { key: "case_number", label: "Case number" },
  { key: "jurisdiction", label: "Jurisdiction" },
  { key: "status", label: "Status" },
  { key: "sentence", label: "Sentence" },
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
  insurance: "",
};
type VehicleFields = typeof emptyVehicle;
type VehicleEntry = VehicleFields & { key: string; id?: string };

const vehicleFields: { key: keyof VehicleFields; label: string; type?: string; wide?: boolean }[] = [
  { key: "make", label: "Make" },
  { key: "model", label: "Model" },
  { key: "year", label: "Year" },
  { key: "color", label: "Color" },
  { key: "plate_number", label: "Plate number" },
  { key: "insurance", label: "Insurance" },
];

let vehicleKeyCounter = 0;
const nextVehicleKey = () => `veh-${++vehicleKeyCounter}`;

const isBlankVehicle = (v: VehicleEntry) =>
  vehicleFields.every((f) => v[f.key].trim() === "");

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
  const queryClient = useQueryClient();
  const saveNew = useServerFn(createPerson);
  const saveExisting = useServerFn(updatePerson);
  const savePhoto = useServerFn(setPersonPhoto);
  const loadPerson = useServerFn(getPerson);
  const addRecordFn = useServerFn(addCriminalRecord);
  const updateRecordFn = useServerFn(updateCriminalRecord);
  const deleteRecordFn = useServerFn(deleteCriminalRecord);
  const addVehicleFn = useServerFn(addVehicle);
  const updateVehicleFn = useServerFn(updateVehicle);
  const deleteVehicleFn = useServerFn(deleteVehicle);
  const [values, setValues] = useState(emptyValues);
  const [photo, setPhoto] = useState<File | null>(null);
  const [records, setRecords] = useState<RecordEntry[]>([]);
  const [vehicles, setVehicles] = useState<VehicleEntry[]>([]);
  const [busy, setBusy] = useState(false);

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
    setPhoto(null);
    setRecords([]);
    setVehicles([]);
    if (person?.id) {
      loadPerson({ data: { id: person.id } })
        .then((res) => {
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
              insurance: v.insurance ?? "",
            })),
          );
        })
        .catch(() => {});
    }
  }, [open, person, loadPerson]);

  const set = (field: FieldName, value: string) => setValues((v) => ({ ...v, [field]: value }));

  const setRecord = (key: string, field: keyof RecordFields, value: string) =>
    setRecords((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  const addRecord = () => setRecords((rs) => [...rs, { key: nextRecordKey(), ...emptyRecord }]);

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
      if (r.id) {
        await updateRecordFn({ data: { id: r.id, ...payload } });
      } else if (!isBlankRecord(r)) {
        await addRecordFn({ data: { person_id: personId, ...payload } });
      }
    }
  }

  const setVehicle = (key: string, field: keyof VehicleFields, value: string) =>
    setVehicles((vs) => vs.map((v) => (v.key === key ? { ...v, [field]: value } : v)));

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
        insurance: v.insurance,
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
    setBusy(true);
    try {
      if (person?.id) {
        await saveExisting({ data: { id: person.id, ...values } });
        await uploadPhoto(person.id);
        await saveRecords(person.id);
        await saveVehicles(person.id);
        await queryClient.invalidateQueries({ queryKey: ["people"] });
        await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
        toast.success("Details saved");
        onClose();
      } else {
        const created = await saveNew({ data: values });
        await uploadPhoto(created.id);
        await saveRecords(created.id);
        await saveVehicles(created.id);
        await queryClient.invalidateQueries({ queryKey: ["people"] });
        onClose();
        navigate({ to: "/people/$id", params: { id: created.id } });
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
          <fieldset key={section.title} className="space-y-4 rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {section.title}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {section.fields.map((f) => (
                <div key={f.key} className={f.wide ? "sm:col-span-2" : undefined}>
                  <label className="field-label" htmlFor={`pf-${f.key}`}>
                    {f.label}
                  </label>
                  {f.key === "gender" ? (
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
                  ) : f.key === "nationality" ? (
                    <select
                      id="pf-nationality"
                      className="field-input"
                      value={values.nationality}
                      onChange={(e) => set("nationality", e.target.value)}
                    >
                      <option value="">—</option>
                      {countries.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`pf-${f.key}`}
                      type={f.type ?? "text"}
                      className="field-input"
                      required={f.key === "first_name"}
                      value={values[f.key]}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset className="space-y-4 rounded-lg border border-border p-4">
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
                <Button variant="outline" type="button" onClick={() => removeRecord(r)}>
                  Remove
                </Button>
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
                      value={r[f.key]}
                      onChange={(e) => setRecord(r.key, f.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Button variant="outline" type="button" onClick={addRecord}>
            + Add criminal record
          </Button>
        </fieldset>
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
                <Button variant="outline" type="button" onClick={() => removeVehicle(v)}>
                  Remove
                </Button>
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
                      value={v[f.key]}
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
      </form>
    </Modal>
  );
}
