// ── Core types & helpers ────────────────────────────────────────────

export type BiText = { en: string };

export function bt(text: BiText): string {
  return text.en;
}

export function getLanguageKey(language?: string): string {
  if (!language) return "en";
  const key = language.toLowerCase().slice(0, 2);
  return LANGUAGE_DISPLAY_NAME[key] ? key : "en";
}

// ── Onboarding (client-side) ────────────────────────────────────────

const MIC_TEST_MESSAGE_EN =
  "Hello! If you can hear my voice clearly, please say yes or confirm.";

const POSITIVE_WORDS_EN = [
  "yes",
  "yeah",
  "yep",
  "confirm",
  "hear",
  "ok",
  "okay",
  "sure",
  "can",
  "clear",
  "good",
  "fine",
  "right",
];

export function getMicTestMessage(): string {
  return MIC_TEST_MESSAGE_EN;
}

export function getPositiveWords(): string[] {
  return POSITIVE_WORDS_EN;
}

export function getSpeechSynthesisLocale(): string {
  return "en-US";
}

// ── Voice relay (server-side) ───────────────────────────────────────

export const ROLE_LABELS = {
  participant: { en: "Participant" } as BiText,
  interviewer: { en: "Interviewer" } as BiText,
};

export const QUESTION_TYPE_LABEL: Record<string, BiText> = {
  CODING: { en: "coding" },
  WHITEBOARD: { en: "whiteboard" },
};

export const QUESTION_TYPE_HINT: Record<string, Record<string, BiText>> = {
  CODING: {
    start: { en: "Use the code editor to write your solution." },
    continue: { en: "Continue working in the code editor." },
  },
  WHITEBOARD: {
    start: { en: "Use the whiteboard to draw your answer." },
    continue: { en: "Continue working on the whiteboard." },
  },
};

export const SCREEN_PROMPT: BiText = {
  en: "Please read the problem on your screen.",
};

export const INTERVIEW_MESSAGES = {
  defaultQuestion: {
    en: "Could you please introduce yourself?",
  } as BiText,
  wrapUp: {
    en: "We've covered all the questions. Is there anything else you'd like to add?",
  } as BiText,
  farewell: {
    en: "Thank you so much for your time today. Best of luck, goodbye!",
  } as BiText,
  summaryError: { en: "(Summary generation failed)" } as BiText,
};

// ── Summary report ──────────────────────────────────────────────────

export const LANGUAGE_DISPLAY_NAME: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
};
