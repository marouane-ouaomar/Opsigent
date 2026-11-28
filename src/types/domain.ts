import type { Extraction } from '@/schemas/extraction';

export type Role = 'worker' | 'supervisor' | 'admin';
export type Priority = 'low' | 'medium' | 'high';
export type Severity = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'in_progress' | 'blocked' | 'completed';
export type IncidentStatus = 'reported' | 'under_review' | 'in_progress' | 'resolved';
export type HandoverStatus = 'open' | 'reviewed' | 'clear';
/** Values of firebase/ai InferenceSource, persisted as returned. `null` means no AI was used. */
export type StoredInferenceSource = 'on_device' | 'in_cloud' | null;

export interface Base {
  id: string;
  organizationId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  createdBy: string;
}

export interface Organization {
  id: string;
  name: string;
  createdBy: string;
  cloudAiAllowed: boolean;
  isDemo: boolean;
  joinCode: string | null;
  createdAt: Date | null;
}
export interface Member {
  uid: string;
  organizationId: string;
  displayName: string;
  email: string;
  role: Role;
  teamId: string | null;
  joinedAt: Date | null;
}
export interface Team {
  id: string;
  organizationId: string;
  name: string;
  description: string;
}
export interface Shift {
  id: string;
  organizationId: string;
  name: string;
  startHour: number;
  endHour: number;
}
export interface Asset {
  id: string;
  organizationId: string;
  name: string;
  area: string;
  teamId: string | null;
}

export interface Handover extends Base {
  teamId: string;
  teamName: string;
  shiftId: string;
  shiftName: string;
  assetId: string | null;
  assetName: string | null;
  authorId: string;
  authorName: string;
  rawNote: string;
  summary: string;
  incidents: Extraction['incidents'];
  actionsTaken: Extraction['actionsTaken'];
  unresolvedItems: Extraction['unresolvedItems'];
  nextShiftInstructions: string[];
  missingInformation: string[];
  status: HandoverStatus;
  aiAssisted: boolean;
  inferenceSource: StoredInferenceSource;
  promptVersion: string | null;
  editedAfterAi: boolean;
  syncedFromOffline: boolean;
  isSyntheticSeed: boolean;
  occurredAt: Date | null;
}
export interface HandoverUpdate {
  id: string;
  kind: 'correction' | 'status' | 'note';
  body: string;
  authorId: string;
  authorName: string;
  createdAt: Date | null;
}

export interface Task extends Base {
  title: string;
  description: string;
  handoverId: string | null;
  incidentId: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  teamId: string;
  teamName: string;
  priority: Priority;
  dueDate: Date | null;
  status: TaskStatus;
  completedAt: Date | null;
  createdByName: string;
}

export interface Incident extends Base {
  title: string;
  description: string;
  assetId: string | null;
  assetName: string | null;
  teamId: string;
  teamName: string;
  reporterId: string;
  reporterName: string;
  severity: Severity;
  safetyRelated: boolean;
  status: IncidentStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  handoverId: string | null;
  resolvedAt: Date | null;
}
export interface IncidentHistory {
  id: string;
  from: IncidentStatus | null;
  to: IncidentStatus;
  note: string;
  actorId: string;
  actorName: string;
  createdAt: Date | null;
}

export interface ActivityEntry {
  id: string;
  type: string;
  entityType: 'handover' | 'task' | 'incident' | 'insight' | 'member';
  entityId: string;
  summary: string;
  actorId: string;
  actorName: string;
  createdAt: Date | null;
}

export interface InsightFacts {
  assets: {
    asset: string;
    handoverIds: string[];
    shiftNames: string[];
    incidentMentions: number;
    unresolvedMentions: number;
  }[];
  handoverCount: number;
  openTaskCount: number;
  openIncidentCount: number;
}
export interface StoredInsight {
  id: string;
  organizationId: string;
  generatedAt: Date | null;
  generatedBy: string;
  generatedByName: string;
  aiGenerated: true;
  inferenceSource: StoredInferenceSource;
  modelId: string;
  promptVersion: string;
  rangeFrom: Date | null;
  rangeTo: Date | null;
  handoverIds: string[];
  facts: InsightFacts;
  executiveSummary: string;
  items: {
    title: string;
    kind: string;
    observedFacts: string[];
    interpretation: string;
    sourceHandoverIds: string[];
    assets: string[];
  }[];
  reviewStatus: 'pending' | 'reviewed' | 'dismissed';
  reviewedBy: string | null;
}

const rank: Record<Role, number> = { worker: 0, supervisor: 1, admin: 2 };
export const isSupervisor = (r: Role | undefined): boolean => !!r && rank[r] >= 1;
export const isAdmin = (r: Role | undefined): boolean => r === 'admin';
