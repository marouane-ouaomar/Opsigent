import { Cloud, CpuIcon, CircleSlash, HelpCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ReportedSource } from '@/services/ai/extraction';

/**
 * Shows the route Firebase AI Logic REPORTED (response.inferenceSource). It never derives this from browser capability.
 * `null` = no AI was used for this record. 'unknown' = AI was used but the SDK did not report a route.
 */
export function InferenceBadge({ source }: { source: ReportedSource | null }) {
  if (source === 'on_device') return <Badge tone="success" title="Processed locally on this device by Chrome’s built-in model (ON_DEVICE)"><CpuIcon className="size-3.5" aria-hidden />On-device</Badge>;
  if (source === 'in_cloud') return <Badge tone="info" title="Processed in the cloud through Firebase AI Logic (IN_CLOUD)"><Cloud className="size-3.5" aria-hidden />Cloud</Badge>;
  if (source === 'unknown') return <Badge tone="warning" title="AI was used but no processing route was reported"><HelpCircle className="size-3.5" aria-hidden />Route not reported</Badge>;
  return <Badge title="No AI was used; entered manually"><CircleSlash className="size-3.5" aria-hidden />No AI</Badge>;
}
