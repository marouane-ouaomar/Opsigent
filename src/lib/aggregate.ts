import type { Handover, Incident, InsightFacts, Task } from '@/types/domain';

const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Deterministic facts computed in code. These are the ONLY numbers shown in the UI as facts.
 * The model is never asked for counts, and never allowed to supply them.
 */
export function buildInsightFacts(handovers: Handover[], tasks: Task[], incidents: Incident[]): InsightFacts {
  const byAsset = new Map<
    string,
    { asset: string; handoverIds: Set<string>; shiftNames: Set<string>; incidentMentions: number; unresolvedMentions: number }
  >();

  const touch = (name: string) => {
    const k = key(name);
    let entry = byAsset.get(k);
    if (!entry) {
      entry = { asset: name.trim(), handoverIds: new Set(), shiftNames: new Set(), incidentMentions: 0, unresolvedMentions: 0 };
      byAsset.set(k, entry);
    }
    return entry;
  };

  for (const h of handovers) {
    const names = new Set<string>();
    if (h.assetName) names.add(h.assetName);
    for (const i of h.incidents) if (i.asset) names.add(i.asset);

    for (const name of names) {
      const e = touch(name);
      e.handoverIds.add(h.id);
      e.shiftNames.add(h.shiftName);
      const n = key(name);
      e.incidentMentions += h.incidents.filter((i) => (i.asset ? key(i.asset) === n : false) || (!i.asset && h.assetName && key(h.assetName) === n)).length;
      const unresolvedHere = h.unresolvedItems.filter(
        (u) => key(u.description).includes(n) || (h.assetName ? key(h.assetName) === n : false),
      ).length;
      e.unresolvedMentions += unresolvedHere;
    }
  }

  const assets = [...byAsset.values()]
    .map((e) => ({
      asset: e.asset,
      handoverIds: [...e.handoverIds],
      shiftNames: [...e.shiftNames],
      incidentMentions: e.incidentMentions,
      unresolvedMentions: e.unresolvedMentions,
    }))
    .sort((a, b) => b.handoverIds.length - a.handoverIds.length || b.incidentMentions - a.incidentMentions);

  return {
    assets,
    handoverCount: handovers.length,
    openTaskCount: tasks.filter((t) => t.status !== 'completed').length,
    openIncidentCount: incidents.filter((i) => i.status !== 'resolved').length,
  };
}

/** Assets appearing in 2+ handovers — the candidates for a "recurring issue". */
export const recurringAssets = (facts: InsightFacts) => facts.assets.filter((a) => a.handoverIds.length >= 2);
