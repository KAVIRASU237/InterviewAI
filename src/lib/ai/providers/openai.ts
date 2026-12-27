import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import {
  DEFAULT_OPENAI_MODEL,
  OPENAI_BASE_URL,
  generateCompletion,
  isLlmConfigured,
  streamCompletion,
} from "../client";
import { type LLMProvider, type GenerationParams, type LLMResponse, type LLMMessage } from "../types";

/**
 * OpenAI-compatible provider (NVIDIA NIM by default).
 *
 * Delegates to the shared client factory in ../client so provider selection,
 * retries, and timeouts stay in one place. Any OpenAI-compatible endpoint
 * (NIM, Groq, Gemini gateway, Ollama, OpenAI) works via OPENAI_BASE_URL.
 */
export class OpenAIProvider implements LLMProvider {
  id = "openai";
  name = "OpenAI-compatible";
  models = [DEFAULT_OPENAI_MODEL];
  defaultModel = DEFAULT_OPENAI_MODEL;

  private toOpenAIMessages(messages: LLMMessage[]): ChatCompletionMessageParam[] {
    return messages.map((m) => ({
      role: m.role,
      content: m.content as string & Array<unknown>,
    })) as ChatCompletionMessageParam[];
  }

  async generateResponse(
    params: GenerationParams & { model?: string }
  ): Promise<LLMResponse> {
    return generateCompletion({
      messages: params.messages,
      model: params.model ?? this.defaultModel,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
    });
  }

  async *streamResponse(
    params: GenerationParams & { model?: string }
  ): AsyncIterable<string> {
    yield* streamCompletion({
      messages: params.messages,
      model: params.model ?? this.defaultModel,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
    });
  }
}

/** True when the OpenAI-compatible provider has a key configured. */
export function isOpenAIProviderConfigured(): boolean {
  return isLlmConfigured();
}

export { OPENAI_BASE_URL };