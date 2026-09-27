import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createPerson, updatePerson, type PersonRow } from "@/lib/people.functions";
import { Modal, Button } from "@/components/ui-bits";

const emptyValues = {
  full_name: "",
  email: "",
  phone: "",
  gender: "",
  date_of_birth: "",
  national_id: "",
  address: "",
  notes: "",
};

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

  const [values, setValues] = useState(emptyValues);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setValues({
        full_name: person?.full_name ?? "",
        email: person?.email ?? "",
        phone: person?.phone ?? "",
        gender: person?.gender ?? "",
        date_of_birth: person?.date_of_birth ?? "",
        national_id: person?.national_id ?? "",
        address: "",
        notes: "",
      });
    }
  }, [open, person]);

  function set(field: keyof typeof emptyValues, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (person?.id) {
        await saveExisting({ data: { id: person.id, ...values } });
        await queryClient.invalidateQueries({ queryKey: ["people"] });
        await queryClient.invalidateQueries({ queryKey: ["person", person.id] });
        toast.success("Details saved");
      } else {
        const created = await saveNew({ data: values });
        await queryClient.invalidateQueries({ queryKey: ["people"] });
        onClose();
        navigate({ to: "/people/$id", params: { id: created.id } });
        return;
      }
      onClose();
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
          <label className="field-label" htmlFor="pf-name">
            Full name *
          </label>
          <input
            id="pf-name"
            className="field-input"
            required
            value={values.full_name}
            onChange={(e) => set("full_name", e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="pf-email">
              Email
            </label>
            <input
              id="pf-email"
              type="email"
              className="field-input"
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="pf-phone">
              Phone
            </label>
            <input
              id="pf-phone"
              className="field-input"
              value={values.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="pf-gender">
              Gender
            </label>
            <select
              id="pf-gender"
              className="field-input"
              value={values.gender}
              onChange={(e) => set("gender", e.target.value)}
            >
              <option value="">—</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="pf-dob">
              Date of birth
            </label>
            <input
              id="pf-dob"
              type="date"
              className="field-input"
              value={values.date_of_birth}
              onChange={(e) => set("date_of_birth", e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="pf-id">
              ID number
            </label>
            <input
              id="pf-id"
              className="field-input"
              value={values.national_id}
              onChange={(e) => set("national_id", e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="pf-address">
            Address
          </label>
          <input
            id="pf-address"
            className="field-input"
            value={values.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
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
