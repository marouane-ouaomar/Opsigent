import { doc, limit, onSnapshot, orderBy, query, serverTimestamp, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import { orgCol, orgDoc, toInsight } from './convert';
import { addActivity, type Actor } from './activity';
import type { InsightFacts, StoredInferenceSource, StoredInsight } from '@/types/domain';
import type { InsightItem } from '@/schemas/insight';

export function subscribeInsights(orgId: string, n: number, cb: (rows: StoredInsight[]) => void, onError: (e: Error) => void) {
  return onSnapshot(query(orgCol(orgId, 'insights'), orderBy('generatedAt', 'desc'), limit(n)), (s) => cb(s.docs.map(toInsight)), onError);
}

export async function saveInsight(args: {
  orgId: string; actor: Actor; inferenceSource: StoredInferenceSource; modelId: string; promptVersion: string;
  rangeFrom: Date; rangeTo: Date; handoverIds: string[]; facts: InsightFacts; executiveSummary: string; items: InsightItem[];
}): Promise<string> {
  const ref = doc(orgCol(args.orgId, 'insights'));
  const batch = writeBatch(db);
  batch.set(ref, {
    organizationId: args.orgId, generatedAt: serverTimestamp(), generatedBy: args.actor.uid, generatedByName: args.actor.name, aiGenerated: true,
    inferenceSource: args.inferenceSource, modelId: args.modelId, promptVersion: args.promptVersion,
    rangeFrom: Timestamp.fromDate(args.rangeFrom), rangeTo: Timestamp.fromDate(args.rangeTo), handoverIds: args.handoverIds,
    facts: args.facts, executiveSummary: args.executiveSummary, items: args.items, reviewStatus: 'pending', reviewedBy: null,
  });
  addActivity(batch, args.orgId, args.actor, { type: 'insight.generated', entityType: 'insight', entityId: ref.id, summary: `${args.actor.name} generated AI insights from ${args.handoverIds.length} handovers` });
  await batch.commit();
  return ref.id;
}

export const reviewInsight = (orgId: string, id: string, uid: string, status: 'reviewed' | 'dismissed') =>
  updateDoc(orgDoc(orgId, 'insights', id), { reviewStatus: status, reviewedBy: uid, reviewedAt: serverTimestamp() });
