import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LLM_PROVIDER: z.enum(['mock', 'openai', 'openrouter', 'gemini']).default('mock'),
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  LLM_MODEL: z.string().optional(),
  NOTION_MODE: z.enum(['mock', 'real']).default('mock'),
  WHATSAPP_MODE: z.enum(['mock', 'real']).default('mock'),
  TRIAGE_POLL_MS: z.coerce.number().int().positive().default(1000),
  SYNC_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  SYNC_POLL_MS: z.coerce.number().int().positive().default(1000),
  SYNC_LEASE_MS: z.coerce.number().int().positive().default(60_000),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): Env {
  return envSchema.parse(raw);
}
