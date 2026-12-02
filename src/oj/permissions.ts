// CODEPATH OJ — role-based access control (pure functions).
// The client-side checks here are a UX guard only; Firestore rules and
// the server enforce the same policy. Never rely on these alone.

import type { Contest, OJUserProfile, UserRole } from './types';

export const ROLE_RANK: Record<UserRole, number> = {
  guest: 0,
  user: 1,
  host: 2,
  setter: 2,
  admin: 3,
};

export function isSignedIn(role: UserRole | null | undefined): boolean {
  return !!role && role !== 'guest';
}

export function canCreateProblem(role: UserRole): boolean {
  return role === 'setter' || role === 'admin';
}

export function canEditProblem(role: UserRole, authorId?: string, uid?: string): boolean {
  if (role === 'admin') return true;
  if (role === 'setter' && authorId && uid && authorId === uid) return true;
  return false;
}

export function canCreateContest(role: UserRole): boolean {
  return role === 'host' || role === 'admin';
}

export function canManageContest(
  role: UserRole,
  contest: Pick<Contest, 'hostId'>,
  uid?: string,
): boolean {
  if (role === 'admin') return true;
  return role === 'host' && !!uid && contest.hostId === uid;
}

export function canExportStandings(
  role: UserRole,
  contest: Pick<Contest, 'hostId'>,
  uid?: string,
): boolean {
  return canManageContest(role, contest, uid);
}

export function canAdmin(role: UserRole): boolean {
  return role === 'admin';
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'admin';
}

export function canSubmit(role: UserRole): boolean {
  return isSignedIn(role);
}

export function canViewSource(
  role: UserRole,
  submissionUserId: string,
  uid?: string,
): boolean {
  if (role === 'admin') return true;
  return !!uid && uid === submissionUserId;
}

/** Resolve a user's effective role from their Firestore profile. */
export function roleOf(profile: OJUserProfile | null | undefined): UserRole {
  return profile?.role ?? 'guest';
}
