// CODEPATH OJ — data layer.
// Firestore-first with a localStorage mirror as fallback, so the OJ
// works end-to-end even before the new Firestore rules are deployed or
// when the client is offline. Firestore is the source of truth whenever
// it is reachable; the local mirror is only used when a Firestore call
// throws.
//
// Collections: oj_problems, oj_submissions, oj_contests,
// oj_contest_participants, oj_bookmarks. The legacy `users` collection
// holds the OJ role (role field; legacy isAdmin flag maps to 'admin').

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit as fsLimit,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type {
  Contest,
  ContestParticipant,
  OJProblem,
  OJUserProfile,
  Submission,
  UserRole,
} from './types';
import { SEED_PROBLEMS } from './seed';

// ---------- localStorage mirror ----------

const LS = {
  problems: 'oj_problems',
  submissions: 'oj_submissions',
  contests: 'oj_contests',
  participants: 'oj_participants',
  bookmarks: 'oj_bookmarks',
};

function lsRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full / unavailable — Firestore remains the source of truth
  }
}

// ---------- problems ----------

export async function listProblems(): Promise<OJProblem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'oj_problems'), orderBy('id'), fsLimit(500)),
    );
    if (!snap.empty) {
      const items = snap.docs.map((d) => d.data() as OJProblem);
      lsWrite(LS.problems, items);
      return items;
    }
  } catch (e) {
    console.warn('Firestore oj_problems read failed, using local data:', e);
  }
  const local = lsRead<OJProblem[]>(LS.problems, []);
  if (local.length > 0) return local;
  lsWrite(LS.problems, SEED_PROBLEMS);
  return SEED_PROBLEMS;
}

export async function getProblem(id: string): Promise<OJProblem | undefined> {
  try {
    const snap = await getDoc(doc(db, 'oj_problems', id));
    if (snap.exists()) return snap.data() as OJProblem;
  } catch (e) {
    console.warn('Firestore oj_problems get failed:', e);
  }
  const all = await listProblems();
  return all.find((p) => p.id === id);
}

export async function saveProblem(problem: OJProblem): Promise<void> {
  const local = lsRead<OJProblem[]>(LS.problems, SEED_PROBLEMS);
  const idx = local.findIndex((p) => p.id === problem.id);
  if (idx >= 0) local[idx] = problem;
  else local.push(problem);
  lsWrite(LS.problems, local);
  try {
    await setDoc(doc(db, 'oj_problems', problem.id), problem);
  } catch (e) {
    console.warn('Firestore oj_problems write failed (kept locally):', e);
  }
}

// ---------- submissions ----------

export async function listSubmissions(): Promise<Submission[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'oj_submissions'), orderBy('createdAt', 'desc'), fsLimit(1000)),
    );
    if (!snap.empty) {
      const items = snap.docs.map((d) => d.data() as Submission);
      lsWrite(LS.submissions, items);
      return items;
    }
  } catch (e) {
    console.warn('Firestore oj_submissions read failed, using local data:', e);
  }
  return lsRead<Submission[]>(LS.submissions, []);
}

export async function saveSubmission(sub: Submission): Promise<void> {
  const local = lsRead<Submission[]>(LS.submissions, []);
  local.unshift(sub);
  lsWrite(LS.submissions, local.slice(0, 2000));
  try {
    await setDoc(doc(db, 'oj_submissions', sub.id), sub);
  } catch (e) {
    console.warn('Firestore oj_submissions write failed (kept locally):', e);
  }
}

export async function getSubmission(id: string): Promise<Submission | undefined> {
  try {
    const snap = await getDoc(doc(db, 'oj_submissions', id));
    if (snap.exists()) return snap.data() as Submission;
  } catch (e) {
    console.warn('Firestore oj_submissions get failed:', e);
  }
  return (await listSubmissions()).find((s) => s.id === id);
}

// ---------- contests ----------

export async function listContests(): Promise<Contest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'oj_contests'), orderBy('startAt', 'desc'), fsLimit(200)),
    );
    if (!snap.empty) {
      const items = snap.docs.map((d) => d.data() as Contest);
      lsWrite(LS.contests, items);
      return items;
    }
  } catch (e) {
    console.warn('Firestore oj_contests read failed, using local data:', e);
  }
  return lsRead<Contest[]>(LS.contests, []);
}

