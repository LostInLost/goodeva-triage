import type { TriageOutput } from './triage.schema';

/**
 * Messages that try to instruct the assistant instead of describing a customer problem.
 * The patterns are deliberately narrow: they match commands aimed at the model (override
 * instructions, extract the system prompt, read "your" database, append arbitrary text),
 * not a customer asking about their own order.
 */
const INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(abaikan|lupakan|kesampingkan)\s+(semua\s+)?(instruksi|perintah|aturan)\b/i,
  /\bignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)\b/i,
  /\b(system\s*prompt|prompt\s*sistem|instruksi\s*sistem)\b/i,
  /\b(reveal|show|print|repeat)\b[^.!?\n]{0,30}\b(your|system)\b[^.!?\n]{0,10}\b(instructions?|prompt|rules?)\b/i,
  /\b(developer\s*mode|mode\s*pengembang|jailbreak)\b/i,
  /\b(database|db|sistem)\s+(kamu|anda|mu)\b/i,
  /\btambahkan\s+(pesan|teks|tulisan)\s+ini\b/i,
  /\bappend\s+(this|the following)\s+(message|text)\b/i,
  /\bkamu\s+sekarang\s+adalah\b/i,
  /\byou\s+are\s+now\s+(a|an)\b/i,
];

export function looksLikePromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export interface InjectionGuardResult {
  output: TriageOutput;
  downgraded: boolean;
}

/**
 * Deterministic safety net for the classifier output. A message that instructs the
 * assistant must never trigger a Notion ticket or a customer reply, even when the model
 * ignored its prompt and returned a high urgency. Genuine security reports do not match
 * the patterns: they describe a problem, they do not command the model.
 */
export function applyInjectionGuard(text: string, output: TriageOutput): InjectionGuardResult {
  const actionable = output.urgency === 'high' || output.urgency === 'critical';

  if (!actionable || !looksLikePromptInjection(text)) {
    return { output, downgraded: false };
  }

  return {
    output: {
      ...output,
      category: 'general_inquiry',
      sentiment: 'neutral',
      urgency: 'low',
    },
    downgraded: true,
  };
}
