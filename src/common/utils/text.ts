/** Converts Arabic/Persian digits to ASCII digits. */
export const toLatinDigits = (value: string): string =>
  value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** Normalizes Arabic text for search: hamza/alef, taa marbuta, yaa, diacritics. */
export const normalizeForSearch = (value: string): string =>
  toLatinDigits(value)
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim()
    .toLowerCase();

/** Turns +966 / 966 / 5xxxxxxxx numbers into 05xxxxxxxx. */
export const normalizePhone = (value: string): string => {
  const digits = toLatinDigits(value).replace(/\D/g, "").replace(/^00/, "");
  const local = digits.replace(/^966/, "");
  return local.startsWith("5") ? `0${local}` : local;
};

/** Formats a Date as YYYY-MM-DD in Riyadh time. */
export const formatDateOnly = (date: Date | string): string => {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(
    parsed,
  );
};

/** Today in Riyadh as YYYY-MM-DD. */
export const todayInRiyadh = (): string => formatDateOnly(new Date());
