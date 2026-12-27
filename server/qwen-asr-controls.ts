/** Shared controls for the two native Qwen transcription protocols. */
export function resolveQwenAsrLanguage(language?: string): "en" | undefined {
  const value = language?.trim().toLowerCase();
  if (value === "en" || value?.startsWith("en-") || value?.startsWith("english")) return "en";
  return undefined;
}

export function resolveQwenNoiseThreshold(value: string | undefined, fallback: number): number {
  if (!value?.trim()) return fallback;
  const threshold = Number(value);
  if (!Number.isFinite(threshold) || threshold < -1 || threshold > 1) {
    throw new Error("QWEN_ASR_NOISE_THRESHOLD must be a number between -1 and 1");
  }
  return threshold;
}

/** Transcript hook kept for provider adapters (passes text through unchanged). */
export function filterQwenTranscript(text: string): string {
  return text;
}

/** Wait for a little more evidence before a tiny Qwen draft stops playback. */
export function isQwenBargeInCandidate(text: string, definite: boolean): boolean {
  const content = text.trim();
  if (content.length < 2) return false;
  if (definite) return true;
  // Explicit short replies/interruptions remain responsive. Connectors such as
  // 'So' wait for growth or an authoritative final instead of promoting noise.
  if (/^(?:yes|no|stop|wait|hello|hi|hey|sorry|okay|ok)[.!?\s]*$/i.test(content)) return true;
  return content.split(/\s+/).filter(Boolean).length >= 3;
}
