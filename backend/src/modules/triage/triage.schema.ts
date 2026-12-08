import { z } from 'zod';

export const triageCategorySchema = z.enum([
  'bug',
  'billing',
  'feature_request',
  'general_inquiry',
]);

export type TriageCategory = z.infer<typeof triageCategorySchema>;

export const triageSentimentSchema = z.enum(['positive', 'neutral', 'negative']);

export const triageUrgencySchema = z.enum(['low', 'medium', 'high', 'critical']);

export const triageOutputSchema = z.object({
  category: triageCategorySchema,
  sentiment: triageSentimentSchema,
  urgency: triageUrgencySchema,
  summary: z.string().min(1).max(500),
});

export type TriageOutput = z.infer<typeof triageOutputSchema>;
