import { useOrg } from '@/app/OrgProvider';
import { isSupervisor } from '@/types/domain';

/** Workers may only query their own team's tasks/incidents (Firestore rules enforce this too). */
export function useScope() {
  const { member } = useOrg();
  const manager = isSupervisor(member.role);
  return { manager, teamId: manager ? undefined : (member.teamId ?? '__none__') };
}
