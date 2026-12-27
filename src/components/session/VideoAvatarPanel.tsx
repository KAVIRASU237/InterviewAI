"use client";

import { BRAND } from "@/lib/brand";
import {
  isLocalAvatarProvider,
  type AvatarState,
} from "@/lib/avatar/provider";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type { AvatarState };

interface VideoAvatarPanelProps {
  /** Interviewer display name (persona). */
  aiName?: string;
  /** Current interaction state driving the glow ring and caption. */
  state: AvatarState;
  /** Live TTS audio element to tap with an AnalyserNode for lip-sync. */
  audioElement?: HTMLAudioElement | null;
  /** Whether the browser is driving TTS via window.speechSynthesis (no <audio>). */
  useSpeechSynthesis?: boolean;
  /** Latest spoken text, shown as a caption and used for mouth animation. */
  transcript?: string;
  /** Microphone amplitude 0..1, used for the listening glow. */
  micLevel?: number;
  className?: string;
}

const STATE_META: Record<
  AvatarState,
  { label: string; ring: string; glow: string; dot: string }
> = {
  ready: {
    label: "Ready",
    ring: "border-primary/40",
    glow: "shadow-[0_0_60px_-12px_hsl(var(--primary)/0.5)]",
    dot: "bg-primary",
  },
  thinking: {
    label: "Thinking",
    ring: "border-tertiary/50",
    glow: "shadow-[0_0_60px_-12px_hsl(var(--tertiary)/0.5)]",
    dot: "bg-tertiary",
  },
  speaking: {
    label: "Speaking",
    ring: "border-primary/60",
    glow: "shadow-[0_0_80px_-10px_hsl(var(--primary)/0.7)]",
    dot: "bg-primary",
  },
  listening: {
    label: "Listening",
    ring: "border-accent/60",
    glow: "shadow-[0_0_70px_-12px_hsl(var(--accent)/0.6)]",
    dot: "bg-accent",
  },
  error: {
    label: "Offline",
    ring: "border-destructive/50",
    glow: "shadow-none",
    dot: "bg-destructive",
  },
};

/**
 * Real-time AI video avatar for the interview room.
 *
 * Default free browser mode: an animated SVG face with natural blinking,
 * subtle idle motion, state-driven glow rings, and real-time Web Audio
 * AnalyserNode lip-sync tapped from any incoming TTS <audio> element. When
 * the browser is speaking via window.speechSynthesis (no <audio> element),
 * a smooth rhythmic mouth-movement fallback keeps the face alive.
 *
 * Set NEXT_PUBLIC_AVATAR_PROVIDER to a cloud provider to swap in a
 * photorealistic avatar; the surrounding session UI stays unchanged.
 */
