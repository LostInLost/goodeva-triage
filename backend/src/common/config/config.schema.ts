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
  LLM_BASE_URL: z.preprocess(
    emptyToUndefined,
    z
      .url()
      .refine((value) => !/[?#]/.test(value), {
        message: 'must not contain a query string or fragment',
      })
      .optional(),
  ),
  LLM_MODEL: z.string().optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  LLM_CHANNEL_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  LLM_SESSION_ID: z.preprocess(emptyToUndefined, z.uuid().optional()),
  JEV_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  JEV_BASE_URL: z.url().default('https://opencode.ai/inference/go/systemone/v1/systemone'),
  JEV_MODEL: z.string().default('jev-1.14'),
  JEV_API_KEY: z.string().optional(),
  JEV_SESSION_ID: z.preprocess(emptyToUndefined, z.uuid().optional()),
  JEV_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  TRIAGE_POLL_MS: z.coerce.number().int().positive().default(1000),
  TRIAGE_LEASE_MS: z.coerce.number().int().positive().default(60_000),
  SYNC_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  SYNC_POLL_MS: z.coerce.number().int().positive().default(1000),
  SYNC_LEASE_MS: z.coerce.number().int().positive().default(60_000),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): Env {
  return envSchema.parse(raw);
}
