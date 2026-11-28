import { doc, getDoc, getDocs, serverTimestamp, updateDoc, writeBatch, setDoc } from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import { orgCol, orgDoc, toAsset, toMember, toOrg, toShift, toTeam } from './convert';
import type { Asset, Member, Organization, Shift, Team } from '@/types/domain';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  activeOrgId: string | null;
  cloudAiConsent: boolean;
  aiPreference: 'hybrid' | 'local-only';
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeJoinCode(len = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const s = await getDoc(doc(db, 'users', uid));
  if (!s.exists()) return null;
  const d = s.data();
  return {
    uid, displayName: String(d.displayName ?? ''), email: String(d.email ?? ''),
    activeOrgId: typeof d.activeOrgId === 'string' ? d.activeOrgId : null,
    cloudAiConsent: d.cloudAiConsent === true, aiPreference: d.aiPreference === 'local-only' ? 'local-only' : 'hybrid',
  };
}

export async function saveUserSettings(uid: string, patch: Partial<Pick<UserProfile, 'cloudAiConsent' | 'aiPreference' | 'displayName'>>) {
  await setDoc(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}

export const DEFAULT_SHIFTS = [
  { id: 'morning', name: 'Morning', startHour: 6, endHour: 14 },
  { id: 'afternoon', name: 'Afternoon', startHour: 14, endHour: 22 },
  { id: 'night', name: 'Night', startHour: 22, endHour: 6 },
];

/**
 * Creates an organization with the creator as admin, a join code, and default shifts — in ONE batch.
 * Firestore rules validate it with getAfter(), so the creator cannot grant themselves admin elsewhere.
 */
export async function createOrganization(args: { uid: string; email: string; orgName: string; displayName: string; isDemo: boolean }): Promise<string> {
  const { uid, email, orgName, displayName, isDemo } = args;
  const orgRef = doc(db, 'organizations', crypto.randomUUID());
  const orgId = orgRef.id;
  const joinCode = makeJoinCode();
  const batch = writeBatch(db);
  batch.set(orgRef, { name: orgName, createdBy: uid, cloudAiAllowed: false, isDemo, joinCode, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  batch.set(orgDoc(orgId, 'members', uid), { organizationId: orgId, displayName, email, role: 'admin', teamId: null, joinedAt: serverTimestamp() });
  batch.set(doc(db, 'joinCodes', joinCode), { organizationId: orgId, createdBy: uid, createdAt: serverTimestamp() });
  for (const s of DEFAULT_SHIFTS) {
    batch.set(orgDoc(orgId, 'shifts', s.id), { organizationId: orgId, name: s.name, startHour: s.startHour, endHour: s.endHour, createdAt: serverTimestamp(), createdBy: uid });
  }
  batch.set(doc(db, 'users', uid), { displayName, email, activeOrgId: orgId, updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
  return orgId;
}

/** Joining always grants role "worker". Rules verify the join code document; roles are changed only by an admin. */
export async function joinOrganization(args: { uid: string; email: string; displayName: string; joinCode: string }): Promise<string> {
  const code = args.joinCode.trim().toUpperCase();
  const codeSnap = await getDoc(doc(db, 'joinCodes', code));
  if (!codeSnap.exists()) throw new Error('That join code was not found. Check it with your administrator.');
  const orgId = String(codeSnap.data().organizationId);
  const batch = writeBatch(db);
  batch.set(orgDoc(orgId, 'members', args.uid), { organizationId: orgId, displayName: args.displayName, email: args.email, role: 'worker', teamId: null, joinCode: code, joinedAt: serverTimestamp() });
  batch.set(doc(db, 'users', args.uid), { displayName: args.displayName, email: args.email, activeOrgId: orgId, updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
  return orgId;
}

export interface OrgBundle { org: Organization; members: Member[]; teams: Team[]; shifts: Shift[]; assets: Asset[] }

/** Independent reads run in parallel (no request waterfall). */
export async function loadOrgBundle(orgId: string, includeMembers: boolean): Promise<OrgBundle> {
  const [orgSnap, teams, shifts, assets, members] = await Promise.all([
    getDoc(doc(db, 'organizations', orgId)),
    getDocs(orgCol(orgId, 'teams')),
    getDocs(orgCol(orgId, 'shifts')),
    getDocs(orgCol(orgId, 'assets')),
    includeMembers ? getDocs(orgCol(orgId, 'members')) : Promise.resolve(null),
  ]);
  if (!orgSnap.exists()) throw new Error('Organization not found.');
  return {
    org: toOrg(orgSnap),
    teams: teams.docs.map(toTeam).sort((a, b) => a.name.localeCompare(b.name)),
    shifts: shifts.docs.map(toShift).sort((a, b) => a.startHour - b.startHour),
    assets: assets.docs.map(toAsset).sort((a, b) => a.name.localeCompare(b.name)),
    members: members ? members.docs.map(toMember).sort((a, b) => a.displayName.localeCompare(b.displayName)) : [],
  };
}

export async function getMember(orgId: string, uid: string): Promise<Member | null> {
  const s = await getDoc(orgDoc(orgId, 'members', uid));
  return s.exists() ? toMember(s) : null;
}

export const setOwnTeam = (orgId: string, uid: string, teamId: string) => updateDoc(orgDoc(orgId, 'members', uid), { teamId });
export const setMemberRole = (orgId: string, uid: string, role: Member['role']) => updateDoc(orgDoc(orgId, 'members', uid), { role });
export const setOrgCloudPolicy = (orgId: string, allowed: boolean) => updateDoc(doc(db, 'organizations', orgId), { cloudAiAllowed: allowed, updatedAt: serverTimestamp() });

export async function addTeam(orgId: string, uid: string, name: string, description = ''): Promise<string> {
  const ref = doc(orgCol(orgId, 'teams'));
  await setDoc(ref, { organizationId: orgId, name, description, createdAt: serverTimestamp(), createdBy: uid });
  return ref.id;
}
export async function addAsset(orgId: string, uid: string, name: string, area: string, teamId: string | null): Promise<string> {
  const ref = doc(orgCol(orgId, 'assets'));
  await setDoc(ref, { organizationId: orgId, name, area, teamId, createdAt: serverTimestamp(), createdBy: uid });
  return ref.id;
}