export function VideoAvatarPanel({
  aiName = BRAND.defaultAiName,
  state,
  audioElement,
  useSpeechSynthesis = false,
  transcript = "",
  micLevel = 0,
  className,
}: VideoAvatarPanelProps) {
  const meta = STATE_META[state];
  const [mouthOpen, setMouthOpen] = useState(0);
  const [blink, setBlink] = useState(false);
  const [idlePhase, setIdlePhase] = useState(0);
  const [caption, setCaption] = useState("");
  const rafRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const localProvider = isLocalAvatarProvider();

  // Keep the caption in sync with the latest transcript.
  useEffect(() => {
    setCaption(transcript);
  }, [transcript]);

  // Natural blinking: random intervals, quick close/open.
  useEffect(() => {
    if (!localProvider) return;
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleBlink = () => {
      timeoutId = setTimeout(() => {
        setBlink(true);
        setTimeout(() => {
          setBlink(false);
          scheduleBlink();
        }, 140);
      }, 2200 + Math.random() * 3800);
    };
    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, [localProvider]);

  // Subtle idle motion (breathing sway) when not speaking.
  useEffect(() => {
    if (!localProvider || state === "speaking") return;
    let frame = 0;
    const tick = () => {
      frame += 1;
      setIdlePhase(frame);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [localProvider, state]);

  // Lip-sync: tap the TTS <audio> element with an AnalyserNode.
  useEffect(() => {
    if (!localProvider) return;
    if (!audioElement) {
      // No audio element: clean up any previous tap.
      analyserRef.current = null;
      sourceNodeRef.current?.disconnect();
      sourceNodeRef.current = null;
      return;
    }

    let cancelled = false;
    const ensureGraph = async () => {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new Ctor();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      if (cancelled) return;

      if (!sourceNodeRef.current) {
        try {
          sourceNodeRef.current = ctx.createMediaElementSource(audioElement);
        } catch {
          // The element may already be connected to another graph; ignore.
          return;
        }
      }
      if (!analyserRef.current) {
        analyserRef.current = ctx.createAnalyser();
        analyserRef.current.fftSize = 256;
        analyserRef.current.smoothingTimeConstant = 0.7;
        sourceNodeRef.current.connect(analyserRef.current);
        analyserRef.current.connect(ctx.destination);
      }
    };

    void ensureGraph();

    let frame = 0;
    const data = new Uint8Array(128);
    const tick = () => {
      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteTimeDomainData(data);
        // RMS of the deviation from silence (128).
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        setMouthOpen(Math.min(1, rms * 3.2));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [localProvider, audioElement]);

  // speechSynthesis fallback: smooth rhythmic mouth movement.
  useEffect(() => {
    if (!localProvider || !useSpeechSynthesis) return;
    let frame = 0;
    const tick = () => {
      const t = performance.now() / 1000;
      // Layered sines give an organic, non-mechanical open/close cadence.
      const base =
        Math.sin(t * 9) * 0.5 + Math.sin(t * 13.7) * 0.3 + Math.sin(t * 5.3) * 0.2;
      setMouthOpen(Math.max(0, Math.min(1, 0.5 + base * 0.5)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [localProvider, useSpeechSynthesis]);

  // Reset mouth when not speaking.
  useEffect(() => {
    if (state !== "speaking") setMouthOpen(0);
  }, [state]);

  // Cleanup audio graph on unmount.
  useEffect(() => {
    return () => {
      sourceNodeRef.current?.disconnect();
      analyserRef.current?.disconnect();
      audioContextRef.current?.close().catch(() => {});
      audioContextRef.current = null;
      sourceNodeRef.current = null;
      analyserRef.current = null;
    };
  }, []);

  const sway = state === "speaking" ? 0 : Math.sin(idlePhase / 40) * 1.5;
  const mouthScale = 0.35 + mouthOpen * 0.65;
  const listeningGlow = state === "listening" ? Math.min(1, micLevel * 1.4) : 0;

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl border bg-card/60 backdrop-blur-xl transition-shadow duration-500",
        meta.ring,
        meta.glow,
        className,
      )}
      data-testid="video-avatar-panel"
      data-avatar-state={state}
    >
      {/* Ambient background gradient */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-accent/5"
      />

      {/* Live status badge */}
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1 backdrop-blur">
        <span
          className={cn(
            "h-2 w-2 rounded-full motion-safe:animate-pulse",
            meta.dot,
          )}
        />
        <span className="text-xs font-medium tracking-wide">{meta.label}</span>
      </div>

      {/* Persona name */}
      <div className="absolute right-4 top-4 z-10 rounded-full border border-border/60 bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
        {aiName} · {BRAND.defaultAiRole}
      </div>

      {/* Avatar face */}
      <div
        className="relative z-[1] flex flex-col items-center"
        style={{ transform: `translateY(${sway}px)` }}
      >
        <svg
          viewBox="0 0 200 200"
          className="h-56 w-56 md:h-72 md:w-72"
          role="img"
          aria-label={`${aiName} avatar, ${meta.label.toLowerCase()}`}
        >
          <defs>
            <radialGradient id="avatar-face" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="hsl(var(--primary) / 0.28)" />
              <stop offset="100%" stopColor="hsl(var(--primary) / 0.06)" />
            </radialGradient>
            <linearGradient id="avatar-ring" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="hsl(var(--primary))" />
              <stop offset="100%" stopColor="hsl(var(--accent))" />
            </linearGradient>
          </defs>

          {/* Glow ring */}
          <circle
            cx="100"
            cy="100"
            r="86"
            fill="none"
            stroke="url(#avatar-ring)"
            strokeWidth="3"
            strokeOpacity={state === "speaking" ? 0.9 : 0.5}
            className={state === "speaking" ? "motion-safe:animate-pulse" : undefined}
          />
          {/* Listening halo */}
          {listeningGlow > 0.05 && (
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="none"
              stroke="hsl(var(--accent))"
              strokeWidth="2"
              strokeOpacity={listeningGlow * 0.6}
            />
          )}

          {/* Face */}
          <circle cx="100" cy="100" r="72" fill="url(#avatar-face)" />

          {/* Eyes */}
          <g
            style={{
              transformOrigin: "100px 84px",
              transform: blink ? "scaleY(0.08)" : "scaleY(1)",
              transition: "transform 90ms ease",
            }}
          >
            <ellipse cx="76" cy="84" rx="9" ry="11" fill="hsl(var(--foreground))" />
            <ellipse cx="124" cy="84" rx="9" ry="11" fill="hsl(var(--foreground))" />
            <circle cx="79" cy="80" r="3" fill="hsl(var(--background))" opacity="0.9" />
            <circle cx="127" cy="80" r="3" fill="hsl(var(--background))" opacity="0.9" />
          </g>

          {/* Brows */}
          <path
            d="M64 66 Q76 60 88 66"
            fill="none"
            stroke="hsl(var(--foreground) / 0.5)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M112 66 Q124 60 136 66"
            fill="none"
            stroke="hsl(var(--foreground) / 0.5)"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Mouth — scales with lip-sync amplitude */}
          <g
            style={{
              transformOrigin: "100px 132px",
              transform: `scaleY(${mouthScale})`,
              transition: "transform 60ms ease-out",
            }}
          >
            <path
              d="M78 132 Q100 150 122 132 Q100 142 78 132 Z"
              fill="hsl(var(--foreground))"
            />
          </g>

          {/* Thinking dots */}
          {state === "thinking" && (
            <g>
              <circle cx="88" cy="168" r="4" fill="hsl(var(--tertiary))">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" repeatCount="indefinite" />
              </circle>
              <circle cx="100" cy="168" r="4" fill="hsl(var(--tertiary))">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin="0.2s" repeatCount="indefinite" />
              </circle>
              <circle cx="112" cy="168" r="4" fill="hsl(var(--tertiary))">
                <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" begin="0.4s" repeatCount="indefinite" />
              </circle>
            </g>
          )}
        </svg>

        {/* Caption */}
        {caption && (
          <p className="mt-2 max-w-md px-6 text-center text-sm text-muted-foreground">
            {caption.length > 180 ? `${caption.slice(0, 180)}…` : caption}
          </p>
        )}
      </div>

      {/* Non-local provider placeholder */}
      {!localProvider && (
        <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Cloud avatar provider configured — connecting to remote stream…
          </p>
        </div>
      )}
    </div>
  );
}