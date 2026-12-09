export interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

export interface ChatCompletionsSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  providerName: string;
  timeoutMs: number;
  sessionId?: string;
  fetchImpl?: typeof fetch;
}

export interface ChatCompletion {
  text: string;
  model: string;
  latencyMs: number;
}

interface ChatCompletionBody {
  model?: string;
  choices?: Array<{ message?: { content?: string } }>;
}

/**
 * The single outbound chat-completions transport. Triage builds a classifier prompt
 * on top of it; the channel writers build their own persona prompts.
 */
export class ChatCompletionsClient {
  readonly name: string;
  readonly baseUrl: string;
  readonly sessionId?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly settings: ChatCompletionsSettings) {
    this.name = settings.providerName;
    this.baseUrl = settings.baseUrl.replace(/\/$/, '');
    this.sessionId = settings.sessionId;
    this.fetchImpl = settings.fetchImpl ?? fetch;
  }

  async complete(messages: ChatMessage[], temperature = 0): Promise<ChatCompletion> {
    const startedAt = Date.now();

    const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.settings.apiKey}`,
        'Content-Type': 'application/json',
        ...(this.sessionId ? { 'x-opencode-session': this.sessionId } : {}),
      },
      // No max_tokens on purpose: reasoning models can spend the whole budget on
      // hidden reasoning and return an empty message.
      body: JSON.stringify({
        model: this.settings.model,
        messages,
        temperature,
      }),
      signal: AbortSignal.timeout(this.settings.timeoutMs),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      throw new Error(`${this.name} responded with ${response.status}: ${detail}`);
    }

    const body = (await response.json()) as ChatCompletionBody;
    const text = body.choices?.[0]?.message?.content;

    if (!text || text.trim().length === 0) {
      throw new Error(`${this.name} returned an empty completion`);
    }

    return {
      text,
      model: body.model ?? this.settings.model,
      latencyMs: Date.now() - startedAt,
    };
  }
}