export async function getContest(id: string): Promise<Contest | undefined> {
  try {
    const snap = await getDoc(doc(db, 'oj_contests', id));
    if (snap.exists()) return snap.data() as Contest;
  } catch (e) {
    console.warn('Firestore oj_contests get failed:', e);
  }
  return (await listContests()).find((c) => c.id === id);
}

export async function saveContest(contest: Contest): Promise<void> {
  const local = lsRead<Contest[]>(LS.contests, []);
  const idx = local.findIndex((c) => c.id === contest.id);
  if (idx >= 0) local[idx] = contest;
  else local.push(contest);
  lsWrite(LS.contests, local);
  try {
    await setDoc(doc(db, 'oj_contests', contest.id), contest);
  } catch (e) {
    console.warn('Firestore oj_contests write failed (kept locally):', e);
  }
}

export async function listParticipants(contestId: string): Promise<ContestParticipant[]> {
  try {
    const snap = await getDocs(collection(db, 'oj_contest_participants'));
    const items = snap.docs
      .map((d) => d.data() as ContestParticipant)
      .filter((p) => p.contestId === contestId);
    if (items.length > 0) return items;
  } catch (e) {
    console.warn('Firestore participants read failed, using local data:', e);
  }
  return lsRead<ContestParticipant[]>(LS.participants, []).filter((p) => p.contestId === contestId);
}

export async function registerParticipant(p: ContestParticipant): Promise<void> {
  const local = lsRead<ContestParticipant[]>(LS.participants, []);
  if (!local.some((x) => x.contestId === p.contestId && x.userId === p.userId)) {
    local.push(p);
    lsWrite(LS.participants, local);
  }
  try {
    await setDoc(doc(db, 'oj_contest_participants', `${p.contestId}_${p.userId}`), p);
  } catch (e) {
    console.warn('Firestore participant write failed (kept locally):', e);
  }
}

// ---------- bookmarks ----------

export async function listBookmarks(userId: string): Promise<string[]> {
  try {
    const snap = await getDocs(collection(db, 'oj_bookmarks'));
    const mine = snap.docs
      .map((d) => d.data() as { userId: string; problemId: string })
      .filter((b) => b.userId === userId)
      .map((b) => b.problemId);
    if (mine.length > 0) return mine;
  } catch {
    // fall through to local
  }
  return lsRead<Record<string, string[]>>(LS.bookmarks, {})[userId] ?? [];
}

export async function toggleBookmark(userId: string, problemId: string): Promise<string[]> {
  const all = lsRead<Record<string, string[]>>(LS.bookmarks, {});
  const mine = new Set(all[userId] ?? []);
  const docId = `${userId}_${problemId}`;
  if (mine.has(problemId)) {
    mine.delete(problemId);
    try {
      await deleteDoc(doc(db, 'oj_bookmarks', docId));
    } catch {
      // local mirror is authoritative here
    }
  } else {
    mine.add(problemId);
    try {
      await setDoc(doc(db, 'oj_bookmarks', docId), { userId, problemId });
    } catch {
      // local mirror is authoritative here
    }
  }
  all[userId] = [...mine];
  lsWrite(LS.bookmarks, all);
  return all[userId];
}

// ---------- users / roles ----------

export async function getProfile(uid: string): Promise<OJUserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const role: UserRole =
        typeof data.role === 'string'
          ? (data.role as UserRole)
          : data.isAdmin === true
            ? 'admin'
            : 'user';
      return {
        uid,
        displayName: (data.displayName as string) || (data.name as string) || 'Coder',
        email: data.email as string | undefined,
        role,
        rating: (data.rating as number) || 0,
        solvedCount: Array.isArray(data.solvedIds) ? data.solvedIds.length : 0,
        createdAt: (data.createdAt as number) || 0,
      };
    }
  } catch (e) {
    console.warn('Firestore users read failed:', e);
  }
  return null;
}

export async function listUsers(): Promise<OJUserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), fsLimit(500)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const role: UserRole =
        typeof data.role === 'string'
          ? (data.role as UserRole)
          : data.isAdmin === true
            ? 'admin'
            : 'user';
      return {
        uid: d.id,
        displayName: (data.displayName as string) || (data.name as string) || d.id,
        email: data.email as string | undefined,
        role,
        rating: (data.rating as number) || 0,
        solvedCount: Array.isArray(data.solvedIds) ? data.solvedIds.length : 0,
        createdAt: (data.createdAt as number) || 0,
      };
    });
  } catch (e) {
    console.warn('Firestore users list failed:', e);
    return [];
  }
}

export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  await setDoc(doc(db, 'users', uid), { role }, { merge: true });
}
