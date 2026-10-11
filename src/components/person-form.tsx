import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createPerson, updatePerson, setPersonPhoto, type PersonRow } from "@/lib/people.functions";
import { Modal, Button } from "@/components/ui-bits";

const emptyValues = {
  first_name: "",
  middle_name: "",
  last_name: "",
  date_of_birth: "",
  date_of_death: "",
  gender: "",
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
    title: "Somali National Identification Number (NIRA)",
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
  const [values, setValues] = useState(emptyValues);
  const [photo, setPhoto] = useState<File | null>(null);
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
  }, [open, person]);

  const set = (field: FieldName, value: string) => setValues((v) => ({ ...v, [field]: value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (person?.id) {
        await saveExisting({ data: { id: person.id, ...values } });
        await uploadPhoto(person.id);
        await queryClient.invalidateQueries({ queryKey: ["people"] });
        await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
        toast.success("Details saved");
        onClose();
      } else {
        const created = await saveNew({ data: values });
        await uploadPhoto(created.id);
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
