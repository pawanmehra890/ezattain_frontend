/** Format facility label as "Name (101)" */
export function formatFacilityDisplay(
  name?: string | null,
  code?: string | null,
): string {
  const n = name?.trim();
  const c = code?.trim();
  if (!n && !c) return '-';
  if (!n) return c || '-';
  if (!c) return n;
  return `${n} (${c})`;
}

/** Format from API record fields or nested shelter object */
export function formatFacilityFromRecord(record: {
  shelterName?: string | null;
  shelterCode?: string | null;
  shelterId?: string | { name?: string; code?: string | null; _id?: string } | null;
}): string {
  if (record.shelterName || record.shelterCode) {
    return formatFacilityDisplay(record.shelterName, record.shelterCode);
  }
  const sid = record.shelterId;
  if (sid && typeof sid === 'object') {
    return formatFacilityDisplay(sid.name, sid.code);
  }
  return '-';
}

/** Lookup facility display from a shelters list by id */
export function formatFacilityById(
  shelterId: string | null | undefined,
  shelters: Array<{ _id?: string; id?: string; name?: string; code?: string | null }>,
): string {
  if (!shelterId) return '-';
  const id = String(shelterId);
  const match = shelters.find((s) => s._id === id || s.id === id);
  return match ? formatFacilityDisplay(match.name, match.code) : '-';
}
