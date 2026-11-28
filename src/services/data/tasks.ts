import { doc, limit, onSnapshot, orderBy, query, serverTimestamp, Timestamp, where, writeBatch, type QueryConstraint } from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import { orgCol, orgDoc, toTask } from './convert';
import { addActivity, type Actor } from './activity';
import type { Priority, Task, TaskStatus } from '@/types/domain';

export interface TaskFilters { assigneeId?: string; teamId?: string; status?: TaskStatus; openOnly?: boolean }

export function subscribeTasks(orgId: string, f: TaskFilters, n: number, cb: (rows: Task[]) => void, onError: (e: Error) => void) {
  const c: QueryConstraint[] = [];
  if (f.assigneeId) c.push(where('assigneeId', '==', f.assigneeId));
  if (f.teamId) c.push(where('teamId', '==', f.teamId));
  if (f.status) c.push(where('status', '==', f.status));
  c.push(orderBy('createdAt', 'desc'), limit(n));
  return onSnapshot(query(orgCol(orgId, 'tasks'), ...c), (s) => {
    const rows = s.docs.map(toTask);
    cb(f.openOnly ? rows.filter((t) => t.status !== 'completed') : rows);
  }, onError);
}

export function subscribeTask(orgId: string, id: string, cb: (t: Task | null) => void, onError: (e: Error) => void) {
  return onSnapshot(orgDoc(orgId, 'tasks', id), (s) => cb(s.exists() ? toTask(s) : null), onError);
}

export interface NewTask {
  orgId: string; actor: Actor; title: string; description: string; teamId: string; teamName: string; priority: Priority;
  dueDate: Date | null; assigneeId: string | null; assigneeName: string | null; handoverId?: string | null; incidentId?: string | null;
}

export async function createTask(t: NewTask): Promise<string> {
  const ref = doc(orgCol(t.orgId, 'tasks'));
  const batch = writeBatch(db);
  batch.set(ref, {
    organizationId: t.orgId, title: t.title, description: t.description, teamId: t.teamId, teamName: t.teamName, priority: t.priority,
    dueDate: t.dueDate ? Timestamp.fromDate(t.dueDate) : null, status: 'pending', assigneeId: t.assigneeId, assigneeName: t.assigneeName,
    handoverId: t.handoverId ?? null, incidentId: t.incidentId ?? null, completedAt: null,
    createdBy: t.actor.uid, createdByName: t.actor.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  addActivity(batch, t.orgId, t.actor, { type: 'task.created', entityType: 'task', entityId: ref.id, summary: `${t.actor.name} created task “${t.title}”` });
  await batch.commit();
  return ref.id;
}

/** Status-only update: the only change a worker may make to a task assigned to them (enforced by rules). */
export async function updateTaskStatus(orgId: string, task: Pick<Task, 'id' | 'title'>, actor: Actor, status: TaskStatus) {
  const batch = writeBatch(db);
  batch.update(orgDoc(orgId, 'tasks', task.id), { status, updatedAt: serverTimestamp(), completedAt: status === 'completed' ? serverTimestamp() : null });
  addActivity(batch, orgId, actor, { type: 'task.status', entityType: 'task', entityId: task.id, summary: `${actor.name} set “${task.title}” to ${status.replace('_', ' ')}` });
  await batch.commit();
}

export async function assignTask(orgId: string, task: Pick<Task, 'id' | 'title'>, actor: Actor, assignee: { id: string; name: string } | null) {
  const batch = writeBatch(db);
  batch.update(orgDoc(orgId, 'tasks', task.id), { assigneeId: assignee?.id ?? null, assigneeName: assignee?.name ?? null, updatedAt: serverTimestamp() });
  addActivity(batch, orgId, actor, { type: 'task.assigned', entityType: 'task', entityId: task.id, summary: assignee ? `${actor.name} assigned “${task.title}” to ${assignee.name}` : `${actor.name} unassigned “${task.title}”` });
  await batch.commit();
}
