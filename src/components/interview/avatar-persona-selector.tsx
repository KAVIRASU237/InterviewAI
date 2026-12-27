"use client";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import {
  Bot,
  MessageSquare,
  Mic,
  Sparkles,
  Video,
} from "lucide-react";
import { useMemo, useState } from "react";

export type PersonaTone = "FRIENDLY" | "TECHNICAL" | "STRICT";
export type PersonaChannel = "CHAT" | "VOICE" | "VIDEO_AVATAR";
export type PersonaFollowUpDepth = "NONE" | "MODERATE" | "DEEP";

export interface AvatarPersona {
  name: string;
  tone: PersonaTone;
  channel: PersonaChannel;
  followUpDepth: PersonaFollowUpDepth;
}

export const PERSONA_TONES: { value: PersonaTone; label: string; hint: string }[] = [
  { value: "FRIENDLY", label: "Friendly", hint: "Warm, encouraging, conversational" },
  { value: "TECHNICAL", label: "Technical", hint: "Precise, detail-oriented, probing" },
  { value: "STRICT", label: "Strict", hint: "Formal, rigorous, no-nonsense" },
];

export const PERSONA_CHANNELS: {
  value: PersonaChannel;
  label: string;
  icon: typeof MessageSquare;
}[] = [
  { value: "CHAT", label: "Chat", icon: MessageSquare },
  { value: "VOICE", label: "Voice", icon: Mic },
  { value: "VIDEO_AVATAR", label: "Video Avatar", icon: Video },
];

export const PERSONA_FOLLOW_UP_DEPTHS: {
  value: PersonaFollowUpDepth;
  label: string;
  hint: string;
}[] = [
  { value: "NONE", label: "None", hint: "Single question, no follow-ups" },
  { value: "MODERATE", label: "Moderate", hint: "1–2 adaptive follow-ups" },
  { value: "DEEP", label: "Deep", hint: "3–5 layered follow-ups" },
];

export const DEFAULT_AVATAR_PERSONA: AvatarPersona = {
  name: BRAND.defaultAiName,
  tone: "FRIENDLY",
  channel: "VIDEO_AVATAR",
  followUpDepth: "MODERATE",
};

interface AvatarPersonaSelectorProps {
  value: AvatarPersona;
  onChange: (persona: AvatarPersona) => void;
  /** Show the persona preview card with the avatar name. */
  showPreview?: boolean;
  className?: string;
}

/**
 * Avatar Persona Selector — lets the interviewer configure the AI's
 * persona: name, tone, interaction channel, and follow-up depth.
 * Used on the Dashboard and Interview Builder.
 */
export function AvatarPersonaSelector({
  value,
  onChange,
  showPreview = true,
  className,
}: AvatarPersonaSelectorProps) {
  const [nameDraft, setNameDraft] = useState(value.name);

  const update = <K extends keyof AvatarPersona>(
    key: K,
    next: AvatarPersona[K],
  ) => {
    onChange({ ...value, [key]: next });
  };

  const selectedChannel = useMemo(
    () => PERSONA_CHANNELS.find((c) => c.value === value.channel),
    [value.channel],
  );

  return (
    <div className={cn("space-y-5", className)}>
      {/* Persona name */}
      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="persona-name">
          Persona Name
        </label>
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 shrink-0 text-primary" />
          <input
            id="persona-name"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => update("name", nameDraft.trim() || BRAND.defaultAiName)}
            maxLength={40}
            placeholder={BRAND.defaultAiName}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
      </div>

      {/* Tone */}
      <div className="space-y-2">
        <span className="text-sm font-medium">Tone</span>
        <div className="grid grid-cols-3 gap-2">
          {PERSONA_TONES.map((tone) => {
            const active = value.tone === tone.value;
            return (
              <button
                key={tone.value}
                type="button"
                onClick={() => update("tone", tone.value)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm transition-all",
                  active
                    ? "border-primary/60 bg-primary/10 text-primary shadow-[0_0_20px_-8px_hsl(var(--primary)/0.6)]"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                <span className="block font-medium">{tone.label}</span>
                <span className="mt-0.5 block text-[11px] leading-tight opacity-70">
                  {tone.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Channel */}
      <div className="space-y-2">
        <span className="text-sm font-medium">Channel</span>
        <div className="grid grid-cols-3 gap-2">
          {PERSONA_CHANNELS.map((channel) => {
            const active = value.channel === channel.value;
            const Icon = channel.icon;
            return (
              <button
                key={channel.value}
                type="button"
                onClick={() => update("channel", channel.value)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "border-primary/60 bg-primary/10 text-primary shadow-[0_0_20px_-8px_hsl(var(--primary)/0.6)]"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                {channel.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Follow-up depth */}
      <div className="space-y-2">
        <span className="text-sm font-medium">Follow-up Depth</span>
        <div className="grid grid-cols-3 gap-2">
          {PERSONA_FOLLOW_UP_DEPTHS.map((depth) => {
            const active = value.followUpDepth === depth.value;
            return (
              <button
                key={depth.value}
                type="button"
                onClick={() => update("followUpDepth", depth.value)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm transition-all",
                  active
                    ? "border-primary/60 bg-primary/10 text-primary shadow-[0_0_20px_-8px_hsl(var(--primary)/0.6)]"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                <span className="block font-medium">{depth.label}</span>
                <span className="mt-0.5 block text-[11px] leading-tight opacity-70">
                  {depth.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview */}
      {showPreview && (
        <div className="glass-card flex items-center gap-3 rounded-xl p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary glow-cyan">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              {value.name || BRAND.defaultAiName}
              <span className="text-[11px] font-normal text-muted-foreground">
                ({BRAND.defaultAiRole})
              </span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Sparkles className="h-3 w-3 text-accent" />
              {value.tone.toLowerCase()} tone · {selectedChannel?.label ?? value.channel} ·{" "}
              {value.followUpDepth.toLowerCase()} follow-ups
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

