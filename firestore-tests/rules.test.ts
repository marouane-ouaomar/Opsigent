import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp, writeBatch, query, where } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

let env: RulesTestEnvironment;
const ORG = 'org1';
const OTHER_ORG = 'org2';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'opsigent-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(async () => env.cleanup());

const member = (uid: string, role: string, teamId: string | null, org = ORG) => ({
  organizationId: org, displayName: uid, email: `${uid}@example.test`, role, teamId, joinedAt: Timestamp.now(),
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizations', ORG), { name: 'Northstar', createdBy: 'admin', cloudAiAllowed: false, isDemo: true, joinCode: 'JOINCODE', createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
    await setDoc(doc(db, 'organizations', OTHER_ORG), { name: 'Other', createdBy: 'zed', cloudAiAllowed: false, isDemo: false, joinCode: 'OTHERCODE', createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
    await setDoc(doc(db, 'joinCodes', 'JOINCODE'), { organizationId: ORG, createdBy: 'admin', createdAt: Timestamp.now() });
    await setDoc(doc(db, 'organizations', ORG, 'members', 'admin'), member('admin', 'admin', null));
    await setDoc(doc(db, 'organizations', ORG, 'members', 'sup'), member('sup', 'supervisor', 'teamA'));
    await setDoc(doc(db, 'organizations', ORG, 'members', 'w1'), member('w1', 'worker', 'teamA'));
    await setDoc(doc(db, 'organizations', ORG, 'members', 'w2'), member('w2', 'worker', 'teamB'));
    await setDoc(doc(db, 'organizations', OTHER_ORG, 'members', 'zed'), member('zed', 'admin', null, OTHER_ORG));
    await setDoc(doc(db, 'organizations', ORG, 'handovers', 'h1'), { organizationId: ORG, teamId: 'teamA', authorId: 'w1', createdBy: 'w1', status: 'open', rawNote: 'x' });
    await setDoc(doc(db, 'organizations', ORG, 'tasks', 't1'), { organizationId: ORG, teamId: 'teamA', assigneeId: 'w1', createdBy: 'sup', status: 'pending', title: 'T', priority: 'high' });
    await setDoc(doc(db, 'organizations', ORG, 'tasks', 't2'), { organizationId: ORG, teamId: 'teamB', assigneeId: 'w2', createdBy: 'sup', status: 'pending', title: 'T2', priority: 'high' });
    await setDoc(doc(db, 'organizations', ORG, 'insights', 'i1'), { organizationId: ORG, aiGenerated: true });
  });
});

const as = (uid: string, email = `${uid}@example.test`) => env.authenticatedContext(uid, { email }).firestore();

const newHandover = (uid: string, teamId: string) => ({
  organizationId: ORG, teamId, teamName: 'A', shiftId: 'morning', shiftName: 'Morning', authorId: uid, authorName: uid, createdBy: uid,
  rawNote: 'note', status: 'open', inferenceSource: 'in_cloud', occurredAt: Timestamp.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});

describe('default deny & isolation', () => {
  it('denies unauthenticated access', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'organizations', ORG)));
    await assertFails(getDoc(doc(db, 'organizations', ORG, 'handovers', 'h1')));
  });
  it('denies reads of another organization', async () => {
    await assertFails(getDoc(doc(as('zed'), 'organizations', ORG, 'handovers', 'h1')));
    await assertFails(getDoc(doc(as('w1'), 'organizations', OTHER_ORG)));
  });
  it('denies unknown collections', async () => {
    await assertFails(setDoc(doc(as('admin'), 'randomStuff', 'x'), { a: 1 }));
  });
});

