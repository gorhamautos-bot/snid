import { type PhoneEntryValue, changePhoneNumber } from "@/lib/phone-entry";
export function PhoneEntry({ value, edited, onChange }: { value: PhoneEntryValue; edited: boolean; onChange: (value: PhoneEntryValue) => void }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
      <div>
        <label className="field-label" htmlFor="pf-phone-code">Country code</label>
        <input id="pf-phone-code" type="tel" autoComplete="tel-country-code" className="field-input" placeholder="+252" value={value.countryCode} onChange={(e) => onChange({ ...value, countryCode: e.target.value })} required={edited && Boolean(value.number.trim())} />
        {value.countryCode.replace(/^\+/, "") === "252" && <span className="text-xs text-muted-foreground">Somalia</span>}
      </div>
      <div>
        <label className="field-label" htmlFor="pf-phone">Area code + phone number</label>
        <input id="pf-phone" type="tel" autoComplete="tel-national" className="field-input" value={value.number} onChange={(e) => onChange(changePhoneNumber(value, e.target.value))} required={edited && Boolean(value.countryCode.trim())} />
      </div>
    </div>
  );
}
