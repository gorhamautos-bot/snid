import { useMemo, useState } from "react";
import { Button } from "@/components/ui-bits";
import { PersonForm } from "@/components/person-form";

export function PersonEditButton({ personId, label = "Edit profile" }: { personId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const person = useMemo(() => ({ id: personId }), [personId]);
  return <>
    <Button variant="outline" onClick={() => setOpen(true)}>{label}</Button>
    {open && <PersonForm open person={person} onClose={() => setOpen(false)} />}
  </>;
}