describe('membership & roles', () => {
  it('lets a founder create org + admin member + join code in one batch', async () => {
    const db = as('founder');
    const b = writeBatch(db);
    b.set(doc(db, 'organizations', 'orgNew'), { name: 'New Co', createdBy: 'founder', cloudAiAllowed: false, isDemo: false, joinCode: 'NEWCODE1', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    b.set(doc(db, 'organizations', 'orgNew', 'members', 'founder'), { ...member('founder', 'admin', null, 'orgNew'), joinedAt: serverTimestamp() });
    b.set(doc(db, 'joinCodes', 'NEWCODE1'), { organizationId: 'orgNew', createdBy: 'founder', createdAt: serverTimestamp() });
    await assertSucceeds(b.commit());
  });
  it('blocks self-granted admin in an existing org', async () => {
    await assertFails(setDoc(doc(as('mallory'), 'organizations', ORG, 'members', 'mallory'), { ...member('mallory', 'admin', null), joinCode: 'JOINCODE' }));
  });
  it('allows joining as worker with a valid join code', async () => {
    await assertSucceeds(setDoc(doc(as('newbie'), 'organizations', ORG, 'members', 'newbie'), { ...member('newbie', 'worker', null), joinCode: 'JOINCODE' }));
  });
  it('rejects joining with a wrong or other-org join code', async () => {
    await assertFails(setDoc(doc(as('newbie'), 'organizations', ORG, 'members', 'newbie'), { ...member('newbie', 'worker', null), joinCode: 'OTHERCODE' }));
    await assertFails(setDoc(doc(as('newbie'), 'organizations', ORG, 'members', 'newbie'), { ...member('newbie', 'worker', null), joinCode: 'NOPE' }));
  });
  it('prevents workers changing their own role, but allows their own team', async () => {
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'members', 'w1'), { role: 'admin' }));
    await assertSucceeds(updateDoc(doc(as('w1'), 'organizations', ORG, 'members', 'w1'), { teamId: 'teamB' }));
  });
  it('lets admins change other roles but not their own', async () => {
    await assertSucceeds(updateDoc(doc(as('admin'), 'organizations', ORG, 'members', 'w1'), { role: 'supervisor' }));
    await assertFails(updateDoc(doc(as('admin'), 'organizations', ORG, 'members', 'admin'), { role: 'worker' }));
    await assertFails(updateDoc(doc(as('sup'), 'organizations', ORG, 'members', 'w1'), { role: 'admin' }));
  });
  it('does not allow listing join codes', async () => {
    await assertFails(getDocs(collection(as('w1'), 'joinCodes')));
    await assertSucceeds(getDoc(doc(as('w1'), 'joinCodes', 'JOINCODE')));
  });
  it('only admins change the org cloud-AI policy', async () => {
    await assertSucceeds(updateDoc(doc(as('admin'), 'organizations', ORG), { cloudAiAllowed: true, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('sup'), 'organizations', ORG), { cloudAiAllowed: true, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('admin'), 'organizations', ORG), { createdBy: 'w1' }));
  });
});

describe('handovers', () => {
  it('lets a worker create a handover for their own team as themselves', async () => {
    await assertSucceeds(setDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'new1'), newHandover('w1', 'teamA')));
  });
  it('rejects spoofed authors, other teams and bad inference sources', async () => {
    await assertFails(setDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'n2'), { ...newHandover('w1', 'teamA'), authorId: 'sup', createdBy: 'sup' }));
    await assertFails(setDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'n3'), newHandover('w1', 'teamB')));
    await assertFails(setDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'n4'), { ...newHandover('w1', 'teamA'), inferenceSource: 'guessed' }));
  });
  it('keeps confirmed content immutable; only supervisors change status', async () => {
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'h1'), { status: 'reviewed', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('sup'), 'organizations', ORG, 'handovers', 'h1'), { rawNote: 'tampered', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(as('sup'), 'organizations', ORG, 'handovers', 'h1'), { status: 'reviewed', updatedAt: serverTimestamp() }));
  });
  it('allows the author (and supervisors) to append corrections, not other workers', async () => {
    const upd = (uid: string) => ({ kind: 'correction', body: 'fix', authorId: uid, authorName: uid, createdAt: serverTimestamp() });
    await assertSucceeds(setDoc(doc(as('w1'), 'organizations', ORG, 'handovers', 'h1', 'updates', 'u1'), upd('w1')));
    await assertFails(setDoc(doc(as('w2'), 'organizations', ORG, 'handovers', 'h1', 'updates', 'u2'), upd('w2')));
    await assertSucceeds(setDoc(doc(as('sup'), 'organizations', ORG, 'handovers', 'h1', 'updates', 'u3'), upd('sup')));
  });
  it('never allows deletes', async () => {
    await assertFails(env.authenticatedContext('admin').firestore().doc(`organizations/${ORG}/handovers/h1`).delete());
  });
});

