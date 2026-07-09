import { CRM_STATUS_VALUES, DATA_SOURCE_VALUES, CrmRecord } from "@/types/crm";

/**
 * Server-side safety net. The prompt instructs the model to only use
 * allowed enum values, but we never trust an LLM's output blindly —
 * anything outside the allowed set is coerced to "" so a bad CRM write
 * can never happen because of a model hallucination.
 */
export function sanitizeCrmRecord(raw: Record<string, unknown>): CrmRecord {
  const str = (v: unknown): string => (typeof v === "string" ? v.trim() : v == null ? "" : String(v));

  const status = str(raw.crm_status);
  const source = str(raw.data_source);

  return {
    created_at: sanitizeDate(str(raw.created_at)),
    name: str(raw.name),
    email: str(raw.email),
    country_code: str(raw.country_code),
    mobile_without_country_code: str(raw.mobile_without_country_code).replace(/[^\d]/g, ""),
    company: str(raw.company),
    city: str(raw.city),
    state: str(raw.state),
    country: str(raw.country),
    lead_owner: str(raw.lead_owner),
    crm_status: (CRM_STATUS_VALUES as readonly string[]).includes(status)
      ? (status as CrmRecord["crm_status"])
      : "",
    crm_note: str(raw.crm_note).replace(/\r?\n/g, "\\n"),
    data_source: (DATA_SOURCE_VALUES as readonly string[]).includes(source)
      ? (source as CrmRecord["data_source"])
      : "",
    possession_time: str(raw.possession_time),
    description: str(raw.description).replace(/\r?\n/g, "\\n"),
  };
}

function sanitizeDate(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "" : value;
}

/**
 * Ground-truth skip check, independent of what the model decided.
 * A row is only ever importable if it has a real email OR phone number
 * somewhere in its original values — this mirrors requirement #7 and
 * protects against the model keeping a row it shouldn't have.
 */
export function rowHasContactInfo(row: Record<string, string>): boolean {
  const values = Object.values(row).join(" ");
  const hasEmail = /[^\s@]+@[^\s@]+\.[^\s@]+/.test(values);
  const digitsOnly = values.replace(/[^\d]/g, "");
  const hasPhone = /\d{7,}/.test(digitsOnly) || /\d{7,}/.test(values.replace(/[^\d]/g, " "));
  return hasEmail || hasPhone;
}
