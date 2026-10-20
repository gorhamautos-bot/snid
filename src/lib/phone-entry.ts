import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js";
export type PhoneEntryValue = { countryCode: string; number: string };
const callingCodes = new Set(getCountries().map((country) => getCountryCallingCode(country)));
export function formatProfilePhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const somalia = /^\+252(\d{2})(\d{7})$/.exec(phone);
  if (somalia) return `+252 0${somalia[1]} ${somalia[2]}`;
  return phone;
}
export function splitPhoneEntry(phone: string): PhoneEntryValue {
  if (phone.trim().startsWith("+")) {
    const parsed = parsePhoneNumberFromString(phone);
    if (parsed) return { countryCode: `+${parsed.countryCallingCode}`, number: parsed.nationalNumber };
  }
  return { countryCode: phone.trim().startsWith("0") ? "+252" : "", number: phone };
}
export function changePhoneNumber(current: PhoneEntryValue, number: string): PhoneEntryValue {
  return { countryCode: number.trim().startsWith("0") ? "+252" : current.countryCode, number };
}
export function serializePhoneEntry(value: PhoneEntryValue): string {
  if (!value.number.trim() && !value.countryCode.trim()) return "";
  const code = value.countryCode.trim().replace(/^\+/, "");
  if (!/^\d{1,3}$/.test(code) || !callingCodes.has(code)) throw new Error("Enter a valid country code, such as +252.");
  if (!/^[\d\s()\-]+$/.test(value.number.trim())) throw new Error("Enter the area code and phone number using digits.");
  let number = value.number.replace(/\D/g, "");
  if (code === "252" && number.startsWith("0")) number = number.slice(1);
  if (!number || code.length + number.length > 15) throw new Error("Enter a valid area code and phone number.");
  return `+${code}${number}`;
}
