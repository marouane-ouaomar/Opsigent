import { z } from 'zod';

export const emailSchema = z.string().trim().email('Enter a valid email address.');
export const passwordSchema = z.string().min(8, 'Use at least 8 characters.').max(128);

export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') });
export const signUpSchema = z.object({ email: emailSchema, password: passwordSchema });
export const resetSchema = z.object({ email: emailSchema });

export const handoverFormSchema = z.object({
  teamId: z.string().min(1, 'Choose a team.'),
  shiftId: z.string().min(1, 'Choose a shift.'),
  assetId: z.string().optional(),
  rawNote: z
    .string()
    .trim()
    .min(10, 'Write at least a short note (10 characters).')
    .max(8000, 'Notes are limited to 8,000 characters.'),
});
export type HandoverFormValues = z.infer<typeof handoverFormSchema>;

export const incidentFormSchema = z.object({
  title: z.string().trim().min(3, 'Add a short title.').max(140),
  description: z.string().trim().min(5, 'Describe what happened.').max(4000),
  assetId: z.string().optional(),
  teamId: z.string().min(1, 'Choose a team.'),
  severity: z.enum(['low', 'medium', 'high']),
  safetyRelated: z.boolean(),
});
export type IncidentFormValues = z.infer<typeof incidentFormSchema>;

export const taskFormSchema = z.object({
  title: z.string().trim().min(3, 'Add a short title.').max(140),
  description: z.string().trim().max(4000),
  teamId: z.string().min(1, 'Choose a team.'),
  assigneeId: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']),
  dueDate: z.string().optional(),
});
export type TaskFormValues = z.infer<typeof taskFormSchema>;

export const createOrgSchema = z.object({
  orgName: z.string().trim().min(2, 'Enter an organization name.').max(80),
  displayName: z.string().trim().min(2, 'Enter your name.').max(80),
});
export type CreateOrgValues = z.infer<typeof createOrgSchema>;

export const joinOrgSchema = z.object({
  joinCode: z.string().trim().min(4, 'Enter the join code.').max(32),
  displayName: z.string().trim().min(2, 'Enter your name.').max(80),
});
export type JoinOrgValues = z.infer<typeof joinOrgSchema>;
