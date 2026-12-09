import { describe, expect, it } from 'bun:test';
import type { Logger } from '@nestjs/common';
import type { ChatMessage } from './chat-completions.client';
import {
  DeterministicChannelContentWriter,
  deterministicNotionBody,
  deterministicWhatsappText,
  type ChannelWriteInput,
} from './channel-content.writer';
import { createChannelContentWriter } from './channel-content.factory';
import type { SyncPayload } from './sync-adapter';

const quietLogger = { log: () => undefined, warn: () => undefined };

const payload: SyncPayload = {
  messageRowId: 'row-1',
  messageId: 'MSG-1',
  senderPhone: '+6281234567890',
  customerName: 'Budi Santoso',
  messageText: 'Aplikasi force close saat klik bayar',
  category: 'bug',
  urgency: 'critical',
  summary: 'Pembayaran gagal total',
};

const notionInput: ChannelWriteInput = { channel: 'notion', payload };
const whatsappInput: ChannelWriteInput = { channel: 'whatsapp', payload };

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function captureFetch(content: string | (() => never)) {
  const requests: Array<{
    url: string;
    body: Record<string, unknown>;
    headers: Record<string, string>;
  }> = [];

  const fetchImpl = (async (url: string, init: RequestInit) => {
    requests.push({
      url,
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
      headers: init.headers as Record<string, string>,
    });

    if (typeof content === 'function') {
      content();
    }

    return jsonResponse({ model: 'gpt-test-2026', choices: [{ message: { content } }] });
  }) as unknown as typeof fetch;

  return { requests, fetchImpl };
}

const llmSettings = {
  provider: 'openai',
  apiKey: 'test-key',
  model: 'gpt-test',
  baseUrl: 'https://llm.test/v1',
  timeoutMs: 1_000,
};

function messagesOf(request: { body: Record<string, unknown> }): ChatMessage[] {
  return request.body.messages as ChatMessage[];
}

describe('deterministic channel content', () => {
  it('keeps the ticket body detailed enough to stay auditable', () => {
    expect(deterministicNotionBody(payload)).toBe(
      'Aplikasi force close saat klik bayar\n\nRingkasan triase: Pembayaran gagal total',
    );
  });

  it('replies with the customer priority in Indonesian', () => {
    expect(deterministicWhatsappText(payload)).toContain('prioritas kritis');
    expect(deterministicWhatsappText(payload)).toContain('Budi Santoso');
  });

  it('is the fallback when the provider is mock', () => {
    const writer = createChannelContentWriter({ provider: 'mock' }, quietLogger);

    expect(writer.name).toBe('template');
    expect(writer).toBeInstanceOf(DeterministicChannelContentWriter);
  });

  it('warns and stays deterministic when an LLM provider is incomplete', () => {
    const warnings: string[] = [];
    const writer = createChannelContentWriter({ provider: 'openai', model: 'gpt-test' }, {
      log: () => undefined,
      warn: (message: object | string) => warnings.push(String(message)),
    } as Pick<Logger, 'log' | 'warn'>);

    expect(writer.name).toBe('template');
    expect(warnings[0]).toContain('LLM_PROVIDER=openai');
  });
});

describe('LlmChannelContentWriter', () => {
  it('writes a detailed Notion ticket with its own persona', async () => {
    const { requests, fetchImpl } = captureFetch(
      '## Ringkasan masalah\nAplikasi force close saat klik bayar.',
    );
    const writer = createChannelContentWriter({ ...llmSettings, fetchImpl }, quietLogger);

    const body = await writer.write(notionInput);

    expect(writer.name).toBe('llm');
    expect(body).toContain('## Ringkasan masalah');

    const messages = messagesOf(requests[0]!);
    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('tiket Notion');
    expect(messages[0]?.content).toContain('SANGAT spesifik dan detail');
    expect(messages[0]?.content).not.toContain('Aplikasi force close');
    expect(messages[1]?.content).toContain('Aplikasi force close');
    expect(requests[0]?.body.temperature).toBe(0.3);
    expect(requests[0]?.headers.Authorization).toBe('Bearer test-key');
  });

  it('writes a customer-service reply with its own persona', async () => {
    const { requests, fetchImpl } = captureFetch(
      'Halo Budi, terima kasih sudah melapor. Keluhan Anda sudah kami teruskan ke tim terkait.',
    );
    const writer = createChannelContentWriter({ ...llmSettings, fetchImpl }, quietLogger);

    const text = await writer.write(whatsappInput);

    expect(text).toContain('Halo Budi');
    const system = messagesOf(requests[0]!)[0]?.content ?? '';
    expect(system).toContain('customer service');
    expect(system).toContain('Jangan menjanjikan waktu penyelesaian');
  });

  it('strips a markdown fence from the completion', async () => {
    const { fetchImpl } = captureFetch(
      '```text\nHalo Budi, laporan Anda sudah kami terima dan ditindaklanjuti.\n```',
    );
    const writer = createChannelContentWriter({ ...llmSettings, fetchImpl }, quietLogger);

    expect(await writer.write(whatsappInput)).toBe(
      'Halo Budi, laporan Anda sudah kami terima dan ditindaklanjuti.',
    );
  });

  it('falls back to the template when the completion is empty or too long', async () => {
    const warnings: string[] = [];
    const logger = {
      log: () => undefined,
      warn: (message: object | string) => warnings.push(String(message)),
    } as Pick<Logger, 'log' | 'warn'>;

    const empty = captureFetch('   ');
    expect(
      await createChannelContentWriter(
        { ...llmSettings, fetchImpl: empty.fetchImpl },
        logger,
      ).write(whatsappInput),
    ).toBe(deterministicWhatsappText(payload));

    const tooLong = captureFetch('a'.repeat(601));
    expect(
      await createChannelContentWriter(
        { ...llmSettings, fetchImpl: tooLong.fetchImpl },
        logger,
      ).write(whatsappInput),
    ).toBe(deterministicWhatsappText(payload));

    expect(warnings.filter((warning) => warning.includes('channel content fallback'))).toHaveLength(
      2,
    );
  });

  it('falls back to the template when the provider fails', async () => {
    const { fetchImpl } = captureFetch(() => {
      throw new Error('network down');
    });
    const writer = createChannelContentWriter({ ...llmSettings, fetchImpl }, quietLogger);

    expect(await writer.write(notionInput)).toBe(deterministicNotionBody(payload));
  });
});
