import { triageOutputSchema, type TriageOutput } from './triage.schema';

export type ParseResult =
  | { success: true; data: TriageOutput }
  | { success: false; reason: string };

export function stripCodeFence(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : raw).trim();
}

export function parseTriageOutput(raw: string): ParseResult {
  let json: unknown;

  try {
    json = JSON.parse(stripCodeFence(raw));
  } catch {
    return { success: false, reason: 'response is not valid JSON' };
  }

  const parsed = triageOutputSchema.safeParse(json);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    return { success: false, reason: details };
  }

  return { success: true, data: parsed.data };
}

