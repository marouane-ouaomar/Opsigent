import { Timestamp, collection, doc, type DocumentData, type QueryDocumentSnapshot, type DocumentSnapshot } from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import type {
  ActivityEntry, Asset, Handover, HandoverUpdate, Incident, IncidentHistory, Member, Organization, Shift, StoredInsight, Task, Team,
} from '@/types/domain';

export const toDate = (v: unknown): Date | null => (v instanceof Timestamp ? v.toDate() : null);
export const orgCol = (orgId: string, name: string) => collection(db, 'organizations', orgId, name);
export const orgDoc = (orgId: string, name: string, id: string) => doc(db, 'organizations', orgId, name, id);

type Snap = QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>;
const data = (s: Snap): DocumentData => s.data({ serverTimestamps: 'estimate' }) ?? {};
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const strOrNull = (v: unknown) => (typeof v === 'string' ? v : null);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export const toOrg = (s: Snap): Organization => {
  const d = data(s);
  return { id: s.id, name: str(d.name), createdBy: str(d.createdBy), cloudAiAllowed: d.cloudAiAllowed === true, isDemo: d.isDemo === true, joinCode: strOrNull(d.joinCode), createdAt: toDate(d.createdAt) };
};
export const toMember = (s: Snap): Member => {
  const d = data(s);
  return { uid: s.id, organizationId: str(d.organizationId), displayName: str(d.displayName), email: str(d.email), role: (['worker', 'supervisor', 'admin'] as const).find((r) => r === d.role) ?? 'worker', teamId: strOrNull(d.teamId), joinedAt: toDate(d.joinedAt) };
};
export const toTeam = (s: Snap): Team => {
  const d = data(s);
  return { id: s.id, organizationId: str(d.organizationId), name: str(d.name), description: str(d.description) };
};
export const toShift = (s: Snap): Shift => {
  const d = data(s);
  return { id: s.id, organizationId: str(d.organizationId), name: str(d.name), startHour: Number(d.startHour ?? 0), endHour: Number(d.endHour ?? 0) };
};
export const toAsset = (s: Snap): Asset => {
  const d = data(s);
  return { id: s.id, organizationId: str(d.organizationId), name: str(d.name), area: str(d.area), teamId: strOrNull(d.teamId) };
};
export const toHandover = (s: Snap): Handover => {
  const d = data(s);
  return {
    id: s.id, organizationId: str(d.organizationId), createdAt: toDate(d.createdAt), updatedAt: toDate(d.updatedAt), createdBy: str(d.createdBy),
    teamId: str(d.teamId), teamName: str(d.teamName), shiftId: str(d.shiftId), shiftName: str(d.shiftName),
    assetId: strOrNull(d.assetId), assetName: strOrNull(d.assetName), authorId: str(d.authorId), authorName: str(d.authorName),
    rawNote: str(d.rawNote), summary: str(d.summary), incidents: arr(d.incidents), actionsTaken: arr(d.actionsTaken),
    unresolvedItems: arr(d.unresolvedItems), nextShiftInstructions: arr(d.nextShiftInstructions), missingInformation: arr(d.missingInformation),
    status: (['open', 'reviewed', 'clear'] as const).find((x) => x === d.status) ?? 'open',
    aiAssisted: d.aiAssisted === true,
    inferenceSource: d.inferenceSource === 'on_device' || d.inferenceSource === 'in_cloud' ? d.inferenceSource : null,
    promptVersion: strOrNull(d.promptVersion), editedAfterAi: d.editedAfterAi === true, syncedFromOffline: d.syncedFromOffline === true,
    isSyntheticSeed: d.isSyntheticSeed === true, occurredAt: toDate(d.occurredAt),
  };
};
export const toHandoverUpdate = (s: Snap): HandoverUpdate => {
  const d = data(s);
  return { id: s.id, kind: d.kind === 'status' ? 'status' : d.kind === 'note' ? 'note' : 'correction', body: str(d.body), authorId: str(d.authorId), authorName: str(d.authorName), createdAt: toDate(d.createdAt) };
};
export const toTask = (s: Snap): Task => {
  const d = data(s);
  return {
    id: s.id, organizationId: str(d.organizationId), createdAt: toDate(d.createdAt), updatedAt: toDate(d.updatedAt), createdBy: str(d.createdBy),
    title: str(d.title), description: str(d.description), handoverId: strOrNull(d.handoverId), incidentId: strOrNull(d.incidentId),
    assigneeId: strOrNull(d.assigneeId), assigneeName: strOrNull(d.assigneeName), teamId: str(d.teamId), teamName: str(d.teamName),
    priority: (['low', 'medium', 'high'] as const).find((x) => x === d.priority) ?? 'medium', dueDate: toDate(d.dueDate),
    status: (['pending', 'in_progress', 'blocked', 'completed'] as const).find((x) => x === d.status) ?? 'pending',
    completedAt: toDate(d.completedAt), createdByName: str(d.createdByName),
  };
};
export const toIncident = (s: Snap): Incident => {
  const d = data(s);
  return {
    id: s.id, organizationId: str(d.organizationId), createdAt: toDate(d.createdAt), updatedAt: toDate(d.updatedAt), createdBy: str(d.createdBy),
    title: str(d.title), description: str(d.description), assetId: strOrNull(d.assetId), assetName: strOrNull(d.assetName),
    teamId: str(d.teamId), teamName: str(d.teamName), reporterId: str(d.reporterId), reporterName: str(d.reporterName),
    severity: (['low', 'medium', 'high'] as const).find((x) => x === d.severity) ?? 'medium', safetyRelated: d.safetyRelated === true,
    status: (['reported', 'under_review', 'in_progress', 'resolved'] as const).find((x) => x === d.status) ?? 'reported',
    assigneeId: strOrNull(d.assigneeId), assigneeName: strOrNull(d.assigneeName), handoverId: strOrNull(d.handoverId), resolvedAt: toDate(d.resolvedAt),
  };
};
export const toIncidentHistory = (s: Snap): IncidentHistory => {
  const d = data(s);
  const st = ['reported', 'under_review', 'in_progress', 'resolved'] as const;
  return { id: s.id, from: st.find((x) => x === d.from) ?? null, to: st.find((x) => x === d.to) ?? 'reported', note: str(d.note), actorId: str(d.actorId), actorName: str(d.actorName), createdAt: toDate(d.createdAt) };
};
export const toActivity = (s: Snap): ActivityEntry => {
  const d = data(s);
  return { id: s.id, type: str(d.type), entityType: (['handover', 'task', 'incident', 'insight', 'member'] as const).find((x) => x === d.entityType) ?? 'handover', entityId: str(d.entityId), summary: str(d.summary), actorId: str(d.actorId), actorName: str(d.actorName), createdAt: toDate(d.createdAt) };
};
export const toInsight = (s: Snap): StoredInsight => {
  const d = data(s);
  return {
    id: s.id, organizationId: str(d.organizationId), generatedAt: toDate(d.generatedAt), generatedBy: str(d.generatedBy), generatedByName: str(d.generatedByName),
    aiGenerated: true, inferenceSource: d.inferenceSource === 'on_device' || d.inferenceSource === 'in_cloud' ? d.inferenceSource : null,
    modelId: str(d.modelId), promptVersion: str(d.promptVersion), rangeFrom: toDate(d.rangeFrom), rangeTo: toDate(d.rangeTo),
    handoverIds: arr(d.handoverIds), facts: d.facts ?? { assets: [], handoverCount: 0, openTaskCount: 0, openIncidentCount: 0 },
    executiveSummary: str(d.executiveSummary), items: arr(d.items),
    reviewStatus: d.reviewStatus === 'reviewed' || d.reviewStatus === 'dismissed' ? d.reviewStatus : 'pending', reviewedBy: strOrNull(d.reviewedBy),
  };
};
