/** Shared facts for the legal pages (P10.1). Change the date whenever a page's meaning changes. */
export const LEGAL_UPDATED = "25 November 2026";

/** Contact and grievance address for privacy requests, complaints and reports. */
export const LEGAL_CONTACT_EMAIL = "ridgeloom@zohomail.in";

export const LEGAL_LINKS = [
  { name: "Privacy", href: "/privacy" },
  { name: "Terms", href: "/terms" },
  { name: "Community guidelines", href: "/guidelines" },
] as const;

/** Days we take to act on a privacy request (access, correction, deletion). */
export const PRIVACY_REQUEST_DAYS = 30;
