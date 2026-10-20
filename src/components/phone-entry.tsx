import { type PhoneEntryValue, changePhoneNumber } from "@/lib/phone-entry";
export function PhoneEntry({ value, edited, onChange }: { value: PhoneEntryValue; edited: boolean; onChange: (value: PhoneEntryValue) => void }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 sm:col-span-2">
      <div>
        <label className="field-label text-[0.7rem]" htmlFor="pf-phone-code">Country code</label>
        <input id="pf-phone-code" type="tel" autoComplete="tel-country-code" className="field-input px-4 py-2.5 text-lg font-semibold tracking-wide" placeholder="+252" value={value.countryCode} onChange={(e) => onChange({ ...value, countryCode: e.target.value })} required={edited && Boolean(value.number.trim())} />
        {value.countryCode.replace(/^\+/, "") === "252" && <span className="mt-1 block text-xs font-semibold text-muted-foreground">Somalia</span>}
      </div>
      <div>
        <label className="field-label text-[0.7rem]" htmlFor="pf-phone">Area code + phone number</label>
        <input id="pf-phone" type="tel" autoComplete="tel-national" className="field-input px-4 py-2.5 text-lg font-semibold tracking-wide" value={value.number} onChange={(e) => onChange(changePhoneNumber(value, e.target.value))} required={edited && Boolean(value.countryCode.trim())} />
      </div>
    </div>
  );
}
