/**
 * Tenancy helpers — enforce clinic isolation on every data operation.
 * All clinic-owned resources must carry a matching clinicId.
 */

/** Assert the user belongs to the clinic they're trying to access. */
export function assertClinicAccess(
  userClinicId: string | null,
  targetClinicId: string,
  isSuperAdmin: boolean
): void {
  if (isSuperAdmin) return;
  if (!userClinicId || userClinicId !== targetClinicId) {
    throw new Error("Access denied: clinic mismatch");
  }
}

/** Build a type-safe clinic ownership filter for Firestore queries. */
export function clinicFilter(clinicId: string): { clinicId: string } {
  return { clinicId };
}

/** Return the effective clinicId for a request.
 *  Super-admins may pass any clinicId; regular users get their own. */
export function resolveClinicId(
  userClinicId: string | null,
  requestedClinicId: string | undefined,
  isSuperAdmin: boolean
): string {
  if (isSuperAdmin && requestedClinicId) return requestedClinicId;
  if (!userClinicId) throw new Error("User has no clinic assigned");
  return userClinicId;
}
