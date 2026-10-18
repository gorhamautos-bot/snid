import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RenewalIdentityFields({ prefix, errors, documentType, onDocumentTypeChange }: {
  prefix: string;
  errors: Record<string, string>;
  documentType: string;
  onDocumentTypeChange: (value: string) => void;
}) {
  const fields = [
    { name: "idNumber", label: "Identification number", type: "text", maxLength: 80, autoComplete: "off" },
    { name: "dateOfBirth", label: "Date of birth", type: "date", autoComplete: "bday" },
    { name: "phone", label: "Phone number", type: "tel", maxLength: 25, autoComplete: "tel" },
  ];
  return <div className="space-y-5">
    <div className="space-y-2">
      <Label htmlFor={`${prefix}-documentType`}>Identification type</Label>
      <Select value={documentType} onValueChange={onDocumentTypeChange}>
        <SelectTrigger id={`${prefix}-documentType`} aria-invalid={Boolean(errors['documentType'])}><SelectValue placeholder="Select identification type" /></SelectTrigger>
        <SelectContent><SelectItem value="license">Driver’s License</SelectItem><SelectItem value="state_id">State ID</SelectItem></SelectContent>
      </Select>
      {errors['documentType'] && <p className="text-sm text-destructive">Select Driver’s License or State ID</p>}
    </div>
    {fields.map((field) => <div key={field.name} className="space-y-2">
      <Label htmlFor={`${prefix}-${field.name}`}>{field.label}</Label>
      <Input {...field} id={`${prefix}-${field.name}`} required aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `${prefix}-${field.name}-error` : undefined} />
      {errors[field.name] && <p id={`${prefix}-${field.name}-error`} className="text-sm text-destructive">{errors[field.name]}</p>}
    </div>)}
  </div>;
}