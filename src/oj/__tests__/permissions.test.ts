// Permissions tests — role-based access control.
import { describe, it, expect } from 'vitest';
import {
  canCreateProblem,
  canEditProblem,
  canCreateContest,
  canManageContest,
  canExportStandings,
  canAdmin,
  canSubmit,
  canViewSource,
  roleOf,
} from '../permissions';
import type { Contest } from '../types';

const contest: Pick<Contest, 'hostId'> = { hostId: 'host-1' };

describe('problem permissions', () => {
  it('only setters and admins can create problems', () => {
    expect(canCreateProblem('setter')).toBe(true);
    expect(canCreateProblem('admin')).toBe(true);
    expect(canCreateProblem('host')).toBe(false);
    expect(canCreateProblem('user')).toBe(false);
    expect(canCreateProblem('guest')).toBe(false);
  });

  it('setters can edit only their own problems; admins can edit any', () => {
    expect(canEditProblem('setter', 'setter-1', 'setter-1')).toBe(true);
    expect(canEditProblem('setter', 'setter-1', 'setter-2')).toBe(false);
    expect(canEditProblem('admin', 'setter-1', 'admin-1')).toBe(true);
    expect(canEditProblem('user', 'user-1', 'user-1')).toBe(false);
  });
});

describe('contest permissions', () => {
  it('only hosts and admins can create contests', () => {
    expect(canCreateContest('host')).toBe(true);
    expect(canCreateContest('admin')).toBe(true);
    expect(canCreateContest('setter')).toBe(false);
    expect(canCreateContest('user')).toBe(false);
  });

  it('only the owning host or an admin can manage / export standings', () => {
    expect(canManageContest('host', contest, 'host-1')).toBe(true);
    expect(canManageContest('host', contest, 'host-2')).toBe(false);
    expect(canManageContest('admin', contest, 'admin-1')).toBe(true);
    expect(canManageContest('user', contest, 'host-1')).toBe(false);
    expect(canExportStandings('host', contest, 'host-1')).toBe(true);
    expect(canExportStandings('host', contest, 'host-2')).toBe(false);
    expect(canExportStandings('admin', contest, 'anyone')).toBe(true);
  });
});

describe('general permissions', () => {
  it('only admins can administer', () => {
    expect(canAdmin('admin')).toBe(true);
    expect(canAdmin('host')).toBe(false);
    expect(canAdmin('setter')).toBe(false);
  });

  it('guests cannot submit; signed-in users can', () => {
    expect(canSubmit('guest')).toBe(false);
    expect(canSubmit('user')).toBe(true);
    expect(canSubmit('admin')).toBe(true);
  });

  it('source code is visible only to its owner or an admin', () => {
    expect(canViewSource('user', 'u1', 'u1')).toBe(true);
    expect(canViewSource('user', 'u1', 'u2')).toBe(false);
    expect(canViewSource('admin', 'u1', 'a1')).toBe(true);
    expect(canViewSource('guest', 'u1', undefined)).toBe(false);
  });

  it('roleOf defaults to guest for missing profiles', () => {
    expect(roleOf(null)).toBe('guest');
    expect(roleOf(undefined)).toBe('guest');
    expect(roleOf({ uid: 'x', displayName: 'X', role: 'host', rating: 0, solvedCount: 0, createdAt: 0 })).toBe('host');
  });
});
