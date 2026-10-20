import { useState } from "react";
import { Button, Modal } from "@/components/ui-bits";
import { PersonLookupForm } from "@/components/person-lookup";
import { PersonForm } from "@/components/person-form";

export function CourtPersonSearch({ label = "Find person", onSelect }: { label?: string; onSelect?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [personId, setPersonId] = useState("");
  return <>
    <Button variant="outline" onClick={() => setOpen(true)}>{label}</Button>
    <Modal open={open} title="Find person" onClose={() => setOpen(false)}>
      <PersonLookupForm onSelect={(id) => { setOpen(false); if (onSelect) onSelect(id); else setPersonId(id); }} />
    </Modal>
    {personId && <PersonForm open person={{ id: personId }} onClose={() => setPersonId("")} />}
  </>;
}
