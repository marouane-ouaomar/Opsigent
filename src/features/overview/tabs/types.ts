import type { Incident, Task } from '@/types/domain';

/** Data the page already subscribes to for the always-visible header; passed down so tabs don't re-subscribe. */
export interface SharedData {
  tasks: Task[];
  incidents: Incident[];
  tasksLoading: boolean;
  incidentsLoading: boolean;
}
