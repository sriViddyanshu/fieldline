const DISPLAY_TIME_ZONE = "Asia/Kolkata";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: DISPLAY_TIME_ZONE,
});

const timestampFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h12",
  timeZone: DISPLAY_TIME_ZONE,
});

const inputDateFormatter = new Intl.DateTimeFormat("en-CA", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: DISPLAY_TIME_ZONE,
});

const inputTimestampFormatter = new Intl.DateTimeFormat("en-CA", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: DISPLAY_TIME_ZONE,
});

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" || !value.trim()) return null;

  const text = value.trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, "$1T$2");
  const hasTime = /^\d{4}-\d{2}-\d{2}T/.test(text);
  const hasTimeZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const normalized = hasTime && !hasTimeZone ? `${text}Z` : text;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function partsToDateInput(parts: Intl.DateTimeFormatPart[]): string {
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values["year"]}-${values["month"]}-${values["day"]}`;
}

export function formatDateOnly(value: unknown): string {
  const date = parseDate(value);
  return date ? dateFormatter.format(date) : "—";
}

export function formatTimestamp(value: unknown): string {
  const date = parseDate(value);
  return date ? timestampFormatter.format(date) : "—";
}

export function formatDateInput(value: unknown): string {
  const date = parseDate(value);
  return date ? partsToDateInput(inputDateFormatter.formatToParts(date)) : "";
}

export function formatTimestampInput(value: unknown): string {
  const date = parseDate(value);
  if (!date) return "";
  const parts = inputTimestampFormatter.formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values["year"]}-${values["month"]}-${values["day"]}T${values["hour"]}:${values["minute"]}`;
}