describe('tasks', () => {
  it('limits worker reads to their team or assignments', async () => {
    await assertSucceeds(getDocs(query(collection(as('w1'), 'organizations', ORG, 'tasks'), where('teamId', '==', 'teamA'))));
    await assertFails(getDocs(collection(as('w1'), 'organizations', ORG, 'tasks')));
    await assertFails(getDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 't2')));
    await assertSucceeds(getDocs(collection(as('sup'), 'organizations', ORG, 'tasks')));
  });
  it('lets an assignee change only the status of their task', async () => {
    await assertSucceeds(updateDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 't1'), { status: 'in_progress', updatedAt: serverTimestamp(), completedAt: null }));
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 't1'), { priority: 'low', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 't1'), { assigneeId: 'w2', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 't2'), { status: 'completed', updatedAt: serverTimestamp() }));
  });
  it('lets only supervisors create assigned tasks; workers may create unassigned team tasks', async () => {
    const task = (uid: string, assigneeId: string | null, teamId: string) => ({ organizationId: ORG, title: 'x', teamId, assigneeId, status: 'pending', priority: 'low', createdBy: uid, createdAt: serverTimestamp() });
    await assertSucceeds(setDoc(doc(as('sup'), 'organizations', ORG, 'tasks', 'n1'), task('sup', 'w1', 'teamA')));
    await assertFails(setDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 'n2'), task('w1', 'w2', 'teamA')));
    await assertSucceeds(setDoc(doc(as('w1'), 'organizations', ORG, 'tasks', 'n3'), task('w1', null, 'teamA')));
  });
});

describe('incidents & insights', () => {
  const inc = (uid: string, teamId: string, extra = {}) => ({ organizationId: ORG, title: 'Jam', teamId, reporterId: uid, createdBy: uid, status: 'reported', assigneeId: null, severity: 'medium', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
  it('lets a worker report an incident in "reported" state with history, but not pre-resolve it', async () => {
    const db = as('w1');
    const b = writeBatch(db);
    b.set(doc(db, 'organizations', ORG, 'incidents', 'i1'), inc('w1', 'teamA'));
    b.set(doc(db, 'organizations', ORG, 'incidents', 'i1', 'history', 'h'), { from: null, to: 'reported', actorId: 'w1', actorName: 'w1', note: '', createdAt: serverTimestamp() });
    await assertSucceeds(b.commit());
    await assertFails(setDoc(doc(as('w1'), 'organizations', ORG, 'incidents', 'i2'), inc('w1', 'teamA', { status: 'resolved' })));
  });
  it('lets only supervisors change incident status, and history is append-only', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'organizations', ORG, 'incidents', 'i9'), inc('w1', 'teamA', { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }));
      await setDoc(doc(ctx.firestore(), 'organizations', ORG, 'incidents', 'i9', 'history', 'h0'), { from: null, to: 'reported', actorId: 'w1' });
    });
    await assertFails(updateDoc(doc(as('w1'), 'organizations', ORG, 'incidents', 'i9'), { status: 'resolved', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(as('sup'), 'organizations', ORG, 'incidents', 'i9'), { status: 'under_review', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('sup'), 'organizations', ORG, 'incidents', 'i9', 'history', 'h0'), { note: 'rewrite' }));
  });
  it('restricts AI insights to managers', async () => {
    await assertFails(getDoc(doc(as('w1'), 'organizations', ORG, 'insights', 'i1')));
    await assertSucceeds(getDoc(doc(as('sup'), 'organizations', ORG, 'insights', 'i1')));
  });
});
