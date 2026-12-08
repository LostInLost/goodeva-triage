import { z } from 'zod';
import {
  triageCategorySchema,
  triageUrgencySchema,
} from '../triage/triage.schema';

export const messageStatusSchema = z.enum([
  'received',
  'processing',
  'triaged',
  'filtered',
  'failed',
]);

export const incidentQuerySchema = z.object({
  category: triageCategorySchema.optional(),
  urgency: triageUrgencySchema.optional(),
  status: messageStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type IncidentQuery = z.infer<typeof incidentQuerySchema>;

export const overrideTriageSchema = z.object({
  category: triageCategorySchema,
});

export const syncChannelSchema = z.enum(['notion', 'whatsapp']);

export const messageIdParamSchema = z.uuid();
