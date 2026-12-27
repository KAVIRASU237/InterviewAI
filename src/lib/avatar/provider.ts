/**
 * Provider-agnostic AI video avatar adapter.
 *
 * The interview room renders a reactive avatar stage. By default it uses the
 * built-in browser renderer (`local`), which is free, zero-GPU, and works
 * everywhere. Setting `NEXT_PUBLIC_AVATAR_PROVIDER` to a cloud provider lets a
 * photorealistic avatar be plugged in later without touching session UI.
 *
 * This module only defines the contract and resolution logic — no network calls.
 */

export type AvatarProviderId = "local" | "did" | "fal" | "tavus" | "heygen";

export type AvatarEmotion =
  | "neutral"
  | "happy"
  | "thinking"
  | "speaking"
  | "listening";

export type AvatarState =
  | "ready"
  | "thinking"
  | "speaking"
  | "listening"
  | "error";

/** A single utterance the avatar should render/lip-sync. */
export interface AvatarUtterance {
  /** Text to display as a caption and drive lip-sync for. */
  text: string;
  /** Optional pre-rendered audio (object URL or data URL) for lip-sync. */
  audioUrl?: string;
  /** Emotion hint for the avatar renderer. */
  emotion?: AvatarEmotion;
}

/** Live session context handed to the avatar stage. */
export interface AvatarSessionContext {
  /** Interviewer display name (persona). */
  aiName: string;
  /** Current interaction state. */
  state: AvatarState;
  /** Latest utterance being spoken, if any. */
  utterance?: AvatarUtterance;
}

/**
 * Contract every avatar provider implementation must satisfy.
 *
 * `local` (browser) implementations render in-page and are stateless from the
 * server's perspective. Cloud providers manage a remote video stream and
 * return a stream handle the session UI can mount.
 */
export interface AvatarProviderAdapter {
  readonly id: AvatarProviderId;
  readonly label: string;

  /**
   * Resolve a live stream/handle for the given context, or null for the
   * built-in browser renderer (which renders via React, not a stream).
   */
  resolveStream(context: AvatarSessionContext): Promise<AvatarStreamHandle | null>;

  /** Tear down any resources held for a stream. */
  releaseStream(handle: AvatarStreamHandle): Promise<void>;
}

/** Opaque handle returned by a provider that renders a remote stream. */
export interface AvatarStreamHandle {
  /** MediaStream to bind to a <video> element, if the provider streams video. */
  stream?: MediaStream;
  /** Remote URL (e.g. WebRTC/CDN) for providers that deliver a URL instead. */
  url?: string;
  /** Provider-specific metadata (e.g. session id). */
  meta?: Record<string, string>;
}

const VALID_PROVIDERS: readonly AvatarProviderId[] = [
  "local",
  "did",
  "fal",
  "tavus",
  "heygen",
];

/** Read the configured provider id from the environment. Defaults to "local". */
export function resolveAvatarProviderId(
  env: Record<string, string | undefined> = process.env,
): AvatarProviderId {
  const raw = env.NEXT_PUBLIC_AVATAR_PROVIDER?.trim().toLowerCase();
  if (raw && (VALID_PROVIDERS as readonly string[]).includes(raw)) {
    return raw as AvatarProviderId;
  }
  return "local";
}

/** True when the configured provider is the built-in browser renderer. */
export function isLocalAvatarProvider(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return resolveAvatarProviderId(env) === "local";
}

/**
 * Registry of available providers. Only `local` ships a renderer today; cloud
 * adapters are registered here as they are implemented so the session UI can
 * branch on availability without hard-coding provider names.
 */
const providers = new Map<AvatarProviderId, AvatarProviderAdapter>();

export function registerAvatarProvider(adapter: AvatarProviderAdapter): void {
  providers.set(adapter.id, adapter);
}

export function getAvatarProvider(
  id: AvatarProviderId = resolveAvatarProviderId(),
): AvatarProviderAdapter | undefined {
  return providers.get(id);
}

export function listAvatarProviders(): AvatarProviderId[] {
  return VALID_PROVIDERS.filter((id) => providers.has(id));
}