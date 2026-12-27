"use client";

import { AIGenerator } from "@/components/interview/ai-generator";
import {
  AvatarPersonaSelector,
  DEFAULT_AVATAR_PERSONA,
  type AvatarPersona,
} from "@/components/interview/avatar-persona-selector";
import { useProject } from "@/components/project-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { AI_TONES, FOLLOW_UP_DEPTHS, LANGUAGES } from "@/lib/constants";
import { trpc } from "@/lib/trpc/client";
import {
  Loader2,
  MessageSquare,
  Mic,
  PenLine,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export default function NewInterviewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentProject } = useProject();
  const projectId =
    searchParams.get("projectId") ?? currentProject?.id ?? undefined;
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [objective, setObjective] = useState("");
  const [chatEnabled, setChatEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [aiTone, setAiTone] = useState<
    "CASUAL" | "PROFESSIONAL" | "FORMAL" | "FRIENDLY"
  >("FRIENDLY");
  const [followUpDepth, setFollowUpDepth] = useState<
    "LIGHT" | "MODERATE" | "DEEP"
  >("MODERATE");
  const [language, setLanguage] = useState("en");
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [antiCheatingEnabled, setAntiCheatingEnabled] = useState(false);
  const [persona, setPersona] = useState<AvatarPersona>(DEFAULT_AVATAR_PERSONA);
  const [loading, setLoading] = useState(false);

  const createMutation = trpc.interview.create.useMutation({
    onSuccess: (interview) => {
      toast({ title: "Interview created" });
      router.push(`/interviews/${interview.id}/edit`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createMutation.mutateAsync({
        projectId,
        title,
        description,
        objective,
        chatEnabled: chatEnabled || persona.channel === "CHAT",
        voiceEnabled: voiceEnabled || persona.channel === "VOICE",
        videoEnabled: videoEnabled || persona.channel === "VIDEO_AVATAR",
        aiName: persona.name,
        aiTone:
          persona.tone === "FRIENDLY"
            ? "FRIENDLY"
            : persona.tone === "TECHNICAL"
              ? "PROFESSIONAL"
              : "FORMAL",
        followUpDepth:
          persona.followUpDepth === "NONE"
            ? "LIGHT"
            : persona.followUpDepth === "DEEP"
              ? "DEEP"
              : "MODERATE",
        language,
        timeLimitMinutes: duration,
        antiCheatingEnabled,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          {"Create Interview"}
        </h1>
        <p className="text-muted-foreground">
          {"Build manually or let AI generate an interview for you."}
        </p>
      </div>

      <Tabs defaultValue="ai" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="ai" className="gap-2">
            <Sparkles className="h-4 w-4" />
            {"AI Generator"}
          </TabsTrigger>
          <TabsTrigger value="manual" className="gap-2">
            <PenLine className="h-4 w-4" />
            {"Manual"}
          </TabsTrigger>
        </TabsList>

        {/* Keep both drafts mounted so switching tabs preserves form state. */}
        <TabsContent value="ai" forceMount className="data-[state=inactive]:hidden">
          <AIGenerator projectId={projectId} />
        </TabsContent>

        <TabsContent value="manual" forceMount className="data-[state=inactive]:hidden">
          <Card>
            <CardHeader>
              <CardTitle>{"Create Manually"}</CardTitle>
              <CardDescription>
                {"Set up the basics, then add questions in the editor."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleManualCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">{"Title"}</Label>
                  <Input
                    id="title"
                    placeholder={
                      "e.g. Senior React Developer Interview"
                    }
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">
                    {"Description"}
                  </Label>
                  <Textarea
                    id="description"
                    placeholder={
                      "Brief description of this interview..."
                    }
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="objective">
                    {"Objective"}
                  </Label>
                  <Textarea
                    id="objective"
                    placeholder={
                      "What do you want to learn from this interview?"
                    }
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration">
                    {"Duration (minutes)"}
                  </Label>
                  <Input
                    id="duration"
                    type="number"
                    min={1}
                    max={120}
                    placeholder={"e.g. 30"}
                    value={duration ?? ""}
                    onChange={(e) =>
                      setDuration(
                        e.target.value ? Number(e.target.value) : undefined,
                      )
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    {"Optional. Recommended time limit for the interview."}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>{"Communication Channels"}</Label>
                  <p className="text-xs text-muted-foreground">
                    {"Choose how participants interact during the interview. At least one channel must be enabled."}
                  </p>
                  <div className="space-y-2 rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label>{"Chat"}</Label>
                          <p className="text-xs text-muted-foreground">
                            {"Text messaging"}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={chatEnabled}
                        onCheckedChange={(v) => {
                          if (!v && !voiceEnabled) return;
                          setChatEnabled(v);
                        }}
                      />
                    </div>
                    <div className="border-t" />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Mic className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label>{"Voice"}</Label>
                          <p className="text-xs text-muted-foreground">
                            {"Speech conversation (Chrome or Edge)"}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={voiceEnabled}
                        onCheckedChange={(v) => {
                          if (!v && !chatEnabled) return;
                          setVoiceEnabled(v);
                          if (!v) setVideoEnabled(false);
                        }}
                      />
                    </div>
                    <div className="border-t" />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Video className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label>{"Video"}</Label>
                          <p className="text-xs text-muted-foreground">
                            {"Camera & screen recording"}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={videoEnabled}
                        disabled={!voiceEnabled}
                        onCheckedChange={setVideoEnabled}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{"Anti-Cheating Mode"}</Label>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label>
                            {"Enable Anti-Cheating"}
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            {"Requires camera, mic & screen sharing. Monitors tab switches, blocks external paste, and detects multiple screens"}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={antiCheatingEnabled}
                        onCheckedChange={setAntiCheatingEnabled}
                      />
                    </div>
                    {antiCheatingEnabled && (
                      <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                        <p className="font-medium">
                          {"When enabled, interviewees will experience:"}
                        </p>
                        <ul className="mt-1 list-inside list-disc space-y-0.5">
                          <li>
                            {"Camera, microphone, and screen sharing will be mandatory (cannot be skipped)"}
                          </li>
                          <li>
                            {"Tab switching and window focus loss will be tracked and flagged"}
                          </li>
                          <li>
                            {"Pasting content from outside the interview page will be blocked"}
                          </li>
                          <li>
                            {"Multiple monitor setups will be detected and warned against"}
                          </li>
                        </ul>
                        <p className="mt-1.5 text-amber-700 dark:text-amber-300">
                          {"Candidates will be informed of these restrictions before starting."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Avatar Persona */}
                <div className="mt-4 space-y-3">
                  <Label className="block text-sm font-medium">
                    {"AI Interviewer Persona"}
                  </Label>
                  <AvatarPersonaSelector value={persona} onChange={setPersona} />
                </div>

                {/* AI Configuration */}
                <div className="mt-4 space-y-3">
                  <Label className="block text-sm font-medium">
                    {"AI Configuration"}
                  </Label>
                  <div className="grid gap-4 rounded-lg border p-3 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>{"Tone"}</Label>
                      <Select
                        value={aiTone}
                        onValueChange={(v) => setAiTone(v as typeof aiTone)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AI_TONES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{"Follow-up Depth"}</Label>
                      <Select
                        value={followUpDepth}
                        onValueChange={(v) =>
                          setFollowUpDepth(v as typeof followUpDepth)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FOLLOW_UP_DEPTHS.map((d) => (
                            <SelectItem key={d.value} value={d.value}>
                              {d.label} ({d.description})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{"Language"}</Label>
                      <Select value={language} onValueChange={setLanguage}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {LANGUAGES.map((l) => (
                            <SelectItem key={l.value} value={l.value}>
                              {l.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={loading || !title}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {"Create Interview"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
