import OpenAI from "openai";
import { createLogger } from "@/lib/logger";
import {
  type GenerationParams,
  type LLMMessage,
  type LLMResponse,
} from "./types";

const log = createLogger("ai/client");

/**
 * Single OpenAI-compatible client factory for interview-ai.
 *
 * Every LLM call flows through here so provider selection is driven strictly by
 * environment variables. NVIDIA NIM is the default free-tier provider
 * (OpenAI-compatible), and any other OpenAI-compatible endpoint (Groq, Gemini
 * gateway, Ollama, OpenAI) works by changing OPENAI_BASE_URL / OPENAI_API_KEY.
 *
 * Server-side only: never import this into a client component. API keys are
 * read from process.env and must never be exposed via NEXT_PUBLIC_*.
 */

/** Default fast live-chat model (NVIDIA NIM). */
export const DEFAULT_OPENAI_MODEL =
  process.env.OPENAI_MODEL?.trim() || "nvidia/nemotron-3.5-lightning-30b-a3b";

/** Deeper model for post-interview scorecard generation. */
export const SCORECARD_MODEL =
  process.env.OPENAI_SCORECARD_MODEL?.trim() ||
  "qwen/qwen4-35b-a3b";

/** Multimodal model for audio/video review. */
export const OMNI_MODEL =
  process.env.OPENAI_OMNI_MODEL?.trim() ||
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";

/** OpenAI-compatible base URL; defaults to NVIDIA NIM. */
export const OPENAI_BASE_URL =
  process.env.OPENAI_BASE_URL?.trim() || "https://integrate.api.nvidia.com/v1";

/** Whether an LLM provider is configured. */
export function isLlmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export class LlmNotConfiguredError extends Error {
  constructor() {
    super(
      "No LLM provider configured. Set OPENAI_API_KEY (and optionally OPENAI_BASE_URL / OPENAI_MODEL).",
    );
    this.name = "LlmNotConfiguredError";
  }
}

export class LlmRequestError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "LlmRequestError";
    this.status = status;
  }
}

let sharedClient: OpenAI | null = null;

/** Lazily create (and memoize) the shared OpenAI-compatible client. */
export function getLlmClient(): OpenAI {
  if (!isLlmConfigured()) {
    throw new LlmNotConfiguredError();
  }
  if (!sharedClient) {
    sharedClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!.trim(),
      baseURL: OPENAI_BASE_URL,
      timeout: Number(process.env.OPENAI_TIMEOUT_MS ?? 60_000),
      maxRetries: 0, // retries handled explicitly below for 429 backoff
    });
  }
  return sharedClient;
}

/** Reset the shared client (used in tests when env changes). */
export function resetLlmClient(): void {
  sharedClient = null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Extract a human-readable message from an OpenAI SDK error. */
function describeError(error: unknown): { message: string; status?: number } {
  const err = error as {
    status?: number;
    response?: { status?: number };
    message?: string;
  };
  const status = err?.status ?? err?.response?.status;
  const message = err?.message ?? "Unknown LLM error";
  return { message, status };
}

/**
 * Generate a completion with retry + exponential backoff on 429/5xx.
 *
 * @param params.messages - conversation messages
 * @param params.model - override the default model
 * @param params.temperature - sampling temperature
 * @param params.maxTokens - max completion tokens
 */
export async function generateCompletion(
  params: GenerationParams & {
    model?: string;
    maxRetries?: number;
  },
): Promise<LLMResponse> {
  const client = getLlmClient();
  const model = params.model ?? DEFAULT_OPENAI_MODEL;
  const maxRetries = params.maxRetries ?? 3;

  const messages = params.messages.map((m) => ({
    role: m.role,
    content: m.content as string,
  }));

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
        reasoning_effort: process.env.OPENAI_REASONING_EFFORT === "none" ? "none" : undefined,
        temperature: params.temperature ?? 0.7,
        max_tokens: params.maxTokens ?? 2048,
      });

      const choice = response.choices[0];
      return {
        content: choice?.message?.content ?? "",
        finishReason: choice?.finish_reason ?? "stop",
        usage: response.usage
          ? {
              promptTokens: response.usage.prompt_tokens,
              completionTokens: response.usage.completion_tokens,
              totalTokens: response.usage.total_tokens,
            }
          : undefined,
      };
    } catch (error) {
      const { message, status } = describeError(error);
      const retryable = status === 429 || (status !== undefined && status >= 500);
      const isLast = attempt === maxRetries;

      if (retryable && !isLast) {
        const backoffMs = Math.min(1000 * 2 ** attempt, 15_000);
        log.warn(
          `LLM request failed (${status ?? "network"}), retrying in ${backoffMs}ms (attempt ${attempt + 1}/${maxRetries})`,
        );
        await sleep(backoffMs);
        continue;
      }

      log.error(`LLM request failed: ${message}`);
      throw new LlmRequestError(message, status);
    }
  }

  // Unreachable: the loop always returns or throws.
  throw new LlmRequestError("LLM request failed");
}

/**
 * Stream a completion token-by-token with retry on the initial connection.
 */
export async function* streamCompletion(
  params: GenerationParams & { model?: string; maxRetries?: number },
  scopedClient?: OpenAI,
  reasoningEffort?: "none",
): AsyncIterable<string> {
  const client = scopedClient ?? getLlmClient();
  const model = params.model ?? DEFAULT_OPENAI_MODEL;
  const maxRetries = params.maxRetries ?? 2;

  const messages = params.messages.map((m) => ({
    role: m.role,
    content: m.content as string,
  }));

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const stream = await client.chat.completions.create({
        model,
        messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
        reasoning_effort: scopedClient ? reasoningEffort : process.env.OPENAI_REASONING_EFFORT === "none" ? "none" : undefined,
        temperature: params.temperature ?? 0.7,
        max_tokens: params.maxTokens ?? 2048,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) yield content;
      }
      return;
    } catch (error) {
      const { message, status } = describeError(error);
      const retryable = status === 429 || (status !== undefined && status >= 500);
      const isLast = attempt === maxRetries;

      if (retryable && !isLast) {
        const backoffMs = Math.min(1000 * 2 ** attempt, 10_000);
        log.warn(
          `LLM stream failed (${status ?? "network"}), retrying in ${backoffMs}ms (attempt ${attempt + 1}/${maxRetries})`,
        );
        await sleep(backoffMs);
        continue;
      }

      log.error(`LLM stream failed: ${message}`);
      throw new LlmRequestError(message, status);
    }
  }
}

/** Convenience: single-turn system+user prompt. */
export async function complete(
  system: string,
  user: string,
  opts?: { model?: string; temperature?: number; maxTokens?: number },
): Promise<string> {
  const messages: LLMMessage[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const response = await generateCompletion({ messages, ...opts });
  return response.content;
}